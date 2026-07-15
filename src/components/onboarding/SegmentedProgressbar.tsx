import React, { useEffect, useRef } from 'react';
import { View, Animated, Easing } from 'react-native';
import { useTheme } from '../../context/ThemeContext';

type Props = {
  segments: number;
  activeIndex: number;
  /**
   * Animated.Value externe (0→1) pilotant le remplissage du segment actif.
   * Utilisé par le StoryCarousel pour synchroniser la barre avec le timer d'auto-avance.
   * Si non fourni, le composant anime lui-même un remplissage rapide à chaque
   * changement de `activeIndex` (cas des formulaires multi-étapes, sans timer).
   */
  progress?: Animated.Value;
  /** 'light' = barres blanches sur fond coloré (carrousel plein écran) */
  /** 'brand' = barres theme.primary sur fond theme.border (onboarding sur fond app) */
  variant?: 'light' | 'brand';
};

export default function SegmentedProgressBar({ segments, activeIndex, progress, variant = 'light' }: Props) {
  const { theme } = useTheme();
  const internalProgress = useRef(new Animated.Value(0)).current;
  const anim = progress ?? internalProgress;

  useEffect(() => {
    if (progress) return; // piloté en externe (StoryCarousel gère son propre timer)
    anim.setValue(0);
    Animated.timing(anim, {
      toValue: 1,
      duration: theme.motion.base,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex]);

  const trackColor = variant === 'light' ? 'rgba(255,255,255,0.3)' : theme.border;
  const fillColor = variant === 'light' ? '#FFFFFF' : theme.primary;

  return (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      {Array.from({ length: segments }).map((_, i) => (
        <View
          key={i}
          style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: trackColor, overflow: 'hidden' }}
        >
          {i < activeIndex && (
            <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: fillColor }} />
          )}
          {i === activeIndex && (
            <Animated.View
              style={{
                height: '100%',
                backgroundColor: fillColor,
                width: anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }),
              }}
            />
          )}
        </View>
      ))}
    </View>
  );
}