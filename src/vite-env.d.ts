/// <reference types="vite/client" />

import type { Company, CompanyFilters } from './types/company';
import type { UserProfile } from './types/user';
import type { AssessmentResult } from './types/assessment';
import type { DataSource } from './types/crawler';

interface ElectronAPI {
  // Assessment
  saveAssessment: (data: unknown) => Promise<{ id: string }>;
  getAssessments: () => Promise<AssessmentResult[]>;
  getAssessment: (id: string) => Promise<AssessmentResult | null>;
  deleteAssessment: (id: string) => Promise<void>;

  // Company
  saveCompany: (data: Partial<Company>) => Promise<Company>;
  getCompanies: (filters?: CompanyFilters) => Promise<Company[]>;
  getCompany: (id: string) => Promise<Company | null>;
  deleteCompany: (id: string) => Promise<void>;
  autoEvaluateCompany: (companyId: string) => Promise<{ success: boolean; scores: Record<string, number>; reasons: string[] }>;
  aiAnalyzeCompany: (companyName: string) => Promise<{ success: boolean; data: unknown }>;
  // 岗位-公司自动匹配
  resolveCompanyByJob: (job: { company?: string; id?: string; url?: string; source_url?: string }) => Promise<{ companyId: string | null; isNew: boolean; matchConfidence: number; suggestedName: string }>;
  aiAnalyzeAndPreviewCompany: (name: string, sourceUrl?: string) => Promise<{ success: boolean; analysis: Record<string, unknown>; workflowLog: Array<{ step: string; detail: string; timestamp: string }>; sourceUrl: string }>;
  linkToJob: (jobId: string, companyId: string) => Promise<{ success: boolean }>;
  getCompanyJobs: (companyId: string) => Promise<unknown[]>;

  // Crawler / Data sources
  importData: (format: string, data: unknown) => Promise<{ success: boolean; count: number }>;
  getDataSources: () => Promise<DataSource[]>;
  saveDataSource: (config: DataSource) => Promise<void>;
  deleteDataSource: (sourceId: string) => Promise<void>;
  searchJobs: (query: string, options?: { allowAiFallback?: boolean }) => Promise<unknown[]>;
  saveJobs: (jobs: unknown[]) => Promise<{ success: boolean; count: number }>;
  getJobListings: () => Promise<unknown[]>;
  openJobBrowser: (url: string) => Promise<{ success: boolean }>;
  extractJobsFromPage: () => Promise<{ success: boolean; jobs: unknown[]; count: number; source?: string }>;
  closeJobBrowser: () => Promise<{ success: boolean }>;

  // Settings
  getSettings: () => Promise<unknown>;
  saveSettings: (settings: unknown) => Promise<void>;
  exportSettings: () => Promise<{ success: boolean; path?: string }>;
  importSettings: () => Promise<{ success: boolean }>;

  // Backup
  exportData: () => Promise<{ success: boolean; path?: string }>;
  importDataBackup: (data: unknown) => Promise<{ success: boolean; count: number }>;

  // AI
  chatWithAI: (messages: Array<{ role: string; content: string }>) => Promise<string>;
  getAIProviders: () => Promise<Array<{ id: string; name: string; model: string; baseUrl: string }>>;
  getAIModels: () => Promise<string[]>;
  verifyAIProvider: (provider: unknown) => Promise<{ success: boolean; content: string }>;
  saveAIProviders: (providers: unknown[], activeProviderId: string) => Promise<void>;
  getActiveAIProvider: () => Promise<unknown>;

  // AI Automation
  parseResume: (resumeText: string) => Promise<unknown>;
  suggestSearchQueries: (profile: unknown) => Promise<string[]>;
  generateResume: (params: { resumeText: string; jobTitle: string; company: string; jobDescription: string; keywords: string[] }) => Promise<string>;
  generateSTARStories: (params: { resumeText: string; profile: unknown; jobTitle: string; company: string; count?: number }) => Promise<unknown[]>;
  generateInterviewQuestions: (params: { jobTitle: string; company: string; jobDescription: string; count?: number }) => Promise<unknown[]>;
  analyzeCompany: (companyName: string, jobDescription?: string) => Promise<unknown>;

  // Firecrawl
  firecrawlSaveConfig: (config: { apiKey: string; endpoint?: string }) => Promise<{ success: boolean; error?: string }>;
  firecrawlGetConfig: () => Promise<{ apiKey: string; endpoint: string; enabled: boolean }>;
  firecrawlGetCredits: () => Promise<{ success: boolean; credits?: { remaining: number | string; total: number | string; used: number | string }; error?: string }>;
  firecrawlSearch: (query: string, options?: { limit?: number }) => Promise<{ success: boolean; results: unknown[]; count: number; error?: string }>;
  firecrawlScrape: (url: string) => Promise<{ success: boolean; markdown?: string; title?: string; url?: string; error?: string }>;

