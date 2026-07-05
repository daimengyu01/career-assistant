import { create } from 'zustand';
import type { Company, CompanyFilters } from '../types/company';

interface CompanyState {
  companies: Company[];
  filters: CompanyFilters;
  loading: boolean;
  setCompanies: (companies: Company[]) => void;
  loadFromBackend: () => Promise<void>;
  addCompany: (company: Company) => void;
  updateCompany: (id: string, updates: Partial<Company>) => Promise<void>;
  removeCompany: (id: string) => Promise<void>;
  setFilters: (filters: CompanyFilters) => void;
  clearFilters: () => void;
}

export const useCompanyStore = create<CompanyState>((set, get) => ({
  companies: [],
  filters: {},
  loading: false,
  setCompanies: (companies) => set({ companies }),
  loadFromBackend: async () => {
    set({ loading: true });
    try {
      const data = (await window.electronAPI?.getCompanies?.()) as Company[] | undefined;
      set({ companies: data || [], loading: false });
    } catch (error) {
      console.error('Failed to load companies:', error);
      set({ loading: false });
      throw error;
    }
  },
  addCompany: async (company) => {
    const prev = get().companies;
    set((state) => ({ companies: [company, ...state.companies] }));
    try {
      await window.electronAPI?.saveCompany?.(company);
    } catch (error) {
      // 回滚
      set({ companies: prev });
      console.error('Failed to persist company:', error);
      throw error;
    }
  },
  updateCompany: async (id, updates) => {
    const current = get().companies.find((c) => c.id === id);
    if (!current) return;
    const updated = { ...current, ...updates } as Company;
    const prev = get().companies;
    set((state) => ({
      companies: state.companies.map((c) => (c.id === id ? updated : c)),
    }));
    try {
      await window.electronAPI?.saveCompany?.(updated);
    } catch (error) {
      // 回滚
      set({ companies: prev });
      console.error('Failed to persist company update:', error);
      throw error;
    }
  },
  removeCompany: async (id) => {
    const prev = get().companies;
    set((state) => ({
      companies: state.companies.filter((c) => c.id !== id),
    }));
    try {
      await window.electronAPI?.deleteCompany?.(id);
    } catch (error) {
      // 回滚
      set({ companies: prev });
      console.error('Failed to delete company:', error);
      throw error;
    }
  },
  setFilters: (filters) => set({ filters }),
  clearFilters: () => set({ filters: {} }),
}));
