import React, { useEffect, useState, useRef, useCallback } from 'react';
import {
  View,
  ScrollView,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Switch,
  Alert,
  StatusBar,
  TextInput,
  Dimensions,
  Animated,
  Easing,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext'; 
import { usePremium } from '../../context/PremiumContext';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ApiService from '../../services/ApiService'; 
import {
  User,
  NotificationPreferences,
  ProfileSettingsResponse,
  UpdateProfilePayload,
  CreatorPromptItem,
  Persona,
  ExplorePrompt,
} from '../../types';
import { useTranslation } from 'react-i18next';
import { SupportedLanguage, useLanguage } from '../../context/LanguageContext';
import '../../../global.css';

type SettingsTab = 'profile' | 'history' | 'security' | 'notifications' | 'preferences' | 'data' | 'plan';

// ── Validation constants aligned with backend (PATCH /users/me/profile) ───
const LIMITS = {
  name: 255,
  username: 30,
  location: 255,
  website: 255,
  jobTitle: 100,
  sector: 100,
  bio: 500,
  companyDescription: 1000,
};
const USERNAME_PATTERN = /^[A-Za-z0-9._-]+$/;

// ─── Animated counter hook ────────────────────────────────────────────────────
function useAnimatedCounter(target: number, duration = 800) {
  const [display, setDisplay] = useState(0);
  const animRef = useRef<Animated.Value>(new Animated.Value(0));

  useEffect(() => {
    animRef.current.setValue(0);
    const listener = animRef.current.addListener(({ value }) => {
      setDisplay(Math.round(value));
    });
    Animated.timing(animRef.current, {
      toValue: target,
      duration,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
    return () => animRef.current.removeListener(listener);
  }, [target, duration]);

  return display;
}

// ─── Fade + slide-up hook ─────────────────────────────────────────────────────
function useFadeSlide(delay = 0) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 420,
        delay,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 420,
        delay,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  return { opacity, transform: [{ translateY }] };
}

// ─── Bounce-tap button ────────────────────────────────────────────────────────
function BounceTag({
  label,
  selected,
  onPress,
  theme,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  theme: any;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.88, duration: 80, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, useNativeDriver: true, bounciness: 12 }),
    ]).start();
    onPress();
  };

  return (
    <TouchableOpacity activeOpacity={1} onPress={handlePress}>
      <Animated.View
        style={{
          transform: [{ scale }],
          borderWidth: 1,
          borderColor: selected ? theme.primary : theme.border,
          backgroundColor: selected ? theme.primary : 'transparent',
          paddingHorizontal: 12,
          paddingVertical: 7,
          borderRadius: 999,
          marginRight: 8,
          marginBottom: 8,
        }}
      >
        <Text style={{ color: selected ? '#fff' : theme.text, fontSize: 13 }}>{label}</Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

// ─── Spinning gradient ring avatar ───────────────────────────────────────────
function SpinningAvatar({ initials, primary }: { initials: string; primary: string }) {
  const spin = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 3200,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    ).start();
  }, []);

  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  return (
    <View style={{ width: 64, height: 64, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={{
          position: 'absolute',
          width: 64,
          height: 64,
          borderRadius: 32,
          borderWidth: 2.5,
          borderColor: 'transparent',
          borderTopColor: primary,
          borderRightColor: primary + '55',
          transform: [{ rotate }],
        }}
      />
      <View
        style={{
          width: 54,
          height: 54,
          borderRadius: 27,
          backgroundColor: primary + '22',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ color: primary, fontSize: 18, fontWeight: '700' }}>{initials}</Text>
      </View>
    </View>
  );
}

// ─── Animated XP / progress bar ──────────────────────────────────────────────
function XPBar({ pct, theme, isDarkMode }: { pct: number; theme: any; isDarkMode: boolean }) {
  const width = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(width, {
      toValue: pct,
      duration: 900,
      delay: 300,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [pct]);

  const widthPct = width.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] });

  return (
    <View
      style={{
        height: 6,
        borderRadius: 3,
        backgroundColor: isDarkMode ? 'rgba(255,255,255,0.08)' : '#E5E5EA',
        overflow: 'hidden',
      }}
    >
      <Animated.View
        style={{
          height: '100%',
          borderRadius: 3,
          backgroundColor: theme.primary,
          width: widthPct,
        }}
      />
    </View>
  );
}

// ─── Animated stat card ───────────────────────────────────────────────────────
function StatCard({
  value,
  label,
  theme,
  delay,
}: {
  value: number;
  label: string;
  theme: any;
  delay: number;
}) {
  const anim = useFadeSlide(delay);
  const displayed = useAnimatedCounter(value, 700);

  return (
    <Animated.View style={[{ alignItems: 'center', flex: 1 }, anim]}>
      <Text style={{ fontSize: 18, fontWeight: '700', color: theme.text }}>{displayed}</Text>
      <Text style={{ fontSize: 11, color: theme.subtext, marginTop: 2 }}>{label}</Text>
    </Animated.View>
  );
}

// ─── Tabs definition ──────────────────────────────────────────────────────────
const TABS: { id: SettingsTab; labelKey: string }[] = [
  { id: 'profile', labelKey: 'profile.tabs.profile' },
  { id: 'history', labelKey: 'profile.tabs.history' },
  { id: 'security', labelKey: 'profile.tabs.security' },
  { id: 'notifications', labelKey: 'profile.tabs.notifications' },
  { id: 'preferences', labelKey: 'profile.tabs.preferences' },
  { id: 'data', labelKey: 'profile.tabs.data' },
  { id: 'plan', labelKey: 'profile.tabs.plan' },
];

