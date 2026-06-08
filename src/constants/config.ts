// API Configuration
export const API_CONFIG = {
  BASE_URL: process.env.EXPO_PUBLIC_API_URL || 'https://api.cp-mobile.com',
  TIMEOUT: 10000,
  RETRY_ATTEMPTS: 3,
  RETRY_DELAY: 1000,
};

// Color Scheme (Dark Mode)
export const COLORS = {
  primary: '#007AFF',
  secondary: '#5AC8FA',
  success: '#34C759',
  warning: '#FFB800',
  danger: '#FF3B30',
  
  // Background
  bgPrimary: '#0A0A0C',
  bgSecondary: '#1A1A1E',
  bgTertiary: '#262626',
  
  // Text
  textPrimary: '#FFFFFF',
  textSecondary: '#CCCCCC',
  textTertiary: '#888888',
  textMuted: '#666666',
};

// Typography
export const TYPOGRAPHY = {
  h1: {
    fontSize: 32,
    fontWeight: '700' as const,
  },
  h2: {
    fontSize: 28,
    fontWeight: '700' as const,
  },
  h3: {
    fontSize: 24,
    fontWeight: '700' as const,
  },
  h4: {
    fontSize: 20,
    fontWeight: '700' as const,
  },
  h5: {
    fontSize: 16,
    fontWeight: '600' as const,
  },
  body: {
    fontSize: 14,
    fontWeight: '400' as const,
  },
  caption: {
    fontSize: 12,
    fontWeight: '400' as const,
  },
};

// Spacing
export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
};

// Border Radius
export const BORDER_RADIUS = {
  sm: 4,
  md: 8,
  lg: 12,
  xl: 16,
  round: 9999,
};

// Platform-specific paths/configurations
export const PLATFORM_CONFIG = {
  ios: {
    name: 'iOS',
    appStoreId: 'com.cp-mobile.ios',
  },
  android: {
    name: 'Android',
    playStoreId: 'com.cp.mobile.android',
  },
  web: {
    name: 'Web',
    url: 'https://cp-mobile.com',
  },
};

// Personas par défaut (PU-04)
export const DEFAULT_PERSONAS = [
  {
    id: 'persona-1',
    name: 'Developer',
    description: 'Optimisation pour les développeurs et programmeurs',
    icon: 'code-slash',
  },
  {
    id: 'persona-2',
    name: 'Power User',
    description: 'Utilisateurs avancés avec besoins spécifiques',
    icon: 'flash',
  },
  {
    id: 'persona-3',
    name: 'Designer',
    description: 'Optimisation pour les designers et créatifs',
    icon: 'brush',
  },
  {
    id: 'persona-4',
    name: 'Professional',
    description: 'Utilisateurs professionnels',
    icon: 'briefcase',
  },
];

// Étapes d'optimisation par défaut (PU-01/02/03)
export const OPTIMIZATION_STEPS = [
  {
    id: 'step-1',
    title: 'Analyse du système',
    description: 'Analyse complète de votre système',
    action: 'system_scan',
  },
  {
    id: 'step-2',
    title: 'Nettoyage des fichiers',
    description: 'Suppression des fichiers temporaires',
    action: 'cleanup_files',
  },
  {
    id: 'step-3',
    title: 'Optimisation de la mémoire',
    description: 'Optimisation de l\'utilisation de la RAM',
    action: 'optimize_memory',
  },
  {
    id: 'step-4',
    title: 'Boost de performance',
    description: 'Augmentation des performances globales',
    action: 'boost_performance',
  },
];

// Plans Premium (PU-06)
export const PREMIUM_PLANS = [
  {
    id: 'plan-monthly',
    name: 'Premium Mensuel',
    price: 9.99,
    currency: 'EUR',
    duration: 'monthly' as const,
    features: [
      'Optimisation illimitée',
      'Support prioritaire',
      'Analytics avancés',
      'Téléchargements rapides',
    ],
  },
  {
    id: 'plan-yearly',
    name: 'Premium Annuel',
    price: 99.99,
    currency: 'EUR',
    duration: 'yearly' as const,
    features: [
      'Optimisation illimitée',
      'Support prioritaire',
      'Analytics avancés',
      'Téléchargements rapides',
      'Économies de 16%',
    ],
  },
];

// Routes
export const ROUTES = {
  AUTH: 'AuthPortal',
  HOME: 'Home',
  HISTORY: 'History',
  PERSONAS: 'Personas',
  PROFILE: 'Profile',
  APP_CONTENT: 'AppContent',
};

// Erreurs
export const ERROR_MESSAGES = {
  NETWORK_ERROR: 'Erreur de connexion réseau',
  INVALID_CREDENTIALS: 'Identifiants invalides',
  ACCOUNT_EXISTS: 'Ce compte existe déjà',
  REGISTRATION_FAILED: 'Erreur lors de l\'inscription',
  LOGIN_FAILED: 'Erreur lors de la connexion',
  GENERIC_ERROR: 'Une erreur est survenue',
};
