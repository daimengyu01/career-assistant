import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';

export interface ScanConfig {
  id: string;
  portal_name: string;
  portal_type: 'greenhouse' | 'lever' | 'ashby' | 'wellfound' | 'custom';
  url_pattern: string;
  keywords: string[];
  is_active: boolean;
  last_scanned_at?: string;
  scan_interval_hours: number;
  created_at: string;
}

export interface JobListing {
  id: string;
  title: string;
  company: string;
  company_id?: string;
  location_city?: string;
  location_district?: string;
  salary?: string;
  tags: string[];
  source: string;
  source_url?: string;
  description?: string;
  requirements?: string;
  collected_at: string;
  status: string;
  score_letter?: string;
  score_numeric?: number;
  evaluation_report?: string;
  resume_path?: string;
  notes?: string;
  discovered_at: string;
  applied_at?: string;
  interview_at?: string;
  offer_at?: string;
}

interface JobScanState {
  // 扫描配置
  scanConfigs: ScanConfig[];
  
  // 职位列表
  jobListings: JobListing[];
  
  // 扫描状态
  isScanning: boolean;
  scanProgress: number;
  scanError: string | null;
  
  // 筛选条件
  filters: {
    status?: string;
    company?: string;
    location?: string;
    minScore?: number;
  };
  
  // Actions
  setScanConfigs: (configs: ScanConfig[]) => void;
  addScanConfig: (config: Omit<ScanConfig, 'id' | 'created_at'>) => Promise<void>;
  updateScanConfig: (id: string, updates: Partial<ScanConfig>) => Promise<void>;
  deleteScanConfig: (id: string) => Promise<void>;
  
  setJobListings: (jobs: JobListing[]) => void;
  addJobListing: (job: Omit<JobListing, 'id' | 'collected_at' | 'discovered_at'>) => Promise<void>;
  updateJobListing: (id: string, updates: Partial<JobListing>) => Promise<void>;
  deleteJobListing: (id: string) => Promise<void>;
  
  setFilters: (filters: Partial<JobScanState['filters']>) => void;
  clearFilters: () => void;
  
  startScan: (configIds?: string[]) => Promise<void>;
  stopScan: () => void;
  
  // 从后端加载数据
  loadFromBackend: () => Promise<void>;
  
  // 获取筛选后的职位
  getFilteredJobs: () => JobListing[];
}

