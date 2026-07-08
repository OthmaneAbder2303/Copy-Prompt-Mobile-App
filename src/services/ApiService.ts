import * as SecureStore from 'expo-secure-store';
import axios, { AxiosHeaders, AxiosInstance } from 'axios';
import { 
  User, 
  Persona, 
  PromptHistory, 
  AuthResponse,
  CommunityPrompt,
  PromptComment,
  PromptFolder,
  SavedPrompt,
  PaginatedResponse,
  ReportReason,
  ExplorePromptsParams,
  ExplorePromptsResponse,
  ExplorePrompt,
  PublicUserProfile,
  CreatorProfileResponse,
  CreatorContext,
  PaginatedApiResponse,
  SocialProvider,
  ProfileSettingsResponse,
  UpdateProfilePayload,
  UpdateProfileResponse,
  CreatorPromptItem
} from '../types';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL || 'https://app-copy-and-prompt-app-axveut-3748dd-212-47-65-107.nip.io/api';
const APP_SECRET = process.env.EXPO_PUBLIC_APP_SECRET;

class ApiService {
  private api: AxiosInstance;
  private token: string | null = null;

  constructor() {
    this.api = axios.create({
      baseURL: API_BASE_URL,
      timeout: 20000,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'X-App-Secret': APP_SECRET || '',
      }
    });

