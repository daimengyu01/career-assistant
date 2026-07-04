import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';
import { ResumeTemplate, GeneratedResume } from '../services/ai/AIServiceAdapter';

interface ResumeState {
  // 简历模板
  templates: ResumeTemplate[];
  currentTemplate: ResumeTemplate | null;
  
  // 生成的简历
  generatedResumes: GeneratedResume[];
  currentResume: GeneratedResume | null;
  
  // 基础简历内容
  baseResume: string;
  
  // 生成状态
  isGenerating: boolean;
  generationProgress: number;
  generationError: string | null;
  
  // Actions - 模板
  setTemplates: (templates: ResumeTemplate[]) => void;
  addTemplate: (template: Omit<ResumeTemplate, 'id' | 'created_at'>) => void;
  updateTemplate: (id: string, updates: Partial<ResumeTemplate>) => void;
  deleteTemplate: (id: string) => void;
  setCurrentTemplate: (template: ResumeTemplate | null) => void;
  
  // Actions - 生成的简历
  setGeneratedResumes: (resumes: GeneratedResume[]) => void;
  addGeneratedResume: (resume: Omit<GeneratedResume, 'id' | 'created_at'>) => void;
  updateGeneratedResume: (id: string, updates: Partial<GeneratedResume>) => void;
  deleteGeneratedResume: (id: string) => void;
  setCurrentResume: (resume: GeneratedResume | null) => void;
  
  // 基础简历
  setBaseResume: (content: string) => void;
  
  // 生成简历
  generateResume: (
    jobListingId: string,
    jobDescription: string,
    keywords: string[],
    templateId?: string
  ) => Promise<GeneratedResume>;
  
  // 预览简历
  previewResume: (resumeId: string) => Promise<string>;
  
  // 导出简历
  exportResume: (resumeId: string, format: 'pdf' | 'html' | 'docx') => Promise<string>;
  
  // 从后端加载
  loadFromBackend: () => Promise<void>;
  
  // 获取默认模板
  getDefaultTemplate: () => ResumeTemplate | null;
  
  // 获取模板列表
  getTemplateList: () => { id: string; name: string; description?: string }[];
}

