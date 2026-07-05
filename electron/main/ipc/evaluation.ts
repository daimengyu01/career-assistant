import { ipcMain } from 'electron';
import { v4 as uuidv4 } from 'uuid';
import { queryAll, queryOne, executeRun, persist, safeJsonParse } from '../db';

/** 将 EvaluationResult（兼容 camelCase 和 snake_case）转为数据库行 */
function toRow(data: any, id: string, now: string) {
  // 兼容 camelCase 和 snake_case 两种输入
  const userId = data.userId || data.user_id || 'default';
  const jobListingId = data.jobListingId || data.job_listing_id || null;
  const overallScore = data.overallScore ?? data.overall_score ?? 0;
  const overallLetter = data.overallLetter || data.overall_letter || 'F';
  return {
    id,
    user_id: userId,
    job_listing_id: jobListingId,
    overall_score: overallScore,
    overall_letter: overallLetter,
    dimensions: JSON.stringify(data.dimensions || []),
    summary: data.summary || null,
    strengths: JSON.stringify(data.strengths || []),
    weaknesses: JSON.stringify(data.weaknesses || []),
    recommendations: JSON.stringify(data.recommendations || []),
    interview_prep: JSON.stringify(data.interviewPrep || data.interview_prep || []),
    created_at: now,
  };
}

/** 将数据库行转为 camelCase 的 EvaluationResult */
function fromRow(row: any) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    jobId: row.job_listing_id,
    overallScore: row.overall_score ?? 0,
    overallLetter: row.overall_letter || 'F',
    dimensions: safeJsonParse(row.dimensions, []),
    summary: row.summary || '',
    strengths: safeJsonParse(row.strengths, []),
    weaknesses: safeJsonParse(row.weaknesses, []),
    recommendations: safeJsonParse(row.recommendations, []),
    interviewPrep: safeJsonParse(row.interview_prep, []),
    createdAt: row.created_at,
    // 保留 snake_case 别名以兼容旧前端代码
    user_id: row.user_id,
    job_listing_id: row.job_listing_id,
    overall_score: row.overall_score ?? 0,
    overall_letter: row.overall_letter || 'F',
    interview_prep: safeJsonParse(row.interview_prep, []),
    created_at: row.created_at,
  };
}

export function registerEvaluationHandlers() {
  // 保存评估结果
  ipcMain.handle('evaluation:save', async (_event, data: any) => {
    try {
      const id = data.id || uuidv4();
      const now = new Date().toISOString();
      const row = toRow(data, id, now);

      executeRun(
        `INSERT OR REPLACE INTO evaluation_results (id, user_id, job_listing_id, overall_score, overall_letter, dimensions, summary, strengths, weaknesses, recommendations, interview_prep, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          row.id, row.user_id, row.job_listing_id, row.overall_score, row.overall_letter,
          row.dimensions, row.summary, row.strengths, row.weaknesses,
          row.recommendations, row.interview_prep, row.created_at,
        ]
      );

      persist();
      return { id };
    } catch (error) {
      console.error('evaluation:save error:', error);
      throw error;
    }
  });

  // 获取所有评估结果
  ipcMain.handle('evaluation:getAll', async (_event, filters?: any) => {
    try {
      let sql = 'SELECT * FROM evaluation_results';
      const params: any[] = [];

      const userId = filters?.userId || filters?.user_id;
      const jobId = filters?.jobListingId || filters?.job_listing_id;

      if (userId) {
        sql += ' WHERE user_id = ?';
        params.push(userId);
      }
      if (jobId) {
        sql += params.length ? ' AND' : ' WHERE';
        sql += ' job_listing_id = ?';
        params.push(jobId);
      }

      sql += ' ORDER BY created_at DESC';

      const results = queryAll(sql, params);
      return results.map((row) => fromRow(row));
    } catch (error) {
      console.error('evaluation:getAll error:', error);
      throw error;
    }
  });

  // 获取单个评估结果
  ipcMain.handle('evaluation:get', async (_event, id: string) => {
    try {
      const result = queryOne('SELECT * FROM evaluation_results WHERE id = ?', [id]);
      return fromRow(result);
    } catch (error) {
      console.error('evaluation:get error:', error);
      throw error;
    }
  });

  // 删除评估结果
  ipcMain.handle('evaluation:delete', async (_event, id: string) => {
    try {
      executeRun('DELETE FROM evaluation_results WHERE id = ?', [id]);
      persist();
    } catch (error) {
      console.error('evaluation:delete error:', error);
      throw error;
    }
  });

  // 保存评估权重配置
  ipcMain.handle('evaluation:saveWeights', async (_event, userId: string, weights: any) => {
    try {
      const existing = queryOne('SELECT id FROM evaluation_weights WHERE user_id = ?', [userId]);
      const now = new Date().toISOString();

      if (existing) {
        executeRun(
          `UPDATE evaluation_weights SET
           skill_match = ?, level_fit = ?, salary_competitiveness = ?,
           company_quality = ?, location = ?, industry_match = ?,
           culture_fit = ?, growth_potential = ?, work_life_balance = ?,
           personal_preference = ?, updated_at = ?
           WHERE user_id = ?`,
          [
            weights.skill_match || 0.20,
            weights.level_fit || 0.10,
            weights.salary_competitiveness || 0.15,
            weights.company_quality || 0.10,
            weights.location || 0.10,
            weights.industry_match || 0.10,
            weights.culture_fit || 0.05,
            weights.growth_potential || 0.10,
            weights.work_life_balance || 0.05,
            weights.personal_preference || 0.05,
            now,
            userId,
          ]
        );
      } else {
        executeRun(
          `INSERT INTO evaluation_weights (id, user_id, skill_match, level_fit, salary_competitiveness,
           company_quality, location, industry_match, culture_fit, growth_potential,
           work_life_balance, personal_preference, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            uuidv4(),
            userId,
            weights.skill_match || 0.20,
            weights.level_fit || 0.10,
            weights.salary_competitiveness || 0.15,
            weights.company_quality || 0.10,
            weights.location || 0.10,
            weights.industry_match || 0.10,
            weights.culture_fit || 0.05,
            weights.growth_potential || 0.10,
            weights.work_life_balance || 0.05,
            weights.personal_preference || 0.05,
            now,
            now,
          ]
        );
      }

      persist();
      return { success: true };
    } catch (error) {
      console.error('evaluation:saveWeights error:', error);
      throw error;
    }
  });

  // 获取评估权重配置
  ipcMain.handle('evaluation:getWeights', async (_event, userId: string) => {
    try {
      const result = queryOne('SELECT * FROM evaluation_weights WHERE user_id = ?', [userId]);
      return result || null;
    } catch (error) {
      console.error('evaluation:getWeights error:', error);
      throw error;
    }
  });
}
