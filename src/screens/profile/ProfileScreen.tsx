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
import { User, Persona } from '../../types';
import { useTranslation } from 'react-i18next';
import { SupportedLanguage, useLanguage } from '../../context/LanguageContext';
import '../../../global.css';

type SettingsTab = 'profile' | 'security' | 'notifications' | 'preferences' | 'data' | 'plan';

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
      {/* Spinning ring */}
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
      {/* Inner circle */}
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

// ─── Animated XP bar ─────────────────────────────────────────────────────────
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

// ─── Animated tab indicator ───────────────────────────────────────────────────
const TABS: { id: SettingsTab; labelKey: string }[] = [
  { id: 'profile', labelKey: 'profile.tabs.profile' },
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
          {saved ? '✓ Saved' : label}
        </Text>
      </Animated.View>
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

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [promptsCount, setPromptsCount] = useState(0);
  const [historyCount, setHistoryCount] = useState(0);

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [location, setLocation] = useState('');
  const [website, setWebsite] = useState('');
  const [bio, setBio] = useState('');
  
  const [userPersona, setUserPersona] = useState<Persona | null>(null);
  const [jobTitle, setJobTitle] = useState('');
  const [sector, setSector] = useState('');
  const [companyDescription, setCompanyDescription] = useState('');

  const [selectedTools, setSelectedTools] = useState<string[]>([]);
  const [selectedUseCases, setSelectedUseCases] = useState<string[]>([]);

  const aiToolsList = [
    'ChatGPT', 'Claude', 'Copilot', 'DALL-E', 'DeepSeek', 'ElevenLabs', 
    'Gemini', 'Grok', 'LLaMA', 'Midjourney', 'Mistral', 'Perplexity', 
    'Runway', 'Sora', 'Stable Diffusion'
  ];

  const useCasesList = [
    'Code & Development', 'Content Creation', 'Customer Support', 'Data & Analytics',
    'Design & Creativity', 'Education & Training', 'Finance & Accounting', 'HR & Recruiting',
    'Legal & Compliance', 'Marketing & Copywriting', 'Personal Productivity', 
    'Project Management', 'Research & Analysis', 'Sales & CRM', 'Strategy & Business'
  ];

  const [newEmail, setNewEmail] = useState('');
  const [confirmEmailPassword, setConfirmEmailPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [notifChannels, setNotifChannels] = useState({ email: true, inApp: true });
  const [notifTypes, setNotifTypes] = useState({ comments: true, followers: true, ratings: true, copies: true, digest: false });

  const [profileLanguage, setProfileLanguage] = useState<SupportedLanguage>(language);

  // Header slide down
  const headerAnim = useFadeSlide(0);
  const cardAnim = useFadeSlide(80);

  useEffect(() => { loadBackendData(); }, []);

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser?.locale) setProfileLanguage(currentUser.locale as SupportedLanguage);
    else setProfileLanguage(language);
  }, [language, currentUser]);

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

      setFullName(profile.name || '');
      setUsername(profile.username ? `@${profile.username.replace('@', '')}` : '');
      setBio(profile.bio || '');
      setLocation(profile.location || '');
      setWebsite(profile.website || '');

      setJobTitle(profile.job_title || '');
      setSector(profile.sector || '');
      setCompanyDescription(profile.company_description || '');

      setProfileLanguage(
        (profile.locale === 'en' || profile.locale === 'fr') ? profile.locale : language
      );
      setNotifTypes(prev => ({ ...prev, digest: profile.weekly_digest ?? false }));

    } catch (err: any) {
      // 401 → tokens already cleared by ApiService response interceptor.
      // Any other error: show a user-facing message.
      if (err?.response?.status === 401) {
        // Session expired — the response interceptor cleared tokens, just log out.
        console.warn('Session expired, logging out.');
        await logout();
      } else {
        console.error('Error loading profile data:', err);
        Alert.alert(t('common.error'), t('profile.alerts.loadError', { defaultValue: 'Could not load profile. Please try again.' }));
      }
    } finally {
      setLoading(false);
    }
  };

  // Renforce le bloc de rendu principal
  if (loading && !currentUser) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.background }}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.background }}>
        <Text style={{ color: theme.text, marginBottom: 10 }}>{error}</Text>
        <TouchableOpacity onPress={loadBackendData} style={{ padding: 10, backgroundColor: theme.primary, borderRadius: 8 }}>
          <Text style={{ color: '#fff' }}>{t('common.retry')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // Si currentUser est null, on ne rend rien ou un placeholder, mais pas un écran vide cassé
  if (!currentUser) return null;

  const toggleTool = (tool: string) =>
    setSelectedTools(prev => prev.includes(tool) ? prev.filter(t => t !== tool) : [...prev, tool]);

  const toggleUseCase = (useCase: string) =>
    setSelectedUseCases(prev => prev.includes(useCase) ? prev.filter(u => u !== useCase) : [...prev, useCase]);

  // ── Construit le tableau `notificationPreferences` attendu par PATCH /users/me/settings ──
  const buildNotificationPreferences = (
    channels: typeof notifChannels,
    types: typeof notifTypes
  ): string[] => {
    const prefs: string[] = [];
    if (channels.email) prefs.push('email_enabled');
    if (channels.inApp) prefs.push('in_app_enabled');
    if (types.comments) prefs.push('notify_comments');
    if (types.followers) prefs.push('notify_followers');
    if (types.ratings) prefs.push('notify_ratings');
    if (types.copies) prefs.push('notify_copies');
    if (types.digest) prefs.push('notify_weekly_digest');
    return prefs;
  };

  const handleLanguagePreferenceChange = async (next: SupportedLanguage) => {
    setProfileLanguage(next);
    await setLanguage(next);
    if (currentUser) {
      const updated = { ...currentUser, locale: next };
      setCurrentUser(updated);
      await ApiService.updateUserLocalData(updated);
    }
    try {
      await ApiService.updateUserSettings({ locale: next });
    } catch (err) {
      console.error('Error syncing locale with backend:', err);
    }
  };

  const handleThemeChange = async (nextDark: boolean) => {
    if (isDarkMode === nextDark) return;
    toggleTheme();
    try {
      await ApiService.updateUserSettings({ theme: nextDark ? 'dark' : 'light' });
    } catch (err) {
      console.error('Error syncing theme with backend:', err);
    }
  };

  const handleSaveProfileAndContext = async () => {
    if (!fullName.trim()) return Alert.alert(t('common.error'), t('profile.alerts.requiredName'));
    if (currentUser) {
      const payload: User = {
        ...currentUser,
        name: fullName,
        username: username.replace('@', ''),
        bio,
        location,
        website,
        locale: profileLanguage,
        weekly_digest: notifTypes.digest,
      };
      await ApiService.updateUserLocalData(payload);
    }
    const desc = `Outils favoris: ${selectedTools.join(', ')} | Cas d'usages: ${selectedUseCases.join(', ')}`;
    if (userPersona?.id) {
      const updated = await ApiService.updatePersona(userPersona.id.toString(), {
        title: jobTitle || 'Contexte Professionnel',
        content: companyDescription || 'Aucune description',
        category: sector || 'Général',
        description: desc,
      });
      setUserPersona(updated);
    } else {
      const created = await ApiService.createPersona(
        jobTitle || 'Contexte Professionnel',
        companyDescription || 'Aucune description',
        desc,
        sector || 'Général'
      );
      setUserPersona(created);
    }
    await setLanguage(profileLanguage);
    await ApiService.updateUserSettings({ locale: profileLanguage });
    await loadBackendData();
  };

  const handleSaveNotifications = async () => {
    try {
      setLoading(true);
      await ApiService.updateUserSettings({
        notificationPreferences: buildNotificationPreferences(notifChannels, notifTypes),
      });
      if (currentUser) {
        const updated = { ...currentUser, weekly_digest: notifTypes.digest };
        setCurrentUser(updated);
        await ApiService.updateUserLocalData(updated);
      }
    } catch (err) {
      console.error('Error saving notification preferences:', err);
      Alert.alert(t('common.error'), t('profile.alerts.dataExportError', { defaultValue: 'Something went wrong. Please try again.' }));
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateEmail = async () => {
    if (!newEmail.trim() || !confirmEmailPassword)
      return Alert.alert(t('common.error'), t('profile.alerts.requiredEmail'));
    try {
      setLoading(true);
      await ApiService.sendContactMessage({
        name: fullName,
        email: currentUser?.email || newEmail,
        subject: 'Demande de modification d\'adresse email de compte',
        message: `L'utilisateur souhaite passer de l'adresse ${currentUser?.email} à : ${newEmail}.`,
      });
      Alert.alert(t('common.success'), t('profile.alerts.emailSubmitted', { email: newEmail }));
      setNewEmail('');
      setConfirmEmailPassword('');
    } catch {
      Alert.alert(t('common.error'), t('profile.alerts.emailError'));
    } finally {
      setLoading(false);
    }
  };

  const handleSavePassword = async () => {
    if (!currentPassword || !newPassword)
      return Alert.alert(t('common.error'), t('profile.alerts.passwordRequired'));
    if (newPassword !== confirmPassword)
      return Alert.alert(t('common.error'), t('profile.alerts.passwordMismatch'));
    try {
      setLoading(true);
      await ApiService.sendContactMessage({
        name: fullName,
        email: currentUser?.email || '',
        subject: 'Action de Sécurité : Changement de mot de passe',
        message: `Demande pour l'ID : ${currentUser?.id}.`,
      });
      Alert.alert(t('common.success'), t('profile.alerts.passwordUpdated'));
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch {
      Alert.alert(t('common.error'), t('profile.alerts.passwordError'));
    } finally {
      setLoading(false);
    }
  };

  const handleExportData = async (format: 'JSON' | 'CSV') => {
    try {
      setLoading(true);
      const all = await ApiService.getCreatedPrompts();
      Alert.alert(
        t('profile.alerts.dataExport'),
        t('profile.alerts.dataExportMessage', {
          format,
          prompts: all?.length || 0,
          history: historyCount,
        })
      );
    } catch {
      Alert.alert(t('common.error'), t('profile.alerts.dataExportError'));
    } finally {
      setLoading(false);
    }
  };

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

  if (loading && !currentUser) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.background }}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  const xpPct = (promptsCount % 5) * 20;
  const initials = fullName ? fullName.substring(0, 2).toUpperCase() : 'U';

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
                <Text style={{ fontSize: 11, fontWeight: '700', marginLeft: 8, color: '#FF9500', backgroundColor: 'rgba(255,149,0,0.1)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 }}>Admin</Text>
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
                { label: t('profile.labels.fullname'), value: fullName, setter: setFullName, placeholder: '' },
                { label: t('profile.labels.username'), value: username, setter: setUsername, placeholder: t('profile.placeholders.username') },
                { label: t('profile.labels.location'), value: location, setter: setLocation, placeholder: t('profile.placeholders.location') },
                { label: t('profile.labels.website'), value: website, setter: setWebsite, placeholder: t('profile.placeholders.website') },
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
                  />
                </View>
              ))}
              <View style={{ marginTop: 14 }}>
                <Text style={{ fontWeight: '600', marginBottom: 6, color: theme.text }}>{t('profile.labels.bio')}</Text>
                <TextInput
                  style={{ paddingHorizontal: 12, paddingTop: 10, borderRadius: 8, borderWidth: 1, borderColor: theme.border, color: theme.text, height: 100, textAlignVertical: 'top' }}
                  value={bio} onChangeText={setBio} multiline numberOfLines={4} maxLength={500}
                  placeholderTextColor={theme.subtext}
                />
              </View>
            </View>

            <Text style={{ fontSize: 15, fontWeight: '700', marginTop: 20, marginBottom: 12, color: theme.text }}>{t('profile.professionalContext')}</Text>
            <View style={{ borderRadius: 12, padding: 16, backgroundColor: theme.card }}>
              {[
                { label: t('profile.labels.jobTitle'), value: jobTitle, setter: setJobTitle, placeholder: t('profile.placeholders.jobTitle') },
                { label: t('profile.labels.industry'), value: sector, setter: setSector, placeholder: t('profile.placeholders.industry') },
              ].map((field, i) => (
                <View key={i} style={i > 0 ? { marginTop: 14 } : {}}>
                  <Text style={{ fontWeight: '600', marginBottom: 6, color: theme.text }}>{field.label}</Text>
                  <TextInput
                    style={{ height: 44, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: theme.border, color: theme.text }}
                    value={field.value} onChangeText={field.setter} placeholder={field.placeholder} placeholderTextColor={theme.subtext}
                  />
                </View>
              ))}
              <View style={{ marginTop: 14 }}>
                <Text style={{ fontWeight: '600', marginBottom: 6, color: theme.text }}>{t('profile.labels.company')}</Text>
                <TextInput
                  style={{ paddingHorizontal: 12, paddingTop: 10, borderRadius: 8, borderWidth: 1, borderColor: theme.border, color: theme.text, height: 100, textAlignVertical: 'top' }}
                  value={companyDescription} onChangeText={setCompanyDescription} multiline numberOfLines={4} maxLength={1000}
                  placeholder={t('profile.placeholders.company')} placeholderTextColor={theme.subtext}
                />
              </View>
            </View>

            <Text style={{ fontSize: 15, fontWeight: '700', marginTop: 20, marginBottom: 12, color: theme.text }}>{t('profile.favoriteTools')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
              {aiToolsList.map(tool => (
                <BounceTag key={tool} label={tool} selected={selectedTools.includes(tool)} onPress={() => toggleTool(tool)} theme={theme} />
              ))}
            </View>

            <Text style={{ fontSize: 15, fontWeight: '700', marginTop: 12, marginBottom: 12, color: theme.text }}>{t('profile.primaryUseCases')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
              {useCasesList.map(uc => (
                <BounceTag key={uc} label={uc} selected={selectedUseCases.includes(uc)} onPress={() => toggleUseCase(uc)} theme={theme} />
              ))}
            </View>

            <SaveButton label={t('profile.saveProfile')} onPress={handleSaveProfileAndContext} theme={theme} />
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
              <TextInput style={{ height: 44, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: theme.border, color: theme.text }} value={newEmail} onChangeText={setNewEmail} keyboardType="email-address" autoCapitalize="none" placeholderTextColor={theme.subtext} />
              <Text style={{ fontWeight: '600', marginTop: 14, marginBottom: 6, color: theme.text }}>{t('profile.confirmPassword')}</Text>
              <TextInput style={{ height: 44, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: theme.border, color: theme.text }} secureTextEntry value={confirmEmailPassword} onChangeText={setConfirmEmailPassword} placeholderTextColor={theme.subtext} />
              <TouchableOpacity style={{ height: 40, borderRadius: 8, marginTop: 12, justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: theme.primary }} onPress={handleUpdateEmail}>
                <Text style={{ fontWeight: '600', color: theme.primary }}>{t('profile.changeEmail')}</Text>
              </TouchableOpacity>
            </View>

            <Text style={{ fontSize: 15, fontWeight: '700', marginBottom: 12, color: theme.text }}>{t('profile.changePassword')}</Text>
            <View style={{ borderRadius: 12, padding: 16, backgroundColor: theme.card }}>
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
                { key: 'email', label: t('profile.emailNotifications') },
                { key: 'inApp', label: t('profile.inAppNotifications') },
              ].map(item => (
                <View key={item.key} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 }}>
                  <Text style={{ color: theme.text }}>{item.label}</Text>
                  <Switch value={(notifChannels as any)[item.key]} onValueChange={v => setNotifChannels(prev => ({ ...prev, [item.key]: v }))} trackColor={{ true: theme.primary }} />
                </View>
              ))}

              <View style={{ height: 1, backgroundColor: theme.border, marginVertical: 8 }} />
              <Text style={{ fontSize: 11, fontWeight: '700', marginBottom: 8, color: theme.subtext }}>{t('profile.triggerEvents')}</Text>
              {[
                { key: 'comments', label: 'Community comments', desc: 'When a user comments your shared prompts' },
                { key: 'followers', label: 'New followers', desc: 'When another creator follows your profile' },
                { key: 'ratings', label: 'Ratings & stars', desc: 'When a rating is given to your creations' },
                { key: 'copies', label: 'Prompt copies', desc: 'When your prompts are saved to another library' },
              ].map(item => (
                <View key={item.key} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 }}>
                  <View style={{ flex: 0.85 }}>
                    <Text style={{ color: theme.text }}>{item.label}</Text>
                    <Text style={{ fontSize: 12, color: theme.subtext, marginTop: 2 }}>{item.desc}</Text>
                  </View>
                  <Switch value={(notifTypes as any)[item.key]} onValueChange={v => setNotifTypes(prev => ({ ...prev, [item.key]: v }))} trackColor={{ true: theme.primary }} />
                </View>
              ))}
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10 }}>
                <View style={{ flex: 0.85 }}>
                  <Text style={{ color: theme.text }}>{t('profile.weeklyDigest')}</Text>
                  <Text style={{ fontSize: 12, color: theme.subtext, marginTop: 2 }}>{t('profile.weeklyDigestDesc')}</Text>
                </View>
                <Switch value={notifTypes.digest} onValueChange={v => setNotifTypes(prev => ({ ...prev, digest: v }))} trackColor={{ true: theme.primary }} />
              </View>

              <SaveButton label={t('profile.saveProfile', { defaultValue: 'Save' })} onPress={handleSaveNotifications} theme={theme} />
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
                    <Text style={{ color: theme.text }}>{lang === 'en' ? 'English' : 'Français'}</Text>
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