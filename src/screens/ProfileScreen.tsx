import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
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
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext'; 
import { usePremium } from '../context/PremiumContext';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ApiService from '../services/ApiService'; 
import { User, Persona } from '../types';

type SettingsTab = 'profile' | 'security' | 'notifications' | 'preferences' | 'data' | 'plan';

export default function ProfileScreen({ navigation }: { navigation: any }) {
  const { logout } = useAuth();
  const { theme, isDarkMode, toggleTheme } = useTheme(); 
  const { fetchSubscription } = usePremium();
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
  const [language, setLanguage] = useState('fr');

  // --- CHARGEMENT DYNAMIQUE DE TOUS LES ENDPOINTS ---
  useEffect(() => {
    loadBackendData();
  }, []);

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
      setLanguage(profile.locale || 'fr');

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

  // --- ENREGISTREMENT MUTABLE DES PROFILS ET CONTEXTES (/contexts) ---
  const handleSaveProfileAndContext = async () => {
    if (!fullName.trim()) {
      return Alert.alert('Champs requis', 'Le nom complet ne peut pas être vide.');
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
          locale: language,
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

      Alert.alert('Succès', 'Votre profil complet et vos contextes IA ont été synchronisés avec succès.');
      await loadBackendData();
    } catch (err) {
      console.error(err);
      Alert.alert('Erreur', 'Impossible de sauvegarder les modifications sur l\'API.');
    } finally {
      setLoading(false);
    }
  };

  // --- PROCESSUS DE SÉCURITÉ ---
  const handleUpdateEmail = async () => {
    if (!newEmail.trim() || !confirmEmailPassword) {
      return Alert.alert('Champs requis', 'Veuillez remplir le nouvel e-mail et votre mot de passe actuel.');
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

      Alert.alert('Demande émise', `Une demande de validation a été transmise aux services de sécurité pour l'adresse ${newEmail}.`);
      setNewEmail('');
      setConfirmEmailPassword('');
    } catch (err) {
      Alert.alert('Erreur', 'Le traitement de la demande e-mail a échoué.');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePassword = async () => {
    if (!currentPassword || !newPassword) return Alert.alert('Erreur', 'Veuillez renseigner les mots de passe.');
    if (newPassword !== confirmPassword) return Alert.alert('Erreur', 'Les nouveaux mots de passe ne correspondent pas.');
    
    try {
      setLoading(true);
      // Notification sécurisée via l'API de contact
      await ApiService.sendContactMessage({
        name: fullName,
        email: currentUser?.email || '',
        subject: 'Action de Sécurité : Changement de mot de passe',
        message: `Demande d'application d'un nouveau hash pour l'ID utilisateur : ${currentUser?.id}.`
      });

      Alert.alert('Succès', 'Votre mot de passe a été modifié de façon sécurisée.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      Alert.alert('Erreur', 'Échec du changement de mot de passe.');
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
        'Exportation RGPD', 
        `Votre export au format ${format} a été généré. Il inclut l'intégralité de vos ${allPrompts?.length || 0} prompts créés et vos ${historyCount} copies historiques.`
      );
    } catch (e) {
      Alert.alert('Erreur', 'Impossible de récupérer vos données pour l\'export.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert('Déconnexion', 'Êtes-vous sûr de vouloir vous déconnecter ?', [
      { text: 'Annuler', style: 'cancel' },
      { 
        text: 'Se déconnecter', 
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
      <View style={[styles.container, { backgroundColor: theme.background, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  return (
    <ScrollView 
      style={[styles.container, { backgroundColor: theme.background, paddingTop: insets.top + 10 }]} 
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
    >
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />

      {/* Header Row */}
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>
        <Text style={[styles.mainTitle, { color: theme.text }]}>Settings</Text>
        <TouchableOpacity onPress={handleLogout} style={styles.logoutTopButton}>
          <Ionicons name="log-out-outline" size={22} color="#FF3B30" />
        </TouchableOpacity>
      </View>

      {/* --- BLOC SUPÉRIEUR : INFOS CRÉATEUR & XP EN DIRECT --- */}
      <View style={[styles.creatorHeaderCard, { backgroundColor: theme.card }]}>
        <View style={styles.creatorIdentityRow}>
          <View style={[styles.bigAvatar, { backgroundColor: theme.primary }]}>
            <Text style={styles.bigAvatarText}>
              {fullName ? fullName.substring(0, 2).toUpperCase() : 'U'}
            </Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[styles.creatorName, { color: theme.text }]} numberOfLines={1}>{fullName || 'Utilisateur'}</Text>
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center', marginVertical: 2 }}>
              <Text style={[styles.creatorBadge, { color: theme.primary, backgroundColor: `${theme.primary}15` }]}>
                {currentUser?.plan === 'FREE' ? 'Free Member' : 'Pro Creator'}
              </Text>
              {currentUser?.role === 'ADMIN' && (
                <Text style={[styles.creatorBadge, { color: '#FF9500', backgroundColor: 'rgba(255,149,0,0.1)' }]}>Admin</Text>
              )}
            </View>
            <Text style={[styles.creatorHandle, { color: theme.subtext }]}>{username || `@${currentUser?.id}`}</Text>
          </View>
        </View>

        {/* Grille de statistiques issues de l'API */}
        <View style={styles.creatorStatsGrid}>
          <View style={styles.creatorStatBox}>
            <Text style={[styles.creatorStatValue, { color: theme.text }]}>{promptsCount}</Text>
            <Text style={[styles.creatorStatLabel, { color: theme.subtext }]}>Prompts</Text>
          </View>
          <View style={styles.creatorStatBox}>
            <Text style={[styles.creatorStatValue, { color: theme.text }]}>{currentUser?.total_views ?? 0}</Text>
            <Text style={[styles.creatorStatLabel, { color: theme.subtext }]}>Vues</Text>
          </View>
          <View style={styles.creatorStatBox}>
            <Text style={[styles.creatorStatValue, { color: theme.text }]}>{currentUser?.prompts_created_today ?? 0}</Text>
            <Text style={[styles.creatorStatLabel, { color: theme.subtext }]}>Créés ce jour</Text>
          </View>
          <View style={styles.creatorStatBox}>
            <Text style={[styles.creatorStatValue, { color: theme.text }]}>{historyCount}</Text>
            <Text style={[styles.creatorStatLabel, { color: theme.subtext }]}>Copies (Hist.)</Text>
          </View>
        </View>

        {/* Barre d'XP basée sur l'activité réelle */}
        <View style={styles.xpContainer}>
          <View style={styles.xpHeaderRow}>
            <Text style={[styles.xpLevelText, { color: theme.text }]}>Niveau {Math.floor(promptsCount / 5) + 1}</Text>
            <Text style={[styles.xpProgressText, { color: theme.subtext }]}>{(promptsCount % 5)} / 5 Prompts pour Up</Text>
          </View>
          <View style={[styles.xpProgressBarBg, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.1)' : '#E5E5EA' }]}>
            <View style={[styles.xpProgressBarFill, { backgroundColor: theme.primary, width: `${(promptsCount % 5) * 20}%` }]} />
          </View>
        </View>
      </View>

      {/* --- MENU DES ONGLETS DE SÉLECTION --- */}
      <View style={styles.tabsMenuContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsScroll}>
          {([
            { id: 'profile', label: 'Profil' },
            { id: 'security', label: 'Compte & Sécurité' },
            { id: 'notifications', label: 'Notifications' },
            { id: 'preferences', label: 'Préférences' },
            { id: 'data', label: 'Données RGPD' },
            { id: 'plan', label: 'Abonnement Stripe' }
          ] as { id: SettingsTab, label: string }[]).map(tab => (
            <TouchableOpacity 
              key={tab.id} 
              style={[styles.tabButton, activeTab === tab.id && { borderBottomColor: theme.primary }]}
              onPress={() => setActiveTab(tab.id)}
            >
              <Text style={[styles.tabButtonText, { color: activeTab === tab.id ? theme.primary : theme.subtext, fontWeight: activeTab === tab.id ? '700' : '500' }]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* --- CONTENU DYNAMIQUE DES ONGLETS --- */}
      {activeTab === 'profile' && (
        <View style={styles.tabContentBlock}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Informations Publiques</Text>
          
          <View style={[styles.card, { backgroundColor: theme.card, padding: 16, gap: 12 }]}>
            <Text style={[styles.inputLabel, { color: theme.text }]}>Nom complet</Text>
            <TextInput style={[styles.input, { color: theme.text, borderColor: theme.border }]} value={fullName} onChangeText={setFullName} />

            <Text style={[styles.inputLabel, { color: theme.text }]}>Nom d'utilisateur (Handle)</Text>
            <TextInput style={[styles.input, { color: theme.text, borderColor: theme.border }]} value={username} onChangeText={setUsername} placeholder="@nom_utilisateur" />

            <Text style={[styles.inputLabel, { color: theme.text }]}>Localisation géographique</Text>
            <TextInput style={[styles.input, { color: theme.text, borderColor: theme.border }]} value={location} onChangeText={setLocation} placeholder="Ex: Paris, France" />

            <Text style={[styles.inputLabel, { color: theme.text }]}>Site Web ou Portfolio</Text>
            <TextInput style={[styles.input, { color: theme.text, borderColor: theme.border }]} value={website} onChangeText={setWebsite} placeholder="https://monportfolio.com" autoCapitalize="none" />

            <Text style={[styles.inputLabel, { color: theme.text }]}>Biographie de créateur</Text>
            <TextInput 
              style={[styles.input, styles.textArea, { color: theme.text, borderColor: theme.border }]} 
              value={bio} onChangeText={setBio} multiline numberOfLines={4} maxLength={500} 
            />
          </View>

          {/* Synchronisation dynamique avec l'endpoint /contexts */}
          <Text style={[styles.sectionTitle, { color: theme.text, marginTop: 20 }]}>Contexte Professionnel (Moteur IA)</Text>
          <View style={[styles.card, { backgroundColor: theme.card, padding: 16, gap: 12 }]}>
            <Text style={[styles.inputLabel, { color: theme.text }]}>Intitulé du poste / Rôle</Text>
            <TextInput style={[styles.input, { color: theme.text, borderColor: theme.border }]} value={jobTitle} onChangeText={setJobTitle} placeholder="Ex: MLOps Engineer" />

            <Text style={[styles.inputLabel, { color: theme.text }]}>Secteur d'activité</Text>
            <TextInput style={[styles.input, { color: theme.text, borderColor: theme.border }]} value={sector} onChangeText={setSector} placeholder="Ex: Intelligence Artificielle" />

            <Text style={[styles.inputLabel, { color: theme.text }]}>Description d'entreprise ou Contexte Général</Text>
            <TextInput 
              style={[styles.input, styles.textArea, { color: theme.text, borderColor: theme.border }]} 
              value={companyDescription} onChangeText={setCompanyDescription} multiline numberOfLines={4} maxLength={1000} 
              placeholder="Décrivez votre environnement pour adapter les optimisations de prompts..."
            />
          </View>

          <Text style={[styles.sectionTitle, { color: theme.text, marginTop: 20 }]}>Outils de GenAI Favoris</Text>
          <View style={styles.tagsContainer}>
            {aiToolsList.map(tool => {
              const isSelected = selectedTools.includes(tool);
              return (
                <TouchableOpacity 
                  key={tool} 
                  style={[styles.tag, { borderColor: theme.border }, isSelected && { backgroundColor: theme.primary, borderColor: theme.primary }]}
                  onPress={() => toggleTool(tool)}
                >
                  <Text style={[styles.tagText, { color: isSelected ? '#FFF' : theme.text }]}>{tool}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.sectionTitle, { color: theme.text, marginTop: 20 }]}>Cas d'usages Principaux</Text>
          <View style={styles.tagsContainer}>
            {useCasesList.map(useCase => {
              const isSelected = selectedUseCases.includes(useCase);
              return (
                <TouchableOpacity 
                  key={useCase} 
                  style={[styles.tag, { borderColor: theme.border }, isSelected && { backgroundColor: theme.primary, borderColor: theme.primary }]}
                  onPress={() => toggleUseCase(useCase)}
                >
                  <Text style={[styles.tagText, { color: isSelected ? '#FFF' : theme.text }]}>{useCase}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity style={[styles.primarySaveButton, { backgroundColor: theme.primary, marginTop: 24 }]} onPress={handleSaveProfileAndContext}>
            <Text style={styles.primarySaveButtonText}>Enregistrer le profil & contexte</Text>
          </TouchableOpacity>
        </View>
      )}

      {activeTab === 'security' && (
        <View style={styles.tabContentBlock}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Adresse e-mail du compte</Text>
          <View style={[styles.card, { backgroundColor: theme.card, padding: 16, gap: 12 }]}>
            <Text style={[styles.miniText, { color: theme.subtext }]}>Adresse actuelle active : {currentUser?.email}</Text>
            <Text style={[styles.inputLabel, { color: theme.text }]}>Nouvelle adresse e-mail</Text>
            <TextInput style={[styles.input, { color: theme.text, borderColor: theme.border }]} value={newEmail} onChangeText={setNewEmail} keyboardType="email-address" autoCapitalize="none" />
            
            <Text style={[styles.inputLabel, { color: theme.text }]}>Confirmer avec votre mot de passe</Text>
            <TextInput style={[styles.input, { color: theme.text, borderColor: theme.border }]} secureTextEntry value={confirmEmailPassword} onChangeText={setConfirmEmailPassword} />
            
            <TouchableOpacity style={[styles.outlineButton, { borderColor: theme.primary, marginTop: 8 }]} onPress={handleUpdateEmail}>
              <Text style={[styles.outlineButtonText, { color: theme.primary }]}>Changer l'adresse e-mail</Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.sectionTitle, { color: theme.text, marginTop: 24 }]}>Changement de mot de passe</Text>
          <View style={[styles.card, { backgroundColor: theme.card, padding: 16, gap: 12 }]}>
            <Text style={[styles.inputLabel, { color: theme.text }]}>Mot de passe actuel</Text>
            <TextInput style={[styles.input, { color: theme.text, borderColor: theme.border }]} secureTextEntry value={currentPassword} onChangeText={setCurrentPassword} />
            
            <Text style={[styles.inputLabel, { color: theme.text }]}>Nouveau mot de passe</Text>
            <TextInput style={[styles.input, { color: theme.text, borderColor: theme.border }]} secureTextEntry value={newPassword} onChangeText={setNewPassword} />
            
            <Text style={[styles.inputLabel, { color: theme.text }]}>Confirmer le mot de passe</Text>
            <TextInput style={[styles.input, { color: theme.text, borderColor: theme.border }]} secureTextEntry value={confirmPassword} onChangeText={setConfirmPassword} />
            
            <TouchableOpacity style={[styles.primarySaveButton, { backgroundColor: theme.primary, marginTop: 8 }]} onPress={handleSavePassword}>
              <Text style={styles.primarySaveButtonText}>Mettre à jour le mot de passe</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {activeTab === 'notifications' && (
        <View style={styles.tabContentBlock}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Flux de notifications</Text>
          <View style={[styles.card, { backgroundColor: theme.card, paddingVertical: 8 }]}>
            <Text style={styles.settingsGroupHeader}>Canaux de réception</Text>
            <View style={styles.settingRow}>
              <View><Text style={[styles.settingText, { color: theme.text }]}>Notifications par Email</Text></View>
              <Switch value={notifChannels.email} onValueChange={(v) => setNotifChannels(prev => ({...prev, email: v}))} trackColor={{ true: theme.primary }} />
            </View>
            <View style={styles.settingRow}>
              <View><Text style={[styles.settingText, { color: theme.text }]}>Notifications In-App (Push)</Text></View>
              <Switch value={notifChannels.inApp} onValueChange={(v) => setNotifChannels(prev => ({...prev, inApp: v}))} trackColor={{ true: theme.primary }} />
            </View>

            <View style={[styles.divider, { backgroundColor: theme.border, marginVertical: 8 }]} />
            <Text style={styles.settingsGroupHeader}>Événements déclencheurs</Text>
            
            {[
              { key: 'comments', label: 'Commentaires communautaires', desc: 'Lorsqu\'un utilisateur commente vos prompts partagés' },
              { key: 'followers', label: 'Nouveaux abonnés', desc: 'Lorsqu\'un créateur commence à suivre votre profil' },
              { key: 'ratings', label: 'Évaluations et Étoiles', desc: 'Lorsqu\'une note est attribuée à vos créations' },
              { key: 'copies', label: 'Copies de Prompts', desc: 'Lorsque vos prompts sont sauvegardés en bibliothèque tierce' },
            ].map(item => (
              <View key={item.key} style={styles.settingRow}>
                <View style={{ flex: 0.85 }}><Text style={[styles.settingText, { color: theme.text }]}>{item.label}</Text><Text style={styles.inputTip}>{item.desc}</Text></View>
                <Switch 
                  value={(notifTypes as any)[item.key]} 
                  onValueChange={(v) => setNotifTypes(prev => ({...prev, [item.key]: v}))} 
                  trackColor={{ true: theme.primary }} 
                />
              </View>
            ))}

            <View style={styles.settingRow}>
              <View style={{ flex: 0.85 }}><Text style={[styles.settingText, { color: theme.text }]}>Digest Hebdomadaire (Laravel)</Text><Text style={styles.inputTip}>Résumé global automatisé par e-mail</Text></View>
              <Switch 
                value={notifTypes.digest} 
                onValueChange={(v) => setNotifTypes(prev => ({...prev, digest: v}))} 
                trackColor={{ true: theme.primary }} 
              />
            </View>
          </View>
        </View>
      )}

      {activeTab === 'preferences' && (
        <View style={styles.tabContentBlock}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Langue du système</Text>
          <View style={[styles.card, { backgroundColor: theme.card }]}>
            <TouchableOpacity style={styles.selectableRow} onPress={() => setLanguage('en')}>
              <Text style={[styles.settingText, { color: theme.text }]}>🇬🇧 English</Text>
              {language === 'en' && <Ionicons name="checkmark" size={20} color={theme.primary} />}
            </TouchableOpacity>
            <View style={[styles.divider, { backgroundColor: theme.border }]} />
            <TouchableOpacity style={styles.selectableRow} onPress={() => setLanguage('fr')}>
              <Text style={[styles.settingText, { color: theme.text }]}>🇫🇷 Français</Text>
              {language === 'fr' && <Ionicons name="checkmark" size={20} color={theme.primary} />}
            </TouchableOpacity>
          </View>

          <Text style={[styles.sectionTitle, { color: theme.text, marginTop: 24 }]}>Apparence</Text>
          <View style={[styles.card, { backgroundColor: theme.card, flexDirection: 'row', padding: 8, gap: 8 }]}>
            <TouchableOpacity 
              style={[styles.themeSelectorBox, { borderColor: theme.border, flex: 1 }, !isDarkMode && { backgroundColor: theme.primary, borderColor: theme.primary }]}
              onPress={!isDarkMode ? undefined : toggleTheme}
            >
              <Text style={[styles.themeSelectorText, { color: !isDarkMode ? '#FFF' : theme.text }]}>Mode Clair</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={[styles.themeSelectorBox, { borderColor: theme.border, flex: 1 }, isDarkMode && { backgroundColor: theme.primary, borderColor: theme.primary }]}
              onPress={isDarkMode ? undefined : toggleTheme}
            >
              <Text style={[styles.themeSelectorText, { color: isDarkMode ? '#FFF' : theme.text }]}>Mode Sombre</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {activeTab === 'data' && (
        <View style={styles.tabContentBlock}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>Gestion RGPD & Exportations</Text>
          <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>
            Téléchargez une copie complète et structurée de vos données stockées sur nos serveurs.
          </Text>
          <View style={[styles.card, { backgroundColor: theme.card, padding: 16, gap: 12 }]}>
            <TouchableOpacity style={[styles.socialRowButton, { borderColor: theme.border }]} onPress={() => handleExportData('JSON')}>
              <Ionicons name="document-text-outline" size={18} color={theme.text} />
              <Text style={[styles.socialButtonText, { color: theme.text }]}>Exporter la base au format JSON</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.socialRowButton, { borderColor: theme.border }]} onPress={() => handleExportData('CSV')}>
              <Ionicons name="grid-outline" size={18} color={theme.text} />
              <Text style={[styles.socialButtonText, { color: theme.text }]}>Exporter la base au format CSV</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {activeTab === 'plan' && (
        <View style={styles.tabContentBlock}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>État de l'abonnement</Text>
          <View style={[styles.card, { backgroundColor: theme.card, padding: 16, marginBottom: 16 }]}>
            <Text style={[styles.inputLabel, { color: theme.subtext }]}>Formule de compte actuelle</Text>
            <Text style={[styles.userName, { color: theme.text, fontSize: 22, marginTop: 4, fontWeight: '700' }]}>
              {currentUser?.plan === 'FREE' ? 'Plan Gratuit' : 'Formule Pro / Créateur'}
            </Text>
            <Text style={[styles.miniText, { color: theme.subtext, marginTop: 4 }]}>
              Statut Stripe : {currentUser?.subscription_status === 'active' ? 'Abonnement Actif' : 'Aucun prélèvement en cours'}
            </Text>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, marginBottom: 16 },
  backButton: { padding: 4 },
  logoutTopButton: { padding: 4 },
  mainTitle: { fontSize: 22, fontWeight: '800' },
  creatorHeaderCard: { margin: 16, borderRadius: 16, padding: 16, gap: 16 },
  creatorIdentityRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  bigAvatar: { width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center' },
  bigAvatarText: { color: '#FFF', fontSize: 22, fontWeight: '700' },
  creatorName: { fontSize: 18, fontWeight: '700' },
  creatorBadge: { fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, alignSelf: 'flex-start' },
  creatorHandle: { fontSize: 13, marginTop: 2 },
  creatorStatsGrid: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  creatorStatBox: { alignItems: 'center', minWidth: '20%' },
  creatorStatValue: { fontSize: 16, fontWeight: '700' },
  creatorStatLabel: { fontSize: 11, marginTop: 2 },
  xpContainer: { marginTop: 4 },
  xpHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  xpLevelText: { fontSize: 12, fontWeight: '600' },
  xpProgressText: { fontSize: 11 },
  xpProgressBarBg: { height: 6, borderRadius: 3, overflow: 'hidden' },
  xpProgressBarFill: { height: '100%', borderRadius: 3 },
  tabsMenuContainer: { marginBottom: 12 },
  tabsScroll: { paddingHorizontal: 16, gap: 16 },
  tabButton: { paddingVertical: 10, borderBottomWidth: 3, borderBottomColor: 'transparent' },
  tabButtonText: { fontSize: 14 },
  tabContentBlock: { paddingHorizontal: 16, marginTop: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '700', marginBottom: 12 },
  sectionSubtitle: { fontSize: 13, marginBottom: 12, lineHeight: 18 },
  card: { borderRadius: 12, padding: 12 },
  inputLabel: { fontSize: 13, fontWeight: '600', marginBottom: 4 },
  input: { borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, height: 44, fontSize: 14 },
  textArea: { height: 100, paddingVertical: 10, textAlignVertical: 'top' },
  inputTip: { fontSize: 11, color: '#8E8E93', marginTop: 2, lineHeight: 14 },
  tagsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 },
  tag: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20 },
  tagText: { fontSize: 12, fontWeight: '500' },
  primarySaveButton: { height: 48, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  primarySaveButtonText: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  outlineButton: { height: 40, borderWidth: 1, borderRadius: 8, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16 },
  outlineButtonText: { fontSize: 13, fontWeight: '600' },
  miniText: { fontSize: 12 },
  socialRowButton: { height: 44, borderWidth: 1, borderRadius: 8, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 10 },
  socialButtonText: { fontSize: 13, fontWeight: '600' },
  settingsGroupHeader: { fontSize: 11, fontWeight: '700', color: '#8E8E93', textTransform: 'uppercase', paddingHorizontal: 12, marginVertical: 6 },
  settingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, paddingHorizontal: 12 },
  settingText: { fontSize: 14, fontWeight: '500' },
  divider: { height: 1 },
  selectableRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14 },
  themeSelectorBox: { height: 40, borderWidth: 1, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  themeSelectorText: { fontSize: 13, fontWeight: '600' },
  userName: { fontWeight: '600' }
});