import { ipcMain, dialog } from 'electron';
import store from '../store';
import fs from 'fs';
import { z } from 'zod';

// 统一 Settings 类型定义（供 ai.ts / crawler.ts 等模块后续 import 复用，避免各自 new Store 用不同类型访问同一文件）
export interface AiProviderRecord {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  isDefault?: boolean;
  supportsVision?: boolean;
}

export interface SearchSource {
  id: string;
  name: string;
  type: 'bing' | 'serpapi' | 'custom';
  config: { apiKey?: string; endpoint?: string; params?: Record<string, string> };
  createdAt: string;
}

// 使用统一的 store 实例
export const settingsStore = store;

// zod 校验 schema：字段全部 optional，允许部分更新；passthrough 保留未知字段以向前兼容旧数据
const SettingsSchema = z.object({
  aiProviders: z.array(z.object({
    id: z.string(),
    name: z.string(),
    baseUrl: z.string(),
    apiKey: z.string(),
    model: z.string(),
    isDefault: z.boolean().optional(),
    supportsVision: z.boolean().optional(),
  })).optional(),
  activeProviderId: z.string().optional(),
  visionProviderId: z.string().optional(),
  prompts: z.record(z.string()).optional(),
  searchSources: z.array(z.any()).optional(),
}).passthrough();

// 对 API Key 做掩码处理，仅返回前4后4字符
function maskApiKey(key: string): string {
  if (!key || key.length <= 8) return key ? '****' : '';
  return `${key.slice(0, 4)}****${key.slice(-4)}`;
}

// 返回脱敏后的设置（密钥仅返回掩码，需要明文时通过专门接口获取）
function getMaskedSettings() {
  const raw = settingsStore.store;
  const masked = { ...raw };
  if (masked.aiProviders && Array.isArray(masked.aiProviders)) {
    masked.aiProviders = masked.aiProviders.map((p: AiProviderRecord) => ({
      ...p,
      apiKey: maskApiKey(p.apiKey),
    }));
  }
  if (masked.firecrawlApiKey) {
    masked.firecrawlApiKey = maskApiKey(masked.firecrawlApiKey);
  }
  return masked;
}

export function registerSettingsHandlers() {
  // 返回脱敏设置：API Key 仅返回掩码，防止渲染层 XSS 外泄密钥
  ipcMain.handle('settings:get', async () => {
    return getMaskedSettings();
  });

  // 按需获取明文 API Key（仅限可信调用场景）
  ipcMain.handle('settings:getApiKey', async (_event, providerId: string) => {
    const providers = settingsStore.get('aiProviders') as AiProviderRecord[] | undefined;
    const provider = providers?.find(p => p.id === providerId);
    if (!provider) throw new Error('未找到指定的 AI 服务商');
    return provider.apiKey;
  });

  ipcMain.handle('settings:save', async (_event, settings: unknown) => {
    try {
      const parsed = SettingsSchema.parse(settings);
      settingsStore.set(parsed);
      return { success: true };
    } catch (err) {
      console.error('settings:save error:', err);
      throw new Error('设置格式无效: ' + (err as Error).message);
    }
  });

  ipcMain.handle('settings:export', async () => {
    const { canceled, filePath } = await dialog.showSaveDialog({
      title: '导出设置',
      defaultPath: 'career-assistant-settings.json',
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (canceled || !filePath) return { success: false };
    fs.writeFileSync(filePath, JSON.stringify(settingsStore.store, null, 2));
    return { success: true, path: filePath };
  });

  ipcMain.handle('settings:import', async () => {
    try {
      const result = await dialog.showOpenDialog({
        filters: [{ name: 'JSON', extensions: ['json'] }],
        properties: ['openFile'],
      });
      if (result.canceled || !result.filePaths.length) return { success: false };
      const data = JSON.parse(fs.readFileSync(result.filePaths[0], 'utf-8'));
      const parsed = SettingsSchema.parse(data);
      settingsStore.set(parsed);
      return { success: true };
    } catch (err) {
      console.error('settings:import error:', err);
      throw err;
    }
  });
}