// ─── Save button with success state ──────────────────────────────────────────
function SaveButton({
  label,
  onPress,
  theme,
}: {
  label: string;
  onPress: () => Promise<void>;
  theme: any;
}) {
  const { t } = useTranslation();
  const [saved, setSaved] = useState(false);
  const scale = useRef(new Animated.Value(1)).current;
  const pulse = useRef(new Animated.Value(1)).current;

  const handlePress = async () => {
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.96, duration: 80, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, useNativeDriver: true }),
    ]).start();

    Animated.sequence([
      Animated.timing(pulse, { toValue: 1.06, duration: 120, useNativeDriver: true }),
      Animated.spring(pulse, { toValue: 1, useNativeDriver: true }),
    ]).start();

    await onPress();
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <TouchableOpacity activeOpacity={1} onPress={handlePress}>
      <Animated.View
        style={{
          height: 48,
          borderRadius: 12,
          backgroundColor: saved ? '#22C55E' : theme.primary,
          justifyContent: 'center',
          alignItems: 'center',
          marginTop: 24,
          transform: [{ scale }],
        }}
      >
        <Text style={{ color: '#fff', fontWeight: '700', fontSize: 15 }}>
          {saved ? `✓ ${t('common.saved')}` : label}
        </Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

// ─── Danger button (destructive action, e.g. revoke all sessions) ───────────
function DangerButton({
  label,
  onPress,
  outline = true,
}: {
  label: string;
  onPress: () => void;
  outline?: boolean;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      style={{
        height: 44,
        borderRadius: 10,
        marginTop: 12,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: outline ? 1 : 0,
        borderColor: '#FF3B30',
        backgroundColor: outline ? 'transparent' : '#FF3B30',
      }}
    >
      <Text style={{ fontWeight: '700', color: outline ? '#FF3B30' : '#fff' }}>{label}</Text>
    </TouchableOpacity>
  );
}

