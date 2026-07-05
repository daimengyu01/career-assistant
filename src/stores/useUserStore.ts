import { create } from 'zustand';
import type { UserProfile } from '../types/user';

const DEFAULT_PROFILE: UserProfile = {
  id: 'default',
  name: '求职者',
  age: 22,
  major: '',
  personality: { mbti: null, extroversion: 50, openness: 50, conscientiousness: 50, agreeableness: 50, neuroticism: 50 },
  interests: [],
  riskPreference: 'balanced',
};

interface UserState {
  profile: UserProfile | null;
  setProfile: (profile: UserProfile) => void;
  updateProfile: (updates: Partial<UserProfile>) => Promise<void>;
  clearProfile: () => void;
  loadFromBackend: () => Promise<void>;
}

export const useUserStore = create<UserState>((set, get) => ({
  profile: null,
  setProfile: (profile) => set({ profile }),
  updateProfile: async (updates) => {
    const current = get().profile;
    // 如果 profile 为空，自动创建默认 profile
    const base = current || { ...DEFAULT_PROFILE, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() } as UserProfile;
    const updated: UserProfile = {
      ...base,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    set({ profile: updated });
    if (window.electronAPI?.saveProfile) {
      try {
        await window.electronAPI.saveProfile(updated);
      } catch (e) {
        console.error('Failed to persist profile to backend:', e);
      }
    }
  },
  clearProfile: () => set({ profile: null }),
  loadFromBackend: async () => {
    try {
      const profile = await window.electronAPI?.getProfile?.();
      if (profile) {
        set({ profile: profile as UserProfile });
      }
    } catch (e) {
      console.error('Failed to load profile from backend:', e);
    }
  },
}));
