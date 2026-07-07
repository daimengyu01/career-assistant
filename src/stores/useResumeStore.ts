import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';
import { ResumeTemplate, GeneratedResume } from '../services/ai/AIServiceAdapter';
import { useUserStore } from './useUserStore';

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
  addTemplate: (template: Omit<ResumeTemplate, 'id' | 'created_at'>) => Promise<void>;
  updateTemplate: (id: string, updates: Partial<ResumeTemplate>) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;
  setCurrentTemplate: (template: ResumeTemplate | null) => void;
  
  // Actions - 生成的简历
  setGeneratedResumes: (resumes: GeneratedResume[]) => void;
  addGeneratedResume: (resume: Omit<GeneratedResume, 'id' | 'created_at'>) => Promise<void>;
  updateGeneratedResume: (id: string, updates: Partial<GeneratedResume>) => Promise<void>;
  deleteGeneratedResume: (id: string) => Promise<void>;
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
  
  addTemplate: async (template) => {
    try {
      const result = await window.electronAPI.saveResumeTemplate(template);
      const newTemplate: ResumeTemplate = {
        ...template,
        id: (result as any).id || uuidv4(),
        created_at: new Date().toISOString(),
      };
      set((state) => ({
        templates: [...state.templates, newTemplate],
      }));
    } catch (error) {
      console.error('Failed to save template:', error);
      throw error;
    }
  },
  
  updateTemplate: async (id, updates) => {
    try {
      await window.electronAPI.updateResumeTemplate(id, updates);
      set((state) => ({
        templates: state.templates.map((t) =>
          t.id === id ? { ...t, ...updates } : t
        ),
        currentTemplate:
          state.currentTemplate?.id === id
            ? { ...state.currentTemplate, ...updates }
            : state.currentTemplate,
      }));
    } catch (error) {
      console.error('Failed to update template:', error);
      throw error;
    }
  },
  
  deleteTemplate: async (id) => {
    try {
      await window.electronAPI.deleteResumeTemplate(id);
      set((state) => ({
        templates: state.templates.filter((t) => t.id !== id),
        currentTemplate:
          state.currentTemplate?.id === id ? null : state.currentTemplate,
      }));
    } catch (error) {
      console.error('Failed to delete template:', error);
      throw error;
    }
  },
  
  setCurrentTemplate: (template) => set({ currentTemplate: template }),
  
  setGeneratedResumes: (resumes) => set({ generatedResumes: resumes }),
  
  addGeneratedResume: async (resume) => {
    try {
      const result = await window.electronAPI.saveGeneratedResume(resume);
      const newResume: GeneratedResume = {
        ...resume,
        id: (result as any).id || uuidv4(),
        created_at: new Date().toISOString(),
      };
      set((state) => ({
        generatedResumes: [newResume, ...state.generatedResumes],
      }));
    } catch (error) {
      console.error('Failed to save generated resume:', error);
      throw error;
    }
  },
  
  updateGeneratedResume: async (id, updates) => {
    try {
      await window.electronAPI.updateGeneratedResume(id, updates);
      set((state) => ({
        generatedResumes: state.generatedResumes.map((r) =>
          r.id === id ? { ...r, ...updates } : r
        ),
        currentResume:
          state.currentResume?.id === id
            ? { ...state.currentResume, ...updates }
            : state.currentResume,
      }));
    } catch (error) {
      console.error('Failed to update generated resume:', error);
      throw error;
    }
  },
  
  deleteGeneratedResume: async (id) => {
    try {
      await window.electronAPI.deleteGeneratedResume(id);
      set((state) => ({
        generatedResumes: state.generatedResumes.filter((r) => r.id !== id),
        currentResume:
          state.currentResume?.id === id ? null : state.currentResume,
      }));
    } catch (error) {
      console.error('Failed to delete generated resume:', error);
      throw error;
    }
  },
  
  setCurrentResume: (resume) => set({ currentResume: resume }),
  
  setBaseResume: (content) => set({ baseResume: content }),
  
  generateResume: async (jobListingId, jobDescription, keywords, templateId) => {
    set({ isGenerating: true, generationProgress: 0, generationError: null });
    
    try {
      const template = templateId
        ? get().templates.find((t) => t.id === templateId)
        : get().getDefaultTemplate();
      
      set({ generationProgress: 20 });
      
      // 调用后端 AI 生成优化简历内容
      const baseResume = get().baseResume;
      const profile = useUserStore.getState().profile;
      
      set({ generationProgress: 40 });
      
      let aiContent: string;
      try {
        aiContent = await window.electronAPI.generateResume({
          resumeText: baseResume,
          jobTitle: '',
          company: '',
          jobDescription: jobDescription || '',
          keywords: keywords || [],
        });
      } catch (aiErr) {
        // AI 调用失败时降级为原始简历内容
        console.warn('AI generateResume failed, falling back to base resume:', aiErr);
        aiContent = baseResume;
      }
      
      set({ generationProgress: 70 });
      
      // 将 AI 生成的内容套入模板（如有）
      let resumeContent: string;
      if (template) {
        const escapedContent = aiContent
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        // 转义所有用户可控的插值点，防止 XSS
        const escapedKeywords = (keywords || []).join(', ')
          .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        const escapedJobDesc = (jobDescription || '')
          .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        // 转义模板 CSS，移除可能含 <script> 或 expression() 的危险内容
        const safeCss = (template.css_styles || 'body{font-family:sans-serif;line-height:1.6;padding:40px;max-width:800px;margin:0 auto;}')
          .replace(/<\/?script[^>]*>/gi, '')
          .replace(/expression\s*\(/gi, 'expressionBlocked(');
        // 转义模板 HTML，移除 script 标签
        const safeTemplateHtml = (template.html_template || '<pre>{{content}}</pre>')
          .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
          .replace(/\son\w+\s*=\s*"[^"]*"/gi, '')
          .replace(/\son\w+\s*=\s*'[^']*'/gi, '');
        resumeContent = `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8">
    <style>${safeCss}</style>
  </head>
  <body>
    ${safeTemplateHtml
      .replace('{{content}}', `<pre style="white-space:pre-wrap;font-family:inherit;">${escapedContent}</pre>`)
      .replace('{{keywords}}', escapedKeywords)
      .replace('{{job_description}}', escapedJobDesc)}
  </body>
</html>`;
      } else {
        // 无模板时生成基础 HTML
        const escapedContent = aiContent
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        resumeContent = `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8">
    <style>body{font-family:sans-serif;line-height:1.6;padding:40px;max-width:800px;margin:0 auto;} pre{white-space:pre-wrap;font-family:inherit;}</style>
  </head>
  <body>
    <pre>${escapedContent}</pre>
  </body>
</html>`;
      }
      
      set({ generationProgress: 90 });
      
      const newResume: GeneratedResume = {
        id: uuidv4(),
        user_id: profile?.id || 'default',
        job_listing_id: jobListingId,
        template_id: template?.id || 'ai-generated',
        resume_content: resumeContent,
        keywords_injected: keywords || [],
        created_at: new Date().toISOString(),
      };

      // 持久化到后端
      try {
        await window.electronAPI.saveGeneratedResume(newResume);
      } catch (persistErr) {
        console.error('Failed to persist generated resume:', persistErr);
        // 持久化失败不阻止本地显示
      }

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
    
    // 生成下载内容
    let content = resume.resume_content;
    let mimeType: string;
    let fileExt: string;
    
    if (format === 'html') {
      mimeType = 'text/html';
      fileExt = 'html';
      // 确保内容是完整的 HTML
      if (!content.trim().startsWith('<')) {
        const escaped = content.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        content = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-family:sans-serif;line-height:1.6;padding:40px;max-width:800px;margin:0 auto;} pre{white-space:pre-wrap;}</style></head><body><pre>${escaped}</pre></body></html>`;
      }
    } else if (format === 'pdf' || format === 'docx') {
      // PDF/DOCX 需要后端转换器，目前降级为 HTML 下载
      mimeType = 'text/html';
      fileExt = 'html';
      if (!content.trim().startsWith('<')) {
        const escaped = content.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
        content = `<!DOCTYPE html><html><head><meta charset="utf-8"><style>body{font-family:sans-serif;line-height:1.6;padding:40px;max-width:800px;margin:0 auto;} pre{white-space:pre-wrap;}</style></head><body><pre>${escaped}</pre></body></html>`;
      }
    } else {
      mimeType = 'text/plain';
      fileExt = 'txt';
      // 去除 HTML 标签
      content = content.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    }
    
    // 使用浏览器下载机制
    const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resume-${Date.now()}.${fileExt}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    
    return url;
  },
  
  loadFromBackend: async () => {
    try {
      const templates = await window.electronAPI.getResumeTemplates();
      const resumes = await window.electronAPI.getGeneratedResumes();
      set({
        templates: (templates as ResumeTemplate[]) || [],
        generatedResumes: (resumes as GeneratedResume[]) || [],
      });
    } catch (error) {
      console.error('Failed to load resume data:', error);
      throw error;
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