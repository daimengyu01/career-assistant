import { ipcMain, dialog } from 'electron';
import { getDb, persist, queryAll, executeRun, safeJsonParse } from '../db/index';
import fs from 'fs';

// 所有实际存在的表（与 schema.sql 对应）
const ALL_TABLES = [
  'user_profiles', 'resumes', 'companies', 'assessment_results',
  'recommendations', 'job_listings', 'data_sources',
  'scan_configs', 'interview_stories', 'interview_questions',
  'application_tracker', 'evaluation_results', 'evaluation_weights',
  'resume_templates', 'generated_resumes',
];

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
              const columns = Object.keys(r);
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
