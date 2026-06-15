import React from 'react';
import { StyleSheet, Text, View, TouchableOpacity, Platform, Linking, ScrollView } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

export default function OnboardingScreen({ 
  onComplete 
}: { 
  onComplete: () => void; 
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const openSettings = async () => {
    try {
      await Linking.openSettings();
    } catch (err) {
      console.error("Impossible d'ouvrir les réglages :", err);
    }
  };

  const isIOS = Platform.OS === 'ios';

  const iosSteps = t('onboarding.iosSteps', { returnObjects: true }) as { title: string; description: string }[];
  const androidSteps = t('onboarding.androidSteps', { returnObjects: true }) as { title: string; description: string }[];

  const stepsToShow = (isIOS ? iosSteps : androidSteps).map((step, index) => ({ id: String(index + 1), ...step }));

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
        <Text style={[styles.title, { color: theme.text }]}>{t('onboarding.title')}</Text>
        <Text style={[styles.subtitle, { color: theme.subtext }]}>
          {isIOS ? t('onboarding.iosSubtitle') : t('onboarding.androidSubtitle')}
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
            {isIOS ? t('onboarding.openIos') : t('onboarding.openSettings')}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          style={styles.skipBtn} 
          onPress={onComplete}
          activeOpacity={0.6}
        >
          <Text style={[styles.skipBtnText, { color: theme.primary }]}> 
            {t('onboarding.done')}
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
