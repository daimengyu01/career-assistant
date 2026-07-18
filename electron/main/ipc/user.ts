import { ipcMain, shell } from 'electron';
import path from 'path';
import fs from 'fs';
import { createRequire } from 'module';
import {
  queryOne,
  executeRun,
  queryAll,
  persist,
} from '../db';

const require = createRequire(__filename);

// 动态 import pdfjs-dist（避免构建时顶层 await 问题）
let pdfjsLib: any = null;
async function getPdfjsLib() {
  if (!pdfjsLib) {
    try {
      pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
    } catch {
      pdfjsLib = await import('pdfjs-dist');
    }

    // 关键修复：注册 globalThis.pdfjsWorker，让 pdfjs 直接使用主线程 WorkerMessageHandler
    // 完全绕过 workerSrc 解析（pdfjs v4 静态块在 Node.js 下会设 workerSrc 为相对路径，
    // 导致 fake worker import() 失败）。源码第 17350 行有后门：
    //   globalThis.pdfjsWorker?.WorkerMessageHandler → 短路返回，不再走 import(workerSrc)
    if (!globalThis.pdfjsWorker) {
      try {
        // 使用 require.resolve 获取绝对路径，再用 file:// URL 通过 import() 加载
        // 关键：import() 的参数是运行时变量，Vite 无法静态分析，不会打包成 chunk
        const workerPath = require.resolve('pdfjs-dist/legacy/build/pdf.worker.mjs');
        const { pathToFileURL } = require('url');
        const workerUrl = pathToFileURL(workerPath).href;
        globalThis.pdfjsWorker = await import(workerUrl);
      } catch (e) {
        console.warn('load pdf.worker via globalThis failed, will fallback to workerSrc:', e);
      }
    }

    // 兜底：用 file:// URL 覆盖 pdfjs 默认的相对路径 workerSrc
    // 若 globalThis.pdfjsWorker 注册成功则此分支不会被触发
    if (pdfjsLib.GlobalWorkerOptions) {
      try {
        const { pathToFileURL } = require('url');
        let workerPath: string;
        try {
          workerPath = require.resolve('pdfjs-dist/legacy/build/pdf.worker.mjs');
        } catch {
          const pkgDir = path.dirname(require.resolve('pdfjs-dist/package.json'));
          workerPath = path.join(pkgDir, 'legacy/build/pdf.worker.mjs');
        }
        pdfjsLib.GlobalWorkerOptions.workerSrc = pathToFileURL(workerPath).href;
      } catch {
        // 路径解析失败时忽略，依赖 globalThis.pdfjsWorker 方案
      }
    }
  }
  return pdfjsLib;
}

async function extractPdfFromBuffer(buf: Buffer | Uint8Array) {
  const lib = await getPdfjsLib();
  const data = new Uint8Array(buf);
  // Electron 主进程通过 globalThis.pdfjsWorker 使用主线程解析，无需 Web Worker
  const doc = await lib.getDocument({
    data,
    isEvalSupported: false,
    disableJavaScript: true,
  }).promise;
  let text = '';
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const content = await page.getTextContent();
      text += content.items.map((item: any) => item.str || '').join(' ') + '\n';
    }
  } finally {
    // 释放 PDF 文档对象，避免 WASM 内存泄漏
    try { await doc.destroy(); } catch { /* ignore */ }
  }
  const result = text.trim();
  if (!result) {
    return { success: false, text: 'PDF 内容为空或为扫描件（无文字层），请手动粘贴', pageCount: doc.numPages };
  }
  return { success: true, text: result, pageCount: doc.numPages };
}

/**
 * 用户档案与简历 IPC 处理器
 *
 * 字段映射说明（任务描述字段 -> 实际 db/index.ts 内联 SCHEMA_SQL 列）：
 *   school          -> education
 *   mbti_type/mbti  -> personality_mbti
 *   interests       -> interests（数组会被 JSON.stringify）
 *   skills/values/gender/identity -> 当前 schema 无独立列，统一存入 career_goals（JSON）
 */

