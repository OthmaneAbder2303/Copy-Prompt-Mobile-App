import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, Easing } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../context/ThemeContext';
import { Button } from '../../components/ui';
import { FadeSlideIn } from '../../components/motion';
import '../../../global.css';

export default function FounderIntroScreen({
  onStartTour,
}: {
  /** Complète l'étape founder intro — dernière étape avant MainTabs */
  onStartTour: () => void;
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  // ── Entrée en spring de l'avatar (léger overshoot) ──────────────────────────
  const avatarScale = useRef(new Animated.Value(0.4)).current;
  // ── Petit mouvement de "wave" sur l'emoji, façon message de bienvenue ───────
  const waveRotate = useRef(new Animated.Value(0)).current;
  // ── Entrée du bouton, en dernier dans la cascade ────────────────────────────
  const ctaAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.spring(avatarScale, { toValue: 1, friction: 5, tension: 60, delay: 60, useNativeDriver: true }).start();

    Animated.timing(ctaAnim, {
      toValue: 1,
      duration: 360,
      delay: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    // Petite série de saluts (wave) une fois l'avatar arrivé, puis stop
    const wave = Animated.sequence([
      Animated.delay(400),
      Animated.sequence(
        [0, 1, 2].flatMap(() => [
          Animated.timing(waveRotate, { toValue: 1, duration: 140, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(waveRotate, { toValue: -1, duration: 140, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ])
      ),
      Animated.timing(waveRotate, { toValue: 0, duration: 120, useNativeDriver: true }),
    ]);
    wave.start();
  }, []);

  const waveRotateDeg = waveRotate.interpolate({ inputRange: [-1, 1], outputRange: ['-18deg', '18deg'] });
  const ctaTranslate = ctaAnim.interpolate({ inputRange: [0, 1], outputRange: [22, 0] });

  return (
    <LinearGradient
      colors={theme.gradients.background}
      style={{
        flex: 1,
        paddingTop: insets.top > 0 ? insets.top + theme.spacing.lg : theme.spacing.xl,
        paddingBottom: insets.bottom > 0 ? insets.bottom + theme.spacing.md : theme.spacing.xl,
        paddingHorizontal: theme.spacing.xl,
      }}
    >
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <View style={{ alignItems: 'center', gap: theme.spacing.lg }}>
          {/* Remplace par la vraie photo/avatar du fondateur */}
          <Animated.View
            style={[
              {
                width: 96,
                height: 96,
                borderRadius: 48,
                backgroundColor: theme.primarySoft,
                alignItems: 'center',
                justifyContent: 'center',
                overflow: 'hidden',
                transform: [{ scale: avatarScale }],
              },
              theme.elevation.medium,
            ]}
          >
            {/* <Image source={require('../../../assets/founder.jpg')} style={{ width: '100%', height: '100%' }} /> */}
            <Animated.Text style={{ fontSize: 34, transform: [{ rotate: waveRotateDeg }] }}>👋</Animated.Text>
          </Animated.View>

          <FadeSlideIn distance={14} delay={140}>
            <Text style={[theme.typography.headline, { color: theme.text, textAlign: 'center' }]}>
              {t('founderIntro.title', { defaultValue: 'Bienvenue à bord !' })}
            </Text>
          </FadeSlideIn>

          <FadeSlideIn distance={14} delay={220}>
            <Text style={[theme.typography.body, { color: theme.subtext, textAlign: 'center', maxWidth: 340 }]}>
              {t('founderIntro.message', {
                defaultValue:
                  "Salut, c'est le fondateur ! Merci de rejoindre l'aventure. On a construit cette app pour que vous puissiez créer, améliorer et partager vos meilleurs prompts, où que vous soyez. Faisons un rapide tour des fonctionnalités clés ensemble.",
              })}
            </Text>
          </FadeSlideIn>

          <FadeSlideIn distance={14} delay={300}>
            <Text style={[theme.typography.caption, { color: theme.subtext, textAlign: 'center' }]}>
              {t('founderIntro.signature', { defaultValue: '— L’équipe fondatrice' })}
            </Text>
          </FadeSlideIn>
        </View>
      </View>

      <Animated.View style={{ opacity: ctaAnim, transform: [{ translateY: ctaTranslate }] }}>
        <Button
          label={t('founderIntro.cta', { defaultValue: 'Découvrir les fonctionnalités' })}
          onPress={onStartTour}
          fullWidth
          size="lg"
          iconRight="arrow-forward"
        />
      </Animated.View>
    </LinearGradient>
  );
}