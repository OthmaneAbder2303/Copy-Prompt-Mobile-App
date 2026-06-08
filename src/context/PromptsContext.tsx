import React, { createContext, useContext, useState, ReactNode } from 'react';
import { PromptHistory, PaginatedResponse, ApiResponse } from '../types';
import ApiServicev2 from '../services/ApiService';

interface PromptsContextType {
  promptHistory: PromptHistory[];
  currentPage: number;
  totalPages: number;
  loading: boolean;
  error: string | null;
  enhancedPrompt: PromptHistory | null;
  
  // Actions
  enhancePrompt: (text: string, personaId: string, system: string) => Promise<void>;
  fetchPromptHistory: (page: number, limit?: number) => Promise<void>;
  deleteHistoryItem: (historyId: string) => Promise<void>;
  addToFavorites: (historyId: string) => Promise<void>;
  removeFromFavorites: (historyId: string) => Promise<void>;
  clearError: () => void;
}

const PromptsContext = createContext<PromptsContextType | undefined>(undefined);

export const PromptsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [promptHistory, setPromptHistory] = useState<PromptHistory[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enhancedPrompt, setEnhancedPrompt] = useState<PromptHistory | null>(null);

  const enhancePrompt = async (text: string, personaId: string, system: string) => {
    try {
      setLoading(true);
      setError(null);
      const result = await ApiServicev2.enhancePrompt(text, personaId, system);
      setEnhancedPrompt(result);
      
      // Ajouter au début de l'historique
      setPromptHistory(prev => [result, ...prev]);
    } catch (err: any) {
      const errorMessage = err.response?.data?.error?.message || 'Erreur lors de l\'amélioration du prompt';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const fetchPromptHistory = async (page: number = 1, limit: number = 20) => {
    try {
      setLoading(true);
      setError(null);
      const response = await ApiServicev2.getPromptHistory(page, limit);
      
      setPromptHistory(response.items);
      setCurrentPage(response.page);
      setTotalPages(Math.ceil(response.total / response.limit));
    } catch (err: any) {
      const errorMessage = err.response?.data?.error?.message || 'Erreur lors du chargement de l\'historique';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const deleteHistoryItem = async (historyId: string) => {
    try {
      setError(null);
      await ApiServicev2.deleteHistoryItem(historyId);
      
      // Supprimer de la liste locale
      setPromptHistory(prev => prev.filter(item => item.id !== historyId));
    } catch (err: any) {
      const errorMessage = err.response?.data?.error?.message || 'Erreur lors de la suppression';
      setError(errorMessage);
      throw err;
    }
  };

  const addToFavorites = async (historyId: string) => {
    try {
      setError(null);
      // À implémenter avec la couche Favorites
      setPromptHistory(prev =>
        prev.map(item =>
          item.id === historyId ? { ...item, is_favorite: true } : item
        )
      );
    } catch (err: any) {
      setError('Erreur lors de l\'ajout aux favoris');
      throw err;
    }
  };

  const removeFromFavorites = async (historyId: string) => {
    try {
      setError(null);
      // À implémenter avec la couche Favorites
      setPromptHistory(prev =>
        prev.map(item =>
          item.id === historyId ? { ...item, is_favorite: false } : item
        )
      );
    } catch (err: any) {
      setError('Erreur lors de la suppression des favoris');
      throw err;
    }
  };

  const clearError = () => setError(null);

  return (
    <PromptsContext.Provider
      value={{
        promptHistory,
        currentPage,
        totalPages,
        loading,
        error,
        enhancedPrompt,
        enhancePrompt,
        fetchPromptHistory,
        deleteHistoryItem,
        addToFavorites,
        removeFromFavorites,
        clearError,
      }}
    >
      {children}
    </PromptsContext.Provider>
  );
};

export const usePrompts = () => {
  const context = useContext(PromptsContext);
  if (!context) {
    throw new Error('usePrompts must be used within PromptsProvider');
  }
  return context;
};
