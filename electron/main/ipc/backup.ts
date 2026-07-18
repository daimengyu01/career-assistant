import { ipcMain, dialog } from 'electron';
import { getDb, persist, queryAll, executeRun, safeJsonParse } from '../db/index';
import fs from 'fs';

// 所有实际存在的表（与 db/index.ts 内联 SCHEMA_SQL 对应）
const ALL_TABLES = [
  'user_profiles', 'resumes', 'companies', 'assessment_results',
  'recommendations', 'job_listings', 'data_sources',
  'scan_configs', 'interview_stories', 'interview_questions',
  'application_tracker', 'evaluation_results', 'evaluation_weights',
  'resume_templates', 'generated_resumes',
];

// 每张表的已知合法列白名单，防止备份文件注入恶意列名
const TABLE_COLUMN_WHITELIST: Record<string, string[]> = {
  user_profiles: ['id', 'name', 'age', 'major', 'education', 'graduation_year', 'personality_mbti', 'personality_extroversion', 'personality_openness', 'personality_conscientiousness', 'personality_agreeableness', 'personality_neuroticism', 'interests', 'career_goals', 'risk_preference', 'self_intro', 'resume_path', 'resume_text', 'assessment_unlocked', 'created_at', 'updated_at'],
  resumes: ['id', 'user_id', 'file_name', 'file_path', 'extracted_text', 'structured_data', 'created_at'],
  companies: ['id', 'name', 'industry', 'scale', 'funding_stage', 'location_city', 'location_district', 'stability_score', 'promotion_clarity', 'company_type', 'regional_score', 'industry_tags', 'analysis_result', 'tags', 'description', 'source', 'url', 'ai_analysis', 'created_at', 'source_job_id', 'match_confidence', 'ai_workflow_log'],
  assessment_results: ['id', 'user_id', 'type', 'data', 'ai_insights', 'iteration', 'conversation_snapshot', 'final_report', 'created_at'],
  recommendations: ['id', 'user_id', 'company_id', 'match_score', 'match_reasons', 'risk_analysis', 'action_suggestions', 'source', 'created_at'],
  job_listings: ['id', 'title', 'company', 'company_id', 'location_city', 'location_district', 'salary', 'tags', 'source', 'source_url', 'description', 'requirements', 'collected_at'],
  data_sources: ['id', 'name', 'type', 'config', 'created_at'],
  scan_configs: ['id', 'portal_name', 'portal_type', 'url_pattern', 'keywords', 'is_active', 'last_scanned_at', 'scan_interval_hours', 'created_at'],
  interview_stories: ['id', 'title', 'competency', 'situation', 'task', 'action', 'result', 'reflection', 'tags', 'use_count', 'last_used_at', 'created_at'],
  interview_questions: ['id', 'job_listing_id', 'question_text', 'question_type', 'suggested_story_id', 'user_answer', 'ai_feedback', 'created_at'],
  application_tracker: ['id', 'job_listing_id', 'status', 'status_history', 'notes', 'follow_up_date', 'contact_person', 'contact_email', 'created_at', 'updated_at', 'job_title', 'company'],
  evaluation_results: ['id', 'user_id', 'job_listing_id', 'overall_score', 'overall_letter', 'dimensions', 'summary', 'strengths', 'weaknesses', 'recommendations', 'interview_prep', 'created_at', 'company_id'],
  evaluation_weights: ['id', 'user_id', 'skill_match', 'level_fit', 'salary_competitiveness', 'company_quality', 'location', 'industry_match', 'culture_fit', 'growth_potential', 'work_life_balance', 'personal_preference', 'created_at', 'updated_at'],
  resume_templates: ['id', 'name', 'description', 'html_template', 'css_styles', 'is_default', 'created_at'],
  generated_resumes: ['id', 'user_id', 'job_listing_id', 'template_id', 'resume_content', 'pdf_path', 'keywords_injected', 'created_at'],
};

// 校验列名：只允许白名单内的列名，防止 SQL 注入
function filterColumns(tableName: string, columns: string[]): string[] {
  const whitelist = TABLE_COLUMN_WHITELIST[tableName];
  if (!whitelist) return [];
  return columns.filter(col => whitelist.includes(col));
}

export function registerBackupHandlers() {
  ipcMain.handle('data:export', async () => {
    try {
      const { canceled, filePath } = await dialog.showSaveDialog({
        title: '导出数据',
        defaultPath: 'career-assistant-backup.json',
        filters: [{ name: 'JSON', extensions: ['json'] }],
      });

      if (canceled || !filePath) {
        return { success: false };
      }

      // 导出所有表的数据
      const backup: Record<string, unknown[]> = {};
      for (const t of ALL_TABLES) {
        try { backup[t] = queryAll(`SELECT * FROM ${t}`); } catch { backup[t] = []; }
      }

      const backupData = {
        version: '2.0',
        timestamp: new Date().toISOString(),
        data: backup,
      };

      fs.writeFileSync(filePath, JSON.stringify(backupData, null, 2));
      return { success: true, path: filePath };
    } catch (error) {
      console.error('Export failed:', error);
      throw error;
    }
  });

  ipcMain.handle('data:import', async (_event, backupData: Record<string, unknown>) => {
    try {
      let count = 0;

      if (backupData.data && typeof backupData.data === 'object') {
        const data = backupData.data as Record<string, unknown[]>;
        const db = getDb();
        db.run('BEGIN');
        try {
          // 通用导入：遍历所有已知表，逐条 INSERT OR REPLACE
          for (const tableName of ALL_TABLES) {
            const rows = data[tableName];
            if (!rows || !Array.isArray(rows)) continue;

            for (const row of rows) {
              const r = row as Record<string, unknown>;
              // 用白名单过滤列名，防止 SQL 注入
              const columns = filterColumns(tableName, Object.keys(r));
              if (columns.length === 0) continue;

              const placeholders = columns.map(() => '?').join(', ');
              const columnNames = columns.join(', ');
              const values = columns.map(c => {
                const v = r[c];
                // 对象/数组序列化为 JSON 字符串
                if (v !== null && typeof v === 'object') return JSON.stringify(v);
                return v;
              });

              try {
                executeRun(
                  `INSERT OR REPLACE INTO ${tableName} (${columnNames}) VALUES (${placeholders})`,
                  values
                );
                count++;
              } catch (rowErr) {
                // 单行失败不影响其他行
                console.warn(`Import row failed for ${tableName}:`, (rowErr as Error).message);
              }
            }
          }

          db.run('COMMIT');
        } catch (txErr) {
          try { db.run('ROLLBACK'); } catch { /* ignore rollback errors */ }
          throw txErr;
        }
      }

      persist();
      return { success: true, count };
    } catch (error) {
      console.error('Import failed:', error);
      throw error;
    }
  });
}
