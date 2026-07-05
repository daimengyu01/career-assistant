export interface UserProfile {
  id: string;
  name: string;
  age: number;
  major: string;
  education?: string;
  graduationYear?: number;
  // 扁平性格字段（与 AIServiceAdapter 和数据库统一）
  personality_mbti?: string | null;
  personality_extroversion?: number;
  personality_openness?: number;
  personality_conscientiousness?: number;
  personality_agreeableness?: number;
  personality_neuroticism?: number;
  // 兼容旧代码的嵌套访问（逐步废弃）
  personality?: {
    mbti: string | null;
    extroversion: number;
    openness: number;
    conscientiousness: number;
    agreeableness: number;
    neuroticism: number;
  };
  interests: string[];
  careerGoals?: Record<string, unknown> | string;
  riskPreference: 'conservative' | 'balanced' | 'aggressive';
  selfIntro?: string;
  identity?: string | null;
  gender?: string | null;
  skills?: string[];
  values?: string[];
  resumeText?: string;
  resumePath?: string;
  resume?: {
    fileName?: string;
    filePath?: string;
    extractedText?: string;
  };
  assessmentUnlocked?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

/** 从扁平字段构造兼容的 personality 嵌套对象 */
export function getPersonality(profile: UserProfile) {
  return {
    mbti: profile.personality?.mbti ?? profile.personality_mbti ?? null,
    extroversion: profile.personality?.extroversion ?? profile.personality_extroversion ?? 50,
    openness: profile.personality?.openness ?? profile.personality_openness ?? 50,
    conscientiousness: profile.personality?.conscientiousness ?? profile.personality_conscientiousness ?? 50,
    agreeableness: profile.personality?.agreeableness ?? profile.personality_agreeableness ?? 50,
    neuroticism: profile.personality?.neuroticism ?? profile.personality_neuroticism ?? 50,
  };
}
