export interface DataSource {
  id: string;
  name: string;
  type: 'bing' | 'serpapi' | 'custom' | 'firecrawl';
  config: {
    apiKey?: string;
    endpoint?: string;
    params?: Record<string, string>;
  };
  createdAt: string;
}

export interface ImportResult {
  success: boolean;
  count: number;
}
