import React, { useState, useEffect } from 'react';
import {
  View,
  ScrollView,
  Text,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext'; // Consommation du thème dynamique
import { useSafeAreaInsets } from 'react-native-safe-area-context'; // Gestion dynamique des encoches et barres système
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as WebBrowser from 'expo-web-browser';
import * as Crypto from 'expo-crypto';
import * as Google from 'expo-auth-session/providers/google';
import { LinearGradient } from 'expo-linear-gradient';
import { Button } from '../../components/ui';
import Logo from '../../components/brand/Logo';
import StoryCarousel, { StorySlide } from '../../components/onboarding/StoryCarousel';
import '../../../global.css';

WebBrowser.maybeCompleteAuthSession();

// Remplace par tes vrais Client IDs (Google Cloud Console)
const GOOGLE_IOS_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID || '';
const GOOGLE_ANDROID_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID || '';
const GOOGLE_WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID || '';

export default function AuthPortalScreen() {
  const { login, register, loading, error, clearError, installationConfig, loginWithGoogle, loginWithApple } = useAuth();
  const { theme } = useTheme(); // Consommation du thème dynamique
  const insets = useSafeAreaInsets(); // Gestion dynamique des encoches et barres système
  const { t } = useTranslation();

  // ── Carrousel "story" présenté au-dessus du formulaire ──────────────────────
  // L'utilisateur peut le fermer à tout moment via le bouton flottant "Se connecter"
  const [showCarousel, setShowCarousel] = useState(true);

  const featureSlides: StorySlide[] = [
    {
      id: 'feed',
      icon: 'home',
      title: t('onboarding.carousel.feed.title', { defaultValue: 'Un fil dédié aux meilleurs prompts' }),
      description: t('onboarding.carousel.feed.description', {
        defaultValue: 'Découvrez, likez et commentez les prompts partagés par la communauté, comme sur un réseau social.',
      }),
      colors: ['#6D5DF6', '#9B8CFB'],
    },
    {
      id: 'improve',
      icon: 'sparkles',
      title: t('onboarding.carousel.improve.title', { defaultValue: 'Améliorez vos prompts en un tap' }),
      description: t('onboarding.carousel.improve.description', {
        defaultValue: "Dans l'app ou directement depuis l'extension navigateur, réécrivez et optimisez n'importe quel prompt.",
      }),
      colors: ['#F6615D', '#FB8C8C'],
    },
    {
      id: 'library',
      icon: 'folder-open',
      title: t('onboarding.carousel.library.title', { defaultValue: 'Votre bibliothèque personnelle' }),
      description: t('onboarding.carousel.library.description', {
        defaultValue: 'Copiez et sauvegardez vos prompts préférés pour les réutiliser à tout moment.',
      }),
      colors: ['#5DA9F6', '#8CC4FB'],
    },
    {
      id: 'groups',
      icon: 'people',
      title: t('onboarding.carousel.groups.title', { defaultValue: 'Des groupes pour partager' }),
      description: t('onboarding.carousel.groups.description', {
        defaultValue: 'Créez ou rejoignez des groupes pour partager vos prompts avec votre équipe ou vos amis.',
      }),
      colors: ['#5DF6C7', '#8CFBDD'],
    },
    {
      id: 'discover',
      icon: 'repeat',
      title: t('onboarding.carousel.discover.title', { defaultValue: 'Découvrez de nouveaux usages' }),
      description: t('onboarding.carousel.discover.description', {
        defaultValue: 'Explorez des prompts triés pour vous selon vos centres d’intérêt et vos usages.',
      }),
      colors: ['#F6C15D', '#FBDA8C'],
    },
    {
      id: 'extension',
      icon: 'extension-puzzle',
      title: t('onboarding.carousel.extension.title', { defaultValue: 'Partout où vous écrivez' }),
      description: t('onboarding.carousel.extension.description', {
        defaultValue: "Installez l'extension navigateur pour améliorer vos prompts directement sur ChatGPT, Claude, Gemini... sans changer d'onglet.",
      }),
      colors: ['#8C6DF6', '#B8ABFB'],
    },
  ];

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [appleAvailable, setAppleAvailable] = useState(false);
  const [socialLoading, setSocialLoading] = useState<'apple' | 'google' | null>(null);

  // ── Vérifie la disponibilité d'Apple Sign-In (iOS uniquement) ──────────────
  useEffect(() => {
  if (Platform.OS === 'ios') {
    AppleAuthentication.isAvailableAsync()
      .then((available) => {
        console.log('[AppleAuth] isAvailableAsync:', available);
        setAppleAvailable(available);
      })
      .catch((err) => {
        console.error('[AppleAuth] isAvailableAsync failed:', err);
      });
  }
}, []);

  // ── Config Google Sign-In (expo-auth-session) ───────────────────────────────
  const [, googleResponse, promptGoogleAsync] = Google.useAuthRequest({
    iosClientId: GOOGLE_IOS_CLIENT_ID,
    androidClientId: GOOGLE_ANDROID_CLIENT_ID,
    webClientId: GOOGLE_WEB_CLIENT_ID,
  });

  useEffect(() => {
    const handleGoogleResponse = async () => {
      if (googleResponse?.type === 'success') {
        const idToken = googleResponse.authentication?.idToken;
        if (!idToken) {
          Alert.alert(t('common.error'), t('auth.googleError', { defaultValue: 'Google sign-in failed.' }));
          return;
        }
        try {
          setSocialLoading('google');
          clearError();
          await loginWithGoogle(idToken);
        } catch (err) {
          console.error('Google login failed:', err);
          Alert.alert(t('common.error'), t('auth.googleError', { defaultValue: 'Google sign-in failed.' }));
        } finally {
          setSocialLoading(null);
        }
      } else if (googleResponse?.type === 'error') {
        Alert.alert(t('common.error'), t('auth.googleError', { defaultValue: 'Google sign-in failed.' }));
      }
    };
    handleGoogleResponse();
  }, [googleResponse]);

  const handleGooglePress = async () => {
    if (loading || socialLoading) return;
    try {
      await promptGoogleAsync();
    } catch (err) {
      console.error('Google prompt failed:', err);
    }
  };

  // ── Apple Sign-In ────────────────────────────────────────────────────────────
  const handleApplePress = async () => {
    if (loading || socialLoading) return;
    try {
      setSocialLoading('apple');
      clearError();

      const rawNonce = Crypto.randomUUID();
      const hashedNonce = await Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        rawNonce
      );

      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
        nonce: hashedNonce,
      });

      if (!credential.identityToken) {
        throw new Error('No identity token returned by Apple');
      }

      await loginWithApple(credential.identityToken);
    } catch (err: any) {
      if (err.code === 'ERR_REQUEST_CANCELED') {
        // L'utilisateur a annulé — pas d'alerte nécessaire
        return;
      }
      console.error('Apple login failed:', err);
      Alert.alert(t('common.error'), t('auth.appleError', { defaultValue: 'Apple sign-in failed.' }));
    } finally {
      setSocialLoading(null);
    }
  };

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert(t('auth.requiredTitle'), t('auth.requiredMessage'));
      return;
    }

    try {
      clearError();
      await login(email, password);
    } catch (err) {
      console.error('Login failed:', err);
    }
  };

  const handleRegister = async () => {
    if (!email || !password || !firstName || !lastName) {
      Alert.alert(t('auth.requiredTitle'), t('auth.requiredMessage'));
      return;
    }

    // Validation locale de sécurité pour éviter de taper inutilement sur le serveur
    if (password.length < 12) {
      Alert.alert(t('auth.shortPasswordTitle'), t('auth.shortPasswordMessage'));
      return;
    }

    try {
      clearError();
      const fullName = `${firstName.trim()} ${lastName.trim()}`;
      
      // La méthode register de l'ApiService se chargera d'inclure la 'password_confirmation' de manière transparente
      await register(email, password, fullName);
    } catch (err) {
      console.error('Register failed:', err);
    }
  };

  const isBusy = loading || socialLoading !== null;

  return (
    <LinearGradient colors={theme.gradients.background} style={{ flex: 1 }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView 
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: 20,
            paddingTop: insets.top > 0 ? insets.top : 24,
            paddingBottom: insets.bottom > 0 ? insets.bottom + 16 : 24
          }} 
          showsVerticalScrollIndicator={false}
        >
          {/* En-tête avec logo/branding */}
          <View className="items-center" style={{ marginVertical: Platform.OS === 'ios' ? 24 : 16 }}>
            <Logo size={84} animated style={{ marginBottom: theme.spacing.md }} />
            <Logo variant="wordmark" size={46} />
            <Text style={[theme.typography.body, { color: theme.subtext, textAlign: 'center', marginTop: theme.spacing.xs }]}>
              {t('auth.tagline')}
            </Text>
          </View>

          {/* Onglets Login/Register */}
          <View className="flex-row rounded-xl p-1 mb-5" style={{ backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border }}>
            <TouchableOpacity
              className="flex-1 items-center py-3 rounded-lg"
              style={mode === 'login' ? { backgroundColor: theme.primary } : undefined}
              onPress={() => setMode('login')}
            >
              <Text style={[{ fontSize: 14, fontWeight: '600' }, mode === 'login' ? { color: '#FFF' } : { color: theme.text }]}>{t('auth.loginTab')}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              className="flex-1 items-center py-3 rounded-lg"
              style={mode === 'register' ? { backgroundColor: theme.primary } : undefined}
              onPress={() => setMode('register')}
            >
              <Text style={[{ fontSize: 14, fontWeight: '600' }, mode === 'register' ? { color: '#FFF' } : { color: theme.text }]}>{t('auth.registerTab')}</Text>
            </TouchableOpacity>
          </View>

          {/* Formulaire */}
          <View style={{ width: '100%' }}>
            {/* Message d'erreur */}
            {error && (
              <View className="flex-row items-center rounded p-3 mb-4" style={{ backgroundColor: '#FF3B301A' }}>
                <Ionicons name="alert-circle" size={20} color="#FF3B30" />
                <Text className="ml-3" style={{ color: '#FF3B30', fontSize: 13, flex: 1 }}>{error}</Text>
              </View>
            )}

            {/* Mode Inscription */}
            {mode === 'register' && (
              <>
                <View className="mb-4">
                  <Text className="text-sm font-semibold mb-2" style={{ color: theme.text }}>{t('auth.firstName')}</Text>
                  <TextInput
                    className="rounded-lg px-3"
                    style={{ backgroundColor: theme.card, borderColor: theme.border, color: theme.text, borderWidth: 1, paddingVertical: Platform.OS === 'ios' ? 12 : 10 }}
                    placeholder="John"
                    placeholderTextColor={theme.subtext}
                    value={firstName}
                    onChangeText={setFirstName}
                    editable={!isBusy}
                  />
                </View>

                <View className="mb-4">
                  <Text className="text-sm font-semibold mb-2" style={{ color: theme.text }}>{t('auth.lastName')}</Text>
                  <TextInput
                    className="rounded-lg px-3"
                    style={{ backgroundColor: theme.card, borderColor: theme.border, color: theme.text, borderWidth: 1, paddingVertical: Platform.OS === 'ios' ? 12 : 10 }}
                    placeholder="Doe"
                    placeholderTextColor={theme.subtext}
                    value={lastName}
                    onChangeText={setLastName}
                    editable={!isBusy}
                  />
                </View>
              </>
            )}

            {/* Email */}
            <View className="mb-4">
              <Text className="text-sm font-semibold mb-2" style={{ color: theme.text }}>{t('auth.email')}</Text>
              <TextInput
                className="rounded-lg px-3"
                style={{ backgroundColor: theme.card, borderColor: theme.border, color: theme.text, borderWidth: 1, paddingVertical: Platform.OS === 'ios' ? 12 : 10 }}
                placeholder="example@email.com"
                placeholderTextColor={theme.subtext}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
                editable={!isBusy}
              />
            </View>

            {/* Mot de passe */}
            <View className="mb-4">
              <Text className="text-sm font-semibold mb-2" style={{ color: theme.text }}>{t('auth.password')}</Text>
              <View className="flex-row items-center rounded-lg px-3" style={{ backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 }}>
                <TextInput
                  className="flex-1"
                  style={{ color: theme.text, paddingVertical: Platform.OS === 'ios' ? 12 : 10 }}
                  placeholder={t('auth.passwordPlaceholder')}
                  placeholderTextColor={theme.subtext}
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                  editable={!isBusy}
                />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                  <Ionicons
                    name={showPassword ? 'eye-off' : 'eye'}
                    size={20}
                    color={theme.primary}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Conditions d'utilisation (Register) */}
            {mode === 'register' && (
              <View className="mb-4 px-2">
                <Text className="text-xs text-center" style={{ color: theme.subtext }}>
                  {t('auth.termsPrefix')}
                  <Text style={{ color: theme.primary, fontWeight: '600' }}>{t('auth.terms')}</Text>{t('auth.privacyPrefix')}
                  <Text style={{ color: theme.primary, fontWeight: '600' }}>{t('auth.privacy')}</Text>.
                </Text>
              </View>
            )}

            {/* Bouton principal */}
            <Button
              label={mode === 'login' ? t('auth.loginButton') : t('auth.registerButton')}
              onPress={mode === 'login' ? handleLogin : handleRegister}
              loading={loading}
              disabled={isBusy}
              fullWidth
              size="lg"
              style={{ marginTop: theme.spacing.sm, marginBottom: theme.spacing.sm }}
            />

            {/* Lien récupération mot de passe (Login) */}
            {mode === 'login' && (
              <TouchableOpacity className="items-center py-2">
                <Text className="text-sm font-medium" style={{ color: theme.primary }}>{t('auth.forgotPassword')}</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Divider */}
          <View className="flex-row items-center my-4" style={{ gap: 12 }}>
            <View style={{ flex: 1, height: 1, backgroundColor: theme.border }} />
            <Text style={{ color: theme.subtext }}>{t('auth.or')}</Text>
            <View style={{ flex: 1, height: 1, backgroundColor: theme.border }} />
          </View>

          {/* Options de connexion sociale */}
          <View className="flex-row" style={{ gap: 12, marginBottom: 24 }}>
            {(Platform.OS !== 'ios' || appleAvailable) && (
              <TouchableOpacity
                onPress={handleApplePress}
                disabled={isBusy || (Platform.OS === 'ios' && !appleAvailable)}
                className="flex-1 flex-row items-center justify-center rounded-lg py-3"
                style={{
                  backgroundColor: theme.card,
                  borderColor: theme.border,
                  borderWidth: 1,
                  opacity: isBusy ? 0.6 : 1,
                }}
              >
                {socialLoading === 'apple' ? (
                  <ActivityIndicator size="small" color={theme.text} />
                ) : (
                  <>
                    <Ionicons name="logo-apple" size={22} color={theme.text} />
                    <Text className="ml-2 font-semibold" style={{ color: theme.text }}>Apple</Text>
                  </>
                )}
              </TouchableOpacity>
            )}

            <TouchableOpacity
              onPress={handleGooglePress}
              disabled={isBusy}
              className="flex-1 flex-row items-center justify-center rounded-lg py-3"
              style={{
                backgroundColor: theme.card,
                borderColor: theme.border,
                borderWidth: 1,
                opacity: isBusy ? 0.6 : 1,
              }}
            >
              {socialLoading === 'google' ? (
                <ActivityIndicator size="small" color={theme.text} />
              ) : (
                <>
                  <Ionicons name="logo-google" size={22} color={theme.text} />
                  <Text className="ml-2 font-semibold" style={{ color: theme.text }}>Google</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Informations de plateforme */}
          <View className="items-center border-t pt-4" style={{ borderTopColor: theme.border }}>
            <Text style={{ color: theme.subtext }}>{t('auth.platform')}: {installationConfig?.platform === 'ios' ? 'iOS' : installationConfig?.platform === 'android' ? 'Android' : 'Web'}</Text>
            <Text style={{ color: theme.subtext, opacity: 0.7 }}>{t('common.version')}</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* ── Carrousel "story" en overlay plein écran ────────────────────────── */}
      {/* Se ferme via son bouton flottant "Se connecter", qui révèle le formulaire ci-dessus */}
      {showCarousel && (
        <StoryCarousel
          slides={featureSlides}
          ctaLabel={t('auth.carouselCta', { defaultValue: 'Se connecter' })}
          onCtaPress={() => setShowCarousel(false)}
          onFinish={() => setShowCarousel(false)}
        />
      )}
    </LinearGradient>
  );
}

// styles removed - using Tailwind + inline theme colors
export const styles = {};