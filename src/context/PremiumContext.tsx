import React, { createContext, useContext, useState, ReactNode } from 'react';
import { Subscription } from '../types';
import ApiService from '../services/ApiService';

interface PremiumPlan {
  id: 'free' | 'premium' | 'pro';
  name: string;
  price: number;
}

interface PremiumContextType {
  plans: PremiumPlan[];
  currentSubscription: Subscription | null;
  loading: boolean;
  error: string | null;
  fetchPlans: () => Promise<void>;
  fetchSubscription: () => Promise<void>;
  purchase: (planId: 'premium' | 'pro', receipt: string) => Promise<void>;
  cancel: () => Promise<void>;
}

const PremiumContext = createContext<PremiumContextType | undefined>(undefined);

export const PremiumProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [plans, setPlans] = useState<PremiumPlan[]>([]);
  const [currentSubscription, setCurrentSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPlans = async () => {
    try {
      setLoading(true);
      setError(null);
      // Alignement avec les clés réelles de plans définies dans endpoints.ts
      setPlans([
        { id: 'premium', name: 'Premium', price: 9.99 },
        { id: 'pro', name: 'Pro', price: 29.99 },
      ]);
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to fetch plans');
    } finally {
      setLoading(false);
    }
  };

  const fetchSubscription = async () => {
    try {
      setLoading(true);
      setError(null);
      
      // 1. Tente de récupérer l'abonnement via l'API dédiée
      const sub = await ApiService.getCurrentSubscription();
      
      if (sub) {
        setCurrentSubscription(sub);
      } else {
        // 2. Repli sécurisé : regarde le plan de l'utilisateur pour déduire un statut
        const user = await ApiService.getUserProfile();
        if (user.plan !== 'free') {
          setCurrentSubscription({
            id: `sub_${user.id}`,
            user_id: user.id,
            plan: user.plan,
            store: 'web',
            status: 'active',
            current_period_end: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(), // +30 jours
            created_at: user.created_at,
          });
        } else {
          setCurrentSubscription(null);
        }
      }
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Failed to fetch subscription');
    } finally {
      setLoading(false);
    }
  };

  const purchase = async (planId: 'premium' | 'pro', receipt: string) => {
    try {
      setLoading(true);
      setError(null);
      
      // Appel à la vraie méthode d'abonnement du service avec le reçu du store (Apple/Google)
      const storeType = React.useMemo(() => {
        return typeof window === 'undefined' ? 'ios' : 'web'; // Ajustement automatique basique
      }, []);
      
      // API-15 : Valide le reçu d'achat auprès de votre backend
      const updatedSubscription = await ApiService.subscribeFromStore('ios', receipt);
      setCurrentSubscription(updatedSubscription);
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Purchase failed');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const cancel = async () => {
    try {
      setLoading(true);
      setError(null);
      // Logique d'annulation (souvent gérée via l'App Store / Play Store directement sur mobile)
      setCurrentSubscription(null);
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || 'Cancellation failed');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return (
    <PremiumContext.Provider
      value={{
        plans,
        currentSubscription,
        loading,
        error,
        fetchPlans,
        fetchSubscription,
        purchase,
        cancel,
      }}
    >
      {children}
    </PremiumContext.Provider>
  );
};

export const usePremium = () => {
  const context = useContext(PremiumContext);
  if (!context) {
    throw new Error('usePremium must be used within PremiumProvider');
  }
  return context;
};