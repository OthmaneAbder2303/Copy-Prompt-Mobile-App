// ============================================================================
// 🔒 AUTHENTIFICATION & UTILISATEUR (Ajusté sur la réponse Sanctum Recette)
// ============================================================================

export interface User {
  id: number;
  email: string;
  name: string;
  username: string;
  full_name: string | null;
  role: 'USER' | 'ADMIN' | string;
  plan: 'CREATOR' | 'FREE' | string;
  subscription_status: 'active' | 'inactive' | string;
  locale: string;
  theme: 'light' | 'dark' | 'system' | string;
  created_at: string;
  updated_at: string;
  avatar_url: string | null;
  bio: string | null;
  website: string | null;
  location: string | null;

  // --- CONTEXTE PROFESSIONNEL ---
  job_title: string | null;
  sector: string | null;
  company_description: string | null;

  // --- STATISTIQUES & COMPTEURS ---
  prompts_created_today: number;
  total_prompts_created: number;
  total_views: number;
  total_earnings?: string; // Optionnel
  claimed_earnings?: string; // Optionnel
  show_stats: boolean;

  // --- PARAMÈTRES / CONFIGURATION (Optionnels ou Nullable) ---
  weekly_digest: boolean;
  email_verified_at?: string | null; // Optionnel
  two_factor_confirmed_at?: string | null; // Optionnel

  // --- STRIPE / ABONNEMENTS (Optionnels) ---
  stripe_customer_id?: string | null;
  stripe_subscription_id?: string | null;
  plan_expires_at?: string | null;
  subscription_end_date?: string | null;
  subscription_canceled_at?: string | null;
  last_payment_date?: string | null;

  // --- RÉSEAUX SOCIAUX (Optionnels) ---
  google_id?: string | null;
  linkedin_id?: string | null;

  // Champs spécifiques au mobile
  auth_provider?: 'Email' | 'Google' | 'Apple' | 'LinkedIn'; 
  timezone?: string;
  deleted_at?: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  password_confirmation: string; // Obligatoire pour la validation Laravel
  name: string;
}

export interface AuthResponse {
  user: User;
  token: {
    accessToken: string; // On gardera ce formalisme pour le state de l'app mobile
    refreshToken: string;
    expiresIn: number;
  };
}

// ============================================================================
// 🌐 ALIGNEMENT AVEC LES ENDPOINTS DU BACKEND LARAVEL
// ============================================================================

export type PromptCategory = 'GENERAL_CHAT' | 'IMAGE_GENERATION' | 'CODE_GENERATION' | string;
export type ReportReason = 'INAPPROPRIATE' | 'SPAM' | 'COPYRIGHT' | 'MISLEADING' | 'OTHER';


export interface PromptImproveResponse {
  detectedLanguage: string;
  improvedPrompt: string;
  optimized_prompt: string;
  changes: string[];
}

// Interfaces pour mapper la spécification de l'endpoint /prompts/highlight
export interface HighlightItem {
  type: string;
  substring: string;
  explanation: string;
  original: string;
  improved: string;
}

export interface LegendItem {
  type: string;
  label: string;
  description: string;
  color: string;
}

export interface Persona {
  id: string; // UUID du contexte
  user_id?: number; // Ajusté en number pour l'id user
  title: string;
  content: string;
  description: string | null;
  category: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface PromptHistory {
  id: number; // Integer côté Laravel
  user_id: number; // Ajusté en number
  original_text: string;
  enhanced_text: string;
  persona_id: string | null; // UUID du contexte
  created_at: string;
  is_favorite: boolean;
  tags?: string[];
}

export interface PromptFolder {
  id: string; // UUID du dossier
  name: string;
  color: string | null;
  prompts_count?: number;
  created_at?: string;
}


export interface SavedPrompt {
  saved_prompt_id: string;
  folder_id: string | null;
  folder_name: string | null;
  saved_at: string;
  prompt: CommunityPrompt; // ou le type déjà existant qui décrit un prompt complet (title, content, tags, author, ...)
}

export interface CommunityPrompt {
  id: string;
  title: string;
  content: string;
  description: string | null;
  category: PromptCategory | null;
  author: string; 
  is_public: boolean;
  is_published: boolean;
  tags: string[];
  original_content: string | null;
  rating: number;
  ratings_count?: number;
  copies: number;
  views?: number;
  created_at: string;
  user?: User | null;
}

export interface PromptComment {
  id: string;
  prompt_id: string;
  content: string;
  author: {
    id: number; // Ajusté en number (ID user)
    name: string;
  };
  created_at: string;
}

export interface FollowStatus {
  is_following: boolean;
  followers_count: number;
}

// ============================================================================
// 💎 AUTRES STRUCTURES ET WRAPPERS API
// ============================================================================

export interface Subscription {
  id: string;
  user_id: number; // Ajusté en number
  plan: string;
  store: 'web' | 'ios' | 'android';
  status: 'active' | 'cancelled' | 'expired';
  current_period_end: string;
  trial_end?: string;
  created_at: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T; 
  error?: {
    code: string;
    message: string;
  };
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}

// Explore prompts / Explore API types
export interface ExplorePromptAuthor {
  id: number;
  name: string;
  username: string;
  avatar_url: string | null;
  plan: string;                      // 'CREATOR' | 'PRO' | …
  total_prompts_created: number;
  bio: string | null;
  exp: number;
  level: number;
  badge: string;
  is_following?: boolean;
  followers_count?: number;
}

export interface ExplorePrompt {
  id: string;
  title: string;
  description: string;
  content: string;
  category: string;                  // 'IMAGE_GENERATION' | 'CODE_GENERATION' | 'GENERAL_CHAT' | 'VIDEO_GENERATION'
  tags: string[];
  language: string;
  score: number;
  is_public: boolean;
  is_published: boolean;
  author_id: number;
  folder_id: string | null;
  shared_prompt_id: string | null;
  author: ExplorePromptAuthor;
  copies_count: number;
  likes_count: number;
  comments_count: number;
  views: number;
  average_rating: number;
  created_at: string;
  updated_at: string;
}

export interface ExplorePromptsResponse {
  prompts: ExplorePrompt[];
  total: number;
  page: number;
  per_page: number;
}

export interface ExplorePromptsParams {
  category?: string;   // 'IMAGE_GENERATION' | 'CODE_GENERATION' | 'GENERAL_CHAT' | 'VIDEO_GENERATION'
  search?: string;
  page?: number;
  per_page?: number;
}