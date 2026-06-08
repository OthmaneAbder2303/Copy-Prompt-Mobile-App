import React, { createContext, useContext, useState, ReactNode } from 'react';
import { OptimizationSession, OptimizationStep } from '../types';
import ApiService from '../services/ApiService';

interface OptimizationContextType {
  currentSession: OptimizationSession | null;
  loading: boolean;
  error: string | null;
  startOptimization: () => Promise<void>;
  completeStep: (stepId: string, result: any) => Promise<void>;
  finishOptimization: () => Promise<void>;
  getSession: (sessionId: string) => Promise<void>;
}

const OptimizationContext = createContext<OptimizationContextType | undefined>(undefined);

export const OptimizationProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentSession, setCurrentSession] = useState<OptimizationSession | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startOptimization = async () => {
    try {
      setLoading(true);
      setError(null);
      const session = await ApiService.startOptimization();
      setCurrentSession(session);
    } catch (err: any) {
      setError(err.message || 'Failed to start optimization');
    } finally {
      setLoading(false);
    }
  };

  const getSession = async (sessionId: string) => {
    try {
      setLoading(true);
      setError(null);
      const session = await ApiService.getOptimizationSession(sessionId);
      setCurrentSession(session);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch session');
    } finally {
      setLoading(false);
    }
  };

  const completeStep = async (stepId: string, result: any) => {
    try {
      setError(null);
      if (!currentSession) throw new Error('No active session');

      await ApiService.completeOptimizationStep(currentSession.id, stepId, result);

      // Mettre à jour le step dans la session locale
      setCurrentSession(prev => {
        if (!prev) return prev;
        return {
          ...prev,
          steps: prev.steps.map(step =>
            step.id === stepId ? { ...step, status: 'completed' } : step
          ),
        };
      });
    } catch (err: any) {
      setError(err.message || 'Failed to complete step');
    }
  };

  const finishOptimization = async () => {
    try {
      setLoading(true);
      setError(null);
      if (!currentSession) throw new Error('No active session');

      const completedSession = await ApiService.finishOptimization(currentSession.id);
      setCurrentSession(completedSession);
    } catch (err: any) {
      setError(err.message || 'Failed to finish optimization');
    } finally {
      setLoading(false);
    }
  };

  return (
    <OptimizationContext.Provider
      value={{
        currentSession,
        loading,
        error,
        startOptimization,
        completeStep,
        finishOptimization,
        getSession,
      }}
    >
      {children}
    </OptimizationContext.Provider>
  );
};

export const useOptimization = () => {
  const context = useContext(OptimizationContext);
  if (!context) {
    throw new Error('useOptimization must be used within OptimizationProvider');
  }
  return context;
};
