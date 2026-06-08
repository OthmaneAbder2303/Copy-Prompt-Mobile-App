/**
 * ENDPOINTS PRINCIPALES DU BACKEND
 * Source: Structure API du projet
 * 
 * Documentation complète de tous les endpoints API
 * avec authentification, rate limiting et descriptions
 */

// ========== AUTHENTIFICATION (API-01 à API-04) ==========

/**
 * API-01: Connexion / Inscription
 * POST /v1/auth/signin
 * 
 * @description Connexion (Apple/Google/Email)
 * @method POST
 * @auth Non
 * @rateLimit 10 req/min/IP
 * @param email {string}
 * @param password {string}
 * @param provider {enum} 'apple' | 'google' | 'email'
 * @returns {AuthResponse}
 */
export const AUTH_SIGNIN = '/v1/auth/signin';

/**
 * API-02: Refresh JWT Token
 * POST /v1/auth/refresh
 * 
 * @description Renouvellement du token d'accès
 * @method POST
 * @auth Refresh Token
 * @rateLimit 30 req/min/user
 * @returns {AuthResponse}
 */
export const AUTH_REFRESH = '/v1/auth/refresh';

/**
 * API-03: Déconnexion + Invalidation Token
 * POST /v1/auth/signout
 * 
 * @description Déconnexion et invalidation du token
 * @method POST
 * @auth JWT
 * @rateLimit 20 req/min/user
 * @returns {void}
 */
export const AUTH_SIGNOUT = '/v1/auth/signout';

/**
 * API-04: Suppression de Compte
 * DELETE /v1/user/delete-account
 * 
 * @description Suppression complète du compte (RGPD)
 * @method DELETE
 * @auth JWT + Plan check
 * @rateLimit 5 req/jour/user
 * @param password {string} Confirmation du mot de passe
 * @returns {void}
 */
export const USER_DELETE_ACCOUNT = '/v1/user/delete-account';

// ========== PROMPTS ENHANCEMENT (API-05) ==========

/**
 * API-05: Amélioration de Prompt CORE
 * POST /v1/prompts/enhance
 * 
 * @description Amélioration de prompt selon persona sélectionné
 * @method POST
 * @auth JWT
 * @rateLimit Selon plan (201+, 500), Premium 300, Pro illimité
 * @param text {string} Prompt original
 * @param persona_id {string} ID persona sélectionné
 * @param system {string} Système d'amélioration
 * @returns {PromptHistory}
 */
export const PROMPTS_ENHANCE = '/v1/prompts/enhance';

// ========== HISTORIQUE PROMPTS (API-06 à API-07) ==========

/**
 * API-06: Récupération Historique Paginé
 * GET /v1/prompts/history
 * 
 * @description Liste l'historique des prompts améliorés (paginée)
 * @method GET
 * @auth JWT
 * @rateLimit 60 req/min/user
 * @query page {number}
 * @query limit {number}
 * @returns {PaginatedResponse<PromptHistory>}
 */
export const PROMPTS_HISTORY = '/v1/prompts/history';

/**
 * API-07: Suppression Item Historique
 * DELETE /v1/prompts/history/:id
 * 
 * @description Suppression d'un item de l'historique
 * @method DELETE
 * @auth JWT
 * @rateLimit 60 req/min/user
 * @param id {string} ID du prompt
 * @returns {void}
 */
export const PROMPTS_HISTORY_DELETE = '/v1/prompts/history/:id';

/**
 * API-08: Gestion des prompts favoris
 * POST / DELETE /v1/prompts/favorites
 * * @description Ajouter ou retirer un prompt des favoris
 * @method POST | DELETE
 * @auth JWT
 * @rateLimit 60 req/min/user
 * @returns {void}
 */
export const PROMPTS_FAVORITES = '/v1/prompts/favorites';

// ========== GESTION PERSONAS (API-09 à API-11) ==========

/**
 * API-09: Liste des Personas
 * GET /v1/personas
 * 
 * @description Liste (default + user)
 * @method GET
 * @auth JWT
 * @rateLimit 60 req/min/user
 * @returns {Persona[]}
 */