export const useResumeStore = create<ResumeState>((set, get) => ({
  templates: [],
  currentTemplate: null,
  generatedResumes: [],
  currentResume: null,
  baseResume: '',
  isGenerating: false,
  generationProgress: 0,
  generationError: null,
  
  setTemplates: (templates) => set({ templates }),
  
  addTemplate: (template) => {
    const newTemplate: ResumeTemplate = {
      ...template,
      id: uuidv4(),
      created_at: new Date().toISOString(),
    };
    set((state) => ({
      templates: [...state.templates, newTemplate],
    }));
  },
  
  updateTemplate: (id, updates) => {
    set((state) => ({
      templates: state.templates.map((t) =>
        t.id === id ? { ...t, ...updates } : t
      ),
      currentTemplate:
        state.currentTemplate?.id === id
          ? { ...state.currentTemplate, ...updates }
          : state.currentTemplate,
    }));
  },
  
  deleteTemplate: (id) => {
    set((state) => ({
      templates: state.templates.filter((t) => t.id !== id),
      currentTemplate:
        state.currentTemplate?.id === id ? null : state.currentTemplate,
    }));
  },
  
  setCurrentTemplate: (template) => set({ currentTemplate: template }),
  
  setGeneratedResumes: (resumes) => set({ generatedResumes: resumes }),
  
  addGeneratedResume: (resume) => {
    const newResume: GeneratedResume = {
      ...resume,
      id: uuidv4(),
      created_at: new Date().toISOString(),
    };
    set((state) => ({
      generatedResumes: [newResume, ...state.generatedResumes],
    }));
  },
  
  updateGeneratedResume: (id, updates) => {
    set((state) => ({
      generatedResumes: state.generatedResumes.map((r) =>
        r.id === id ? { ...r, ...updates } : r
      ),
      currentResume:
        state.currentResume?.id === id
          ? { ...state.currentResume, ...updates }
          : state.currentResume,
    }));
  },
  
  deleteGeneratedResume: (id) => {
    set((state) => ({
      generatedResumes: state.generatedResumes.filter((r) => r.id !== id),
      currentResume:
        state.currentResume?.id === id ? null : state.currentResume,
    }));
  },
  
  setCurrentResume: (resume) => set({ currentResume: resume }),
  
  setBaseResume: (content) => set({ baseResume: content }),
  
  generateResume: async (jobListingId, jobDescription, keywords, templateId) => {
    set({ isGenerating: true, generationProgress: 0, generationError: null });
    
    try {
      const template = templateId
        ? get().templates.find((t) => t.id === templateId)
        : get().getDefaultTemplate();
      
      if (!template) {
        throw new Error('未找到简历模板');
      }
      
      set({ generationProgress: 20 });
      
      // 模拟关键词注入
      const keywordsInjected = keywords;
      
      set({ generationProgress: 50 });
      
      // 模拟简历生成
      const baseResume = get().baseResume;
      const resumeContent = `
        <html>
          <head>
            <style>${template.css_styles || ''}</style>
          </head>
          <body>
            ${template.html_template
              .replace('{{content}}', baseResume)
              .replace('{{keywords}}', keywords.join(', '))
              .replace('{{job_description}}', jobDescription)}
          </body>
        </html>
      `;
      
      set({ generationProgress: 80 });
      
      const newResume: GeneratedResume = {
        id: uuidv4(),
        user_id: 'current-user', // 应该从用户store获取
        job_listing_id: jobListingId,
        template_id: template.id,
        resume_content: resumeContent,
        keywords_injected: keywordsInjected,
        created_at: new Date().toISOString(),
      };
      
      set((state) => ({
        generatedResumes: [newResume, ...state.generatedResumes],
        currentResume: newResume,
        isGenerating: false,
        generationProgress: 100,
      }));
      
      return newResume;
    } catch (error) {
      set({
        isGenerating: false,
        generationError: error instanceof Error ? error.message : '生成失败',
      });
      throw error;
    }
  },
  
  previewResume: async (resumeId) => {
    const resume = get().generatedResumes.find((r) => r.id === resumeId);
    if (!resume) {
      throw new Error('未找到简历');
    }
    return resume.resume_content;
  },
  
  exportResume: async (resumeId, format) => {
    const resume = get().generatedResumes.find((r) => r.id === resumeId);
    if (!resume) {
      throw new Error('未找到简历');
    }
    
    // 这里应该调用实际的导出逻辑
    // 为了演示，返回模拟路径
    return `/path/to/resume.${format}`;
  },
  
  loadFromBackend: async () => {
    try {
      // 这里应该从后端加载数据
      // 为了演示，使用模拟数据
      const mockTemplates: ResumeTemplate[] = [
        {
          id: '1',
          name: '经典模板',
          description: '简洁专业的经典简历模板',
          html_template: `
            <div class="resume">
              <h1>{{name}}</h1>
              <div class="content">{{content}}</div>
              <div class="keywords">关键词: {{keywords}}</div>
            </div>
          `,
          css_styles: `
            .resume { font-family: Arial, sans-serif; }
            h1 { color: #333; }
            .content { margin: 20px 0; }
            .keywords { color: #666; font-size: 12px; }
          `,
          is_default: true,
          created_at: new Date().toISOString(),
        },
        {
          id: '2',
          name: '现代模板',
          description: '时尚现代的简历模板',
          html_template: `
            <div class="resume modern">
              <header>{{name}}</header>
              <main>{{content}}</main>
              <footer>关键词: {{keywords}}</footer>
            </div>
          `,
          css_styles: `
            .resume.modern { background: #f5f5f5; }
            header { background: #007bff; color: white; padding: 20px; }
            main { padding: 20px; }
            footer { background: #333; color: white; padding: 10px; }
          `,
          is_default: false,
          created_at: new Date().toISOString(),
        },
      ];
      
      set({ templates: mockTemplates });
    } catch (error) {
      console.error('Failed to load resume templates:', error);
    }
  },
  
  getDefaultTemplate: () => {
    const { templates } = get();
    return templates.find((t) => t.is_default) || templates[0] || null;
  },
  
  getTemplateList: () => {
    const { templates } = get();
    return templates.map((t) => ({
      id: t.id,
      name: t.name,
      description: t.description,
    }));
  },
}));