export const useJobScanStore = create<JobScanState>((set, get) => ({
  scanConfigs: [],
  jobListings: [],
  isScanning: false,
  scanProgress: 0,
  scanError: null,
  filters: {},
  
  setScanConfigs: (configs) => set({ scanConfigs: configs }),
  
  addScanConfig: async (config) => {
    try {
      const result = await window.electronAPI.saveScanConfig(config);
      const newConfig: ScanConfig = {
        ...config,
        id: (result as any).id || uuidv4(),
        created_at: new Date().toISOString(),
      };
      set((state) => ({
        scanConfigs: [newConfig, ...state.scanConfigs],
      }));
    } catch (error) {
      console.error('Failed to save scan config:', error);
      throw error;
    }
  },
  
  updateScanConfig: async (id, updates) => {
    try {
      await window.electronAPI.updateScanConfig(id, updates);
      set((state) => ({
        scanConfigs: state.scanConfigs.map((config) =>
          config.id === id ? { ...config, ...updates } : config
        ),
      }));
    } catch (error) {
      console.error('Failed to update scan config:', error);
      throw error;
    }
  },
  
  deleteScanConfig: async (id) => {
    try {
      await window.electronAPI.deleteScanConfig(id);
      set((state) => ({
        scanConfigs: state.scanConfigs.filter((config) => config.id !== id),
      }));
    } catch (error) {
      console.error('Failed to delete scan config:', error);
      throw error;
    }
  },
  
  setJobListings: (jobs) => set({ jobListings: jobs }),
  
  addJobListing: async (job) => {
    try {
      await window.electronAPI.saveScannedJobs([job]);
      const newJob: JobListing = {
        ...job,
        id: uuidv4(),
        collected_at: new Date().toISOString(),
        discovered_at: new Date().toISOString(),
      };
      set((state) => ({
        jobListings: [newJob, ...state.jobListings],
      }));
    } catch (error) {
      console.error('Failed to save job listing:', error);
      throw error;
    }
  },
  
  updateJobListing: async (id, updates) => {
    try {
      await window.electronAPI.updateScannedJob(id, updates);
      set((state) => ({
        jobListings: state.jobListings.map((job) =>
          job.id === id ? { ...job, ...updates } : job
        ),
      }));
    } catch (error) {
      console.error('Failed to update job listing:', error);
      throw error;
    }
  },
  
  deleteJobListing: async (id) => {
    try {
      await window.electronAPI.deleteScannedJob(id);
      set((state) => ({
        jobListings: state.jobListings.filter((job) => job.id !== id),
      }));
    } catch (error) {
      console.error('Failed to delete job listing:', error);
      throw error;
    }
  },
  
  setFilters: (filters) => {
    set((state) => ({
      filters: { ...state.filters, ...filters },
    }));
  },
  
  clearFilters: () => set({ filters: {} }),
  
  startScan: async (configIds) => {
    set({ isScanning: true, scanProgress: 0, scanError: null });
    
    try {
      const configs = configIds
        ? get().scanConfigs.filter((c) => configIds.includes(c.id))
        : get().scanConfigs.filter((c) => c.is_active);
      
      const totalConfigs = configs.length;
      let completed = 0;
      
      for (const config of configs) {
        try {
          // 调用真实搜索接口获取最新招聘信息
          const keyword = config.keywords && config.keywords.length > 0
            ? config.keywords.join(' ')
            : '招聘';
          const results = (await window.electronAPI.searchJobs(keyword)) as any[];

          // 将搜索结果映射为 JobListing 并保存
          if (Array.isArray(results) && results.length > 0) {
            const scannedJobs: JobListing[] = results.map((r: any) => ({
              id: String(r.id ?? uuidv4()),
              title: String(r.title ?? r.name ?? '未命名职位'),
              company: String(r.company ?? r.company_name ?? '未知公司'),
              location_city: r.location_city ?? r.city ?? r.location ?? undefined,
              salary: r.salary ?? undefined,
              tags: Array.isArray(r.tags) ? r.tags : [],
              source: String(r.source ?? config.portal_name),
              source_url: r.url ?? r.source_url ?? config.url_pattern,
              description: r.description ?? r.snippet ?? undefined,
              requirements: r.requirements ?? undefined,
              collected_at: new Date().toISOString(),
              status: 'discovered',
              discovered_at: new Date().toISOString(),
            }));

            // 持久化到后端
            try {
              await window.electronAPI.saveScannedJobs(scannedJobs);
            } catch (saveErr) {
              console.error('Failed to persist scanned jobs:', saveErr);
            }

            set((state) => ({
              jobListings: [...scannedJobs, ...state.jobListings],
            }));
          }

          // 更新配置的最后扫描时间
          get().updateScanConfig(config.id, {
            last_scanned_at: new Date().toISOString(),
          });

          completed++;
          set({ scanProgress: (completed / totalConfigs) * 100 });
        } catch (error) {
          // 检查是否为未配置真实搜索源错误
          if ((error as any).code === 'NO_REAL_SEARCH_SOURCE') {
            set({
              isScanning: false,
              scanError: '未配置真实搜索源（Firecrawl/Bing/SerpApi），无法获取最新招聘信息。请先在设置中配置搜索源。',
            });
            return;
          }
          console.error(`Failed to scan ${config.portal_name}:`, error);
        }
      }
      
      set({ isScanning: false, scanProgress: 100 });
    } catch (error) {
      set({
        isScanning: false,
        scanError: error instanceof Error ? error.message : '扫描失败',
      });
    }
  },
  
  stopScan: () => {
    set({ isScanning: false, scanProgress: 0 });
  },
  
  loadFromBackend: async () => {
    try {
      const configs = await window.electronAPI.getScanConfigs();
      const jobs = await window.electronAPI.getScannedJobs();
      set({
        scanConfigs: (configs as ScanConfig[]) || [],
        jobListings: (jobs as JobListing[]) || [],
      });
    } catch (error) {
      console.error('Failed to load scan data:', error);
      throw error;
    }
  },
  
  getFilteredJobs: () => {
    const { jobListings, filters } = get();
    
    return jobListings.filter((job) => {
      if (filters.status && job.status !== filters.status) return false;
      if (filters.company && !job.company.includes(filters.company)) return false;
      if (filters.location && !job.location_city?.includes(filters.location)) return false;
      if (filters.minScore !== undefined && (!job.score_numeric || job.score_numeric < filters.minScore)) return false;
      return true;
    });
  },
}));