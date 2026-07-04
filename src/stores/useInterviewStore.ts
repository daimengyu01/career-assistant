import { create } from 'zustand';
import { v4 as uuidv4 } from 'uuid';
import { InterviewStory, InterviewQuestion } from '../services/ai/AIServiceAdapter';

interface InterviewState {
  // 面试故事
  stories: InterviewStory[];
  currentStory: InterviewStory | null;
  
  // 面试问题
  questions: InterviewQuestion[];
  currentQuestion: InterviewQuestion | null;
  
  // 筛选条件
  storyFilters: {
    competency?: string;
    tags?: string[];
  };
  
  questionFilters: {
    job_listing_id?: string;
    question_type?: string;
  };
  
  // Actions - 故事
  setStories: (stories: InterviewStory[]) => void;
  addStory: (story: Omit<InterviewStory, 'id' | 'created_at'>) => void;
  updateStory: (id: string, updates: Partial<InterviewStory>) => void;
  deleteStory: (id: string) => void;
  setCurrentStory: (story: InterviewStory | null) => void;
  
  // Actions - 问题
  setQuestions: (questions: InterviewQuestion[]) => void;
  addQuestion: (question: Omit<InterviewQuestion, 'id' | 'created_at'>) => void;
  updateQuestion: (id: string, updates: Partial<InterviewQuestion>) => void;
  deleteQuestion: (id: string) => void;
  setCurrentQuestion: (question: InterviewQuestion | null) => void;
  
  // 筛选
  setStoryFilters: (filters: Partial<InterviewState['storyFilters']>) => void;
  clearStoryFilters: () => void;
  getFilteredStories: () => InterviewStory[];
  
  setQuestionFilters: (filters: Partial<InterviewState['questionFilters']>) => void;
  clearQuestionFilters: () => void;
  getFilteredQuestions: () => InterviewQuestion[];
  
  // 故事-问题关联
  linkStoryToQuestion: (storyId: string, questionId: string) => void;
  unlinkStoryFromQuestion: (questionId: string) => void;
  
  // 使用统计
  incrementStoryUsage: (storyId: string) => void;
  getMostUsedStories: (limit?: number) => InterviewStory[];
  
  // 从后端加载
  loadFromBackend: () => Promise<void>;
  
  // 获取所有能力维度
  getCompetencies: () => string[];
  
  // 获取所有标签
  getAllTags: () => string[];
}

