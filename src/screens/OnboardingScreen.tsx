import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Platform, Linking, ScrollView } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

export default function OnboardingScreen({ 
  onComplete 
}: { 
  onComplete: () => void; 
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  const openSettings = async () => {
    try {
      await Linking.openSettings();
    } catch (err) {
      console.error("Impossible d'ouvrir les réglages :", err);
    }
  };

  const isIOS = Platform.OS === 'ios';

  const iosSteps = [
    { id: '1', title: "Welcome!", description: "Tap 'Continue' to start setting up your new tool." },
    { id: '2', title: "Enable the C&P keyboard", description: "Tap the blue button below to open iOS Settings." },
    { id: '3', title: "Add the keyboard in iOS", description: "In Settings > General > Keyboard > Keyboards > Add New Keyboard, choose 'Copy & Prompt'." },
    { id: '4', title: "Allow Full Access", description: "Select 'Copy & Prompt' in the list then enable 'Allow Full Access'. Confirm the system popup." },
    { id: '5', title: "Return to the app", description: "Go back to Copy & Prompt — activation will be detected automatically in the background." },
    { id: '6', title: "Try the keyboard!", description: "Open your AI interface or target app to try your new keyboard." },
    { id: '7', title: "Select it in your LLM", description: "Tap the globe icon on your iOS keyboard to switch to Copy & Prompt." },
    { id: '8', title: "Type your idea", description: "Enter your raw prompt idea. The C&P magic button appears instantly." },
    { id: '9', title: "Enhance your prompt!", description: "Tap the C&P button to generate an expert-optimized prompt for your model." },
    { id: '10', title: "Create your account", description: "Sign in with Apple (optional) to save your personas and history." },
  ];

  const androidSteps = [
    { id: '1', title: "Enable the C&P keyboard", description: "Tap the activation button to be redirected to your Android system settings." },
    { id: '2', title: "Add the keyboard in Android", description: "In Languages & input > Virtual keyboard, toggle the switch to enable 'Copy & Prompt'." },
    { id: '3', title: "Confirm the system alert", description: "Accept the standard warning message to validate the third-party keyboard activation." },
    { id: '4', title: "Set C&P as default", description: "Choose 'Copy & Prompt' as your primary input method on the device." },
    { id: '5', title: "Allow overlay", description: "Enable overlay permission so the AI can appear over your browser or app." },
    { id: '6', title: "Test it on your LLM", description: "Open your favorite AI app — our optimization button will appear." },
    { id: '7', title: "Enhance your prompt!", description: "Tap the widget. Your raw idea is transformed into a top-tier prompt in under a second." },
  ];

  const stepsToShow = isIOS ? iosSteps : androidSteps;

  return (
    <View style={[
      styles.container, 
      { 
        backgroundColor: theme.background, 
        paddingTop: insets.top > 0 ? insets.top + 16 : 24,
        paddingBottom: insets.bottom > 0 ? insets.bottom + 12 : 20
      }
    ]}>
      
      {/* En-tête */}
      <View style={styles.headerContainer}>
        <View style={[styles.iconBadge, { backgroundColor: theme.card }]}>
          <Ionicons name="sparkles" size={30} color={theme.primary} /> 
        </View>
        <Text style={[styles.title, { color: theme.text }]}>Keyboard Setup</Text>
        <Text style={[styles.subtitle, { color: theme.subtext }]}>
          {isIOS 
            ? "Follow these steps to inject your personas and optimize your requests directly in your favorite LLM interface."
            : "Enable the input method to transform raw ideas into elite prompts across your AI apps."}
        </Text>
      </View>

      {/* Zone de défilement */}
      <View style={styles.scrollWrapper}>
        <ScrollView 
          style={styles.scrollContainer}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.stepsWrapper}>
            {stepsToShow.map((item, index) => (
              <View key={item.id} style={[styles.stepCard, { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 }]}> 
                {/* Fix de l'erreur Text et indexation propre */}
                <View style={[styles.stepNumberBadge, { backgroundColor: theme.primary }]}> 
                  <Text style={styles.stepNumberText}>{index + 1}</Text>
                </View>
                <View style={styles.stepContent}>
                  <Text style={[styles.stepTitle, { color: theme.text }]}>{item.title}</Text>
                  <Text style={[styles.stepDescription, { color: theme.subtext }]}>{item.description}</Text>
                </View>
              </View>
            ))}
          </View>
        </ScrollView>
      </View>

      {/* Pied de page fixe */}
      <View style={styles.actionsContainer}>
        <TouchableOpacity 
          style={[styles.settingsBtn, { backgroundColor: theme.primary }]} 
          onPress={openSettings}
          activeOpacity={0.8}
        >
          <Ionicons name="settings-outline" size={18} color="#FFF" style={{ marginRight: 8 }} />
          <Text style={styles.settingsBtnText}>
            {isIOS ? "Open iOS Settings" : "Open Settings"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.skipBtn} 
          onPress={onComplete}
          activeOpacity={0.6}
        >
          <Text style={[styles.skipBtnText, { color: theme.primary }]}> 
            Done! Go to Studio
          </Text>
           <Ionicons name="arrow-forward" size={16} color={theme.primary} style={{ marginLeft: 4 }} /> 
         </TouchableOpacity>
      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1,
  },
  headerContainer: {
    alignItems: 'center',
    marginTop: 10,
    paddingHorizontal: 24,
    marginBottom: 10,
  },
  iconBadge: {
    width: 58,
    height: 58,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: { 
    fontSize: 20, 
    fontWeight: '800', 
    marginBottom: 8, 
    textAlign: 'center',
    letterSpacing: -0.4,
  },
  subtitle: { 
    fontSize: 13, 
    textAlign: 'center', 
    lineHeight: 18, 
    paddingHorizontal: 8,
  },
  scrollWrapper: {
    flex: 1,
  },
  scrollContainer: {
    flex: 1,
    paddingHorizontal: 24,
  },
  scrollContent: {
    paddingBottom: 20,
  },
  stepsWrapper: {
    width: '100%',
    gap: 10,
  },
  stepCard: {
    flexDirection: 'row',
    padding: 12, 
    borderRadius: 14, 
    alignItems: 'flex-start',
    width: '100%',
  },
  stepNumberBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 10,
    marginTop: 2,
  },
  stepNumberText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '700',
  },
  stepContent: {
    flex: 1,
  },
  stepTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 3,
  },
  stepDescription: {
    fontSize: 12,
    lineHeight: 16,
  },
  actionsContainer: {
    width: '100%',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 12,
    backgroundColor: 'transparent',
  },
  settingsBtn: { 
    flexDirection: 'row',
    height: 48,
    borderRadius: 24, 
    width: '100%', 
    alignItems: 'center', 
    justifyContent: 'center',
    marginBottom: 8,
    elevation: 2,
  },
  settingsBtnText: { 
    color: '#fff', 
    fontWeight: '700', 
    fontSize: 14 
  },
  skipBtn: { 
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  skipBtnText: { 
    fontSize: 13, 
    fontWeight: '700',
  }
});