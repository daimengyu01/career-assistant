/**
 * 全局设置 Store
 * 统一管理 AI 服务商、Firecrawl、搜索源等配置
 */
import { create } from 'zustand';

interface AiProviderRecord {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  isDefault?: boolean;
  supportsVision?: boolean;
}

interface FirecrawlConfig {
  apiKey: string;
  endpoint: string;
  enabled: boolean;
}

interface FirecrawlCredits {
  remaining: number | string;
  total: number | string;
  used: number | string;
}

interface SearchSource {
  id: string;
  name: string;
  type: string;
  config: Record<string, unknown>;
}

interface SettingsState {
  aiProviders: AiProviderRecord[];
  activeProviderId: string;
  firecrawlConfig: FirecrawlConfig | null;
  firecrawlCredits: FirecrawlCredits | null;
  searchSources: SearchSource[];
  loading: boolean;
  error: string | null;

  // 方法
  loadFromBackend: () => Promise<void>;
  saveAIProviders: (providers: AiProviderRecord[], activeId: string) => Promise<void>;
  verifyAIProvider: (provider: AiProviderRecord) => Promise<{ success: boolean; content: string }>;
  saveFirecrawlConfig: (config: { apiKey: string; endpoint?: string }) => Promise<void>;
  refreshFirecrawlCredits: () => Promise<void>;
  loadSearchSources: () => Promise<void>;
  saveSearchSource: (source: SearchSource) => Promise<void>;
  deleteSearchSource: (id: string) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  aiProviders: [],
  activeProviderId: '',
  firecrawlConfig: null,
  firecrawlCredits: null,
  searchSources: [],
  loading: false,
  error: null,

  loadFromBackend: async () => {
    set({ loading: true, error: null });
    try {
      // 加载 AI 服务商
      const providers = await window.electronAPI?.getAIProviders?.();
      const settings = await window.electronAPI?.getSettings?.() as any;
      const activeId = settings?.activeProviderId || '';

      // 加载 Firecrawl 配置
      let fcConfig: FirecrawlConfig | null = null;
      try {
        fcConfig = await window.electronAPI?.firecrawlGetConfig?.() || null;
      } catch { /* ignore */ }

      // 加载搜索源
      let sources: SearchSource[] = [];
      try {
        const raw = await window.electronAPI?.getDataSources?.();
        sources = Array.isArray(raw) ? raw as SearchSource[] : [];
      } catch { /* ignore */ }

      set({
        aiProviders: Array.isArray(providers) ? providers as AiProviderRecord[] : [],
        activeProviderId: activeId,
        firecrawlConfig: fcConfig,
        searchSources: sources,
        loading: false,
      });
    } catch (error) {
      set({ loading: false, error: (error as Error).message });
    }
  },

  saveAIProviders: async (providers, activeId) => {
    set({ error: null });
    try {
      await window.electronAPI?.saveAIProviders?.(providers, activeId);
      set({ aiProviders: providers, activeProviderId: activeId });
    } catch (error) {
      set({ error: (error as Error).message });
      throw error;
    }
  },

  verifyAIProvider: async (provider) => {
    set({ error: null });
    try {
      const result = await window.electronAPI?.verifyAIProvider?.(provider);
      return (result as { success: boolean; content: string }) || { success: false, content: '验证失败' };
    } catch (error) {
      const msg = (error as Error).message;
      set({ error: msg });
      return { success: false, content: msg };
    }
  },

  saveFirecrawlConfig: async (config) => {
    set({ error: null });
    try {
      await window.electronAPI?.firecrawlSaveConfig?.(config);
      const fullConfig: FirecrawlConfig = {
        apiKey: config.apiKey,
        endpoint: config.endpoint || 'https://api.firecrawl.dev',
        enabled: true,
      };
      set({ firecrawlConfig: fullConfig });
    } catch (error) {
      set({ error: (error as Error).message });
      throw error;
    }
  },

  refreshFirecrawlCredits: async () => {
    try {
      const result = await window.electronAPI?.firecrawlGetCredits?.();
      if (result?.success && result.credits) {
        set({ firecrawlCredits: result.credits as FirecrawlCredits });
      }
    } catch { /* ignore */ }
  },

  loadSearchSources: async () => {
    try {
      const raw = await window.electronAPI?.getDataSources?.();
      set({ searchSources: Array.isArray(raw) ? raw as SearchSource[] : [] });
    } catch { /* ignore */ }
  },

  saveSearchSource: async (source) => {
    set({ error: null });
    try {
      await window.electronAPI?.saveDataSource?.(source as any);
      const current = get().searchSources;
      const idx = current.findIndex(s => s.id === source.id);
      const updated = idx >= 0
        ? current.map((s, i) => i === idx ? source : s)
        : [...current, source];
      set({ searchSources: updated });
    } catch (error) {
      set({ error: (error as Error).message });
      throw error;
    }
  },

  deleteSearchSource: async (id) => {
    set({ error: null });
    try {
      await window.electronAPI?.deleteDataSource?.(id);
      set((state) => ({ searchSources: state.searchSources.filter(s => s.id !== id) }));
    } catch (error) {
      set({ error: (error as Error).message });
      throw error;
    }
  },
}));
