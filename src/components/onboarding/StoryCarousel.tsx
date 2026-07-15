import React, { useEffect, useRef, useState } from 'react';
import { View, Text, TouchableOpacity, Animated, Dimensions, StyleSheet, Easing } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import SegmentedProgressBar from './SegmentedProgressBar';

const { width: SCREEN_W } = Dimensions.get('window');
const SLIDE_DURATION = 4000;

export type StorySlide = {
  id: string;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  colors: [string, string];
};

type Props = {
  slides: StorySlide[];
  ctaLabel: string;
  onCtaPress: () => void;
  /** Called if the user swipes/taps past the very last slide (optional) */
  onFinish?: () => void;
};

/**
 * Carrousel plein écran style "story" (Instagram / Snapchat / Spotify Wrapped).
 * - Barres de progression segmentées en haut (SegmentedProgressBar, partagé avec l'onboarding)
 * - Tap zone gauche = slide précédente, zone droite = slide suivante
 * - Crossfade + micro-déplacement vertical fluide entre les slides (theme.motion)
 * - Bouton flottant persistant en bas (ex: "Se connecter") qui reste
 *   accessible à tout moment, indépendamment de la progression du carrousel
 */
export default function StoryCarousel({ slides, ctaLabel, onCtaPress, onFinish }: Props) {
  const insets = useSafeAreaInsets();
  const { theme } = useTheme();
  const [index, setIndex] = useState(0);
  const progressAnims = useRef(slides.map(() => new Animated.Value(0))).current;
  const timerRef = useRef<Animated.CompositeAnimation | null>(null);

  // ── Transition de contenu (crossfade + léger slide vertical) ──────────────
  const contentOpacity = useRef(new Animated.Value(1)).current;
  const contentTranslate = useRef(new Animated.Value(0)).current;

  const goTo = (next: number) => {
    if (next < 0) return;
    if (next >= slides.length) {
      onFinish?.();
      return;
    }
    progressAnims.forEach((anim, i) => {
      anim.stopAnimation();
      anim.setValue(i < next ? 1 : 0);
    });
    setIndex(next);
  };

  // Anime le contenu (icône + titre + description) à chaque changement de slide
  useEffect(() => {
    contentOpacity.setValue(0);
    contentTranslate.setValue(10);
    Animated.parallel([
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: theme.motion.base,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(contentTranslate, {
        toValue: 0,
        duration: theme.motion.base,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [index]);

  useEffect(() => {
    timerRef.current?.stop();
    const anim = Animated.timing(progressAnims[index], {
      toValue: 1,
      duration: SLIDE_DURATION,
      useNativeDriver: false,
    });
    timerRef.current = anim;
    anim.start(({ finished }) => {
      if (finished) goTo(index + 1);
    });
    return () => anim.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  const slide = slides[index];

  return (
    <View style={StyleSheet.absoluteFill}>
      <LinearGradient colors={slide.colors} style={StyleSheet.absoluteFill} />

      {/* Barres de progression */}
      <View style={{ paddingTop: insets.top + 12, paddingHorizontal: 16 }}>
        <SegmentedProgressBar segments={slides.length} activeIndex={index} progress={progressAnims[index]} variant="light" />
      </View>

      {/* Zones tactiles gauche/droite pour naviguer manuellement */}
      <View style={StyleSheet.absoluteFill}>
        <View style={{ flexDirection: 'row', flex: 1 }}>
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => goTo(index - 1)} />
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => goTo(index + 1)} />
        </View>
      </View>

      {/* Contenu de la slide */}
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 }} pointerEvents="none">
        <Animated.View
          style={{
            alignItems: 'center',
            opacity: contentOpacity,
            transform: [{ translateY: contentTranslate }],
          }}
        >
          <View
            style={{
              width: 108,
              height: 108,
              borderRadius: 54,
              backgroundColor: 'rgba(255,255,255,0.16)',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 28,
            }}
          >
            <Ionicons name={slide.icon} size={48} color="#FFFFFF" />
          </View>
          <Text style={{ fontSize: 24, fontWeight: '800', color: '#FFFFFF', textAlign: 'center', marginBottom: 10 }}>
            {slide.title}
          </Text>
          <Text style={{ fontSize: 15, color: 'rgba(255,255,255,0.85)', textAlign: 'center', maxWidth: SCREEN_W * 0.8 }}>
            {slide.description}
          </Text>
        </Animated.View>
      </View>

      {/* Bouton flottant persistant (overlay) */}
      <View style={{ paddingHorizontal: 24, paddingBottom: insets.bottom > 0 ? insets.bottom + 16 : 28 }}>
        <TouchableOpacity
          onPress={onCtaPress}
          activeOpacity={0.85}
          style={{
            backgroundColor: '#FFFFFF',
            borderRadius: theme.radius.pill,
            paddingVertical: 16,
            alignItems: 'center',
            ...theme.elevation.medium,
          }}
        >
          <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 16 }}>{ctaLabel}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}