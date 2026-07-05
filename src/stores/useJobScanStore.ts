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
      const result = await window.electronAPI.saveScannedJobs([job]);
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
          // 这里应该调用实际的扫描逻辑
          // 为了演示，模拟扫描延迟
          await new Promise((resolve) => setTimeout(resolve, 1000));
          
          // 模拟添加扫描结果
          const mockJobs: JobListing[] = [
            {
              id: uuidv4(),
              title: `示例职位 - ${config.portal_name}`,
              company: '示例公司',
              location_city: '北京',
              salary: '15-25K',
              tags: ['技术', '开发'],
              source: config.portal_name,
              source_url: config.url_pattern,
              description: '这是一个示例职位描述',
              requirements: '本科及以上学历',
              collected_at: new Date().toISOString(),
              status: 'discovered',
              discovered_at: new Date().toISOString(),
            },
          ];
          
          set((state) => ({
            jobListings: [...mockJobs, ...state.jobListings],
          }));
          
          // 更新配置的最后扫描时间
          get().updateScanConfig(config.id, {
            last_scanned_at: new Date().toISOString(),
          });
          
          completed++;
          set({ scanProgress: (completed / totalConfigs) * 100 });
        } catch (error) {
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
      if (filters.minScore && (!job.score_numeric || job.score_numeric < filters.minScore)) return false;
      return true;
    });
  },
}));