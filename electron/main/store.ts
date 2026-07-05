/**
 * 统一的 electron-store 实例
 * 所有 IPC handler 共享此实例，避免重复创建
 */
import Store from 'electron-store';
import { getEncryptionKey } from './config';

export interface AppSettings {
  aiProviders: Array<{
    id: string;
    name: string;
    baseUrl: string;
    apiKey: string;
    model: string;
    isDefault?: boolean;
    supportsVision?: boolean;
  }>;
  activeProviderId?: string;
  visionProviderId?: string;
  searchSources: Array<{
    id: string;
    name: string;
    type: string;
    config: Record<string, unknown>;
  }>;
  firecrawlApiKey?: string;
  firecrawlEndpoint?: string;
  prompts?: Record<string, string>;
}

const store = new Store<AppSettings>({
  name: 'settings',
  encryptionKey: getEncryptionKey(),
});

export default store;
