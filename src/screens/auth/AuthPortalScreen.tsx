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
    <View className="flex-1" style={{ backgroundColor: theme.background }}>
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
            <View className="rounded-xl justify-center items-center mb-3" style={{ width: 74, height: 74, backgroundColor: theme.card, borderRadius: 18, ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 6 }, android: { elevation: 3 } }) }}>
              <Ionicons name="flash" size={44} color={theme.primary} />
            </View>
            <Text className="text-2xl font-bold" style={{ color: theme.text }}>{'CP Mobile'}</Text>
            <Text className="text-sm text-center" style={{ color: theme.subtext }}>
              {t('auth.tagline')}
            </Text>
          </View>

          {/* Onglets Login/Register */}
          <View className="flex-row rounded-xl p-1 mb-5" style={{ backgroundColor: theme.card }}>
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
            <TouchableOpacity
              className="rounded-lg items-center py-3 mt-2 mb-2"
              style={{ backgroundColor: theme.primary, opacity: isBusy ? 0.5 : 1 }}
              onPress={mode === 'login' ? handleLogin : handleRegister}
              disabled={isBusy}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text className="font-semibold text-base" style={{ color: '#FFFFFF' }}>
                  {mode === 'login' ? t('auth.loginButton') : t('auth.registerButton')}
                </Text>
              )}
            </TouchableOpacity>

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
    </View>
  );
}

// styles removed - using Tailwind + inline theme colors
export const styles = {};