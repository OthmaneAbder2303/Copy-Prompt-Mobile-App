import React, { createContext, useContext, useState, ReactNode } from 'react';
import { Persona } from '../types';
import ApiService from '../services/ApiService';

interface PersonasContextType {
  personas: Persona[];
  selectedPersonas: Persona[];
  loading: boolean;
  error: string | null;
  fetchPersonas: () => Promise<void>;
  selectPersona: (personaId: string) => Promise<void>;
  deselectPersona: (personaId: string) => Promise<void>;
  getUserPersonas: () => Promise<void>;
}

const PersonasContext = createContext<PersonasContextType | undefined>(undefined);

export const PersonasProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [selectedPersonas, setSelectedPersonas] = useState<Persona[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPersonas = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await ApiService.getPersonas();
      setPersonas(data);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch personas');
    } finally {
      setLoading(false);
    }
  };

  const selectPersona = async (personaId: string) => {
    try {
      setError(null);
      // Met à jour localement la liste des personas
      setPersonas(prev => prev.map(p => p.id === personaId ? { ...p, isSelected: true } : p));

      const existing = personas.find(p => p.id === personaId);
      if (existing) {
        if (!selectedPersonas.find(p => p.id === personaId)) {
          setSelectedPersonas(prev => [...prev, { ...existing, isSelected: true }]);
        }
        return;
      }

      // Si la persona n'est pas présente en local, recharge la liste depuis l'API puis sélectionne
      const data = await ApiService.getPersonas();
      setPersonas(data);
      const found = data.find((p: Persona) => p.id === personaId);
      if (found && !selectedPersonas.find(p => p.id === personaId)) {
        setSelectedPersonas(prev => [...prev, { ...found, isSelected: true }]);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to select persona');
    }
  };

  const deselectPersona = async (personaId: string) => {
    try {
      setError(null);
      // Pas d'endpoint dédié : suppression locale
      setPersonas(prev => prev.map(p => p.id === personaId ? { ...p, isSelected: false } : p));
      setSelectedPersonas(prev => prev.filter(p => p.id !== personaId));
    } catch (err: any) {
      setError(err.message || 'Failed to deselect persona');
    }
  };

  const getUserPersonas = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await ApiService.getUserPersonas();
      setSelectedPersonas(data);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch user personas');
    } finally {
      setLoading(false);
    }
  };

  return (
    <PersonasContext.Provider
      value={{
        personas,
        selectedPersonas,
        loading,
        error,
        fetchPersonas,
        selectPersona,
        deselectPersona,
        getUserPersonas,
      }}
    >
      {children}
    </PersonasContext.Provider>
  );
};

export const usePersonas = () => {
  const context = useContext(PersonasContext);
  if (!context) {
    throw new Error('usePersonas must be used within PersonasProvider');
  }
  return context;
};