export function registerUserHandlers() {
  // 读取用户档案（单行，id='default'）
  ipcMain.handle('user:getProfile', async (_event, userId: string = 'default') => {
    try {
      const row = queryOne('SELECT * FROM user_profiles WHERE id = ?', [userId]);
      if (!row) return null;
      return normalizeProfile(row);
    } catch (error) {
      console.error('user:getProfile error:', error);
      throw error;
    }
  });

  // 写入用户档案（INSERT OR REPLACE）
  ipcMain.handle('user:saveProfile', async (_event, data: Record<string, unknown> = {}) => {
    try {
      const id = (data.id as string) || 'default';

      // 收集 schema 中无独立列的扩展字段，序列化进 career_goals
      const extraFields: Record<string, unknown> = {};
      for (const key of ['gender', 'identity', 'skills', 'values']) {
        if (data[key] !== undefined) {
          extraFields[key] = data[key];
        }
      }

      // 合并已有的 career_goals 中的扩展字段
      let mergedCareerGoals: string | null = null;
      if (data.careerGoals !== undefined) {
        if (typeof data.careerGoals === 'string') {
          mergedCareerGoals = data.careerGoals;
        } else if (typeof data.careerGoals === 'object' && data.careerGoals !== null) {
          mergedCareerGoals = JSON.stringify(data.careerGoals);
        }
      }
      if (Object.keys(extraFields).length > 0) {
        let existing: Record<string, unknown> = {};
        if (mergedCareerGoals) {
          try { existing = JSON.parse(mergedCareerGoals); } catch { /* keep string */ }
        }
        if (typeof existing === 'object' && existing !== null) {
          mergedCareerGoals = JSON.stringify({ ...existing, ...extraFields });
        }
      }

      // 使用 ON CONFLICT 保留 created_at 等未在 INSERT 中指定的列
      executeRun(
        `INSERT INTO user_profiles
         (id, name, age, major, education, graduation_year,
          personality_mbti, personality_extroversion, personality_openness,
          personality_conscientiousness, personality_agreeableness, personality_neuroticism,
          interests, career_goals, risk_preference, self_intro,
          resume_path, resume_text, assessment_unlocked, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           name=excluded.name, age=excluded.age, major=excluded.major, education=excluded.education,
           graduation_year=excluded.graduation_year, personality_mbti=excluded.personality_mbti,
           personality_extroversion=excluded.personality_extroversion, personality_openness=excluded.personality_openness,
           personality_conscientiousness=excluded.personality_conscientiousness,
           personality_agreeableness=excluded.personality_agreeableness,
           personality_neuroticism=excluded.personality_neuroticism,
           interests=excluded.interests, career_goals=excluded.career_goals,
           risk_preference=excluded.risk_preference, self_intro=excluded.self_intro,
           resume_path=excluded.resume_path, resume_text=excluded.resume_text,
           assessment_unlocked=excluded.assessment_unlocked, updated_at=excluded.updated_at`,
        [
          id,
          data.name || '求职者',
          data.age || 22,
          data.major || '',
          data.education || null,
          data.graduationYear || null,
          data.personality_mbti || data.personality?.mbti || null,
          data.personality_extroversion || data.personality?.extroversion || 50,
          data.personality_openness || data.personality?.openness || 50,
          data.personality_conscientiousness || data.personality?.conscientiousness || 50,
          data.personality_agreeableness || data.personality?.agreeableness || 50,
          data.personality_neuroticism || data.personality?.neuroticism || 50,
          JSON.stringify(data.interests || []),
          mergedCareerGoals,
          data.riskPreference || 'balanced',
          data.selfIntro || null,
          data.resumePath || null,
          data.resumeText || null,
          data.assessmentUnlocked ? 1 : 0,
          new Date().toISOString(),
        ]
      );
      persist();
      return normalizeProfile(queryOne('SELECT * FROM user_profiles WHERE id = ?', [id]));
    } catch (error) {
      console.error('user:saveProfile error:', error);
      throw error;
    }
  });

  // 获取简历文本
  ipcMain.handle('user:getResume', async (_event, userId: string = 'default') => {
    try {
      const row = queryOne('SELECT resume_text, resume_path FROM user_profiles WHERE id = ?', [userId]);
      if (!row) return null;
      return { text: (row as any).resume_text, path: (row as any).resume_path };
    } catch (error) {
      console.error('user:getResume error:', error);
      throw error;
    }
  });

  // 保存简历
  ipcMain.handle('user:saveResume', async (_event, data: { fileName?: string; extractedText?: string; filePath?: string }) => {
    try {
      const id = `resume-${Date.now()}`;
      executeRun(
        `INSERT INTO resumes (id, user_id, file_name, file_path, extracted_text, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, 'default', data.fileName || null, data.filePath || null, data.extractedText || null, new Date().toISOString()]
      );
      persist();
      return { id };
    } catch (error) {
      console.error('user:saveResume error:', error);
      throw error;
    }
  });

  // PDF 解析（通过文件路径）
  ipcMain.handle('user:extractPdfText', async (_event, filePath: string) => {
    try {
      if (!filePath) throw new Error('未提供文件路径');
      const resolved = path.resolve(filePath);
      if (!/\.pdf$/i.test(resolved)) {
        return { success: false, text: '仅支持 PDF 文件', pageCount: 0 };
      }
      // fs already imported at top of file
      if (!fs.existsSync(resolved)) throw new Error(`文件不存在: ${resolved}`);
      const stat = fs.statSync(resolved);
      if (stat.size > 20 * 1024 * 1024) {
        return { success: false, text: 'PDF 文件过大（超过 20MB）', pageCount: 0 };
      }
      return await extractPdfFromBuffer(fs.readFileSync(resolved));
    } catch (error) {
      console.error('user:extractPdfText error:', error);
      const msg = (error as Error).message || '未知错误';
      return { success: false, text: `PDF 解析失败：${msg}，请手动粘贴简历内容`, pageCount: 0 };
    }
  });

  // PDF 解析（通过 ArrayBuffer）
  ipcMain.handle('user:extractPdfFromBuffer', async (_event, buffer: ArrayBuffer) => {
    try {
      if (!buffer || buffer.byteLength === 0) throw new Error('文件内容为空');
      if (buffer.byteLength > 20 * 1024 * 1024) {
        return { success: false, text: 'PDF 文件过大（超过 20MB）', pageCount: 0 };
      }
      return await extractPdfFromBuffer(Buffer.from(buffer));
    } catch (error) {
      console.error('user:extractPdfFromBuffer error:', error);
      const msg = (error as Error).message || '未知错误';
      return { success: false, text: `PDF 解析失败：${msg}，请手动粘贴简历内容`, pageCount: 0 };
    }
  });

  // 删除简历
  ipcMain.handle('user:deleteResume', async (_event, resumeId: string) => {
    try {
      executeRun('DELETE FROM resumes WHERE id = ?', [resumeId]);
      persist();
      return { success: true };
    } catch (error) {
      console.error('user:deleteResume error:', error);
      throw error;
    }
  });

  // 获取所有简历列表
  ipcMain.handle('user:getAllResumes', async (_event, userId: string = 'default') => {
    try {
      const rows = queryAll(
        'SELECT * FROM resumes WHERE user_id = ? ORDER BY created_at DESC',
        [userId]
      );
      return rows.map((row: any) => normalizeResume(row));
    } catch (error) {
      console.error('user:getAllResumes error:', error);
      return [];
    }
  });
}

/** 将数据库行规范化为前端友好的 camelCase 对象 */
function normalizeProfile(row: any) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    age: row.age,
    major: row.major,
    education: row.education,
    graduationYear: row.graduation_year,
    personality_mbti: row.personality_mbti,
    personality_extroversion: row.personality_extroversion,
    personality_openness: row.personality_openness,
    personality_conscientiousness: row.personality_conscientiousness,
    personality_agreeableness: row.personality_agreeableness,
    personality_neuroticism: row.personality_neuroticism,
    interests: safeJsonParse(row.interests, []),
    careerGoals: parseCareerGoals(row.career_goals),
    riskPreference: row.risk_preference || 'balanced',
    selfIntro: row.self_intro,
    resumePath: row.resume_path,
    resumeText: row.resume_text,
    assessmentUnlocked: !!row.assessment_unlocked,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function normalizeResume(row: any) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    filename: row.file_name,
    filePath: row.file_path,
    extractedText: row.extracted_text,
    createdAt: row.created_at,
  };
}

function safeJsonParse(s: string | null | undefined, fallback: any) {
  if (!s) return fallback;
  try { return JSON.parse(s); } catch { return fallback; }
}

function parseCareerGoals(s: string | null | undefined): any {
  if (!s) return undefined;
  try {
    const parsed = JSON.parse(s);
    // 如果解析出来是纯对象且只有扩展字段，则返回字符串化版本
    if (typeof parsed === 'object' && parsed !== null) {
      return parsed;
    }
    return s;
  } catch {
    return s;
  }
}
