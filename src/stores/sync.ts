/**
 * Store 间同步机制
 * 使用 Zustand subscribe 监听状态变化，自动同步跨模块数据
 */
import { useAssessmentStore } from './useAssessmentStore';
import { useUserStore } from './useUserStore';

let initialized = false;

export function initStoreSync() {
  if (initialized) return;
  initialized = true;

  // 同步 1：测评结果变化时，自动回写用户档案的性格字段
  useAssessmentStore.subscribe(
    (state) => state.results,
    (results) => {
      if (!results || results.length === 0) return;
      const profile = useUserStore.getState().profile;
      if (!profile) return;

      const updates: Record<string, unknown> = {};

      // 从最新测评结果中提取性格数据
      for (const result of [...results].reverse()) {
        if (result.type === 'mbti' && result.data?.mbtiType && !profile.personality_mbti) {
          updates.personality_mbti = result.data.mbtiType;
        }
        if (result.type === 'bigfive' && result.data?.dimensions) {
          const dims = result.data.dimensions as Record<string, number>;
          if (dims.extroversion !== undefined && !profile.personality_extroversion) {
            updates.personality_extroversion = dims.extroversion;
          }
          if (dims.openness !== undefined && !profile.personality_openness) {
            updates.personality_openness = dims.openness;
          }
          if (dims.conscientiousness !== undefined && !profile.personality_conscientiousness) {
            updates.personality_conscientiousness = dims.conscientiousness;
          }
          if (dims.agreeableness !== undefined && !profile.personality_agreeableness) {
            updates.personality_agreeableness = dims.agreeableness;
          }
          if (dims.neuroticism !== undefined && !profile.personality_neuroticism) {
            updates.personality_neuroticism = dims.neuroticism;
          }
        }
      }

      // 只在有变化时更新
      if (Object.keys(updates).length > 0) {
        useUserStore.getState().updateProfile(updates).catch(() => {
          // 同步失败不影响主流程
        });
      }
    }
  );
}
