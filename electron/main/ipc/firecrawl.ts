import { ipcMain } from 'electron';
import Store from 'electron-store';
import { getEncryptionKey } from '../config';

interface FirecrawlSettings {
  firecrawlApiKey?: string;
  firecrawlEndpoint?: string; // 自部署时使用
}

const store = new Store<FirecrawlSettings>({
  name: 'settings',
  encryptionKey: getEncryptionKey(),
});

// 动态导入 Firecrawl（避免未安装时崩溃）
let FirecrawlSDK: any = null;
async function getFirecrawlClass() {
  if (!FirecrawlSDK) {
    try {
      const mod = await import('@mendable/firecrawl-js');
      FirecrawlSDK = mod.default || mod;
    } catch (err) {
      throw new Error('Firecrawl SDK 未安装，请运行 npm install @mendable/firecrawl-js');
    }
  }
  return FirecrawlSDK;
}

function getFirecrawlClient() {
  const apiKey = store.store.firecrawlApiKey;
  if (!apiKey) throw new Error('未配置 Firecrawl API Key，请在设置页面配置');

  return getFirecrawlClass().then((FC: any) => {
    const opts: any = { apiKey };
    const endpoint = store.store.firecrawlEndpoint;
    if (endpoint) opts.apiUrl = endpoint;
    return new FC(opts);
  });
}

export function registerFirecrawlHandlers() {
  // 保存 Firecrawl 配置
  ipcMain.handle('firecrawl:saveConfig', async (_event, config: { apiKey: string; endpoint?: string }) => {
    try {
      store.set('firecrawlApiKey', config.apiKey || '');
      store.set('firecrawlEndpoint', config.endpoint || '');
      return { success: true };
    } catch (error) {
      console.error('firecrawl:saveConfig error:', error);
      return { success: false, error: (error as Error).message };
    }
  });

  // 读取 Firecrawl 配置
  ipcMain.handle('firecrawl:getConfig', async () => {
    return {
      apiKey: store.store.firecrawlApiKey || '',
      endpoint: store.store.firecrawlEndpoint || '',
      enabled: !!(store.store.firecrawlApiKey),
    };
  });

  // 获取额度信息
  ipcMain.handle('firecrawl:getCredits', async () => {
    try {
      const client = await getFirecrawlClient();
      const response = await fetch('https://api.firecrawl.dev/v1/team/credit-usage', {
        headers: { Authorization: `Bearer ${store.store.firecrawlApiKey}` },
      });
      if (!response.ok) {
        // 旧版 API 兼容
        try {
          const alt = await fetch('https://api.firecrawl.dev/v1/team', {
            headers: { Authorization: `Bearer ${store.store.firecrawlApiKey}` },
          });
          if (alt.ok) {
            const data = await alt.json();
            return {
              success: true,
              credits: {
                remaining: data?.remaining_credits ?? 'unknown',
                total: data?.total_credits ?? 'unknown',
                used: data?.used_credits ?? 'unknown',
              },
            };
          }
        } catch { /* ignore */ }
        return { success: true, credits: { remaining: 'unknown', total: 'unknown', used: 'unknown' } };
      }
      const data = await response.json();
      return {
        success: true,
        credits: {
          remaining: data?.remaining_credits ?? data?.remaining ?? 'unknown',
          total: data?.total_credits ?? data?.total ?? 'unknown',
          used: data?.used_credits ?? data?.used ?? 'unknown',
        },
      };
    } catch (error) {
      console.error('firecrawl:getCredits error:', error);
      return { success: false, error: (error as Error).message };
    }
  });

  // 使用 Firecrawl 搜索
  ipcMain.handle('firecrawl:search', async (_event, query: string, options?: { limit?: number }) => {
    try {
      const client = await getFirecrawlClient();
      const limit = options?.limit || 10;

      const result = await client.search(query, {
        limit,
        scrapeOptions: { formats: ['markdown'] },
      });

      // 标准化为我们的 job 格式
      const results = (result?.data || result || []).map((item: any, index: number) => ({
        id: `firecrawl-${Date.now()}-${index}`,
        title: item.title || item.metadata?.title || '未知职位',
        company: extractCompany(item.title || item.metadata?.title || '', item.url || item.metadata?.sourceURL || ''),
        location_city: '',
        salary: '',
        description: (item.markdown || item.content || '').slice(0, 300),
        url: item.url || item.metadata?.sourceURL || '',
        source: 'firecrawl',
        collectedAt: new Date().toISOString(),
      }));

      return { success: true, results, count: results.length };
    } catch (error) {
      console.error('firecrawl:search error:', error);
      return { success: false, error: (error as Error).message, results: [], count: 0 };
    }
  });

  // 使用 Firecrawl 抓取单个 URL
  ipcMain.handle('firecrawl:scrape', async (_event, url: string) => {
    try {
      const client = await getFirecrawlClient();
      const result = await client.scrape(url, { formats: ['markdown'] });
      return {
        success: true,
        markdown: result?.markdown || '',
        title: result?.metadata?.title || '',
        url: result?.metadata?.sourceURL || url,
      };
    } catch (error) {
      console.error('firecrawl:scrape error:', error);
      return { success: false, error: (error as Error).message };
    }
  });
}

// 从标题中提取公司名（简单启发式）
function extractCompany(title: string, url: string): string {
  // 尝试从 URL 提取
  if (url.includes('zhipin.com') || url.includes('boss')) {
    const m = title.match(/[-–—]\s*(.+?)$/);
    if (m) return m[1].trim();
  }
  // 通用：标题中常见的分隔符
  const separators = [' - ', ' – ', ' — ', ' | ', ' @ ', '｜'];
  for (const sep of separators) {
    const parts = title.split(sep);
    if (parts.length >= 2) return parts[parts.length - 1].trim();
  }
  return '未知公司';
}
