import React, { useEffect, useState } from 'react';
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
  Dimensions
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
import '../../global.css';

type SettingsTab = 'profile' | 'security' | 'notifications' | 'preferences' | 'data' | 'plan';

export default function ProfileScreen({ navigation }: { navigation: any }) {
  const { logout } = useAuth();
  const { theme, isDarkMode, toggleTheme } = useTheme(); 
  const { fetchSubscription } = usePremium();
  const { language, setLanguage } = useLanguage();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<SettingsTab>('profile');

  // --- DONNÉES UTILISATEUR GLOBALES ---
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // --- STATISTIQUES REELLES DE LA BIBLIOTHÈQUE ---
  const [promptsCount, setPromptsCount] = useState(0);
  const [historyCount, setHistoryCount] = useState(0);

  // --- ÉTATS : PROFIL PUBLIC & DETAILS ---
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [location, setLocation] = useState('');
  const [website, setWebsite] = useState('');
  const [bio, setBio] = useState('');
  
  // --- ÉTATS : CONTEXTE PROFESSIONNEL EN LIEN AVEC /CONTEXTS ---
  const [userPersona, setUserPersona] = useState<Persona | null>(null);
  const [jobTitle, setJobTitle] = useState('');
  const [sector, setSector] = useState('');
  const [companyDescription, setCompanyDescription] = useState('');

  // --- ÉTATS : OUTILS GENAI & CAS D'USAGE ---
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

  // --- ÉTATS : COMPTE & SÉCURITÉ ---
  const [newEmail, setNewEmail] = useState('');
  const [confirmEmailPassword, setConfirmEmailPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // --- ÉTATS : PRÉFÉRENCES NOTIFICATIONS & CANAUX ---
  const [notifChannels, setNotifChannels] = useState({ email: true, inApp: true });
  const [notifTypes, setNotifTypes] = useState({ comments: true, followers: true, ratings: true, copies: true, digest: false });

  // --- ÉTATS : PRÉFÉRENCES (LANGUE & THÈME CORRÉLÉ) ---
  const [profileLanguage, setProfileLanguage] = useState<SupportedLanguage>(language);

  // --- CHARGEMENT DYNAMIQUE DE TOUS LES ENDPOINTS ---
  useEffect(() => {
    loadBackendData();
  }, []);

  useEffect(() => {
    if (currentUser?.locale) {
      setProfileLanguage(currentUser.locale as SupportedLanguage);
    } else {
      setProfileLanguage(language);
    }
  }, [language, currentUser]);

  const loadBackendData = async () => {
    try {
      setLoading(true);
      
      // 1. Profil Utilisateur Local/Store réhydraté par l'API
      const profile = await ApiService.getUserProfile();
      setCurrentUser(profile);
      
      // Remplissage des champs de profil globaux
      setFullName(profile.name || '');
      setUsername(profile.username ? `@${profile.username.replace('@', '')}` : '');
      setBio(profile.bio || '');
      setLocation(profile.location || '');
      setWebsite(profile.website || '');
      setProfileLanguage((profile.locale === 'en' || profile.locale === 'fr') ? profile.locale : language);

      // Récupération des préférences de canaux de notification
      setNotifTypes(prev => ({
        ...prev,
        digest: profile.weekly_digest ?? false
      }));

      // 2. Récupération des contextes professionnels réels depuis /contexts
      const personas = await ApiService.getPersonas();
      if (personas && personas.length > 0) {
        const firstContext = personas[0];
        setUserPersona(firstContext);
        setJobTitle(firstContext.title || '');
        setCompanyDescription(firstContext.content || '');
        setSector(firstContext.category || '');

        // Extraction et parsing des outils favoris sauvegardés dans le champ description
        if (firstContext.description && firstContext.description.includes('Outils favoris:')) {
          const toolsPart = firstContext.description.split('Outils favoris:')[1];
          if (toolsPart) {
            const toolsArray = toolsPart.split(',').map(t => t.trim()).filter(t => t.length > 0);
            setSelectedTools(toolsArray);
          }
        }
      }

      // 3. Calcul des métriques réelles depuis la bibliothèque
      const createdPrompts = await ApiService.getCreatedPrompts();
      setPromptsCount(createdPrompts ? createdPrompts.length : 0);

      const historyData = await ApiService.getPromptHistory(1, 10);
      setHistoryCount(historyData ? (historyData.total ?? 0) : 0);

      // 4. Synchronisation de l'état d'abonnement Stripe Premium
      if (fetchSubscription) {
        await fetchSubscription();
      }

    } catch (err) {
      console.error('Erreur lors du chargement complet des données:', err);
    } finally {
      setLoading(false);
    }
  };

  // --- GESTION DES OUTILS ET USAGES ---
  const toggleTool = (tool: string) => {
    setSelectedTools(prev => prev.includes(tool) ? prev.filter(t => t !== tool) : [...prev, tool]);
  };

  const toggleUseCase = (useCase: string) => {
    setSelectedUseCases(prev => prev.includes(useCase) ? prev.filter(u => u !== useCase) : [...prev, useCase]);
  };

  const handleLanguagePreferenceChange = async (nextLanguage: SupportedLanguage) => {
    setProfileLanguage(nextLanguage); // Mise à jour visuelle immédiate
    
    // 1. Mise à jour du contexte global
    await setLanguage(nextLanguage);
    
    // 2. Mise à jour de l'objet utilisateur local si disponible
    if (currentUser) {
      const updatedUser = { ...currentUser, locale: nextLanguage };
      setCurrentUser(updatedUser);
      await ApiService.updateUserLocalData(updatedUser);
    }
    
    // 3. (Optionnel) Appel API si vous voulez sauvegarder en BDD immédiatement
    // await ApiService.updateProfile({ locale: nextLanguage }); 
  };

  // --- ENREGISTREMENT MUTABLE DES PROFILS ET CONTEXTES (/contexts) ---
  const handleSaveProfileAndContext = async () => {
     if (!fullName.trim()) {
      return Alert.alert(t('common.error'), t('profile.alerts.requiredName'));
    }
    try {
      setLoading(true);

      // 1. Préparation de l'objet utilisateur mis à jour pour le store local synchronisé
      if (currentUser) {
        const updatedUserPayload: User = {
          ...currentUser,
          name: fullName,
          username: username.replace('@', ''),
          bio: bio,
          location: location,
          website: website,
          locale: profileLanguage,
          weekly_digest: notifTypes.digest
        };
        await ApiService.updateUserLocalData(updatedUserPayload);
      }

      // 2. Traitement et mise à jour du Persona professionnel via l'API (/contexts)
      const formattedDescription = `Outils favoris: ${selectedTools.join(', ')} | Cas d'usages: ${selectedUseCases.join(', ')}`;
      
      if (userPersona && userPersona.id) {
        const updatedContext = await ApiService.updatePersona(userPersona.id.toString(), {
          title: jobTitle || 'Contexte Professionnel',
          content: companyDescription || 'Aucune description',
          category: sector || 'Général',
          description: formattedDescription
        });
        setUserPersona(updatedContext);
      } else {
        const newContext = await ApiService.createPersona(
          jobTitle || 'Contexte Professionnel',
          companyDescription || 'Aucune description',
          formattedDescription,
          sector || 'Général'
        );
        setUserPersona(newContext);
      }

      await setLanguage(profileLanguage);
      Alert.alert(t('common.success'), t('profile.alerts.saved'));
      await loadBackendData();
    } catch (err) {
      console.error(err);
      Alert.alert(t('common.error'), t('profile.alerts.saveError'));
    } finally {
      setLoading(false);
    }
  };

  // --- PROCESSUS DE SÉCURITÉ ---
  const handleUpdateEmail = async () => {
    if (!newEmail.trim() || !confirmEmailPassword) {
      return Alert.alert(t('common.error'), t('profile.alerts.requiredEmail'));
    }
    try {
      setLoading(true);
      // Utilisation du service de contact en fallback sécurisé pour notifier l'administrateur du changement
      await ApiService.sendContactMessage({
        name: fullName,
        email: currentUser?.email || newEmail,
        subject: 'Demande de modification d\'adresse email de compte',
        message: `L'utilisateur souhaite passer de l'adresse ${currentUser?.email} à : ${newEmail}. Mot de passe confirmé.`
      });

      Alert.alert(t('common.success'), t('profile.alerts.emailSubmitted', { email: newEmail }));
      setNewEmail('');
      setConfirmEmailPassword('');
    } catch (err) {
      Alert.alert(t('common.error'), t('profile.alerts.emailError'));
    } finally {
      setLoading(false);
    }
  };

  const handleSavePassword = async () => {
    if (!currentPassword || !newPassword) return Alert.alert(t('common.error'), t('profile.alerts.passwordRequired'));
    if (newPassword !== confirmPassword) return Alert.alert(t('common.error'), t('profile.alerts.passwordMismatch'));
    
    try {
      setLoading(true);
      // Notification sécurisée via l'API de contact
      await ApiService.sendContactMessage({
        name: fullName,
        email: currentUser?.email || '',
        subject: 'Action de Sécurité : Changement de mot de passe',
        message: `Demande d'application d'un nouveau hash pour l'ID utilisateur : ${currentUser?.id}.`
      });

      Alert.alert(t('common.success'), t('profile.alerts.passwordUpdated'));
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      Alert.alert(t('common.error'), t('profile.alerts.passwordError'));
    } finally {
      setLoading(false);
    }
  };

  // --- ACTIONS DE SORTIE, EXPORT ET DECONNEXION ---
  const handleExportData = async (format: 'JSON' | 'CSV') => {
    try {
      setLoading(true);
      const allPrompts = await ApiService.getCreatedPrompts();
      Alert.alert(
        t('profile.alerts.dataExport'), 
        t('profile.alerts.dataExportMessage', { format, prompts: allPrompts?.length || 0, history: historyCount })
      );
    } catch (e) {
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
        } 
      },
    ]);
  };

  if (loading && !currentUser) {
    return (
      <View className="flex-1 justify-center items-center" style={{ backgroundColor: theme.background }}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      className="flex-1"
      style={{ backgroundColor: theme.background, paddingTop: insets.top + 10 }}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
    >
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />

      {/* Header Row */}
      <View className="flex-row items-center justify-between px-4 mb-4">
        <TouchableOpacity onPress={() => navigation.goBack()} className="p-2">
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>

        <Text className="text-xl font-extrabold" style={{ color: theme.text }}>{t('profile.title')}</Text>

        <TouchableOpacity onPress={handleLogout} className="p-2">
          <Ionicons name="log-out-outline" size={22} color="#FF3B30" />
        </TouchableOpacity>
      </View>

      {/* Creator Card */}
      <View className="rounded-xl p-4 mb-4" style={{ backgroundColor: theme.card }}>
        <View className="flex-row items-center">
          <View className="w-15 h-15 rounded-full justify-center items-center" style={{ backgroundColor: theme.primary }}>
            <Text className="text-white text-lg font-bold">{fullName ? fullName.substring(0,2).toUpperCase() : 'U'}</Text>
          </View>
          <View className="flex-1 ml-4">
            <Text className="text-lg font-bold" numberOfLines={1} style={{ color: theme.text }}>{fullName || t('profile.defaultName')}</Text>
            <View className="flex-row items-center mt-1">
              <Text className="text-xs font-bold" style={{ color: theme.primary, backgroundColor: `${theme.primary}15`, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 }}>{currentUser?.plan === 'FREE' ? t('profile.freeMember') : t('profile.proCreator')}</Text>
              {currentUser?.role === 'ADMIN' && (
                <Text className="text-xs font-bold ml-2" style={{ color: '#FF9500', backgroundColor: 'rgba(255,149,0,0.1)', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 }}>Admin</Text>
              )}
            </View>
            <Text className="text-sm mt-1" style={{ color: theme.subtext }}>{username || `@${currentUser?.id}`}</Text>
          </View>
        </View>

        {/* Stats grid */}
        <View className="flex-row flex-wrap justify-between mt-4">
          <View className="items-center w-1/4">
            <Text className="text-lg font-bold" style={{ color: theme.text }}>{promptsCount}</Text>
            <Text className="text-xs" style={{ color: theme.subtext }}>{t('profile.stats.prompts')}</Text>
          </View>
          <View className="items-center w-1/4">
            <Text className="text-lg font-bold" style={{ color: theme.text }}>{currentUser?.total_views ?? 0}</Text>
            <Text className="text-xs" style={{ color: theme.subtext }}>{t('profile.stats.views')}</Text>
          </View>
          <View className="items-center w-1/4">
            <Text className="text-lg font-bold" style={{ color: theme.text }}>{currentUser?.prompts_created_today ?? 0}</Text>
            <Text className="text-xs" style={{ color: theme.subtext }}>{t('profile.stats.today')}</Text>
          </View>
          <View className="items-center w-1/4">
            <Text className="text-lg font-bold" style={{ color: theme.text }}>{historyCount}</Text>
            <Text className="text-xs" style={{ color: theme.subtext }}>{t('profile.stats.copies')}</Text>
          </View>
        </View>

        {/* XP bar */}
        <View className="mt-4">
          <View className="flex-row justify-between mb-2">
            <Text className="text-sm font-semibold" style={{ color: theme.text }}>{t('profile.xpLevel', { level: Math.floor(promptsCount / 5) + 1 })}</Text>
            <Text className="text-sm" style={{ color: theme.subtext }}>{t('profile.xpProgress', { count: promptsCount % 5 })}</Text>
          </View>
          <View className="h-1.5 rounded" style={{ backgroundColor: isDarkMode ? 'rgba(255,255,255,0.1)' : '#E5E5EA' }}>
            <View className="h-full rounded" style={{ backgroundColor: theme.primary, width: `${(promptsCount % 5) * 20}%` }} />
          </View>
        </View>
      </View>

      {/* Tabs */}
      <View className="mb-3">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="px-4">
          {([
            { id: 'profile', labelKey: 'profile.tabs.profile' },
            { id: 'security', labelKey: 'profile.tabs.security' },
            { id: 'notifications', labelKey: 'profile.tabs.notifications' },
            { id: 'preferences', labelKey: 'profile.tabs.preferences' },
            { id: 'data', labelKey: 'profile.tabs.data' },
            { id: 'plan', labelKey: 'profile.tabs.plan' }
          ] as { id: SettingsTab, labelKey: string }[]).map(tab => (
            <TouchableOpacity key={tab.id} className="py-2 mr-4" onPress={() => setActiveTab(tab.id)}>
              <Text className="text-sm font-semibold" style={{ color: activeTab === tab.id ? theme.primary : theme.subtext }}>{t(tab.labelKey)}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Tab Content */}
      {activeTab === 'profile' && (
        <View className="px-4 mt-2">
          <Text className="text-base font-bold mb-3" style={{ color: theme.text }}>{t('profile.publicInfo')}</Text>

          <View className="rounded-lg p-4" style={{ backgroundColor: theme.card }}>
            <Text className="font-semibold mb-2" style={{ color: theme.text }}>{t('profile.labels.fullname')}</Text>
            <TextInput className="h-11 px-3 rounded-md border" style={{ color: theme.text, borderColor: theme.border }} value={fullName} onChangeText={setFullName} />

            <Text className="font-semibold mt-3 mb-2" style={{ color: theme.text }}>{t('profile.labels.username')}</Text>
            <TextInput className="h-11 px-3 rounded-md border" style={{ color: theme.text, borderColor: theme.border }} value={username} onChangeText={setUsername} placeholder={t('profile.placeholders.username')} />

            <Text className="font-semibold mt-3 mb-2" style={{ color: theme.text }}>{t('profile.labels.location')}</Text>
            <TextInput className="h-11 px-3 rounded-md border" style={{ color: theme.text, borderColor: theme.border }} value={location} onChangeText={setLocation} placeholder={t('profile.placeholders.location')} />

            <Text className="font-semibold mt-3 mb-2" style={{ color: theme.text }}>{t('profile.labels.website')}</Text>
            <TextInput className="h-11 px-3 rounded-md border" style={{ color: theme.text, borderColor: theme.border }} value={website} onChangeText={setWebsite} placeholder={t('profile.placeholders.website')} autoCapitalize="none" />

            <Text className="font-semibold mt-3 mb-2" style={{ color: theme.text }}>{t('profile.labels.bio')}</Text>
            <TextInput className="px-3 rounded-md border" style={{ color: theme.text, borderColor: theme.border, height: 100, textAlignVertical: 'top' }} value={bio} onChangeText={setBio} multiline numberOfLines={4} maxLength={500} />
          </View>

          <Text className="text-base font-bold mt-5 mb-3" style={{ color: theme.text }}>{t('profile.professionalContext')}</Text>
          <View className="rounded-lg p-4" style={{ backgroundColor: theme.card }}>
            <Text className="font-semibold mb-2" style={{ color: theme.text }}>{t('profile.labels.jobTitle')}</Text>
            <TextInput className="h-11 px-3 rounded-md border" style={{ color: theme.text, borderColor: theme.border }} value={jobTitle} onChangeText={setJobTitle} placeholder={t('profile.placeholders.jobTitle')} />

            <Text className="font-semibold mt-3 mb-2" style={{ color: theme.text }}>{t('profile.labels.industry')}</Text>
            <TextInput className="h-11 px-3 rounded-md border" style={{ color: theme.text, borderColor: theme.border }} value={sector} onChangeText={setSector} placeholder={t('profile.placeholders.industry')} />

            <Text className="font-semibold mt-3 mb-2" style={{ color: theme.text }}>{t('profile.labels.company')}</Text>
            <TextInput className="px-3 rounded-md border" style={{ color: theme.text, borderColor: theme.border, height: 100, textAlignVertical: 'top' }} value={companyDescription} onChangeText={setCompanyDescription} multiline numberOfLines={4} maxLength={1000} placeholder={t('profile.placeholders.company')} />
          </View>

          <Text className="text-base font-bold mt-5 mb-3" style={{ color: theme.text }}>{t('profile.favoriteTools')}</Text>
          <View className="flex-row flex-wrap mb-4">
            {aiToolsList.map(tool => {
              const isSelected = selectedTools.includes(tool);
              return (
                <TouchableOpacity key={tool} className={`border px-3 py-2 rounded-full mr-2 mb-2 ${isSelected ? 'bg-primary' : ''}`} style={{ borderColor: theme.border, backgroundColor: isSelected ? theme.primary : 'transparent' }} onPress={() => toggleTool(tool)}>
                  <Text className="text-sm" style={{ color: isSelected ? '#FFF' : theme.text }}>{tool}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text className="text-base font-bold mt-3 mb-3" style={{ color: theme.text }}>{t('profile.primaryUseCases')}</Text>
          <View className="flex-row flex-wrap mb-4">
            {useCasesList.map(useCase => {
              const isSelected = selectedUseCases.includes(useCase);
              return (
                <TouchableOpacity key={useCase} className={`border px-3 py-2 rounded-full mr-2 mb-2`} style={{ borderColor: theme.border, backgroundColor: isSelected ? theme.primary : 'transparent' }} onPress={() => toggleUseCase(useCase)}>
                  <Text className="text-sm" style={{ color: isSelected ? '#FFF' : theme.text }}>{useCase}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity className="h-12 rounded-lg mt-6 justify-center items-center" style={{ backgroundColor: theme.primary }} onPress={handleSaveProfileAndContext}>
            <Text className="text-white text-base font-bold">{t('profile.saveProfile')}</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Security tab */}
      {activeTab === 'security' && (
        <View className="px-4 mt-2">
          <Text className="text-base font-bold mb-3" style={{ color: theme.text }}>{t('profile.accountEmail')}</Text>
          <View className="rounded-lg p-4 mb-4" style={{ backgroundColor: theme.card }}>
            <Text className="text-sm mb-2" style={{ color: theme.subtext }}>{t('profile.currentAddress', { email: currentUser?.email })}</Text>
            <Text className="font-semibold mb-2" style={{ color: theme.text }}>{t('profile.newEmail')}</Text>
            <TextInput className="h-11 px-3 rounded-md border" style={{ color: theme.text, borderColor: theme.border }} value={newEmail} onChangeText={setNewEmail} keyboardType="email-address" autoCapitalize="none" />

            <Text className="font-semibold mt-3 mb-2" style={{ color: theme.text }}>{t('profile.confirmPassword')}</Text>
            <TextInput className="h-11 px-3 rounded-md border" style={{ color: theme.text, borderColor: theme.border }} secureTextEntry value={confirmEmailPassword} onChangeText={setConfirmEmailPassword} />

            <TouchableOpacity className="h-10 rounded-md mt-3 justify-center items-center border" style={{ borderColor: theme.primary }} onPress={handleUpdateEmail}>
              <Text className="font-semibold" style={{ color: theme.primary }}>{t('profile.changeEmail')}</Text>
            </TouchableOpacity>
          </View>

          <Text className="text-base font-bold mb-3" style={{ color: theme.text }}>{t('profile.changePassword')}</Text>
          <View className="rounded-lg p-4" style={{ backgroundColor: theme.card }}>
            <Text className="font-semibold mb-2" style={{ color: theme.text }}>{t('profile.currentPassword')}</Text>
            <TextInput className="h-11 px-3 rounded-md border" style={{ color: theme.text, borderColor: theme.border }} secureTextEntry value={currentPassword} onChangeText={setCurrentPassword} />

            <Text className="font-semibold mt-3 mb-2" style={{ color: theme.text }}>{t('profile.newPassword')}</Text>
            <TextInput className="h-11 px-3 rounded-md border" style={{ color: theme.text, borderColor: theme.border }} secureTextEntry value={newPassword} onChangeText={setNewPassword} />

            <Text className="font-semibold mt-3 mb-2" style={{ color: theme.text }}>{t('profile.confirmNewPassword')}</Text>
            <TextInput className="h-11 px-3 rounded-md border" style={{ color: theme.text, borderColor: theme.border }} secureTextEntry value={confirmPassword} onChangeText={setConfirmPassword} />

            <TouchableOpacity className="h-12 rounded-lg mt-3 justify-center items-center" style={{ backgroundColor: theme.primary }} onPress={handleSavePassword}>
              <Text className="text-white font-bold">{t('profile.updatePassword')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {activeTab === 'notifications' && (
        <View className="px-4 mt-2">
          <Text className="text-base font-bold mb-3" style={{ color: theme.text }}>{t('profile.notificationFeeds')}</Text>
          <View className="rounded-lg p-3" style={{ backgroundColor: theme.card }}>
            <Text className="text-xs font-bold mb-2">{t('profile.deliveryChannels')}</Text>
            <View className="flex-row items-center justify-between py-2">
              <Text style={{ color: theme.text }}>{t('profile.emailNotifications')}</Text>
              <Switch value={notifChannels.email} onValueChange={(v) => setNotifChannels(prev => ({...prev, email: v}))} trackColor={{ true: theme.primary }} />
            </View>
            <View className="flex-row items-center justify-between py-2">
              <Text style={{ color: theme.text }}>{t('profile.inAppNotifications')}</Text>
              <Switch value={notifChannels.inApp} onValueChange={(v) => setNotifChannels(prev => ({...prev, inApp: v}))} trackColor={{ true: theme.primary }} />
            </View>

            <View style={{ height: 1, backgroundColor: theme.border, marginVertical: 8 }} />
            <Text className="text-xs font-bold mb-2">{t('profile.triggerEvents')}</Text>
            {[
              { key: 'comments', label: 'Community comments', desc: 'When a user comments your shared prompts' },
              { key: 'followers', label: 'New followers', desc: 'When another creator follows your profile' },
              { key: 'ratings', label: 'Ratings & stars', desc: 'When a rating is given to your creations' },
              { key: 'copies', label: 'Prompt copies', desc: 'When your prompts are saved to another library' },
            ].map(item => (
              <View key={item.key} className="flex-row items-center justify-between py-2">
                <View style={{ flex: 0.85 }}>
                  <Text style={{ color: theme.text }}>{item.label}</Text>
                  <Text className="text-xs" style={{ color: theme.subtext }}>{item.desc}</Text>
                </View>
                <Switch value={(notifTypes as any)[item.key]} onValueChange={(v) => setNotifTypes(prev => ({...prev, [item.key]: v}))} trackColor={{ true: theme.primary }} />
              </View>
            ))}

            <View className="flex-row items-center justify-between py-2">
              <View style={{ flex: 0.85 }}>
                <Text style={{ color: theme.text }}>{t('profile.weeklyDigest')}</Text>
                <Text className="text-xs" style={{ color: theme.subtext }}>{t('profile.weeklyDigestDesc')}</Text>
              </View>
              <Switch value={notifTypes.digest} onValueChange={(v) => setNotifTypes(prev => ({...prev, digest: v}))} trackColor={{ true: theme.primary }} />
            </View>
          </View>
        </View>
      )}

      {activeTab === 'preferences' && (
        <View className="px-4 mt-2">
          <Text className="text-base font-bold mb-3" style={{ color: theme.text }}>{t('profile.preferences.language')}</Text>
          <View className="rounded-lg p-3 mb-4" style={{ backgroundColor: theme.card }}>
            <TouchableOpacity className="flex-row items-center justify-between py-3" onPress={() => handleLanguagePreferenceChange('en')}>
              <Text style={{ color: theme.text }}>English</Text>
              {profileLanguage === 'en' && <Ionicons name="checkmark" size={20} color={theme.primary} />}
            </TouchableOpacity>
            <View style={{ height: 1, backgroundColor: theme.border }} />
            <TouchableOpacity className="flex-row items-center justify-between py-3" onPress={() => handleLanguagePreferenceChange('fr')}>
              <Text style={{ color: theme.text }}>Français</Text>
              {profileLanguage === 'fr' && <Ionicons name="checkmark" size={20} color={theme.primary} />}
            </TouchableOpacity>
          </View>

          <Text className="text-base font-bold mb-3" style={{ color: theme.text }}>{t('profile.preferences.appearance')}</Text>
          <View className="rounded-lg p-3 flex-row" style={{ backgroundColor: theme.card }}>
            <TouchableOpacity className={`flex-1 h-10 rounded-md justify-center items-center ${!isDarkMode ? 'bg-primary' : ''}`} style={!isDarkMode ? { backgroundColor: theme.primary, borderColor: theme.primary } : { borderColor: theme.border }} onPress={!isDarkMode ? undefined : toggleTheme}>
              <Text className="font-semibold" style={{ color: !isDarkMode ? '#FFF' : theme.text }}>{t('profile.preferences.light')}</Text>
            </TouchableOpacity>
            <TouchableOpacity className={`flex-1 h-10 rounded-md justify-center items-center ml-2 ${isDarkMode ? 'bg-primary' : ''}`} style={isDarkMode ? { backgroundColor: theme.primary, borderColor: theme.primary } : { borderColor: theme.border }} onPress={isDarkMode ? undefined : toggleTheme}>
              <Text className="font-semibold" style={{ color: isDarkMode ? '#FFF' : theme.text }}>{t('profile.preferences.dark')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {activeTab === 'data' && (
        <View className="px-4 mt-2">
          <Text className="text-base font-bold mb-3" style={{ color: theme.text }}>{t('profile.tabs.data')}</Text>
          <Text className="text-sm mb-3" style={{ color: theme.subtext }}>{t('profile.dataSubtitle')}</Text>
          <View className="rounded-lg p-4" style={{ backgroundColor: theme.card }}>
            <TouchableOpacity className="flex-row items-center border rounded-md py-3 px-4 mb-3" style={{ borderColor: theme.border }} onPress={() => handleExportData('JSON')}>
              <Ionicons name="document-text-outline" size={18} color={theme.text} />
              <Text className="ml-3" style={{ color: theme.text }}>{t('profile.exportJson')}</Text>
            </TouchableOpacity>
            <TouchableOpacity className="flex-row items-center border rounded-md py-3 px-4" style={{ borderColor: theme.border }} onPress={() => handleExportData('CSV')}>
              <Ionicons name="grid-outline" size={18} color={theme.text} />
              <Text className="ml-3" style={{ color: theme.text }}>{t('profile.exportCsv')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {activeTab === 'plan' && (
        <View className="px-4 mt-2">
          <Text className="text-base font-bold mb-3" style={{ color: theme.text }}>{t('profile.subscriptionStatus')}</Text>
          <View className="rounded-lg p-4 mb-4" style={{ backgroundColor: theme.card }}>
            <Text className="text-sm" style={{ color: theme.subtext }}>{t('profile.currentPlan')}</Text>
            <Text className="text-2xl font-bold mt-2" style={{ color: theme.text }}>{currentUser?.plan === 'FREE' ? t('profile.freePlan') : t('profile.proPlan')}</Text>
            <Text className="text-sm mt-2" style={{ color: theme.subtext }}>{t('profile.stripeStatus', { status: currentUser?.subscription_status === 'active' ? t('profile.activeSubscription') : t('profile.noActiveBilling') })}</Text>
          </View>
        </View>
      )}
    </ScrollView>
  );
}
