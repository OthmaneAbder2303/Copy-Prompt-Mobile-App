import React, { useMemo, useState } from 'react';
import { Text, View, TouchableOpacity, Platform, Linking, StyleSheet } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { LinearGradient } from 'expo-linear-gradient';
import { Button } from '../../components/ui';
import { FadeSlideIn } from '../../components/motion';
import '../../../global.css';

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

  const setupSteps = (isIOS ? iosSteps : androidSteps).map((step, index) => ({ id: String(index + 2), ...step }));
  const stepsToShow = useMemo(
    () => [
      {
        id: '1',
        title: t('onboarding.title'),
        description: isIOS ? t('onboarding.iosSubtitle') : t('onboarding.androidSubtitle'),
        icon: 'sparkles' as keyof typeof Ionicons.glyphMap,
        action: 'next' as const,
      },
      ...setupSteps.map((step, index) => ({
        ...step,
        icon: (index === 0 ? 'settings-outline' : index === 1 ? 'shield-checkmark-outline' : 'checkmark-circle-outline') as keyof typeof Ionicons.glyphMap,
        action: index === setupSteps.length - 1 ? ('settings' as const) : ('next' as const),
      })),
    ],
    [isIOS, setupSteps, t]
  );
  const [stepIndex, setStepIndex] = useState(0);
  const activeStep = stepsToShow[Math.min(stepIndex, stepsToShow.length - 1)];
  const isLastStep = stepIndex >= stepsToShow.length - 1;

  const handlePrimary = () => {
    if (activeStep.action === 'settings') {
      openSettings();
      return;
    }
    setStepIndex((current) => Math.min(current + 1, stepsToShow.length - 1));
  };

  return (
    <LinearGradient
      colors={theme.gradients.background}
      style={{
        flex: 1,
        paddingTop: insets.top > 0 ? insets.top + theme.spacing.lg : theme.spacing.xl,
        paddingBottom: insets.bottom > 0 ? insets.bottom + theme.spacing.md : theme.spacing.xl,
      }}
    >
      <View style={{ flex: 1, paddingHorizontal: theme.spacing.xl }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', gap: theme.spacing.xs }}>
            {stepsToShow.map((step, index) => (
              <View
                key={step.id}
                style={{
                  width: index === stepIndex ? 26 : 8,
                  height: 8,
                  borderRadius: theme.radius.pill,
                  backgroundColor: index <= stepIndex ? theme.primary : theme.border,
                }}
              />
            ))}
          </View>
          <TouchableOpacity onPress={onComplete} activeOpacity={0.7} style={{ padding: theme.spacing.sm }}>
            <Text style={[theme.typography.caption, { color: theme.subtext, fontWeight: '700' }]}>{t('onboarding.skip')}</Text>
          </TouchableOpacity>
        </View>

        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <FadeSlideIn key={activeStep.id} distance={18}>
            <View style={{ alignItems: 'center', gap: theme.spacing.xl }}>
              <View
                style={[
                  {
                    width: 156,
                    height: 156,
                    borderRadius: 78,
                    backgroundColor: theme.primarySoft,
                    alignItems: 'center',
                    justifyContent: 'center',
                  },
                  theme.elevation.medium,
                ]}
              >
                <View
                  style={{
                    width: 92,
                    height: 92,
                    borderRadius: theme.radius.xl,
                    borderCurve: 'continuous',
                    backgroundColor: theme.card,
                    borderWidth: 1,
                    borderColor: theme.border,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name={activeStep.icon} size={42} color={theme.primary} />
                </View>
              </View>

              <View style={{ alignItems: 'center', gap: theme.spacing.sm }}>
                <Text style={[theme.typography.headline, { color: theme.text, textAlign: 'center' }]}>
                  {activeStep.title}
                </Text>
                <Text style={[theme.typography.body, { color: theme.subtext, textAlign: 'center', maxWidth: 320 }]}>
                  {activeStep.description}
                </Text>
              </View>
            </View>
          </FadeSlideIn>
        </View>

        <View style={{ gap: theme.spacing.sm }}>
          <Button
            label={activeStep.action === 'settings' ? (isIOS ? t('onboarding.openIos') : t('onboarding.openSettings')) : isLastStep ? t('onboarding.done') : t('common.next')}
            onPress={handlePrimary}
            fullWidth
            size="lg"
            iconLeft={activeStep.action === 'settings' ? 'settings-outline' : undefined}
            iconRight={activeStep.action !== 'settings' ? 'arrow-forward' : undefined}
          />
          <Button
            label={t('onboarding.done')}
            onPress={onComplete}
            variant="ghost"
            fullWidth
            size="md"
          />
        </View>
      </View>
    </LinearGradient>
  );
}

// styles removed - using Tailwind + inline theme colors
// kept small fallback StyleSheet for potential external references
const styles = StyleSheet.create({});
