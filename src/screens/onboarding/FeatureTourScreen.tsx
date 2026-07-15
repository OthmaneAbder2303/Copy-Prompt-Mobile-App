import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import StoryCarousel, { StorySlide } from '../../components/onboarding/StoryCarousel';

// ⚠️ Cet écran n'est actuellement plus câblé dans le flow d'onboarding
// (App.tsx passe directement de FounderIntro à MainTabs). Conservé pour un
// usage futur, ex: "Revoir le tour des fonctionnalités" depuis les Settings.
export default function FeatureTourScreen({ onFinish }: { onFinish: () => void }) {
  const { t } = useTranslation();

  // ── Fondu d'entrée au montage de l'écran ────────────────────────────────────
  const screenOpacity = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(screenOpacity, { toValue: 1, duration: 360, useNativeDriver: true }).start();
  }, []);

  const slides: StorySlide[] = [
    {
      id: 'feed',
      icon: 'home',
      title: t('featureTour.feed.title', { defaultValue: 'Feed' }),
      description: t('featureTour.feed.description', {
        defaultValue: 'Votre fil social : découvrez, likez et commentez les prompts de la communauté.',
      }),
      colors: ['#6D5DF6', '#9B8CFB'],
    },
    {
      id: 'improve',
      icon: 'sparkles',
      title: t('featureTour.improve.title', { defaultValue: 'Improve' }),
      description: t('featureTour.improve.description', {
        defaultValue: "Améliorez un prompt en un tap, dans l'app ou via l'extension navigateur.",
      }),
      colors: ['#F6615D', '#FB8C8C'],
    },
    {
      id: 'library',
      icon: 'folder-open',
      title: t('featureTour.library.title', { defaultValue: 'Library' }),
      description: t('featureTour.library.description', {
        defaultValue: 'Copiez et gardez sous la main vos prompts préférés.',
      }),
      colors: ['#5DA9F6', '#8CC4FB'],
    },
    {
      id: 'groups',
      icon: 'people',
      title: t('featureTour.groups.title', { defaultValue: 'Groupes' }),
      description: t('featureTour.groups.description', {
        defaultValue: 'Partagez vos prompts avec votre équipe ou vos amis dans des groupes privés.',
      }),
      colors: ['#5DF6C7', '#8CFBDD'],
    },
    {
      id: 'discover',
      icon: 'repeat',
      title: t('featureTour.discover.title', { defaultValue: 'Discover' }),
      description: t('featureTour.discover.description', {
        defaultValue: 'Explorez des prompts sélectionnés selon vos centres d’intérêt.',
      }),
      colors: ['#F6C15D', '#FBDA8C'],
    },
    {
      id: 'extension',
      icon: 'extension-puzzle',
      title: t('featureTour.extension.title', { defaultValue: 'Extension navigateur' }),
      description: t('featureTour.extension.description', {
        defaultValue: "Améliorez vos prompts directement dans votre navigateur, sur vos outils IA préférés.",
      }),
      colors: ['#8C6DF6', '#B8ABFB'],
    },
  ];

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { opacity: screenOpacity }]}>
      <StoryCarousel
        slides={slides}
        ctaLabel={t('featureTour.cta', { defaultValue: "C'est parti !" })}
        onCtaPress={onFinish}
        onFinish={onFinish}
      />
    </Animated.View>
  );
}