export const useInterviewStore = create<InterviewState>((set, get) => ({
  stories: [],
  currentStory: null,
  questions: [],
  currentQuestion: null,
  storyFilters: {},
  questionFilters: {},
  
  setStories: (stories) => set({ stories }),
  
  addStory: (story) => {
    const newStory: InterviewStory = {
      ...story,
      id: uuidv4(),
      created_at: new Date().toISOString(),
    };
    set((state) => ({
      stories: [newStory, ...state.stories],
    }));
  },
  
  updateStory: (id, updates) => {
    set((state) => ({
      stories: state.stories.map((s) =>
        s.id === id ? { ...s, ...updates } : s
      ),
      currentStory:
        state.currentStory?.id === id
          ? { ...state.currentStory, ...updates }
          : state.currentStory,
    }));
  },
  
  deleteStory: (id) => {
    set((state) => ({
      stories: state.stories.filter((s) => s.id !== id),
      currentStory:
        state.currentStory?.id === id ? null : state.currentStory,
    }));
  },
  
  setCurrentStory: (story) => set({ currentStory: story }),
  
  setQuestions: (questions) => set({ questions }),
  
  addQuestion: (question) => {
    const newQuestion: InterviewQuestion = {
      ...question,
      id: uuidv4(),
      created_at: new Date().toISOString(),
    };
    set((state) => ({
      questions: [newQuestion, ...state.questions],
    }));
  },
  
  updateQuestion: (id, updates) => {
    set((state) => ({
      questions: state.questions.map((q) =>
        q.id === id ? { ...q, ...updates } : q
      ),
      currentQuestion:
        state.currentQuestion?.id === id
          ? { ...state.currentQuestion, ...updates }
          : state.currentQuestion,
    }));
  },
  
  deleteQuestion: (id) => {
    set((state) => ({
      questions: state.questions.filter((q) => q.id !== id),
      currentQuestion:
        state.currentQuestion?.id === id ? null : state.currentQuestion,
    }));
  },
  
  setCurrentQuestion: (question) => set({ currentQuestion: question }),
  
  setStoryFilters: (filters) => {
    set((state) => ({
      storyFilters: { ...state.storyFilters, ...filters },
    }));
  },
  
  clearStoryFilters: () => set({ storyFilters: {} }),
  
  getFilteredStories: () => {
    const { stories, storyFilters } = get();
    
    return stories.filter((story) => {
      if (storyFilters.competency && story.competency !== storyFilters.competency) {
        return false;
      }
      if (storyFilters.tags && storyFilters.tags.length > 0) {
        const storyTags = story.tags || [];
        if (!storyFilters.tags.some((tag) => storyTags.includes(tag))) {
          return false;
        }
      }
      return true;
    });
  },
  
  setQuestionFilters: (filters) => {
    set((state) => ({
      questionFilters: { ...state.questionFilters, ...filters },
    }));
  },
  
  clearQuestionFilters: () => set({ questionFilters: {} }),
  
  getFilteredQuestions: () => {
    const { questions, questionFilters } = get();
    
    return questions.filter((question) => {
      if (questionFilters.job_listing_id && question.job_listing_id !== questionFilters.job_listing_id) {
        return false;
      }
      if (questionFilters.question_type && question.question_type !== questionFilters.question_type) {
        return false;
      }
      return true;
    });
  },
  
  linkStoryToQuestion: (storyId, questionId) => {
    set((state) => ({
      questions: state.questions.map((q) =>
        q.id === questionId ? { ...q, suggested_story_id: storyId } : q
      ),
    }));
  },
  
  unlinkStoryFromQuestion: (questionId) => {
    set((state) => ({
      questions: state.questions.map((q) =>
        q.id === questionId ? { ...q, suggested_story_id: undefined } : q
      ),
    }));
  },
  
  incrementStoryUsage: (storyId) => {
    set((state) => ({
      stories: state.stories.map((s) =>
        s.id === storyId
          ? {
              ...s,
              use_count: (s.use_count || 0) + 1,
              last_used_at: new Date().toISOString(),
            }
          : s
      ),
    }));
  },
  
  getMostUsedStories: (limit = 5) => {
    const { stories } = get();
    return [...stories]
      .sort((a, b) => (b.use_count || 0) - (a.use_count || 0))
      .slice(0, limit);
  },
  
  loadFromBackend: async () => {
    try {
      // 这里应该从后端加载数据
      // 为了演示，使用模拟数据
      const mockStories: InterviewStory[] = [
        {
          id: '1',
          title: '解决生产环境性能问题',
          competency: 'problem-solving',
          situation: '线上系统出现严重性能问题，用户响应时间超过5秒',
          task: '需要在2小时内定位并修复问题',
          action: '通过监控工具定位到数据库查询瓶颈，优化了关键SQL语句',
          result: '响应时间从5秒降低到200毫秒，用户满意度提升',
          reflection: '学到了性能优化的重要性，以及如何快速定位问题',
          tags: ['性能优化', '数据库', '紧急处理'],
          use_count: 3,
          last_used_at: new Date().toISOString(),
          created_at: new Date().toISOString(),
        },
        {
          id: '2',
          title: '带领团队完成紧急项目',
          competency: 'leadership',
          situation: '公司接到一个重要客户的紧急项目，需要在2周内完成',
          task: '作为技术负责人，带领5人团队完成项目',
          action: '制定详细计划，合理分配任务，每日站会跟进进度',
          result: '按时交付项目，客户满意度95%',
          reflection: '学到了如何在压力下管理团队和项目',
          tags: ['团队管理', '项目交付', '客户沟通'],
          use_count: 2,
          created_at: new Date().toISOString(),
        },
      ];
      
      const mockQuestions: InterviewQuestion[] = [
        {
          id: '1',
          job_listing_id: 'job-1',
          question_text: '请描述一次你解决复杂技术问题的经历',
          question_type: 'behavioral',
          suggested_story_id: '1',
          created_at: new Date().toISOString(),
        },
        {
          id: '2',
          job_listing_id: 'job-1',
          question_text: '你如何带领团队完成紧急项目？',
          question_type: 'behavioral',
          suggested_story_id: '2',
          created_at: new Date().toISOString(),
        },
      ];
      
      set({ stories: mockStories, questions: mockQuestions });
    } catch (error) {
      console.error('Failed to load interview data:', error);
    }
  },
  
  getCompetencies: () => {
    const { stories } = get();
    const competencies = new Set(stories.map((s) => s.competency));
    return Array.from(competencies);
  },
  
  getAllTags: () => {
    const { stories } = get();
    const tags = new Set<string>();
    stories.forEach((s) => {
      (s.tags || []).forEach((tag) => tags.add(tag));
    });
    return Array.from(tags);
  },
}));