export const PERSONAS_LIST = '/v1/personas';

/**
 * API-10: Création Persona Custom
 * POST /v1/personas
 * 
 * @description Création persona custom (Premium/Pro)
 * @method POST
 * @auth JWT + Plan check
 * @rateLimit 20 req/min/user
 * @param name {string}
 * @param prompt {string}
 * @param system {string}
 * @param icon {string}
 * @param color {string}
 * @returns {Persona}
 */
export const PERSONAS_CREATE = '/v1/personas';

/**
 * API-11: Modification / Suppression Persona
 * PUT / DELETE /v1/personas/:id
 * 
 * @description Modification ou suppression persona custom
 * @method PUT | DELETE
 * @auth JWT
 * @rateLimit 60 req/min/user
 * @param id {string} Persona ID
 * @returns {Persona | void}
 */
export const PERSONAS_UPDATE = '/v1/personas/:id';
export const PERSONAS_DELETE = '/v1/personas/:id';

// ========== WISHLIST OTA (API-12) ==========

/**
 * API-12: Récupération Wishlist LLM OTA
 * GET /v1/llms/whitelist
 * 
 * @description Récupération whitelist LLM (OTA compatible)
 * @method GET
 * @auth JWT
 * @rateLimit 10 req/min/user
 * @returns {OtaWishlist[]}
 */
export const LLMS_WHITELIST = '/v1/llms/whitelist';

// ========== PROFIL UTILISATEUR (API-13 à API-14) ==========

/**
 * API-13: Récupération Profil Utilisateur
 * GET / PATCH /v1/user/me
 * 
 * @description Récupération ou modification profil utilisateur
 * @method GET | PATCH
 * @auth JWT
 * @rateLimit 60 req/min/user
 * @returns {User}
 */
export const USER_PROFILE = '/v1/user/me';

/**
 * API-14: Quota Restant Journalier
 * GET /v1/user/quota
 * 
 * @description Suivi quota restant journalier
 * @method GET
 * @auth JWT
 * @rateLimit 120 req/min/user
 * @returns {UsageQuota}
 */
export const USER_QUOTA = '/v1/user/quota';

// ========== ABONNEMENT BILLING (API-15 à API-19) ==========

/**
 * API-15: Abonnement via Webhook Stores
 * POST /v1/billing/subscribe
 * 
 * @description Abonnement via webhook stores
 * @method POST
 * @auth JWT + Store receipt
 * @rateLimit 10 req/min/user
 * @param store {enum} 'ios' | 'android' | 'web'
 * @param receipt {string} Receipt/Token
 * @returns {Subscription}
 */
export const BILLING_SUBSCRIBE = '/v1/billing/subscribe';

/**
 * API-16: Liste Factures PDF
 * GET /v1/billing/invoices
 * 
 * @description Récupération liste factures PDF
 * @method GET
 * @auth JWT
 * @rateLimit 30 req/min/user
 * @returns {Invoice[]}
 */
export const BILLING_INVOICES = '/v1/billing/invoices';

/**
 * API-17: Webhook Stripe
 * POST /v1/billing/webhooks/stripe
 * 
 * @description Webhook Stripe pour paiements
 * @method POST
 * @auth Signature Stripe
 * @rateLimit —
 * @returns {void}
 */
export const BILLING_WEBHOOK_STRIPE = '/v1/billing/webhooks/stripe';

/**
 * API-18: Webhook Apple App Store Server
 * POST /v1/billing/webhooks/apple
 * 
 * @description Webhook Apple pour in-app purchases
 * @method POST
 * @auth Signature Apple
 * @rateLimit —
 * @returns {void}
 */
export const BILLING_WEBHOOK_APPLE = '/v1/billing/webhooks/apple';

/**
 * API-19: Webhook Google Play
 * POST /v1/billing/webhooks/google
 * 
 * @description Webhook Google Play pour in-app purchases
 * @method POST
 * @auth Signature Google
 * @rateLimit —
 * @returns {void}
 */
export const BILLING_WEBHOOK_GOOGLE = '/v1/billing/webhooks/google';

