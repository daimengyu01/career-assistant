export interface Company {
  id: string;
  name: string;
  industry: string;
  scale: 'startup' | 'medium' | 'large';
  fundingStage?: string;
  location: {
    city: string;
    district?: string;
  };
  stabilityScore: number;
  promotionClarity: number;
  tags: string[];
  description?: string;
  source: string;        // 'manual' | 'ai_analysis' | 'autopilot' | 'firecrawl'
  createdAt: string;
  url?: string;           // 公司官网或来源 URL
  aiAnalysis?: {          // AI 分析详情
    strengths: string[];
    weaknesses: string[];
    culture_fit: number;
    growth_potential: number;
    recommendations: string[];
    size?: string;
    analyzedAt?: string;
  };
}

export interface CompanyFilters {
  industry?: string;
  city?: string;
  minStabilityScore?: number;
}