// ─── Tab content fade wrapper ─────────────────────────────────────────────────
function TabPane({ children }: { children: React.ReactNode }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(10)).current;

  useEffect(() => {
    opacity.setValue(0);
    translateY.setValue(10);
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 280, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 280, easing: Easing.out(Easing.quad), useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <Animated.View style={{ opacity, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
}

const DEFAULT_NOTIF_PREFS: NotificationPreferences = {
  email_enabled: true,
  in_app_enabled: true,
  notify_comments: true,
  notify_followers: true,
  notify_ratings: true,
  notify_copies: true,
  notify_weekly_digest: false,
};

// ─── Main screen ──────────────────────────────────────────────────────────────
export default function ProfileScreen({ navigation }: { navigation: any }) {
  const { logout } = useAuth();
  const { theme, isDarkMode, toggleTheme } = useTheme(); 
  const { fetchSubscription } = usePremium();
  const { language, setLanguage } = useLanguage();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');

  // GET /user → identité + stats/plan/rôle (affichés dans le header)
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [promptsCount, setPromptsCount] = useState(0);
  const [historyCount, setHistoryCount] = useState(0);
  const [contextsCount, setContextsCount] = useState(0);

  // GET /users/me/profile → tout ce qui concerne les settings détaillés du compte
  const [profileSettings, setProfileSettings] = useState<ProfileSettingsResponse | null>(null);

  // ── Historique : prompts créés (GET /library/created) + contexts créés (GET /contexts) ──
  const [createdPrompts, setCreatedPrompts] = useState<CreatorPromptItem[]>([]);
  const [createdContexts, setCreatedContexts] = useState<Persona[]>([]);
  const [loadingLibrary, setLoadingLibrary] = useState(false);
  const [librarySubTab, setLibrarySubTab] = useState<'prompts' | 'contexts'>('prompts');

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [location, setLocation] = useState('');
  const [website, setWebsite] = useState('');
  const [bio, setBio] = useState('');

  const [jobTitle, setJobTitle] = useState('');
  const [sector, setSector] = useState('');
  const [companyDescription, setCompanyDescription] = useState('');

  // IDs sélectionnés parmi les listes renvoyées par /users/me/profile
  const [selectedTools, setSelectedTools] = useState<number[]>([]);
  const [selectedUseCases, setSelectedUseCases] = useState<number[]>([]);

  const [newEmail, setNewEmail] = useState('');
  const [confirmEmailPassword, setConfirmEmailPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Préférences de notification — reflètent directement la forme attendue par le backend
  const [notifPrefs, setNotifPrefs] = useState<NotificationPreferences>(DEFAULT_NOTIF_PREFS);

  const [profileLanguage, setProfileLanguage] = useState<SupportedLanguage>(language);

  // Header slide down
  const headerAnim = useFadeSlide(0);
  const cardAnim = useFadeSlide(80);

  useEffect(() => {
    loadBackendData();
    loadProfileSettings();
    loadCounts();
  }, []);

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser?.locale) setProfileLanguage(currentUser.locale as SupportedLanguage);
    else setProfileLanguage(language);
  }, [language, currentUser]);

  // ── GET /user : identité de base + statistiques/plan pour le header ──────────
  const loadBackendData = async () => {
    try {
      setLoading(true);
      setError(null);

      // getUserProfile now throws on 401 (no silent fallback), so a stale/expired
      // session will be caught below and the user is redirected to login.
      const profile = await ApiService.getUserProfile();
      if (!profile || !profile.id) {
        throw new Error("Profil incomplet");
      }
      setCurrentUser(profile);

      setFullName(prev => prev || profile.name || '');
      setUsername(prev => prev || (profile.username ? `@${profile.username.replace('@', '')}` : ''));

    } catch (err: any) {
      // 401 → tokens already cleared by ApiService response interceptor.
      // Any other error: show a user-facing message.
      if (err?.response?.status === 401) {
        // Session expired — the response interceptor cleared tokens, just log out.
        console.warn('Session expired, logging out.');
        await logout();
      } else {
        console.error('Error loading profile data:', err);
        const msg = t('profile.alerts.loadError');
        setError(msg);
        Alert.alert(t('common.error'), msg);
      }
    } finally {
      setLoading(false);
    }
  };

  // ── GET /users/me/profile : formulaire complet + préférences + outils/cas d'usage ──
  const loadProfileSettings = async () => {
    try {
      const settings = await ApiService.getProfileSettings();
      setProfileSettings(settings);

      setFullName(settings.user.name || '');
      setUsername(settings.user.username ? `@${settings.user.username.replace('@', '')}` : '');
      setBio(settings.user.bio || '');
      setLocation(settings.user.location || '');
      setWebsite(settings.user.website || '');
      setJobTitle(settings.user.job_title || '');
      setSector(settings.user.sector || '');
      setCompanyDescription(settings.user.company_description || '');

      setSelectedTools(settings.userGenaiToolIds || []);
      setSelectedUseCases(settings.userUseCaseIds || []);
      setNotifPrefs(settings.notificationPreferences || DEFAULT_NOTIF_PREFS);

      if (settings.locale === 'en' || settings.locale === 'fr') {
        setProfileLanguage(settings.locale as SupportedLanguage);
      }
    } catch (err) {
      console.error('Error loading profile settings:', err);
    }
  };

  // ── GET /library/created + GET /prompts/history + GET /contexts : compteurs + historique ──
  // Ces appels renvoient des collections ; on garde à la fois leur taille (pour les compteurs
  // du header) et leur contenu complet (pour l'onglet Historique).
  const loadCounts = async () => {
    try {
      setLoadingLibrary(true);
      const [created, history, contexts] = await Promise.all([
        ApiService.getCreatedPrompts().catch(() => []),
        ApiService.getPromptHistory(1, 1).catch(() => null),
        ApiService.getUserPersonas().catch(() => []),
      ]);

      const createdList = Array.isArray(created) ? created : [];
      setCreatedPrompts(createdList);
      setPromptsCount(createdList.length);

      setHistoryCount(history?.total ?? 0);

      const contextsList = Array.isArray(contexts) ? contexts : [];
      setCreatedContexts(contextsList);
      setContextsCount(contextsList.length);
    } catch (err) {
      console.error('Error loading counts:', err);
    } finally {
      setLoadingLibrary(false);
    }
  };

  if (loading && !currentUser) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.background }}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  if (error && !currentUser) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.background, paddingHorizontal: 24 }}>
        <Text style={{ color: theme.text, marginBottom: 10, textAlign: 'center' }}>{error}</Text>
        <TouchableOpacity onPress={loadBackendData} style={{ padding: 10, backgroundColor: theme.primary, borderRadius: 8 }}>
          <Text style={{ color: '#fff' }}>{t('common.retry')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Si currentUser est null, on ne rend rien ou un placeholder, mais pas un écran vide cassé
  if (!currentUser) return null;

  const toggleTool = (id: number) =>
    setSelectedTools(prev => prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id]);

  const toggleUseCase = (id: number) =>
    setSelectedUseCases(prev => prev.includes(id) ? prev.filter(u => u !== id) : [...prev, id]);

  const handleLanguagePreferenceChange = async (next: SupportedLanguage) => {
    setProfileLanguage(next);
    await setLanguage(next);
    if (currentUser) {
      const updated = { ...currentUser, locale: next };
      setCurrentUser(updated);
      await ApiService.updateUserLocalData(updated);
    }
    try {
      // PATCH /users/me/settings — body: { locale }
      await ApiService.updateUserSettings({ locale: next });
    } catch (err) {
      console.error('Error syncing locale with backend:', err);
    }
  };

  const handleThemeChange = async (nextDark: boolean) => {
    if (isDarkMode === nextDark) return;
    toggleTheme();
    try {
      // PATCH /users/me/settings — body: { theme: 'light' | 'dark' | 'system' }
      await ApiService.updateUserSettings({ theme: nextDark ? 'dark' : 'light' });
    } catch (err) {
      console.error('Error syncing theme with backend:', err);
    }
  };

  // ── Validation locale alignée sur PATCH /users/me/profile (multipart) ──────
  // name: maxLength 255 | username: ^[A-Za-z0-9._-]+$, 3-30 | email: required, format email
  const validateProfileForm = (): string | null => {
    if (!fullName.trim()) return t('profile.alerts.requiredName');
    if (fullName.length > LIMITS.name) return t('profile.alerts.nameTooLong');

    const cleanUsername = username.replace('@', '').trim();
    if (cleanUsername.length > 0) {
      if (cleanUsername.length < 3 || cleanUsername.length > LIMITS.username) {
        return t('profile.alerts.usernameLength');
      }
      if (!USERNAME_PATTERN.test(cleanUsername)) {
        return t('profile.alerts.usernameInvalid');
      }
    }
    if (!currentUser?.email) {
      return t('profile.alerts.requiredEmail');
    }
    return null;
  };

  // ── PATCH /users/me/profile : sauvegarde des infos publiques + contexte pro + outils/cas d'usage ──
  const handleSaveProfile = async () => {
    const validationError = validateProfileForm();
    if (validationError) return Alert.alert(t('common.error'), validationError);

    try {
      setLoading(true);
      const payload: UpdateProfilePayload = {
        name: fullName,
        email: currentUser?.email || '',
        username: username.replace('@', ''),
        bio,
        website,
        location,
        job_title: jobTitle,
        sector,
        company_description: companyDescription,
        genai_tool_ids: selectedTools,
        use_case_ids: selectedUseCases,
      };
      const res = await ApiService.updateProfile(payload);

      const updatedLocal: User = {
        ...currentUser,
        name: res.user.name,
        username: res.user.username || '',
        bio: res.user.bio,
        website: res.user.website,
        location: res.user.location,
        job_title: res.user.job_title,
        sector: res.user.sector,
        company_description: res.user.company_description,
      };
      setCurrentUser(updatedLocal);
      await ApiService.updateUserLocalData(updatedLocal);

      await setLanguage(profileLanguage);
      await ApiService.updateUserSettings({ locale: profileLanguage });

      await loadProfileSettings();
    } catch (err: any) {
      console.error('Error saving profile:', err);
      const backendErrors = err?.response?.data?.errors;
      const firstFieldError = backendErrors ? Object.values(backendErrors)[0] : null;
      const message =
        (Array.isArray(firstFieldError) ? firstFieldError[0] : null) ||
        err?.response?.data?.message ||
        t('profile.alerts.dataExportError');
      Alert.alert(t('common.error'), message);
    } finally {
      setLoading(false);
    }
  };

  // ── PATCH /users/me/settings : préférences de notifications ──────────────────
  const handleSaveNotifications = async () => {
    try {
      setLoading(true);
      const prefsArray: string[] = [];
      if (notifPrefs.email_enabled) prefsArray.push('email_enabled');
      if (notifPrefs.in_app_enabled) prefsArray.push('in_app_enabled');
      if (notifPrefs.notify_comments) prefsArray.push('notify_comments');
      if (notifPrefs.notify_followers) prefsArray.push('notify_followers');
      if (notifPrefs.notify_ratings) prefsArray.push('notify_ratings');
      if (notifPrefs.notify_copies) prefsArray.push('notify_copies');
      if (notifPrefs.notify_weekly_digest) prefsArray.push('notify_weekly_digest');

      await ApiService.updateUserSettings({ notificationPreferences: prefsArray });

      if (currentUser) {
        const updated = { ...currentUser, weekly_digest: notifPrefs.notify_weekly_digest };
        setCurrentUser(updated);
        await ApiService.updateUserLocalData(updated);
      }
    } catch (err) {
      console.error('Error saving notification preferences:', err);
      Alert.alert(t('common.error'), t('profile.alerts.dataExportError'));
    } finally {
      setLoading(false);
    }
  };

  // ── POST /users/me/email : demande réelle de changement d'adresse (avec vérification) ──
  const handleUpdateEmail = async () => {
    if (!newEmail.trim() || !confirmEmailPassword)
      return Alert.alert(t('common.error'), t('profile.alerts.requiredEmail'));
    try {
      setLoading(true);
      const res = await ApiService.requestEmailChange(newEmail, confirmEmailPassword);
      Alert.alert(t('common.success'), res?.message || t('profile.alerts.emailSubmitted', { email: newEmail }));
      setNewEmail('');
      setConfirmEmailPassword('');
    } catch (err: any) {
      Alert.alert(t('common.error'), err?.response?.data?.message || t('profile.alerts.emailError'));
    } finally {
      setLoading(false);
    }
  };

  // ── PATCH /users/me/password : changement réel du mot de passe ───────────────
  const handleSavePassword = async () => {
    if (!currentPassword || !newPassword)
      return Alert.alert(t('common.error'), t('profile.alerts.passwordRequired'));
    if (newPassword !== confirmPassword)
      return Alert.alert(t('common.error'), t('profile.alerts.passwordMismatch'));
    try {
      setLoading(true);
      const res = await ApiService.updatePassword(currentPassword, newPassword, confirmPassword);
      Alert.alert(t('common.success'), res?.message || t('profile.alerts.passwordUpdated'));
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      Alert.alert(t('common.error'), err?.response?.data?.message || t('profile.alerts.passwordError'));
    } finally {
      setLoading(false);
    }
  };

  const handleExportData = async (format: 'JSON' | 'CSV') => {
    try {
      setLoading(true);
      const all = await ApiService.getCreatedPrompts();
      const count = Array.isArray(all) ? all.length : 0;
      setPromptsCount(count);
      Alert.alert(
        t('profile.alerts.dataExport'),
        t('profile.alerts.dataExportMessage', {
          format,
          prompts: count,
          history: historyCount,
        })
      );
    } catch {
      Alert.alert(t('common.error'), t('profile.alerts.dataExportError'));
    } finally {
      setLoading(false);
    }
  };

  // ── POST /auth/logout (session courante) ──────────────────────────────────────
  const handleLogout = async () => {
    Alert.alert(t('profile.logout'), t('profile.alerts.logoutMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('profile.logout'),
        style: 'destructive',
        onPress: async () => {
          setLoading(true);
          await ApiService.signout();
          await logout();
          setLoading(false);
        },
      },
    ]);
  };

  // ── POST /auth/logout-all : révoque toutes les sessions/appareils ─────────────
  const handleLogoutAllDevices = async () => {
    Alert.alert(
      t('profile.logoutAllDevices'),
      t('profile.alerts.logoutAllMessage'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('profile.logoutAllDevices'),
          style: 'destructive',
          onPress: async () => {
            try {
              setLoading(true);
              await ApiService.logoutAllDevices();
            } catch (err) {
              console.error('Error revoking all sessions:', err);
            } finally {
              setLoading(false);
              await logout();
            }
          },
        },
      ]
    );
  };

  // ── Navigation vers PromptDetailScreen depuis l'onglet Historique ────────────
  // PromptDetailScreen attend un ExplorePrompt où `author` est un objet.
  // CreatorPromptItem n'a que `author: string | null`, donc on reconstruit l'objet
  // author à partir de currentUser (puisqu'il s'agit toujours de nos propres prompts).
  const handleOwnPromptPress = (item: CreatorPromptItem) => {
    if (!currentUser) return;

    const authorObject = {
      id: currentUser.id,
      name: currentUser.name,
      username: currentUser.username,
      avatar_url: currentUser.avatar_url,
      plan: currentUser.plan,
      total_prompts_created: currentUser.total_prompts_created,
      bio: currentUser.bio,
      exp: 0,
      level: 1,
      badge: 'Newbie',
      is_following: false,
      followers_count: 0,
    };

    const promptForDetail: ExplorePrompt = {
      id: item.id,
      title: item.title,
      description: item.description,
      content: item.content,
      category: item.category,
      tags: item.tags,
      language: item.language,
      score: item.score,
      is_public: item.is_public,
      is_published: item.is_published,
      author_id: item.author_id ?? currentUser.id,
      folder_id: item.folder_id,
      shared_prompt_id: item.shared_prompt_id,
      author: authorObject,
      copies_count: item.copies_count,
      likes_count: item.likes_count,
      comments_count: item.comments_count,
      views: item.views,
      average_rating: item.average_rating,
      created_at: item.created_at,
      updated_at: item.updated_at,
    };

    navigation.navigate('PromptDetail', { promptItem: promptForDetail });
  };

  // ── Navigation vers ContextDetailScreen depuis l'onglet Historique ───────────
  // CreatedContexts est déjà typé Persona[] (forme exacte attendue par ContextDetailScreen).
  const handleOwnContextPress = (item: Persona) => {
    navigation.navigate('ContextDetail', { context: item, isOwner: true });
  };

  const xpPct = (promptsCount % 5) * 20;
  const initials = fullName ? fullName.substring(0, 2).toUpperCase() : 'U';
  const completionPct = profileSettings?.profileCompletionReward?.percent ?? 0;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ 
        paddingTop: insets.top + 10, 
        paddingBottom: insets.bottom + 40 
  }} 
    >
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />

      {/* ── Header ── */}
      <Animated.View style={[{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 16 }, headerAnim]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 8 }}>
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>
        <Text style={{ fontSize: 20, fontWeight: '800', color: theme.text }}>{t('profile.title')}</Text>
        <TouchableOpacity onPress={handleLogout} style={{ padding: 8 }}>
          <Ionicons name="log-out-outline" size={22} color="#FF3B30" />
        </TouchableOpacity>
      </Animated.View>

      {/* ── Creator Card ── */}
      <Animated.View style={[{ marginHorizontal: 16, borderRadius: 16, padding: 16, marginBottom: 16, backgroundColor: theme.card }, cardAnim]}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <SpinningAvatar initials={initials} primary={theme.primary} />
          <View style={{ flex: 1, marginLeft: 16 }}>
            <Text style={{ fontSize: 17, fontWeight: '700', color: theme.text }} numberOfLines={1}>
              {fullName || t('profile.defaultName')}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: theme.primary, backgroundColor: `${theme.primary}18`, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 }}>
                {currentUser?.plan === 'FREE' ? t('profile.freeMember') : t('profile.proCreator')}
              </Text>
              {currentUser?.role === 'ADMIN' && (
                <Text style={{ fontSize: 11, fontWeight: '700', marginLeft: 8, color: '#FF9500', backgroundColor: 'rgba(255,149,0,0.1)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 }}>
                  {t('profile.adminBadge')}
                </Text>
              )}
            </View>
            <Text style={{ fontSize: 13, marginTop: 4, color: theme.subtext }}>{username || `@${currentUser?.id}`}</Text>
          </View>
        </View>

        {/* Stats */}
        <View style={{ flexDirection: 'row', marginTop: 20 }}>
          <StatCard value={promptsCount} label={t('profile.stats.prompts')} theme={theme} delay={100} />
          <StatCard value={currentUser?.total_views ?? 0} label={t('profile.stats.views')} theme={theme} delay={180} />
          <StatCard value={currentUser?.prompts_created_today ?? 0} label={t('profile.stats.today')} theme={theme} delay={260} />
          <StatCard value={historyCount} label={t('profile.stats.copies')} theme={theme} delay={340} />
        </View>

        {/* XP */}
        <View style={{ marginTop: 16 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ fontSize: 13, fontWeight: '600', color: theme.text }}>
              {t('profile.xpLevel', { level: Math.floor(promptsCount / 5) + 1 })}
            </Text>
            <Text style={{ fontSize: 13, color: theme.subtext }}>
              {t('profile.xpProgress', { count: promptsCount % 5 })}
            </Text>
          </View>
          <XPBar pct={xpPct} theme={theme} isDarkMode={isDarkMode} />
        </View>

        {/* Progression du profil (issue de GET /users/me/profile) */}
        {profileSettings?.profileCompletionReward && !profileSettings.profileCompletionReward.is_complete && (
          <View style={{ marginTop: 16 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: theme.text }}>
                {t('profile.completion')}
              </Text>
              <Text style={{ fontSize: 13, color: theme.subtext }}>{completionPct}%</Text>
            </View>
            <XPBar pct={completionPct} theme={theme} isDarkMode={isDarkMode} />
          </View>
        )}
      </Animated.View>

      {/* ── Tabs ── */}
      <View style={{ marginBottom: 12 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16 }}>
          {TABS.map(tab => {
            const isActive = activeTab === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => setActiveTab(tab.id)}
                style={{ paddingVertical: 8, marginRight: 20 }}
              >
                <Text style={{ fontSize: 13, fontWeight: '600', color: isActive ? theme.primary : theme.subtext }}>
                  {t(tab.labelKey)}
                </Text>
                {isActive && (
                  <Animated.View style={{ height: 2, borderRadius: 1, backgroundColor: theme.primary, marginTop: 3 }} />
                )}
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* ── Tab Content ── */}
      {activeTab === 'profile' && (
        <TabPane key="profile">
          <View style={{ paddingHorizontal: 16, marginTop: 8 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', marginBottom: 12, color: theme.text }}>{t('profile.publicInfo')}</Text>

            <View style={{ borderRadius: 12, padding: 16, backgroundColor: theme.card }}>
              {[
                { label: t('profile.labels.fullname'), value: fullName, setter: setFullName, placeholder: '', maxLength: LIMITS.name },
                { label: t('profile.labels.username'), value: username, setter: setUsername, placeholder: t('profile.placeholders.username'), maxLength: LIMITS.username + 1 /* +1 for leading @ */ },
                { label: t('profile.labels.location'), value: location, setter: setLocation, placeholder: t('profile.placeholders.location'), maxLength: LIMITS.location },
                { label: t('profile.labels.website'), value: website, setter: setWebsite, placeholder: t('profile.placeholders.website'), maxLength: LIMITS.website },
              ].map((field, i) => (
                <View key={i} style={i > 0 ? { marginTop: 14 } : {}}>
                  <Text style={{ fontWeight: '600', marginBottom: 6, color: theme.text }}>{field.label}</Text>
                  <TextInput
                    style={{ height: 44, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: theme.border, color: theme.text }}
                    value={field.value}
                    onChangeText={field.setter}
                    placeholder={field.placeholder}
                    placeholderTextColor={theme.subtext}
                    autoCapitalize="none"
                    maxLength={field.maxLength}
                  />
                </View>
              ))}
              <View style={{ marginTop: 14 }}>
                <Text style={{ fontWeight: '600', marginBottom: 6, color: theme.text }}>{t('profile.labels.bio')}</Text>
                <TextInput
                  style={{ paddingHorizontal: 12, paddingTop: 10, borderRadius: 8, borderWidth: 1, borderColor: theme.border, color: theme.text, height: 100, textAlignVertical: 'top' }}
                  value={bio} onChangeText={setBio} multiline numberOfLines={4} maxLength={LIMITS.bio}
                  placeholderTextColor={theme.subtext}
                />
              </View>
            </View>

            <Text style={{ fontSize: 15, fontWeight: '700', marginTop: 20, marginBottom: 12, color: theme.text }}>{t('profile.professionalContext')}</Text>
            <View style={{ borderRadius: 12, padding: 16, backgroundColor: theme.card }}>
              {[
                { label: t('profile.labels.jobTitle'), value: jobTitle, setter: setJobTitle, placeholder: t('profile.placeholders.jobTitle'), maxLength: LIMITS.jobTitle },
                { label: t('profile.labels.industry'), value: sector, setter: setSector, placeholder: t('profile.placeholders.industry'), maxLength: LIMITS.sector },
              ].map((field, i) => (
                <View key={i} style={i > 0 ? { marginTop: 14 } : {}}>
                  <Text style={{ fontWeight: '600', marginBottom: 6, color: theme.text }}>{field.label}</Text>
                  <TextInput
                    style={{ height: 44, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: theme.border, color: theme.text }}
                    value={field.value} onChangeText={field.setter} placeholder={field.placeholder} placeholderTextColor={theme.subtext}
                    maxLength={field.maxLength}
                  />
                </View>
              ))}
              <View style={{ marginTop: 14 }}>
                <Text style={{ fontWeight: '600', marginBottom: 6, color: theme.text }}>{t('profile.labels.company')}</Text>
                <TextInput
                  style={{ paddingHorizontal: 12, paddingTop: 10, borderRadius: 8, borderWidth: 1, borderColor: theme.border, color: theme.text, height: 100, textAlignVertical: 'top' }}
                  value={companyDescription} onChangeText={setCompanyDescription} multiline numberOfLines={4} maxLength={LIMITS.companyDescription}
                  placeholder={t('profile.placeholders.company')} placeholderTextColor={theme.subtext}
                />
              </View>
            </View>

            <Text style={{ fontSize: 15, fontWeight: '700', marginTop: 20, marginBottom: 12, color: theme.text }}>{t('profile.favoriteTools')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
              {(profileSettings?.genaiTools || []).map(tool => (
                <BounceTag
                  key={tool.id}
                  label={tool.name}
                  selected={selectedTools.includes(tool.id)}
                  onPress={() => toggleTool(tool.id)}
                  theme={theme}
                />
              ))}
            </View>

            <Text style={{ fontSize: 15, fontWeight: '700', marginTop: 12, marginBottom: 12, color: theme.text }}>{t('profile.primaryUseCases')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
              {(profileSettings?.useCases || []).map(uc => (
                <BounceTag
                  key={uc.id}
                  label={uc.name}
                  selected={selectedUseCases.includes(uc.id)}
                  onPress={() => toggleUseCase(uc.id)}
                  theme={theme}
                />
              ))}
            </View>

            <SaveButton label={t('profile.saveProfile')} onPress={handleSaveProfile} theme={theme} />
          </View>
        </TabPane>
      )}

      {activeTab === 'history' && (
        <TabPane key="history">
          <View style={{ paddingHorizontal: 16, marginTop: 8 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', marginBottom: 12, color: theme.text }}>
              {t('profile.tabs.history')}
            </Text>

            {/* Sub-tabs Prompts / Contexts */}
            <View style={{ flexDirection: 'row', borderRadius: 10, padding: 4, marginBottom: 16, backgroundColor: theme.card }}>
              <TouchableOpacity
                style={{
                  flex: 1,
                  height: 38,
                  borderRadius: 8,
                  justifyContent: 'center',
                  alignItems: 'center',
                  backgroundColor: librarySubTab === 'prompts' ? theme.primary : 'transparent',
                }}
                onPress={() => setLibrarySubTab('prompts')}
              >
                <Text style={{ fontWeight: '600', fontSize: 13, color: librarySubTab === 'prompts' ? '#fff' : theme.text }}>
                  {t('profile.library.prompts')} ({createdPrompts.length})
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{
                  flex: 1,
                  height: 38,
                  borderRadius: 8,
                  justifyContent: 'center',
                  alignItems: 'center',
                  backgroundColor: librarySubTab === 'contexts' ? theme.primary : 'transparent',
                }}
                onPress={() => setLibrarySubTab('contexts')}
              >
                <Text style={{ fontWeight: '600', fontSize: 13, color: librarySubTab === 'contexts' ? '#fff' : theme.text }}>
                  {t('profile.library.contexts')} ({createdContexts.length})
                </Text>
              </TouchableOpacity>
            </View>

            {loadingLibrary ? (
              <ActivityIndicator color={theme.primary} style={{ marginTop: 20 }} />
            ) : librarySubTab === 'prompts' ? (
              createdPrompts.length === 0 ? (
                <Text style={{ color: theme.subtext, textAlign: 'center', marginTop: 20, fontSize: 13 }}>
                  {t('profile.library.noPrompts')}
                </Text>
              ) : (
                createdPrompts.map(item => (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => handleOwnPromptPress(item)}
                    activeOpacity={0.7}
                    style={{
                      borderWidth: 1,
                      borderColor: theme.border,
                      backgroundColor: theme.card,
                      borderRadius: 14,
                      padding: 14,
                      marginBottom: 12,
                    }}
                  >
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: theme.text }} numberOfLines={1}>
                        {item.title}
                      </Text>
                      {item.is_published && (
                        <View style={{ backgroundColor: theme.primary + '18', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2, marginLeft: 8 }}>
                          <Text style={{ fontSize: 10, fontWeight: '700', color: theme.primary }}>
                            {t('profile.library.published')}
                          </Text>
                        </View>
                      )}
                    </View>
                    {!!item.description && (
                      <Text style={{ fontSize: 13, marginTop: 4, color: theme.subtext }} numberOfLines={2}>
                        {item.description}
                      </Text>
                    )}
                    <View style={{ flexDirection: 'row', gap: 14, marginTop: 10 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Ionicons name="heart-outline" size={13} color={theme.subtext} />
                        <Text style={{ fontSize: 12, color: theme.subtext }}>{item.likes_count}</Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Ionicons name="copy-outline" size={13} color={theme.subtext} />
                        <Text style={{ fontSize: 12, color: theme.subtext }}>{item.copies_count}</Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Ionicons name="chatbubble-outline" size={13} color={theme.subtext} />
                        <Text style={{ fontSize: 12, color: theme.subtext }}>{item.comments_count}</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                ))
              )
            ) : createdContexts.length === 0 ? (
              <Text style={{ color: theme.subtext, textAlign: 'center', marginTop: 20, fontSize: 13 }}>
                {t('profile.library.noContexts')}
              </Text>
            ) : (
              createdContexts.map(item => (
                <TouchableOpacity
                  key={item.id}
                  onPress={() => handleOwnContextPress(item)}
                  activeOpacity={0.7}
                  style={{
                    borderWidth: 1,
                    borderColor: theme.border,
                    backgroundColor: theme.card,
                    borderRadius: 14,
                    padding: 14,
                    marginBottom: 12,
                  }}
                >
                  <Text style={{ fontSize: 15, fontWeight: '700', color: theme.text }} numberOfLines={1}>
                    {item.title}
                  </Text>
                  {!!item.description && (
                    <Text style={{ fontSize: 13, marginTop: 4, color: theme.subtext }} numberOfLines={2}>
                      {item.description}
                    </Text>
                  )}
                  {!!item.category && (
                    <View
                      style={{
                        alignSelf: 'flex-start',
                        backgroundColor: theme.primary + '15',
                        borderRadius: 12,
                        paddingHorizontal: 10,
                        paddingVertical: 3,
                        marginTop: 8,
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '700', color: theme.primary }}>{item.category}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              ))
            )}
          </View>
        </TabPane>
      )}

      {activeTab === 'security' && (
        <TabPane key="security">
          <View style={{ paddingHorizontal: 16, marginTop: 8 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', marginBottom: 12, color: theme.text }}>{t('profile.accountEmail')}</Text>
            <View style={{ borderRadius: 12, padding: 16, marginBottom: 16, backgroundColor: theme.card }}>
              <Text style={{ fontSize: 13, marginBottom: 8, color: theme.subtext }}>{t('profile.currentAddress', { email: currentUser?.email })}</Text>
              <Text style={{ fontWeight: '600', marginBottom: 6, color: theme.text }}>{t('profile.newEmail')}</Text>
              <TextInput
                style={{ height: 44, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: theme.border, color: theme.text }}
                value={newEmail} onChangeText={setNewEmail} keyboardType="email-address" autoCapitalize="none" placeholderTextColor={theme.subtext}
                maxLength={255}
              />
              <Text style={{ fontWeight: '600', marginTop: 14, marginBottom: 6, color: theme.text }}>{t('profile.confirmPassword')}</Text>
              <TextInput style={{ height: 44, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: theme.border, color: theme.text }} secureTextEntry value={confirmEmailPassword} onChangeText={setConfirmEmailPassword} placeholderTextColor={theme.subtext} />
              <TouchableOpacity style={{ height: 40, borderRadius: 8, marginTop: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: theme.primary }} onPress={handleUpdateEmail}>
                <Text style={{ fontWeight: '600', color: theme.primary }}>{t('profile.changeEmail')}</Text>
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 15, fontWeight: '700', marginBottom: 12, color: theme.text }}>{t('profile.changePassword')}</Text>
            <View style={{ borderRadius: 12, padding: 16, marginBottom: 16, backgroundColor: theme.card }}>
              {[
                { label: t('profile.currentPassword'), value: currentPassword, setter: setCurrentPassword },
                { label: t('profile.newPassword'), value: newPassword, setter: setNewPassword },
                { label: t('profile.confirmNewPassword'), value: confirmPassword, setter: setConfirmPassword },
              ].map((field, i) => (
                <View key={i} style={i > 0 ? { marginTop: 14 } : {}}>
                  <Text style={{ fontWeight: '600', marginBottom: 6, color: theme.text }}>{field.label}</Text>
                  <TextInput style={{ height: 44, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: theme.border, color: theme.text }} secureTextEntry value={field.value} onChangeText={field.setter} placeholderTextColor={theme.subtext} />
                </View>
              ))}
              <SaveButton label={t('profile.updatePassword')} onPress={handleSavePassword} theme={theme} />
            </View>

            <Text style={{ fontSize: 15, fontWeight: '700', marginBottom: 12, color: theme.text }}>
              {t('profile.sessions')}
            </Text>
            <View style={{ borderRadius: 12, padding: 16, backgroundColor: theme.card }}>
              <Text style={{ fontSize: 13, color: theme.subtext }}>
                {t('profile.sessionsDesc')}
              </Text>
              <DangerButton
                label={t('profile.logoutAllDevices')}
                onPress={handleLogoutAllDevices}
              />
            </View>
          </View>
        </TabPane>
      )}

      {activeTab === 'notifications' && (
        <TabPane key="notifications">
          <View style={{ paddingHorizontal: 16, marginTop: 8 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', marginBottom: 12, color: theme.text }}>{t('profile.notificationFeeds')}</Text>
            <View style={{ borderRadius: 12, padding: 12, backgroundColor: theme.card }}>
              <Text style={{ fontSize: 11, fontWeight: '700', marginBottom: 8, color: theme.subtext }}>{t('profile.deliveryChannels')}</Text>
              {[
                { key: 'email_enabled', label: t('profile.emailNotifications') },
                { key: 'in_app_enabled', label: t('profile.inAppNotifications') },
              ].map(item => (
                <View key={item.key} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 }}>
                  <Text style={{ color: theme.text }}>{item.label}</Text>
                  <Switch
                    value={(notifPrefs as any)[item.key]}
                    onValueChange={v => setNotifPrefs(prev => ({ ...prev, [item.key]: v }))}
                    trackColor={{ true: theme.primary }}
                  />
                </View>
              ))}

              <View style={{ height: 1, backgroundColor: theme.border, marginVertical: 8 }} />
              <Text style={{ fontSize: 11, fontWeight: '700', marginBottom: 8, color: theme.subtext }}>{t('profile.triggerEvents')}</Text>
              {[
                { key: 'notify_comments', label: t('profile.notifications.comments.label'), desc: t('profile.notifications.comments.desc') },
                { key: 'notify_followers', label: t('profile.notifications.followers.label'), desc: t('profile.notifications.followers.desc') },
                { key: 'notify_ratings', label: t('profile.notifications.ratings.label'), desc: t('profile.notifications.ratings.desc') },
                { key: 'notify_copies', label: t('profile.notifications.copies.label'), desc: t('profile.notifications.copies.desc') },
              ].map(item => (
                <View key={item.key} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 }}>
                  <View style={{ flex: 0.85 }}>
                    <Text style={{ color: theme.text }}>{item.label}</Text>
                    <Text style={{ fontSize: 12, color: theme.subtext, marginTop: 2 }}>{item.desc}</Text>
                  </View>
                  <Switch
                    value={(notifPrefs as any)[item.key]}
                    onValueChange={v => setNotifPrefs(prev => ({ ...prev, [item.key]: v }))}
                    trackColor={{ true: theme.primary }}
                  />
                </View>
              ))}
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 }}>
                <View style={{ flex: 0.85 }}>
                  <Text style={{ color: theme.text }}>{t('profile.weeklyDigest')}</Text>
                  <Text style={{ fontSize: 12, color: theme.subtext, marginTop: 2 }}>{t('profile.weeklyDigestDesc')}</Text>
                </View>
                <Switch
                  value={notifPrefs.notify_weekly_digest}
                  onValueChange={v => setNotifPrefs(prev => ({ ...prev, notify_weekly_digest: v }))}
                  trackColor={{ true: theme.primary }}
                />
              </View>

              <SaveButton label={t('profile.saveProfile')} onPress={handleSaveNotifications} theme={theme} />
            </View>
          </View>
        </TabPane>
      )}

      {activeTab === 'preferences' && (
        <TabPane key="preferences">
          <View style={{ paddingHorizontal: 16, marginTop: 8 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', marginBottom: 12, color: theme.text }}>{t('profile.preferences.language')}</Text>
            <View style={{ borderRadius: 12, padding: 4, marginBottom: 16, backgroundColor: theme.card }}>
              {(['en', 'fr'] as SupportedLanguage[]).map((lang, i) => (
                <View key={lang}>
                  {i > 0 && <View style={{ height: 1, backgroundColor: theme.border, marginHorizontal: 12 }} />}
                  <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, paddingHorizontal: 12 }} onPress={() => handleLanguagePreferenceChange(lang)}>
                    <Text style={{ color: theme.text }}>{lang === 'en' ? t('profile.preferences.lang_en') : t('profile.preferences.lang_fr')}</Text>
                    {profileLanguage === lang && <Ionicons name="checkmark" size={20} color={theme.primary} />}
                  </TouchableOpacity>
                </View>
              ))}
            </View>

            <Text style={{ fontSize: 15, fontWeight: '700', marginBottom: 12, color: theme.text }}>{t('profile.preferences.appearance')}</Text>
            <View style={{ borderRadius: 12, padding: 4, flexDirection: 'row', backgroundColor: theme.card }}>
              {[
                { label: t('profile.preferences.light'), dark: false },
                { label: t('profile.preferences.dark'), dark: true },
              ].map(opt => (
                <TouchableOpacity
                  key={opt.label}
                  style={{ flex: 1, height: 42, borderRadius: 10, margin: 4, justifyContent: 'center', alignItems: 'center', backgroundColor: isDarkMode === opt.dark ? theme.primary : 'transparent' }}
                  onPress={() => handleThemeChange(opt.dark)}
                >
                  <Text style={{ fontWeight: '600', color: isDarkMode === opt.dark ? '#fff' : theme.text }}>{opt.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </TabPane>
      )}

      {activeTab === 'data' && (
        <TabPane key="data">
          <View style={{ paddingHorizontal: 16, marginTop: 8 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', marginBottom: 8, color: theme.text }}>{t('profile.tabs.data')}</Text>
            <Text style={{ fontSize: 13, marginBottom: 16, color: theme.subtext }}>{t('profile.dataSubtitle')}</Text>
            <View style={{ borderRadius: 12, padding: 16, backgroundColor: theme.card }}>
              {[
                { icon: 'document-text-outline', label: t('profile.exportJson'), format: 'JSON' as const },
                { icon: 'grid-outline', label: t('profile.exportCsv'), format: 'CSV' as const },
              ].map((item, i) => (
                <TouchableOpacity
                  key={item.format}
                  style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: theme.border, borderRadius: 8, paddingVertical: 12, paddingHorizontal: 16, marginBottom: i === 0 ? 10 : 0 }}
                  onPress={() => handleExportData(item.format)}
                >
                  <Ionicons name={item.icon as any} size={18} color={theme.text} />
                  <Text style={{ marginLeft: 12, color: theme.text }}>{item.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </TabPane>
      )}

      {activeTab === 'plan' && (
        <TabPane key="plan">
          <View style={{ paddingHorizontal: 16, marginTop: 8 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', marginBottom: 12, color: theme.text }}>{t('profile.subscriptionStatus')}</Text>
            <View style={{ borderRadius: 12, padding: 16, marginBottom: 16, backgroundColor: theme.card }}>
              <Text style={{ fontSize: 13, color: theme.subtext }}>{t('profile.currentPlan')}</Text>
              <Text style={{ fontSize: 28, fontWeight: '800', marginTop: 8, color: theme.text }}>
                {currentUser?.plan === 'FREE' ? t('profile.freePlan') : t('profile.proPlan')}
              </Text>
              <Text style={{ fontSize: 13, marginTop: 8, color: theme.subtext }}>
                {t('profile.stripeStatus', {
                  status: currentUser?.subscription_status === 'active'
                    ? t('profile.activeSubscription')
                    : t('profile.noActiveBilling'),
                })}
              </Text>
            </View>
          </View>
        </TabPane>
      )}
    </ScrollView>
  );
}