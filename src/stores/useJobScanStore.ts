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
  addScanConfig: (config: Omit<ScanConfig, 'id' | 'created_at'>) => void;
  updateScanConfig: (id: string, updates: Partial<ScanConfig>) => void;
  deleteScanConfig: (id: string) => void;
  
  setJobListings: (jobs: JobListing[]) => void;
  addJobListing: (job: Omit<JobListing, 'id' | 'collected_at' | 'discovered_at'>) => void;
  updateJobListing: (id: string, updates: Partial<JobListing>) => void;
  deleteJobListing: (id: string) => void;
  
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
  
  addScanConfig: (config) => {
    const newConfig: ScanConfig = {
      ...config,
      id: uuidv4(),
      created_at: new Date().toISOString(),
    };
    set((state) => ({
      scanConfigs: [...state.scanConfigs, newConfig],
    }));
  },
  
  updateScanConfig: (id, updates) => {
    set((state) => ({
      scanConfigs: state.scanConfigs.map((config) =>
        config.id === id ? { ...config, ...updates } : config
      ),
    }));
  },
  
  deleteScanConfig: (id) => {
    set((state) => ({
      scanConfigs: state.scanConfigs.filter((config) => config.id !== id),
    }));
  },
  
  setJobListings: (jobs) => set({ jobListings: jobs }),
  
  addJobListing: (job) => {
    const newJob: JobListing = {
      ...job,
      id: uuidv4(),
      collected_at: new Date().toISOString(),
      discovered_at: new Date().toISOString(),
    };
    set((state) => ({
      jobListings: [newJob, ...state.jobListings],
    }));
  },
  
  updateJobListing: (id, updates) => {
    set((state) => ({
      jobListings: state.jobListings.map((job) =>
        job.id === id ? { ...job, ...updates } : job
      ),
    }));
  },
  
  deleteJobListing: (id) => {
    set((state) => ({
      jobListings: state.jobListings.filter((job) => job.id !== id),
    }));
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
      // 这里应该从后端加载数据
      // 为了演示，使用模拟数据
      const mockConfigs: ScanConfig[] = [
        {
          id: '1',
          portal_name: 'Greenhouse',
          portal_type: 'greenhouse',
          url_pattern: 'https://boards.greenhouse.io/company',
          keywords: ['工程师', '开发'],
          is_active: true,
          scan_interval_hours: 24,
          created_at: new Date().toISOString(),
        },
      ];
      
      set({ scanConfigs: mockConfigs });
    } catch (error) {
      console.error('Failed to load scan configs:', error);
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