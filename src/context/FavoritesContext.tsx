import React, { createContext, useContext, useState, ReactNode } from 'react';
import ApiService from '../services/ApiService';
import { PromptHistory } from '../types'; // Utilisation du vrai type aligné Excel

interface FavoritesContextType {
  favorites: PromptHistory[];
  loading: boolean;
  error: string | null;
  fetchFavorites: () => Promise<void>;
  addFavorite: (promptHistoryId: string) => Promise<void>;
  removeFavorite: (promptHistoryId: string) => Promise<void>;
}

const FavoritesContext = createContext<FavoritesContextType | undefined>(undefined);

export const FavoritesProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [favorites, setFavorites] = useState<PromptHistory[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchFavorites = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await ApiService.getFavorites();
      setFavorites(data);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to fetch favorites');
    } finally {
      setLoading(false);
    }
  };

  const addFavorite = async (promptHistoryId: string) => {
    try {
      setError(null);
      const updatedItem = await ApiService.addFavorite(promptHistoryId);
      
      // Si l'API retourne l'objet PromptHistory mis à jour, on l'ajoute à l'état local
      if (updatedItem) {
        setFavorites(prev => [...prev, updatedItem]);
      } else {
        // Sinon, on rafraîchit simplement la liste depuis le serveur
        await fetchFavorites();
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to add favorite');
      throw err;
    }
  };

  const removeFavorite = async (promptHistoryId: string) => {
    try {
      setError(null);
      await ApiService.removeFavorite(promptHistoryId);
      // On filtre localement pour retirer le prompt qui n'est plus favori
      setFavorites(prev => prev.filter(fav => fav.id !== promptHistoryId));
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to remove favorite');
      throw err;
    }
  };

  return (
    <FavoritesContext.Provider
      value={{
        favorites,
        loading,
        error,
        fetchFavorites,
        addFavorite,
        removeFavorite,
      }}
    >
      {children}
    </FavoritesContext.Provider>
  );
};

export const useFavorites = () => {
  const context = useContext(FavoritesContext);
  if (!context) {
    throw new Error('useFavorites must be used within FavoritesProvider');
  }
  return context;
};