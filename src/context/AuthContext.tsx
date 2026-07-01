import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Platform } from 'react-native';
import { User } from '../types';
import ApiService from '../services/ApiService';
import * as SecureStore from 'expo-secure-store';

interface AuthToken {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

interface InstallationConfig {
  platform: 'ios' | 'android' | 'web';
  deviceId: string;
  osVersion: string;
  appVersion: string;
}

type SocialProvider = 'google' | 'apple' | 'linkedin-openid';

interface AuthContextType {
  user: User | null;
  token: AuthToken | null;
  loading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
  installationConfig: InstallationConfig | null;
  // ── Social auth ──────────────────────────────────────────────────────────
  loginWithGoogle: (idToken: string) => Promise<void>;
  loginWithApple: (identityToken: string) => Promise<void>;
  loginWithSocialCallback: (
    provider: SocialProvider,
    params: { code?: string; id_token?: string }
  ) => Promise<void>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<AuthToken | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [installationConfig, setInstallationConfig] = useState<InstallationConfig | null>(null);

  // ========== INITIALISATION ==========
  useEffect(() => {
    const initializeAuth = async () => {
      try {
        // getStoredAccessToken sets ApiService.token internally, so the subsequent
        // getUserProfile call will have the token available in the interceptor.
        const storedAccessToken = await ApiService.getStoredAccessToken();

        if (!storedAccessToken) {
          // No token stored — user is logged out, nothing to restore.
          return;
        }

        // Token is now cached in ApiService — safe to call the authenticated endpoint.
        const currentUser = await ApiService.getUserProfile();
        const storedRefreshToken = await SecureStore.getItemAsync('refreshToken') || '';

        setUser(currentUser);
        setToken({
          accessToken: storedAccessToken,
          refreshToken: storedRefreshToken,
          expiresIn: 31536000,
        });
      } catch (err: any) {
        // A 401 here means the stored token is expired/invalid.
        // The response interceptor in ApiService already cleared the tokens,
        // so we just reset local state and let the user log in again.
        console.error('Auth initialization error:', err);
        await ApiService.clearTokens();
        setUser(null);
        setToken(null);
      } finally {
        setLoading(false);
      }
    };

    initializeAuth();
    setupInstallationConfig();
  }, []);

  // ========== CONFIGURATION D'INSTALLATION ==========
  const setupInstallationConfig = async () => {
    try {
      const platform: 'ios' | 'android' | 'web' =
        Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web';

      const config: InstallationConfig = {
        platform,
        deviceId: 'unknown',
        osVersion: Platform.Version?.toString() || 'unknown',
        appVersion: '1.0.0',
      };

      setInstallationConfig(config);
    } catch (err) {
      console.error('Installation config error:', err);
    }
  };

  // ========== LOGIN ==========
  const login = async (email: string, password: string) => {
    try {
      setError(null);
      setLoading(true);
      const response = await ApiService.signin(email, password);
      setUser(response.user);
      setToken(response.token);
    } catch (err: any) {
      const errorMessage =
        err.response?.data?.message || err.response?.data?.error || 'Login failed';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // ========== REGISTER ==========
  const register = async (email: string, password: string, name: string) => {
    try {
      setError(null);
      setLoading(true);
      const response = await ApiService.register(email, password, name);
      setUser(response.user);
      setToken(response.token);
    } catch (err: any) {
      const validationErrors = err.response?.data?.errors;
      if (validationErrors) {
        const detailedError = Object.values(validationErrors).flat().join(' ');
        setError(detailedError as string);
      } else {
        const errorMessage = err.response?.data?.message || 'Registration failed';
        setError(errorMessage);
      }
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // ========== SOCIAL AUTH — GOOGLE ==========
  const loginWithGoogle = async (idToken: string) => {
    try {
      setError(null);
      setLoading(true);
      const response = await ApiService.loginWithGoogle(idToken);
      setUser(response.user);
      setToken(response.token);
    } catch (err: any) {
      const errorMessage = err.response?.data?.message || 'Google login failed';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // ========== SOCIAL AUTH — APPLE ==========
  const loginWithApple = async (identityToken: string) => {
    try {
      setError(null);
      setLoading(true);
      const response = await ApiService.loginWithApple(identityToken);
      setUser(response.user);
      setToken(response.token);
    } catch (err: any) {
      const errorMessage = err.response?.data?.message || 'Apple login failed';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // ========== SOCIAL AUTH — CALLBACK GÉNÉRIQUE (ex: LinkedIn) ==========
  const loginWithSocialCallback = async (
    provider: SocialProvider,
    params: { code?: string; id_token?: string }
  ) => {
    try {
      setError(null);
      setLoading(true);
      const response = await ApiService.socialAuthCallback(provider, params);
      setUser(response.user);
      setToken(response.token);
    } catch (err: any) {
      const errorMessage = err.response?.data?.message || 'Social login failed';
      setError(errorMessage);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  // ========== LOGOUT ==========
  const logout = async () => {
    try {
      setLoading(true);
      await ApiService.signout();
      setUser(null);
      setToken(null);
      setError(null);
    } catch (err: any) {
      console.error('Logout error:', err);
    } finally {
      setLoading(false);
    }
  };

  // ========== CLEAR ERROR ==========
  const clearError = () => setError(null);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        error,
        login,
        register,
        logout,
        clearError,
        installationConfig,
        loginWithGoogle,
        loginWithApple,
        loginWithSocialCallback,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
};