    // ── Request interceptor ─────────────────────────────────────────────────
    this.api.interceptors.request.use(
      async (config) => {
        const token = this.token ?? await SecureStore.getItemAsync('userToken');

        if (token) {
          this.token = token;
          config.headers = config.headers
            ? AxiosHeaders.from(config.headers)
            : new AxiosHeaders();
          config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // ── Response interceptor ────────────────────────────────────────────────
    this.api.interceptors.response.use(
      (response) => response,
      async (error) => {
        if (error.response?.status === 401) {
          await this.clearTokens();
        }
        return Promise.reject(error);
      }
    );
  }

  // ============================================================================
  // 🔒 GESTION DES JETONS & SECURE STORE
  // ============================================================================

  async setTokens(accessToken: string, user: User) {
    this.token = accessToken;
    try {
      await SecureStore.setItemAsync('userToken', accessToken);
      await SecureStore.setItemAsync('userData', JSON.stringify(user));
    } catch (error) {
      console.error('Error storing auth data securely:', error);
    }
  }

  async getStoredAccessToken(): Promise<string | null> {
    try {
      this.token = await SecureStore.getItemAsync('userToken');
      return this.token;
    } catch (error) {
      return null;
    }
  }

  async clearTokens() {
    this.token = null;
    try {
      await SecureStore.deleteItemAsync('userToken');
      await SecureStore.deleteItemAsync('userData');
    } catch (error) {
      console.error('Error clearing secure storage:', error);
    }
  }

  async updateUserLocalData(updatedUser: User): Promise<void> {
    try {
      await SecureStore.setItemAsync('userData', JSON.stringify(updatedUser));
    } catch (error) {
      console.error('Error updating local user data securely:', error);
    }
  }

  // ============================================================================
  // 🔒 AUTHENTIFICATION
  // ============================================================================

  private async handleAuthSuccess(data: any): Promise<AuthResponse> {
    const tokenStr = data.token || data.access_token;
    const rawUser = data.user;

    const user: User = {
      ...rawUser,
      id: Number(rawUser.id),
      role: rawUser.role || 'USER',
      plan: rawUser.plan || 'FREE',
      subscription_status: rawUser.subscription_status || 'inactive',
      locale: rawUser.locale || 'fr',
      theme: rawUser.theme || 'system',
      avatar_url: rawUser.avatar_url || null,
      bio: rawUser.bio || null,
      username: rawUser.username || '',
      full_name: rawUser.full_name || null,
      website: rawUser.website || null,
      location: rawUser.location || null,
      job_title: rawUser.job_title || null,
      sector: rawUser.sector || null,
      company_description: rawUser.company_description || null,
      prompts_created_today: Number(rawUser.prompts_created_today || 0),
      total_prompts_created: Number(rawUser.total_prompts_created || 0),
      total_views: Number(rawUser.total_views || 0),
      auth_provider: 'Email',
      timezone: 'Europe/Paris'
    };

    const authResponse: AuthResponse = {
      user: user,
      token: {
        accessToken: typeof tokenStr === 'string' ? tokenStr : tokenStr?.accessToken || '',
        refreshToken: tokenStr?.refreshToken || '',
        expiresIn: tokenStr?.expiresIn || 31536000
      }
    };

    if (authResponse.token.accessToken) {
      await this.setTokens(authResponse.token.accessToken, user);
    }
    return authResponse;
  }

  async login(email: string, password: string): Promise<AuthResponse> {
    const response = await this.api.post('/auth/login', { email, password });
    return this.handleAuthSuccess(response.data);
  }

  async signin(email: string, password: string): Promise<AuthResponse> {
    return this.login(email, password);
  }

  async register(email: string, password: string, name: string): Promise<AuthResponse> {
    const response = await this.api.post('/auth/register', {
      email,
      password,
      password_confirmation: password,
      name
    });
    return this.handleAuthSuccess(response.data);
  }

  async signout(): Promise<void> {
    try {
      const token = await this.getStoredAccessToken();
      await this.api.post('/auth/logout', {}, {
        withCredentials: true,
        headers: token ? { 'Authorization': `Bearer ${token}` } : {}
      });
    } catch (error) {
      console.log("Signout API returned 401 or failed, clearing local state anyway.");
    } finally {
      await this.clearTokens();
    }
  }

  /**
   * POST /auth/logout-all
   * Révoque tous les tokens actifs de l'utilisateur (toutes les sessions/appareils).
   */
  async logoutAllDevices(): Promise<{ message: string }> {
    const response = await this.api.post('/auth/logout-all');
    await this.clearTokens();
    return response.data;
  }

  async getUserProfile(): Promise<User> {
    const response = await this.api.get('/user');
    await SecureStore.setItemAsync('userData', JSON.stringify(response.data));
    return response.data;
  }

  // ============================================================================
  // 🔑 SOCIAL AUTH (Google / Apple / callback générique)
  // ============================================================================

  /**
   * POST /auth/google
   * Login via un id_token Google natif (Google Sign-In SDK).
   */
  async loginWithGoogle(idToken: string, deviceName?: string): Promise<AuthResponse> {
    const response = await this.api.post('/auth/google', {
      id_token: idToken,
      device_name: deviceName
    });
    return this.handleAuthSuccess(response.data);
  }

  /**
   * POST /auth/apple
   * Login via un identity_token Apple natif (Sign in with Apple).
   */
  async loginWithApple(identityToken: string, deviceName?: string): Promise<AuthResponse> {
    const response = await this.api.post('/auth/apple', {
      identity_token: identityToken,
      device_name: deviceName
    });
    return this.handleAuthSuccess(response.data);
  }

  /**
   * POST /auth/social/callback
   * Callback OAuth générique — utilisé notamment pour LinkedIn (code d'autorisation).
   */
  async socialAuthCallback(
    provider: SocialProvider,
    params: { code?: string; id_token?: string; device_name?: string }
  ): Promise<AuthResponse> {
    const response = await this.api.post('/auth/social/callback', {
      provider,
      ...params
    });
    return this.handleAuthSuccess(response.data);
  }

  // ============================================================================
  // 🌐 ENDPOINTS BACKEND
  // ============================================================================

  // ========== PROMPTS ==========

  async guestImprovePrompt(text: string): Promise<{ d: string }> {
    const response = await this.api.post('/prompts/guest-improve', { prompt: text });
    return response.data;
  }

  async enhancePrompt(text: string, personaId: string | null, category = 'GENERAL_CHAT'): Promise<PromptHistory> {
    const response = await this.api.post('/prompts/improve', {
      prompt: text,
      category: category,
      context_id: personaId
    });
    return response.data;
  }

  async highlightPrompt(text: string): Promise<any> {
    const response = await this.api.post('/prompts/highlight', { prompt: text });
    return response.data;
  }

  async generateMeta(text: string): Promise<{ title: string; description: string }> {
    const response = await this.api.post('/prompts/generate-meta', { prompt: text });
    return response.data;
  }

  async generateTags(text: string): Promise<{ tags: string[] }> {
    const response = await this.api.post('/prompts/generate-tags', { prompt: text });
    return response.data;
  }

  // ========== HISTORIQUE ==========

  async getPromptHistory(page = 1, limit = 20): Promise<PaginatedResponse<PromptHistory>> {
    const response = await this.api.get('/prompts/history', { params: { page, limit } });
    return response.data;
  }

  async deleteHistoryItem(historyId: number): Promise<{ id: number }> {
    const response = await this.api.delete(`/prompts/history/${historyId}`);
    return response.data;
  }

  async deleteHistoryItemsBulk(ids: number[]): Promise<{ deleted: any }> {
    const params = new URLSearchParams();
    ids.forEach(id => params.append('ids[]', id.toString()));
    const response = await this.api.delete('/prompts/history', { params });
    return response.data;
  }

  // ========== CONTEXTES / PERSONAS ==========

  async getPersonas(): Promise<Persona[]> {
    const response = await this.api.get('/contexts');
    return response.data;
  }

  async getUserPersonas(): Promise<Persona[]> {
    return this.getPersonas();
  }

  async createPersona(title: string, content: string, description: string | null, category: string | null): Promise<Persona> {
    const response = await this.api.post('/contexts', { title, content, description, category });
    return response.data;
  }

  async updatePersona(personaId: string, updates: Partial<Persona>): Promise<Persona> {
    const response = await this.api.patch(`/contexts/${personaId}`, updates);
    return response.data;
  }

  async deletePersona(personaId: string): Promise<void> {
    await this.api.delete(`/contexts/${personaId}`);
  }

  // ========== COMMUNAUTÉ & INTERACTIONS ==========

  async getCommunityPrompts(params?: ExplorePromptsParams): Promise<ExplorePromptsResponse> {
    const response = await this.api.get<ExplorePromptsResponse>('/prompts/explore', { params });
    return response.data;
  }

  async publishCommunityPrompt(payload: {
    title: string;
    content: string;
    description?: string | null;
    category?: string | null;
    is_public?: boolean;
    is_published?: boolean;
    tags?: string[] | null;
    original_content?: string | null;
  }): Promise<CommunityPrompt> {
    const response = await this.api.post('/prompts/publish', payload);
    return response.data;
  }

  /**
   * PATCH /prompts/{id}
   * Partially update prompt attributes (is_published, is_public).
   * Returns { id: string; is_published: boolean }
   */
  async patchPrompt(
    promptId: string,
    payload: { is_published?: boolean; is_public?: boolean }
  ): Promise<{ id: string; is_published: boolean }> {
    const response = await this.api.patch(`/prompts/${promptId}`, payload);
    return response.data;
  }

  /**
   * PATCH /prompts/{id}/publish
   * Publish an already-created prompt and update its metadata (title, description, tags).
   * Returns the prompt ID as a string.
   */
  async updatePublishedPrompt(
    promptId: string,
    updates: { title: string; description?: string | null; tags?: string[] | null }
  ): Promise<string> {
    const response = await this.api.patch(`/prompts/${promptId}/publish`, updates);
    return response.data;
  }

  /**
   * PATCH /prompts/{id}/unpublish
   * Remove a prompt from the community feed.
   * Returns { success: boolean }
   */
  async unpublishPrompt(promptId: string): Promise<{ success: boolean }> {
    const response = await this.api.patch(`/prompts/${promptId}/unpublish`);
    return response.data;
  }

  async copyCommunityPrompt(promptId: string): Promise<{ success: boolean; copies_count: number }> {
    const response = await this.api.post(`/prompts/${promptId}/copy`);
    return response.data;
  }

  async ratePrompt(promptId: string, rating: number): Promise<{ success: boolean; average_rating: number; ratings_count: number }> {
    const response = await this.api.post(`/prompts/${promptId}/rate`, { rating });
    return response.data;
  }

  async assignFolderToPrompt(promptId: string, folderId: string | null): Promise<{ success: boolean }> {
    const response = await this.api.patch(`/prompts/${promptId}/folder`, { folder_id: folderId });
    return response.data;
  }

  async checkPromptReportStatus(promptId: string): Promise<void> {
    const response = await this.api.get(`/prompts/${promptId}/report/check`);
    return response.data;
  }

  async reportPrompt(promptId: string, reason: ReportReason, additionalInfo?: string | null): Promise<{ success: boolean }> {
    const response = await this.api.post(`/prompts/${promptId}/report`, {
      reason,
      additional_info: additionalInfo
    });
    return response.data;
  }

  async getPromptComments(promptId: string): Promise<PromptComment[]> {
    const response = await this.api.get(`/prompts/${promptId}/comments`);
    return response.data;
  }

  async addPromptComment(promptId: string, content: string): Promise<PromptComment> {
    const response = await this.api.post(`/prompts/${promptId}/comments`, { content });
    return response.data;
  }

  // ========== DOSSIERS & BIBLIOTHÈQUE ==========

  async getFolders(): Promise<PromptFolder[]> {
    const response = await this.api.get('/library/folders');
    return response.data;
  }

  async createFolder(name: string, color: string | null): Promise<PromptFolder> {
    const response = await this.api.post('/library/folders', { name, color });
    return response.data;
  }

  async updateFolder(folderId: string, name: string, color: string | null): Promise<{ id: string; name: string; color: string | null }> {
    const response = await this.api.patch(`/library/folders/${folderId}`, { name, color });
    return response.data;
  }

  async deleteFolder(folderId: string): Promise<{ success: boolean }> {
    const response = await this.api.delete(`/library/folders/${folderId}`);
    return response.data;
  }

  async getPromptsInFolder(folderId: string): Promise<SavedPrompt[]> {
    const response = await this.api.get(`/library/folders/${folderId}/prompts`);
    return response.data;
  }

  async getCreatedPromptsInFolder(folderId: string): Promise<string[]> {
    const response = await this.api.get(`/library/folders/${folderId}/created`);
    return response.data;
  }

  async getSavedPrompts(folderId?: string): Promise<SavedPrompt[]> {
    const response = await this.api.get('/library/saved', {
      params: folderId ? { folder_id: folderId } : undefined
    });
    return response.data;
  }

  async savePromptToLibrary(promptId: string, folderId: string | null): Promise<string> {
    const response = await this.api.post('/library/saved', {
      prompt_id: promptId,
      folder_id: folderId
    });
    return response.data;
  }

  async moveSavedPrompt(savedPromptId: string, folderId: string | null): Promise<{ success: boolean }> {
    const response = await this.api.patch(`/library/saved/${savedPromptId}/move`, { folder_id: folderId });
    return response.data;
  }

  async removeSavedPrompt(savedPromptId: string): Promise<{ success: boolean }> {
    const response = await this.api.delete(`/library/saved/${savedPromptId}`);
    return response.data;
  }

  // async getCreatedPrompts(folderId?: string): Promise<string[]> {
  //   const response = await this.api.get('/library/created', {
  //     params: folderId !== undefined ? { folder_id: folderId } : undefined
  //   });
  //   return response.data;
  // }
  /**
   * GET /library/created
   * Renvoie les prompts créés (authored) par l'utilisateur, avec toutes leurs métadonnées.
   */
  async getCreatedPrompts(folderId?: string): Promise<CreatorPromptItem[]> {
    const response = await this.api.get('/library/created', {
      params: folderId !== undefined ? { folder_id: folderId } : undefined
    });
    return response.data;
  }

  // ========== SOCIAL — FOLLOWERS / FOLLOWING (/users) ==========

  async getFollowers(): Promise<any[]> {
    const response = await this.api.get('/users/followers');
    return response.data;
  }

  async getFollowing(): Promise<any[]> {
    const response = await this.api.get('/users/following');
    return response.data;
  }

  // ========== SUIVI CRÉATEURS ET CONTACT ==========

  async followCreator(userId: number): Promise<{ is_following: boolean; followers_count: number }> {
    const response = await this.api.post(`/creators/${userId}/follow`);
    return response.data;
  }

  async unfollowCreator(userId: number): Promise<{ is_following: boolean; followers_count: number }> {
    const response = await this.api.delete(`/creators/${userId}/follow`);
    return response.data;
  }

  async sendContactMessage(payload: { name: string; email: string; subject: string; message: string }): Promise<{ success: boolean }> {
    const response = await this.api.post('/contact', payload);
    return response.data;
  }

  // ============================================================================
  // 🌍 PUBLIC USER / CREATOR PROFILE
  // ============================================================================

  /**
   * GET /users/{user}
   * Profil public basique — utile pour un affichage léger (ex: preview dans une liste).
   */
  async getPublicUserProfile(userId: number): Promise<{ user: PublicUserProfile }> {
    const response = await this.api.get(`/users/${userId}`);
    return response.data;
  }

  /**
   * GET /creators/{user}
   * Profil créateur complet : stats (exp, level, badge, followers…) + prompts + contexts.
   * À utiliser pour UserProfileScreen.
   */
  async getCreatorProfile(userId: number): Promise<CreatorProfileResponse> {
    const response = await this.api.get(`/creators/${userId}`);
    return response.data;
  }

  /**
   * GET /creators/{user}/prompts
   * Prompts publiés d'un créateur, paginés.
   */
  async getCreatorPrompts(userId: number, page = 1): Promise<PaginatedApiResponse<CreatorPromptItem>> {
    const response = await this.api.get(`/creators/${userId}/prompts`, { params: { page } });
    return response.data;
  }

  /**
   * GET /creators/{user}/contexts
   * Contexts publics d'un créateur, paginés.
   */
  async getCreatorContexts(userId: number, page = 1): Promise<PaginatedApiResponse<CreatorContext>> {
    const response = await this.api.get(`/creators/${userId}/contexts`, { params: { page } });
    return response.data;
  }

  // ============================================================================
  // 👤 PROFIL & PARAMÈTRES DÉTAILLÉS
  // ============================================================================

  /**
   * GET /users/me/profile
   * Récupère toutes les settings du profil (infos user, préférences de notif,
   * genai tools/use cases disponibles + sélectionnés, progression de la récompense).
   */
  async getProfileSettings(): Promise<ProfileSettingsResponse> {
    const response = await this.api.get('/users/me/profile');
    return response.data;
  }

  /**
   * PATCH /users/me/profile
   * Met à jour le profil (multipart/form-data car avatar potentiellement inclus).
   */
  async updateProfile(payload: UpdateProfilePayload): Promise<UpdateProfileResponse> {
    const formData = new FormData();
    formData.append('name', payload.name);
    formData.append('email', payload.email);
    formData.append('username', payload.username);

    if (payload.bio != null) formData.append('bio', payload.bio);
    if (payload.website != null) formData.append('website', payload.website);
    if (payload.location != null) formData.append('location', payload.location);
    if (payload.job_title != null) formData.append('job_title', payload.job_title);
    if (payload.sector != null) formData.append('sector', payload.sector);
    if (payload.company_description != null) formData.append('company_description', payload.company_description);

    if (payload.avatar) {
      // @ts-expect-error RN FormData accepte { uri, name, type }
      formData.append('avatar', payload.avatar);
    }

    payload.genai_tool_ids?.forEach(id => formData.append('genai_tool_ids[]', String(id)));
    payload.use_case_ids?.forEach(id => formData.append('use_case_ids[]', String(id)));

    const response = await this.api.patch('/users/me/profile', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    });
    return response.data;
  }

  /**
   * PATCH /users/me/password
   */
  async updatePassword(
    currentPassword: string,
    password: string,
    passwordConfirmation: string
  ): Promise<{ message: string }> {
    const response = await this.api.patch('/users/me/password', {
      current_password: currentPassword,
      password,
      password_confirmation: passwordConfirmation
    });
    return response.data;
  }

  /**
   * POST /users/me/email
   * Envoie un email de vérification vers la nouvelle adresse (le changement n'est
   * effectif qu'après confirmation).
   */
  async requestEmailChange(email: string, password: string): Promise<{ message: string }> {
    const response = await this.api.post('/users/me/email', { email, password });
    return response.data;
  }

  // ========== PARAMÈTRES UTILISATEUR ==========

  /**
   * PATCH /users/me/settings
   * Met à jour le thème, la langue et/ou les préférences de notifications de l'utilisateur.
   * Tous les champs sont optionnels — n'envoyer que ce qui doit changer.
   *
   * notificationPreferences accepte un tableau parmi :
   * 'email_enabled' | 'in_app_enabled' | 'notify_comments' | 'notify_followers' |
   * 'notify_ratings' | 'notify_copies' | 'notify_weekly_digest'
   */
  async updateUserSettings(payload: {
    theme?: 'system' | 'light' | 'dark' | null;
    locale?: string | null;
    notificationPreferences?: string[] | null;
  }): Promise<{ message: string }> {
    const response = await this.api.patch('/users/me/settings', payload);
    return response.data;
  }
}

export default new ApiService();