// ========== FEEDBACK & SUPPORT (API-20 à API-24) ==========

/**
 * API-20: Signalement Bug / Suggestion
 * POST /v1/feedback
 * 
 * @description Signalement bug ou suggestion
 * @method POST
 * @auth JWT
 * @rateLimit 10 req/min/user
 * @param title {string}
 * @param description {string}
 * @param type {enum} 'bug' | 'feature_request' | 'feedback'
 * @returns {void}
 */
export const FEEDBACK_SUBMIT = '/v1/feedback';

/**
 * API-21: Demande Export Données (RGPD)
 * POST /v1/report
 * 
 * @description Demande export données (RGPD)
 * @method POST
 * @auth JWT
 * @rateLimit 3 req/jour/user
 * @param type {enum} 'export' | 'delete'
 * @returns {RgpdRequest}
 */
export const REPORT_RGPD = '/v1/report';

/**
 * API-22: Templates Publiques
 * GET /v1/templates
 * 
 * @description Bibliothèque de templates publiques
 * @method GET
 * @auth JWT
 * @rateLimit 60 req/min/user
 * @returns {any[]} Templates
 */
export const TEMPLATES_LIST = '/v1/templates';

/**
 * API-23: Analytics Events (Batch)
 * POST /v1/analytics/event
 * 
 * @description Envoi événements analytics (batch)
 * @method POST
 * @auth JWT
 * @rateLimit 100 req/min/user
 * @param events {AnalyticsEvent[]}
 * @returns {void}
 */
export const ANALYTICS_EVENTS = '/v1/analytics/event';

/**
 * API-24: Suggestion Nouveau LLM
 * POST /v1/llms/suggest
 * 
 * @description Suggérer un nouveau LLM à ajouter
 * @method POST
 * @auth JWT
 * @rateLimit 5 req/jour/user
 * @param llm_name {string}
 * @param description {string}
 * @param url {string}
 * @returns {void}
 */
export const LLMS_SUGGEST = '/v1/llms/suggest';

// ========== SANTÉ SYSTÈME (API-25) ==========

/**
 * API-25: Healthcheck Infra
 * GET /v1/health
 * 
 * @description Vérification santé infrastructure
 * @method GET
 * @auth Non
 * @rateLimit —
 * @returns {HealthStatus}
 */
export const HEALTH_CHECK = '/v1/health';

// ========== CONFIGURATION URLS ==========
export const API_CONFIG = {
  baseURL: process.env.EXPO_PUBLIC_API_URL || 'https://api.cp-mobile.com',
  version: 'v1',
  timeout: 10000,
  retryAttempts: 3,
  retryDelay: 1000,
};

// ========== RATES LIMITS SUMMARY ==========
export const RATE_LIMITS = {
  auth: { signin: '10 req/min/IP', refresh: '30 req/min/user', signout: '20 req/min/user' },
  prompts: { enhance: 'Plan-dependent', history: '60 req/min/user' },
  personas: { list: '60 req/min/user', create: '20 req/min/user', update: '60 req/min/user' },
  user: { profile: '60 req/min/user', quota: '120 req/min/user' },
  billing: { subscribe: '10 req/min/user', invoices: '30 req/min/user' },
  feedback: { submit: '10 req/min/user' },
  analytics: { events: '100 req/min/user' },
};

// ========== PLANS FEATURES ==========
export const PLANS_FEATURES = {
  free: {
    monthlyRequests: 50,
    customPersonas: false,
    analyticsBasic: true,
    supportEmail: true,
    priceMonthly: 0,
    priceYearly: 0,
  },
  premium: {
    monthlyRequests: 500,
    customPersonas: true,
    analyticsAdvanced: true,
    supportPriority: true,
    priceMonthly: 9.99,
    priceYearly: 99.99,
  },
  pro: {
    monthlyRequests: Infinity,
    customPersonas: true,
    analyticsAdvanced: true,
    supportPriority: true,
    apiAccess: true,
    priceMonthly: 29.99,
    priceYearly: 299.99,
  },
};
