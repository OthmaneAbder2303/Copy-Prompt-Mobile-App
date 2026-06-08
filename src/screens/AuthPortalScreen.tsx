import React, { useState } from 'react';
import {
  StyleSheet,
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
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext'; // Importation du thème global
import { useSafeAreaInsets } from 'react-native-safe-area-context'; // Importation des zones sécurisées
import { Ionicons } from '@expo/vector-icons';

export default function AuthPortalScreen() {
  const { login, register, loading, error, clearError, installationConfig } = useAuth();
  const { theme } = useTheme(); // Consommation du thème dynamique
  const insets = useSafeAreaInsets(); // Gestion dynamique des encoches et barres système

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Erreur', 'Veuillez remplir tous les champs');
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
      Alert.alert('Erreur', 'Veuillez remplir tous les champs');
      return;
    }

    // Validation locale de sécurité pour éviter de taper inutilement sur le serveur
    if (password.length < 12) {
      Alert.alert('Mot de passe trop court', 'Le mot de passe doit faire au moins 12 caractères.');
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

  return (
    <View style={[styles.mainContainer, { backgroundColor: theme.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardContainer}
      >
        <ScrollView 
          contentContainerStyle={[
            styles.scrollContent,
            { 
              paddingTop: insets.top > 0 ? insets.top : 24, 
              paddingBottom: insets.bottom > 0 ? insets.bottom + 16 : 24 
            }
          ]} 
          showsVerticalScrollIndicator={false}
        >
          {/* En-tête avec logo/branding */}
          <View style={styles.headerSection}>
            <View style={[styles.logoContainer, { backgroundColor: theme.card }]}>
              <Ionicons name="flash" size={44} color={theme.primary} />
            </View>
            <Text style={[styles.appName, { color: theme.text }]}>CP Mobile</Text>
            <Text style={[styles.tagline, { color: theme.subtext }]}>
              Le meilleure de l’IA, en 1 clic.
            </Text>
          </View>

          {/* Onglets Login/Register */}
          <View style={[styles.tabsContainer, { backgroundColor: theme.card }]}>
            <TouchableOpacity
              style={[styles.tab, mode === 'login' && { backgroundColor: theme.primary }]}
              onPress={() => setMode('login')}
            >
              <Text style={[styles.tabText, mode === 'login' && styles.tabTextActive, mode !== 'login' && { color: theme.subtext }]}>
                Connexion
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tab, mode === 'register' && { backgroundColor: theme.primary }]}
              onPress={() => setMode('register')}
            >
              <Text style={[styles.tabText, mode === 'register' && styles.tabTextActive, mode !== 'register' && { color: theme.subtext }]}>
                Inscription
              </Text>
            </TouchableOpacity>
          </View>

          {/* Formulaire */}
          <View style={styles.formContainer}>
            {/* Message d'erreur */}
            {error && (
              <View style={styles.errorContainer}>
                <Ionicons name="alert-circle" size={20} color="#FF3B30" />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {/* Mode Inscription */}
            {mode === 'register' && (
              <>
                <View style={styles.inputGroup}>
                  <Text style={[styles.label, { color: theme.text }]}>Prénom</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
                    placeholder="John"
                    placeholderTextColor={theme.subtext}
                    value={firstName}
                    onChangeText={setFirstName}
                    editable={!loading}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={[styles.label, { color: theme.text }]}>Nom</Text>
                  <TextInput
                    style={[styles.input, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
                    placeholder="Doe"
                    placeholderTextColor={theme.subtext}
                    value={lastName}
                    onChangeText={setLastName}
                    editable={!loading}
                  />
                </View>
              </>
            )}

            {/* Email */}
            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: theme.text }]}>Email</Text>
              <TextInput
                style={[styles.input, { backgroundColor: theme.card, borderColor: theme.border, color: theme.text }]}
                placeholder="example@email.com"
                placeholderTextColor={theme.subtext}
                keyboardType="email-address"
                autoCapitalize="none"
                value={email}
                onChangeText={setEmail}
                editable={!loading}
              />
            </View>

            {/* Mot de passe */}
            <View style={styles.inputGroup}>
              <Text style={[styles.label, { color: theme.text }]}>Mot de passe</Text>
              <View style={[styles.passwordInput, { backgroundColor: theme.card, borderColor: theme.border }]}>
                <TextInput
                  style={[styles.passwordField, { color: theme.text }]}
                  placeholder="Entrez votre mot de passe"
                  placeholderTextColor={theme.subtext}
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                  editable={!loading}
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
              <View style={styles.termsContainer}>
                <Text style={[styles.termsText, { color: theme.subtext }]}>
                  En créant un compte, vous acceptez nos{' '}
                  <Text style={[styles.termsLink, { color: theme.primary }]}>Conditions d'utilisation</Text> et notre{' '}
                  <Text style={[styles.termsLink, { color: theme.primary }]}>Politique de confidentialité</Text>.
                </Text>
              </View>
            )}

            {/* Bouton principal */}
            <TouchableOpacity
              style={[styles.primaryButton, { backgroundColor: theme.primary }, loading && styles.buttonDisabled]}
              onPress={mode === 'login' ? handleLogin : handleRegister}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.buttonText}>
                  {mode === 'login' ? 'Se connecter' : 'Créer un compte'}
                </Text>
              )}
            </TouchableOpacity>

            {/* Lien récupération mot de passe (Login) */}
            {mode === 'login' && (
              <TouchableOpacity style={styles.forgotPasswordButton}>
                <Text style={[styles.forgotPasswordText, { color: theme.primary }]}>Mot de passe oublié?</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Divider */}
          <View style={styles.dividerContainer}>
            <View style={[styles.divider, { backgroundColor: theme.border }]} />
            <Text style={[styles.dividerText, { color: theme.subtext }]}>ou</Text>
            <View style={[styles.divider, { backgroundColor: theme.border }]} />
          </View>

          {/* Options de connexion sociale */}
          <View style={styles.socialContainer}>
            <TouchableOpacity style={[styles.socialButton, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Ionicons name="logo-apple" size={22} color={theme.text} />
              <Text style={[styles.socialButtonText, { color: theme.text }]}>Apple</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.socialButton, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Ionicons name="logo-google" size={22} color={theme.text} />
              <Text style={[styles.socialButtonText, { color: theme.text }]}>Google</Text>
            </TouchableOpacity>
          </View>

          {/* Informations de plateforme */}
          <View style={[styles.footer, { borderTopColor: theme.border }]}>
            <Text style={[styles.footerText, { color: theme.subtext }]}>
              Plateforme: {installationConfig?.platform === 'ios' ? 'iOS' : installationConfig?.platform === 'android' ? 'Android' : 'Web'}
            </Text>
            <Text style={[styles.footerSubtext, { color: theme.subtext, opacity: 0.7 }]}>Version 1.0.0</Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
  },
  headerSection: {
    alignItems: 'center',
    marginVertical: Platform.OS === 'ios' ? 24 : 16,
  },
  logoContainer: {
    width: 74,
    height: 74,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 6,
      },
      android: {
        elevation: 3,
      },
    }),
  },
  appName: {
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 6,
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 13,
    textAlign: 'center',
  },
  tabsContainer: {
    flexDirection: 'row',
    marginBottom: 20,
    borderRadius: 10,
    padding: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  formContainer: {
    width: '100%',
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FF3B301A',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
    gap: 8,
  },
  errorText: {
    color: '#FF3B30',
    fontSize: 13,
    flex: 1,
  },
  inputGroup: {
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 6,
  },
  input: {
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 12 : 10,
    fontSize: 15,
  },
  passwordInput: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  passwordField: {
    flex: 1,
    paddingVertical: Platform.OS === 'ios' ? 12 : 10,
    fontSize: 15,
  },
  termsContainer: {
    marginVertical: 4,
    paddingHorizontal: 8,
  },
  termsText: {
    fontSize: 11,
    textAlign: 'center',
    lineHeight: 16,
  },
  termsLink: {
    fontWeight: '600',
  },
  primaryButton: {
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 12,
    marginBottom: 8,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  forgotPasswordButton: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  forgotPasswordText: {
    fontSize: 13,
    fontWeight: '500',
  },
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 16,
    gap: 12,
  },
  divider: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: 12,
  },
  socialContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  socialButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    paddingVertical: 11,
    borderWidth: 1,
    gap: 8,
  },
  socialButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  footer: {
    alignItems: 'center',
    paddingTop: 16,
    borderTopWidth: 1,
  },
  footerText: {
    fontSize: 12,
  },
  footerSubtext: {
    fontSize: 11,
    marginTop: 2,
  },
});