  // User
  getProfile: () => Promise<UserProfile | null>;
  saveProfile: (profile: UserProfile) => Promise<void>;
  getResume: () => Promise<unknown>;
  saveResume: (resume: unknown) => Promise<void>;
  extractPdfText: (filePath: string) => Promise<{ success: boolean; text: string; pageCount: number }>;
  extractPdfFromBuffer: (buffer: ArrayBuffer) => Promise<{ success: boolean; text: string; pageCount: number }>;
  deleteResume: (resumeId: string) => Promise<{ success: boolean }>;
  getAllResumes: () => Promise<unknown[]>;

  // Evaluation
  saveEvaluation: (data: unknown) => Promise<{ id: string }>;
  getEvaluations: (filters?: unknown) => Promise<unknown[]>;
  getEvaluation: (id: string) => Promise<unknown | null>;
  deleteEvaluation: (id: string) => Promise<void>;
  saveEvaluationWeights: (userId: string, weights: unknown) => Promise<{ success: boolean }>;
  getEvaluationWeights: (userId: string) => Promise<unknown | null>;

  // Tracker
  saveTracker: (data: unknown) => Promise<{ id: string }>;
  getTrackers: (filters?: unknown) => Promise<unknown[]>;
  getTracker: (id: string) => Promise<unknown | null>;
  updateTrackerStatus: (id: string, status: string, notes?: string) => Promise<{ success: boolean }>;
  updateTracker: (id: string, updates: unknown) => Promise<{ success: boolean }>;
  deleteTracker: (id: string) => Promise<void>;
  getTrackerStats: () => Promise<unknown>;
  exportTrackerCSV: () => Promise<string>;

  // Interview
  saveInterviewStory: (data: unknown) => Promise<{ id: string }>;
  getInterviewStories: (filters?: unknown) => Promise<unknown[]>;
  getInterviewStory: (id: string) => Promise<unknown | null>;
  updateInterviewStory: (id: string, updates: unknown) => Promise<{ success: boolean }>;
  deleteInterviewStory: (id: string) => Promise<void>;
  incrementStoryUsage: (id: string) => Promise<{ success: boolean }>;
  saveInterviewQuestion: (data: unknown) => Promise<{ id: string }>;
  getInterviewQuestions: (filters?: unknown) => Promise<unknown[]>;
  getInterviewQuestion: (id: string) => Promise<unknown | null>;
  updateInterviewQuestion: (id: string, updates: unknown) => Promise<{ success: boolean }>;
  deleteInterviewQuestion: (id: string) => Promise<void>;
  linkStoryToQuestion: (storyId: string, questionId: string) => Promise<{ success: boolean }>;
  unlinkStoryFromQuestion: (questionId: string) => Promise<{ success: boolean }>;
  getInterviewCompetencies: () => Promise<string[]>;
  getInterviewAllTags: () => Promise<string[]>;
  getMostUsedStories: (limit?: number) => Promise<unknown[]>;

  // Resume
  saveResumeTemplate: (data: unknown) => Promise<{ id: string }>;
  getResumeTemplates: () => Promise<unknown[]>;
  getResumeTemplate: (id: string) => Promise<unknown | null>;
  updateResumeTemplate: (id: string, updates: unknown) => Promise<{ success: boolean }>;
  deleteResumeTemplate: (id: string) => Promise<void>;
  saveGeneratedResume: (data: unknown) => Promise<{ id: string }>;
  getGeneratedResumes: (filters?: unknown) => Promise<unknown[]>;
  getGeneratedResume: (id: string) => Promise<unknown | null>;
  updateGeneratedResume: (id: string, updates: unknown) => Promise<{ success: boolean }>;
  deleteGeneratedResume: (id: string) => Promise<void>;
  getDefaultResumeTemplate: () => Promise<unknown | null>;
  getResumeTemplateList: () => Promise<unknown[]>;

  // Scan
  saveScanConfig: (data: unknown) => Promise<{ id: string }>;
  getScanConfigs: () => Promise<unknown[]>;
  getScanConfig: (id: string) => Promise<unknown | null>;
  updateScanConfig: (id: string, updates: unknown) => Promise<{ success: boolean }>;
  deleteScanConfig: (id: string) => Promise<void>;
  saveScannedJobs: (jobs: unknown[]) => Promise<{ success: boolean; count: number }>;
  getScannedJobs: (filters?: unknown) => Promise<unknown[]>;
  getScannedJob: (id: string) => Promise<unknown | null>;
  updateScannedJob: (id: string, updates: unknown) => Promise<{ success: boolean }>;
  deleteScannedJob: (id: string) => Promise<void>;
  getJobStats: () => Promise<unknown>;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

export {};
