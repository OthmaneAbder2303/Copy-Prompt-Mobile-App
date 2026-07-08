import React, { useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  FlatList,
  ScrollView,
  Alert,
  Modal,
  Animated,
  Easing,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useTheme } from '../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBottomTabBarHeight } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import ApiService from '../services/ApiService';
import { Persona, HighlightItem, LegendItem } from '../types';
import { useTranslation } from 'react-i18next';
import { useTabBarVisibility } from '../context/TabBarVisibilityContext';

const GENERATION_TYPES = [
  { id: 'GENERAL_CHAT', labelKey: 'categories.general_chat', icon: 'chatbox-outline' },
  { id: 'IMAGE_GENERATION', labelKey: 'categories.image_generation', icon: 'image-outline' },
  { id: 'VIDEO_GENERATION', labelKey: 'categories.video_generation', icon: 'videocam-outline' },
  { id: 'CODE_GENERATION', labelKey: 'categories.code_generation', icon: 'code-slash-outline' },
  { id: 'STORY_WRITING', labelKey: 'categories.story_writing', icon: 'book-outline' },
  { id: 'REASONING', labelKey: 'categories.reasoning', icon: 'git-network-outline' },
  { id: 'STRATEGY', labelKey: 'categories.strategy', icon: 'trending-up-outline' },
  { id: 'ROLEPLAY', labelKey: 'categories.roleplay', icon: 'people-outline' },
  { id: 'LONG_FORM', labelKey: 'categories.long_form', icon: 'document-text-outline' },
  { id: 'DATA_ANALYSIS', labelKey: 'categories.data_analysis', icon: 'analytics-outline' },
  { id: 'VOICE', labelKey: 'categories.voice', icon: 'mic-outline' },
  { id: 'OTHER', labelKey: 'categories.other', icon: 'ellipsis-horizontal-outline' },
];

// ─── Fade + slide-up reveal, se relance à chaque (re)montage ────────────────
function Reveal({
  delay = 0,
  distance = 14,
  style,
  children,
}: {
  delay?: number;
  distance?: number;
  style?: any;
  children: React.ReactNode;
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(distance)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 420,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 420,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  return <Animated.View style={[{ opacity, transform: [{ translateY }] }, style]}>{children}</Animated.View>;
}

// ─── Un "blob" lumineux qui dérive lentement à l'infini ─────────────────────
function FloatingBlob({
  size,
  color,
  style,
  duration = 8000,
  moveX = 30,
  moveY = 30,
}: {
  size: number;
  color: string;
  style?: any;
  duration?: number;
  moveX?: number;
  moveY?: number;
}) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, {
          toValue: 1,
          duration,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: 0,
          duration,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);

  const translateX = anim.interpolate({ inputRange: [0, 1], outputRange: [-moveX, moveX] });
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [moveY, -moveY] });
  const scale = anim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
          transform: [{ translateX }, { translateY }, { scale }],
        },
        style,
      ]}
    />
  );
}

// ─── Fond animé : plusieurs orbes qui dérivent, façon Mindmate / apps de chat IA ─
function AnimatedBackground({ theme, isDarkMode }: { theme: any; isDarkMode: boolean }) {
  const primaryGlow = isDarkMode ? 'rgba(255, 159, 28, 0.05)' : 'rgba(255, 159, 28, 0.07)';
  const coralGlow = isDarkMode ? 'rgba(255, 99, 72, 0.04)' : 'rgba(255, 99, 72, 0.05)';
  const blueGlow = isDarkMode ? 'rgba(110, 120, 255, 0.035)' : 'rgba(110, 120, 255, 0.045)';

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <FloatingBlob size={200} color={primaryGlow} duration={7000} moveX={20} moveY={22} style={{ top: -80, left: -70 }} />
      <FloatingBlob size={170} color={coralGlow} duration={9500} moveX={16} moveY={20} style={{ top: -40, right: -80 }} />
      <FloatingBlob size={220} color={blueGlow} duration={11000} moveX={22} moveY={14} style={{ bottom: -120, left: -60 }} />
    </View>
  );
}

export default function PromptBuilder({ route, navigation, onEnhanced }: { route: any; navigation: any; onEnhanced?: (active: boolean) => void }) {
  const { theme, isDarkMode } = useTheme();
  const insets = useSafeAreaInsets();
  // La tab bar custom est en position absolute (elle recouvre l'écran) : on
  // récupère sa hauteur réelle pour pousser l'input au-dessus, sinon le menu
  // la cache complètement.
  const tabBarHeight = useBottomTabBarHeight();
  const { t } = useTranslation();
  const { hide, show, isVisible } = useTabBarVisibility();

  // ── Espace réservé en bas du ScrollView pour ne pas être caché par la tab bar.
  // Cet espace s'anime EN MÊME TEMPS que la tab bar (même durée 220ms que dans
  // App.tsx) : quand elle se cache au scroll, l'espace se réduit à 0 et le
  // contenu "récupère" la place libérée, au lieu de laisser un vide fixe.
  const spacerAnim = useRef(new Animated.Value(tabBarHeight)).current;
  useEffect(() => {
    Animated.timing(spacerAnim, {
      toValue: isVisible ? tabBarHeight : 0,
      duration: 220,
      useNativeDriver: false, // paddingBottom/height ne supportent pas le native driver
    }).start();
  }, [isVisible, tabBarHeight]);

  // Core state
  const [prompt, setPrompt] = useState('');
  const [enhancedPrompt, setEnhancedPrompt] = useState('');
  const [isEditingText, setIsEditingText] = useState(false);

  // Publish metadata
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [metaTags, setMetaTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState('');

  // Analysis
  const [analysis, setAnalysis] = useState<{ highlights?: HighlightItem[]; legend?: LegendItem[] }>({});
  const [loadingMeta, setLoadingMeta] = useState(false);
  const [activeSegment, setActiveSegment] = useState<HighlightItem | null>(null);

  // Config
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [selectedPersonaId, setSelectedPersonaId] = useState<string | null>(null);
  const [selectedGenType, setSelectedGenType] = useState('GENERAL_CHAT');

  // Loading states
  const [loadingPersonas, setLoadingPersonas] = useState(true);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [genOptionsVisible, setGenOptionsVisible] = useState(false);

  // ─── Post-publish state ──────────────────────────────────────────────────
  // Once a prompt is created via publishCommunityPrompt, we track its ID and
  // published status so the owner can toggle without navigating away.
  const [publishedPromptId, setPublishedPromptId] = useState<string | null>(null);
  const [isPublishedState, setIsPublishedState] = useState(false);
  const [togglingPublish, setTogglingPublish] = useState(false);

  // ─── Respiration douce de l'orbe central (idle "breathing") ───────────────
  const orbBreath = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(orbBreath, { toValue: 1, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(orbBreath, { toValue: 0, duration: 2200, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, []);
  const orbGlowScale = orbBreath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.045] });
  const orbCoreScale = orbBreath.interpolate({ inputRange: [0, 1], outputRange: [1, 1.015] });

  // ─── Rotation lente de l'anneau lumineux derrière l'orbe ───────────────────
  const orbRotate = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(orbRotate, { toValue: 1, duration: 14000, easing: Easing.linear, useNativeDriver: true })
    );
    loop.start();
    return () => loop.stop();
  }, []);
  const orbRotateDeg = orbRotate.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  useEffect(() => {
    const loadPersonas = async () => {
      try {
        setLoadingPersonas(true);
        const data = await ApiService.getPersonas();
        setPersonas(data);
        if (data?.length > 0) setSelectedPersonaId(data[0].id);
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingPersonas(false);
      }
    };
    loadPersonas();
  }, []);

  const PROMPT_MIN = 5;
  const PROMPT_MAX = 3000;

  const promptLength = prompt.length;
  const promptTooShort = promptLength > 0 && promptLength < PROMPT_MIN;
  const promptTooLong = promptLength > PROMPT_MAX;
  const promptValid = promptLength >= PROMPT_MIN && promptLength <= PROMPT_MAX;

  const handleEnhance = async () => {
    if (!prompt.trim()) return;
    if (promptTooShort) {
      Alert.alert(t('common.error'), t('enhancer.promptTooShort', { min: PROMPT_MIN }));
      return;
    }
    if (promptTooLong) {
      Alert.alert(t('common.error'), t('enhancer.promptTooLong', { max: PROMPT_MAX }));
      return;
    }
    try {
      setIsEnhancing(true);
      const result = await ApiService.enhancePrompt(
        prompt.trim(),
        selectedPersonaId,
        selectedGenType,
      ) as any;

      const optimizedText =
        result.optimized_prompt || result.improvedPrompt || result.enhanced_text || '';
      setEnhancedPrompt(optimizedText);
      if (onEnhanced) onEnhanced(!!optimizedText);

      if (optimizedText) fetchAiMetadata(optimizedText);
    } catch (err) {
      console.error(err);
      Alert.alert(t('common.error'), t('enhancer.enhanceError'));
    } finally {
      setIsEnhancing(false);
    }
  };

  const fetchAiMetadata = async (targetText: string) => {
    try {
      setLoadingMeta(true);
      const [metaRes, tagsRes, highlightRes] = await Promise.all([
        ApiService.generateMeta(targetText).catch(() => ({
          title: t('enhancer.newPrompt'),
          description: '',
        })),
        ApiService.generateTags(targetText).catch(() => ({ tags: [] })),
        ApiService.highlightPrompt(targetText).catch(() => ({})),
      ]);

      setMetaTitle(metaRes.title);
      setMetaDescription(metaRes.description);
      setMetaTags(tagsRes.tags || []);
      setAnalysis(highlightRes || {});
    } catch (err) {
      console.error('Meta extraction failure:', err);
    } finally {
      setLoadingMeta(false);
    }
  };

  const handleRegenerateMetaWithAi = () => {
    if (enhancedPrompt) fetchAiMetadata(enhancedPrompt);
  };

  const handleRemoveTag = (indexToRemove: number) => {
    setMetaTags(prev => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleAddTag = () => {
    if (!newTagInput.trim()) return;
    const cleanTag = newTagInput.trim().toLowerCase().replace('#', '');
    if (cleanTag.length > 30) {
      Alert.alert(t('common.error'), t('enhancer.tagTooLong'));
      return;
    }
    if (metaTags.length >= 4) {
      Alert.alert(t('enhancer.limitReached'), t('enhancer.maxTags'));
      return;
    }
    if (!metaTags.includes(cleanTag)) {
      setMetaTags(prev => [...prev, cleanTag]);
    }
    setNewTagInput('');
  };

  // ─── Create + publish (or save private) ─────────────────────────────────
  // Always calls POST /prompts/publish to create the prompt record.
  // `is_published` / `is_public` control whether it appears in the community feed.
  // After creation the returned ID is stored so the owner can toggle visibility.
  const handlePublish = async (shouldBePublic: boolean) => {
    if (!metaTitle.trim()) {
      Alert.alert(t('common.error'), t('enhancer.titleRequired'));
      return;
    }
    if (!enhancedPrompt.trim()) {
      Alert.alert(t('common.error'), t('enhancer.contentRequired'));
      return;
    }
    try {
      setIsPublishing(true);
      const payload = {
        title: metaTitle.trim(),
        content: enhancedPrompt.trim(),
        description: metaDescription.trim() || null,
        category: selectedGenType,
        is_public: shouldBePublic,
        is_published: shouldBePublic,
        tags: metaTags.length > 0 ? metaTags : null,
        original_content: prompt.trim() || null,
      };
      const created = await ApiService.publishCommunityPrompt(payload);

      // Store the ID so we can toggle publish state without navigating
      if (created?.id) {
        setPublishedPromptId(String(created.id));
        setIsPublishedState(shouldBePublic);
      }

      Alert.alert(
        t('common.success'),
        shouldBePublic ? t('enhancer.published') : t('enhancer.saved'),
      );
    } catch (err: any) {
      console.error('Submission error:', err);
      Alert.alert(t('common.error'), t('enhancer.publishError'));
    } finally {
      setIsPublishing(false);
    }
  };

  // ─── Toggle publish state for an already-created prompt ─────────────────
  // Unpublish  → PATCH /prompts/{id}/unpublish
  // Republish  → PATCH /prompts/{id}/publish  (publish existing, requires title)
  const handleTogglePublish = async () => {
    if (!publishedPromptId) return;

    const willPublish = !isPublishedState;
    const confirmTitle = willPublish
      ? t('promptDetail.publishTitle')
      : t('promptDetail.unpublishTitle');
    const confirmMsg = willPublish
      ? t('promptDetail.publishMessage')
      : t('promptDetail.unpublishMessage');

    Alert.alert(confirmTitle, confirmMsg, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.confirm'),
        style: willPublish ? 'default' : 'destructive',
        onPress: async () => {
          try {
            setTogglingPublish(true);
            if (willPublish) {
              // Republish existing prompt: PATCH /prompts/{id}/publish
              await ApiService.updatePublishedPrompt(publishedPromptId, {
                title: metaTitle || t('enhancer.newPrompt'),
                description: metaDescription || null,
                tags: metaTags.length > 0 ? metaTags : null,
              });
            } else {
              // Unpublish: PATCH /prompts/{id}/unpublish
              await ApiService.unpublishPrompt(publishedPromptId);
            }
            setIsPublishedState(willPublish);
            Alert.alert(
              t('common.success'),
              t('promptDetail.publishSuccess', {
                status: willPublish
                  ? t('promptDetail.published')
                  : t('promptDetail.unpublished'),
              })
            );
          } catch {
            Alert.alert(t('common.error'), t('promptDetail.actionFailed'));
          } finally {
            setTogglingPublish(false);
          }
        },
      },
    ]);
  };

  const toggleListening = () => {
    setIsListening(prev => !prev);
    if (!isListening) setPrompt('Explain data and finance');
  };

  const copyToClipboard = async () => {
    if (!enhancedPrompt) return;
    await Clipboard.setStringAsync(enhancedPrompt);
    Alert.alert(t('common.success'), t('enhancer.copied'));
  };

  const handleStartOver = () => {
    setPrompt('');
    setEnhancedPrompt('');
    setAnalysis({});
    setMetaTitle('');
    setMetaDescription('');
    setMetaTags([]);
    setActiveSegment(null);
    setIsEditingText(false);
    setPublishedPromptId(null);
    setIsPublishedState(false);
    if (onEnhanced) onEnhanced(false);
  };

  return (
    <View style={[styles.mainContainer, { backgroundColor: theme.background }]}>
      {/* ── FOND ANIMÉ (orbes flottants, façon Mindmate) ── */}
      <AnimatedBackground theme={theme} isDarkMode={isDarkMode} />

      {/* ── ZONE DYNAMIQUE PRINCIPALE ── */}
      {!enhancedPrompt ? (
        <View style={styles.centerContent}>
          <View style={styles.centerOrbWrapper}>
            {/* Halo décoratif : tourne tout seul, ne contient AUCUN texte */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.orbBackground,
                {
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  backgroundColor: isDarkMode
                    ? 'rgba(255, 159, 28, 0.08)'
                    : 'rgba(255, 159, 28, 0.12)',
                  transform: [{ scale: orbGlowScale }, { rotate: orbRotateDeg }],
                },
              ]}
            />
            {/* Contenu réel : respire légèrement, ne tourne jamais */}
            <Animated.View
              style={[
                styles.orbMain,
                { backgroundColor: theme.card, borderColor: theme.border, transform: [{ scale: orbCoreScale }] },
              ]}
            >
              {isEnhancing ? (
                <ActivityIndicator size="large" color={theme.primary} />
              ) : isListening ? (
                <View style={styles.voiceWaveContainer}>
                  <Text style={[styles.orbStatusText, { color: theme.text }]}>
                    {t('enhancer.listening')}
                  </Text>
                  <View style={styles.waveRow}>
                    <View style={[styles.waveBar, { backgroundColor: theme.primary, height: 24 }]} />
                    <View style={[styles.waveBar, { backgroundColor: theme.primary, height: 40 }]} />
                    <View style={[styles.waveBar, { backgroundColor: theme.primary, height: 16 }]} />
                  </View>
                </View>
              ) : (
                <Text style={[styles.orbText, { color: theme.text }]}>
                  {prompt.trim() ? t('enhancer.instructionReady') : t('enhancer.ready')}
                </Text>
              )}
            </Animated.View>
          </View>
        </View>

      ) : (
        /* ── RESULTS SCROLL VIEW ── */
        <ScrollView
          style={{ flex: 1, paddingHorizontal: 20, marginTop: 12 }}
          contentContainerStyle={{ paddingBottom: 40 }}
          onScrollBeginDrag={() => hide()}
          onScrollEndDrag={() => show()}
          onMomentumScrollBegin={() => hide()}
          onMomentumScrollEnd={() => show()}
        >
          <Reveal delay={0}>
            <TouchableOpacity
              onPress={handleStartOver}
              style={[styles.startOverButton, { borderColor: theme.border }]}
            >
              <Ionicons name="refresh-outline" size={16} color={theme.subtext} />
              <Text style={[styles.startOverText, { color: theme.subtext }]}>
                {t('enhancer.startOver')}
              </Text>
            </TouchableOpacity>
          </Reveal>

          {/* Draft Initial */}
          <Reveal delay={70} style={styles.resultSectionBlock}>
            <Text style={[styles.resultSectionTitle, { color: theme.subtext }]}>
              {t('enhancer.originalDraft')}
            </Text>
            <Text style={[styles.originalDraftBoxText, { color: theme.text }]}>
              {`"${prompt}"`}
            </Text>
          </Reveal>

          {/* Enhanced prompt block */}
          <Reveal delay={140} style={styles.resultSectionBlock}>
            <View style={styles.spaceBetweenRow}>
              <Text style={[styles.resultSectionTitle, { color: theme.subtext }]}>
                {t('enhancer.enhancedPrompt')}
              </Text>
              <View style={styles.actionRowGap}>
                <TouchableOpacity
                  onPress={() => setIsEditingText(!isEditingText)}
                  style={styles.smallActionBtn}
                >
                  <Ionicons
                    name={isEditingText ? 'eye-outline' : 'create-outline'}
                    size={16}
                    color={theme.primary}
                  />
                  <Text style={{ color: theme.primary, fontSize: 13, fontWeight: '600' }}>
                    {isEditingText ? t('enhancer.visualView') : t('enhancer.editText')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={copyToClipboard} style={styles.smallActionBtn}>
                  <Ionicons name="copy-outline" size={16} color={theme.primary} />
                  <Text style={{ color: theme.primary, fontSize: 13, fontWeight: '600' }}>
                    {t('common.copy')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {activeSegment && !isEditingText && (
              <Reveal delay={0} distance={8} style={[
                styles.floatingAnalysisTooltip,
                { backgroundColor: theme.card, borderColor: theme.primary },
              ]}>
                <View style={styles.tooltipHeader}>
                  <View style={styles.tooltipTitleContainer}>
                    <Ionicons
                      name="sparkles"
                      size={14}
                      color={theme.primary}
                      style={{ marginRight: 6 }}
                    />
                    <Text style={[styles.tooltipTypeTitle, { color: theme.primary }]}>
                      {activeSegment.type}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => setActiveSegment(null)}>
                    <Ionicons name="close-circle" size={18} color={theme.subtext} />
                  </TouchableOpacity>
                </View>
                <Text style={[styles.tooltipExplanationText, { color: theme.text }]}>
                  {activeSegment.explanation}
                </Text>
              </Reveal>
            )}

            {isEditingText ? (
              <TextInput
                multiline
                style={[
                  styles.enhancedTextInputArea,
                  {
                    color: theme.text,
                    backgroundColor: theme.card,
                    borderColor: theme.primary,
                  },
                ]}
                value={enhancedPrompt}
                onChangeText={setEnhancedPrompt}
              />
            ) : (
              <View
                style={[
                  styles.textGroupingContainer,
                  { backgroundColor: theme.card, borderColor: theme.border },
                ]}
              >
                <Text style={styles.interactiveMainParagraph}>
                  {analysis?.highlights &&
                  Array.isArray(analysis.highlights) &&
                  analysis.highlights.length > 0 ? (
                    analysis.highlights.map((item, idx) => {
                      const matchingLegend = analysis.legend?.find(l => l.type === item.type);
                      const textColor = matchingLegend?.color || theme.primary;
                      const isSelected = activeSegment?.substring === item.substring;
                      return (
                        <Text
                          key={`inline-segment-${idx}`}
                          onPress={() => setActiveSegment(item)}
                          style={[
                            styles.inlineColoredText,
                            {
                              color: textColor,
                              fontWeight: isSelected ? '700' : '500',
                              backgroundColor: isSelected ? `${textColor}20` : 'transparent',
                            },
                          ]}
                        >
                          {item.substring || item.improved || ''}{' '}
                        </Text>
                      );
                    })
                  ) : (
                    <Text style={{ color: theme.text }}>{enhancedPrompt}</Text>
                  )}
                </Text>
              </View>
            )}
          </Reveal>

          {/* Legend */}
          {analysis?.legend &&
            Array.isArray(analysis.legend) &&
            analysis.legend.length > 0 && (
              <Reveal delay={200} style={[
                styles.analysisCard,
                { backgroundColor: theme.card, borderColor: theme.border, marginBottom: 20 },
              ]}>
                <Text style={[styles.legendTitle, { color: theme.subtext }]}>
                  {t('enhancer.analysis')}
                </Text>
                <View style={styles.legendRow}>
                  {analysis.legend.map((leg, idx) => (
                    <Reveal key={`legend-${idx}`} delay={220 + idx * 40} distance={6} style={styles.legendBadge}>
                      <View
                        style={[
                          styles.legendColorDot,
                          { backgroundColor: leg.color || '#6B7280' },
                        ]}
                      />
                      <Text style={[styles.legendLabel, { color: theme.text }]}>{leg.label}</Text>
                    </Reveal>
                  ))}
                </View>
              </Reveal>
            )}

          {/* Publish form */}
          <Reveal delay={260} style={[styles.publishCard, { borderTopColor: theme.border }]}>
            <View style={styles.spaceBetweenRow}>
              <Text style={[styles.publishSectionTitle, { color: theme.text }]}>
                {t('enhancer.publishTitle')}
              </Text>
              <TouchableOpacity
                onPress={handleRegenerateMetaWithAi}
                style={styles.aiGenerateBtn}
              >
                <Ionicons name="sparkles" size={14} color={theme.primary} />
                <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '700' }}>
                  {t('enhancer.generateWithAi')}
                </Text>
              </TouchableOpacity>
            </View>
            <Text style={[styles.publishSubLabel, { color: theme.subtext }]}>
              {t('enhancer.publishSubtitle')}
            </Text>

            {loadingMeta && (
              <ActivityIndicator
                size="small"
                color={theme.primary}
                style={{ marginVertical: 10 }}
              />
            )}

            <Text style={[styles.inputFieldTitle, { color: theme.text }]}>
              {t('enhancer.titleField')}
            </Text>
            <TextInput
              style={[
                styles.formInput,
                { color: theme.text, borderColor: theme.border, backgroundColor: theme.card },
              ]}
              value={metaTitle}
              onChangeText={setMetaTitle}
              maxLength={100}
              placeholder={t('enhancer.titlePlaceholder')}
              placeholderTextColor={theme.subtext}
            />
            <Text style={styles.charCountText}>{metaTitle.length}/100</Text>

            <Text style={[styles.inputFieldTitle, { color: theme.text }]}>
              {t('enhancer.description')}
            </Text>
            <TextInput
              multiline
              numberOfLines={3}
              style={[
                styles.formInputMultiline,
                { color: theme.text, borderColor: theme.border, backgroundColor: theme.card },
              ]}
              value={metaDescription}
              onChangeText={setMetaDescription}
              maxLength={500}
              placeholder={t('enhancer.descriptionPlaceholder')}
              placeholderTextColor={theme.subtext}
            />
            <Text style={styles.charCountText}>{metaDescription.length}/500</Text>

            <Text style={[styles.inputFieldTitle, { color: theme.text }]}>
              {t('enhancer.tags')}
            </Text>
            <View style={styles.tagAppendContainer}>
              <TextInput
                style={[
                  styles.tagInputField,
                  { color: theme.text, borderColor: theme.border, backgroundColor: theme.card },
                ]}
                placeholder={t('enhancer.tagPlaceholder')}
                placeholderTextColor={theme.subtext}
                value={newTagInput}
                onChangeText={setNewTagInput}
                onSubmitEditing={handleAddTag}
              />
              <TouchableOpacity
                onPress={handleAddTag}
                style={[styles.addTagBtn, { backgroundColor: theme.primary }]}
              >
                <Ionicons name="add" size={20} color="#FFF" />
              </TouchableOpacity>
            </View>

            <View style={styles.tagsContainerWrap}>
              {metaTags.map((tag, idx) => (
                <Reveal key={idx} delay={idx * 30} distance={6} style={[
                  styles.editableTagBadge,
                  { backgroundColor: isDarkMode ? '#2C2C2E' : '#E5E5EA' },
                ]}>
                  <Text style={[styles.editableTagText, { color: theme.text }]}>#{tag}</Text>
                  <TouchableOpacity
                    onPress={() => handleRemoveTag(idx)}
                    style={styles.removeTagX}
                  >
                    <Ionicons name="close-circle" size={14} color={theme.subtext} />
                  </TouchableOpacity>
                </Reveal>
              ))}
            </View>

            {isPublishing || togglingPublish ? (
              <ActivityIndicator
                size="large"
                color={theme.primary}
                style={{ marginTop: 20 }}
              />
            ) : publishedPromptId ? (
              /* ── Owner controls after prompt creation ── */
              <Reveal delay={0} style={styles.postPublishBlock}>
                {/* Status badge */}
                <View
                  style={[
                    styles.statusBadge,
                    { backgroundColor: isPublishedState ? '#34C75918' : theme.border + '30' },
                  ]}
                >
                  <View
                    style={[
                      styles.statusDot,
                      { backgroundColor: isPublishedState ? '#34C759' : theme.subtext },
                    ]}
                  />
                  <Text
                    style={[
                      styles.statusText,
                      { color: isPublishedState ? '#34C759' : theme.subtext },
                    ]}
                  >
                    {isPublishedState
                      ? t('promptDetail.published')
                      : t('promptDetail.unpublished')}
                  </Text>
                </View>

                {/* Toggle button */}
                <TouchableOpacity
                  onPress={handleTogglePublish}
                  style={[
                    styles.togglePublishBtn,
                    {
                      backgroundColor: isPublishedState
                        ? '#FF3B3015'
                        : theme.primary + '18',
                      borderColor: isPublishedState ? '#FF3B30' : theme.primary,
                    },
                  ]}
                >
                  <Ionicons
                    name={isPublishedState ? 'eye-off-outline' : 'earth-outline'}
                    size={16}
                    color={isPublishedState ? '#FF3B30' : theme.primary}
                  />
                  <Text
                    style={[
                      styles.togglePublishText,
                      { color: isPublishedState ? '#FF3B30' : theme.primary },
                    ]}
                  >
                    {isPublishedState
                      ? t('promptDetail.unpublishCommunity')
                      : t('promptDetail.publishCommunity')}
                  </Text>
                </TouchableOpacity>

                {/* Start over */}
                <TouchableOpacity
                  onPress={handleStartOver}
                  style={[styles.btnActionSecondary, { borderColor: theme.border, marginTop: 8 }]}
                >
                  <Text style={{ color: theme.text, fontWeight: '600' }}>
                    {t('enhancer.startOver')}
                  </Text>
                </TouchableOpacity>
              </Reveal>
            ) : (
              /* ── Initial publish/save buttons ── */
              <View style={styles.submissionRowButtons}>
                <TouchableOpacity
                  onPress={() => handlePublish(false)}
                  style={[styles.btnActionSecondary, { borderColor: theme.border }]}
                >
                  <Text style={{ color: theme.text, fontWeight: '600' }}>
                    {t('enhancer.savePrivate')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handlePublish(true)}
                  style={[styles.btnActionPrimary, { backgroundColor: theme.primary }]}
                >
                  <Text style={{ color: '#FFF', fontWeight: '700' }}>
                    {t('enhancer.publish')}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </Reveal>

          {/* ── Espace animé qui remplace l'ancien paddingBottom fixe basé sur
              tabBarHeight : il se réduit à 0 en même temps que le menu
              disparaît, pour que le contenu occupe la place libérée. ── */}
          <Animated.View style={{ height: spacerAnim }} />
        </ScrollView>
      )}

      {/* ── ZONE BASSE ── */}
      {!enhancedPrompt && (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 70 : 0}
          style={{
            paddingHorizontal: 20,
            paddingBottom: tabBarHeight + 12,
          }}
        >
          {/* Input bar */}
          <View
            style={[
              styles.searchBarWrapper,
              {
                backgroundColor: theme.card,
                borderColor: promptTooShort || promptTooLong ? '#FF3B30' : theme.border,
              },
            ]}
          >
            <TextInput
              placeholder={t('enhancer.inputPlaceholder')}
              placeholderTextColor={theme.subtext}
              style={[styles.bottomInput, { color: theme.text }]}
              value={prompt}
              onChangeText={setPrompt}
              maxLength={PROMPT_MAX + 50}
            />

            <TouchableOpacity
              onPress={toggleListening}
              style={[
                styles.iconBtn,
                isListening && { backgroundColor: theme.primary + '20' },
              ]}
            >
              <Ionicons
                name={isListening ? 'mic' : 'mic-outline'}
                size={20}
                color={theme.primary}
              />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setGenOptionsVisible(true)}
              style={[styles.iconBtn, { marginRight: 4 }]}
            >
              <Ionicons name="ellipsis-horizontal" size={20} color={theme.text} />
            </TouchableOpacity>

            {prompt.trim().length > 0 && (
              <TouchableOpacity
                onPress={handleEnhance}
                disabled={!promptValid}
                style={[
                  styles.sendButton,
                  { backgroundColor: promptValid ? theme.primary : theme.border },
                ]}
              >
                <Ionicons name="sparkles" size={14} color={promptValid ? '#FFF' : theme.subtext} />
              </TouchableOpacity>
            )}
          </View>

          {/* Validation feedback */}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4, marginTop: 4 }}>
            {promptTooShort ? (
              <Text style={{ fontSize: 11, color: '#FF3B30' }}>
                {t('enhancer.promptTooShort', { min: PROMPT_MIN })}
              </Text>
            ) : promptTooLong ? (
              <Text style={{ fontSize: 11, color: '#FF3B30' }}>
                {t('enhancer.promptTooLong', { max: PROMPT_MAX })}
              </Text>
            ) : (
              <Text />
            )}
            {promptLength > 0 && (
              <Text style={{ fontSize: 11, color: promptTooLong ? '#FF3B30' : theme.subtext }}>
                {promptLength}/{PROMPT_MAX}
              </Text>
            )}
          </View>

          {/* Modal options */}
          <Modal
            visible={genOptionsVisible}
            transparent
            animationType="slide"
            onRequestClose={() => setGenOptionsVisible(false)}
          >
            <View
              style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' }}
            >
              <View
                style={{
                  backgroundColor: theme.card,
                  borderTopLeftRadius: 16,
                  borderTopRightRadius: 16,
                  padding: 16,
                  maxHeight: '60%',
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: 12,
                  }}
                >
                  <Text style={{ fontWeight: '700', color: theme.text }}>
                    {t('enhancer.options')}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setGenOptionsVisible(false)}
                    style={{ padding: 6 }}
                  >
                    <Ionicons name="close" size={20} color={theme.subtext} />
                  </TouchableOpacity>
                </View>

                <Text
                  style={{
                    color: theme.subtext,
                    fontSize: 11,
                    fontWeight: '700',
                    marginBottom: 8,
                  }}
                >
                  {t('enhancer.generationType')}
                </Text>
                <FlatList
                  horizontal
                  data={GENERATION_TYPES}
                  keyExtractor={item => item.id}
                  showsHorizontalScrollIndicator={false}
                  renderItem={({ item }) => {
                    const isSelected = selectedGenType === item.id;
                    return (
                      <TouchableOpacity
                        onPress={() => setSelectedGenType(item.id)}
                        style={[
                          styles.typeChip,
                          {
                            backgroundColor: isSelected ? theme.primary : theme.card,
                            borderColor: isSelected ? theme.primary : theme.border,
                            borderWidth: 1,
                            marginRight: 8,
                          },
                        ]}
                      >
                        <Ionicons
                          name={item.icon as any}
                          size={14}
                          color={isSelected ? '#FFF' : theme.primary}
                          style={{ marginRight: 6 }}
                        />
                        <Text
                          style={[
                            styles.typeChipText,
                            { color: isSelected ? '#FFF' : theme.text },
                          ]}
                        >
                          {t(item.labelKey)}
                        </Text>
                      </TouchableOpacity>
                    );
                  }}
                  style={{ marginBottom: 12 }}
                />

                <Text
                  style={{
                    color: theme.subtext,
                    fontSize: 11,
                    fontWeight: '700',
                    marginBottom: 8,
                  }}
                >
                  {t('enhancer.expertPersona')}
                </Text>
                {loadingPersonas ? (
                  <ActivityIndicator
                    size="small"
                    color={theme.primary}
                    style={{ marginVertical: 8 }}
                  />
                ) : (
                  <FlatList
                    horizontal
                    data={personas}
                    keyExtractor={item => item.id}
                    showsHorizontalScrollIndicator={false}
                    renderItem={({ item }) => {
                      const isSelected = selectedPersonaId === item.id;
                      return (
                        <TouchableOpacity
                          onPress={() => setSelectedPersonaId(item.id)}
                          style={[
                            styles.personaChip,
                            {
                              backgroundColor: isSelected
                                ? isDarkMode
                                  ? 'rgba(255, 159, 28, 0.15)'
                                  : 'rgba(255, 159, 28, 0.1)'
                                : theme.card,
                              borderColor: isSelected ? theme.primary : theme.border,
                              borderWidth: 1,
                              marginRight: 8,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.personaChipText,
                              { color: isSelected ? theme.primary : theme.text },
                            ]}
                          >
                            {item.title || item.description}
                          </Text>
                        </TouchableOpacity>
                      );
                    }}
                    style={{ paddingVertical: 4 }}
                  />
                )}

                <View
                  style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12 }}
                >
                  <TouchableOpacity
                    onPress={() => setGenOptionsVisible(false)}
                    style={[
                      styles.btnActionSecondary,
                      {
                        borderColor: theme.border,
                        paddingHorizontal: 12,
                        height: 40,
                        justifyContent: 'center',
                        borderRadius: 8,
                        flex: 0,
                      },
                    ]}
                  >
                    <Text style={{ color: theme.text }}>{t('common.done')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1 },

  // Orb
  centerContent: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  centerOrbWrapper: { justifyContent: 'center', alignItems: 'center', width: 290, height: 290 },
  orbBackground: { width: 290, height: 290, borderRadius: 145, justifyContent: 'center', alignItems: 'center' },
  orbMain: { width: 256, height: 256, borderRadius: 128, borderWidth: 1, justifyContent: 'center', alignItems: 'center', padding: 30 },
  orbText: { fontSize: 14, textAlign: 'center', fontWeight: '600', lineHeight: 20, opacity: 0.85 },
  orbStatusText: { fontSize: 13, fontWeight: '600', marginBottom: 10 },
  voiceWaveContainer: { alignItems: 'center' },
  waveRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  waveBar: { width: 4, borderRadius: 2 },

  // Results
  startOverButton: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, marginBottom: 16 },
  startOverText: { fontSize: 12, fontWeight: '600' },
  resultSectionBlock: { marginBottom: 20 },
  resultSectionTitle: { fontSize: 11, fontWeight: '800', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 6 },
  originalDraftBoxText: { fontSize: 14, fontStyle: 'italic', opacity: 0.8 },
  analysisCard: { borderRadius: 10, borderWidth: 1, padding: 12 },
  textGroupingContainer: { borderRadius: 10, borderWidth: 1, padding: 14, minHeight: 140 },
  interactiveMainParagraph: { fontSize: 14, lineHeight: 22 },
  inlineColoredText: { paddingVertical: 2 },
  floatingAnalysisTooltip: { borderWidth: 1, borderRadius: 8, padding: 12, marginBottom: 12 },
  tooltipHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  tooltipTitleContainer: { flexDirection: 'row', alignItems: 'center' },
  tooltipTypeTitle: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.5 },
  tooltipExplanationText: { fontSize: 13, lineHeight: 19 },
  legendTitle: { fontSize: 10, fontWeight: '800', marginBottom: 8, letterSpacing: 0.5 },
  legendRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  legendBadge: { flexDirection: 'row', alignItems: 'center', marginRight: 12, marginBottom: 4 },
  legendColorDot: { width: 8, height: 8, borderRadius: 4, marginRight: 4 },
  legendLabel: { fontSize: 11, fontWeight: '600' },
  spaceBetweenRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  actionRowGap: { flexDirection: 'row', gap: 12 },
  smallActionBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 4 },
  enhancedTextInputArea: { borderRadius: 10, borderWidth: 1, padding: 12, fontSize: 14, lineHeight: 20, minHeight: 140, textAlignVertical: 'top' },
  publishCard: { borderTopWidth: 1, paddingTop: 20, marginTop: 10 },
  publishSectionTitle: { fontSize: 16, fontWeight: '700' },
  aiGenerateBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderColor: 'rgba(255,122,0,0.2)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14 },
  publishSubLabel: { fontSize: 12, marginTop: 4, marginBottom: 16 },
  inputFieldTitle: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  formInput: { height: 44, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, fontSize: 14 },
  formInputMultiline: { minHeight: 80, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingTop: 10, fontSize: 14, textAlignVertical: 'top' },
  charCountText: { fontSize: 10, color: '#8E8E93', textAlign: 'right', marginTop: 2, marginBottom: 10 },
  tagAppendContainer: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  tagInputField: { flex: 1, height: 40, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, fontSize: 13 },
  addTagBtn: { width: 40, height: 40, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  tagsContainerWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 24 },
  editableTagBadge: { flexDirection: 'row', alignItems: 'center', paddingLeft: 10, paddingRight: 6, paddingVertical: 4, borderRadius: 12 },
  editableTagText: { fontSize: 11, fontWeight: '600' },
  removeTagX: { marginLeft: 4, padding: 2 },

  // Post-publish owner controls
  postPublishBlock: { gap: 10 },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    gap: 6,
  },
  statusDot: { width: 7, height: 7, borderRadius: 3.5 },
  statusText: { fontSize: 12, fontWeight: '700' },
  togglePublishBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
  },
  togglePublishText: { fontSize: 14, fontWeight: '700' },

  submissionRowButtons: { flexDirection: 'row', gap: 12, marginTop: 8 },
  btnActionSecondary: { flex: 1, height: 48, borderRadius: 24, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  btnActionPrimary: { flex: 1, height: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center' },

  // Input bar
  searchBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 28,
    paddingHorizontal: 16,
    height: 54,
    borderWidth: 1,
    marginBottom: 4,
  },
  bottomInput: { flex: 1, fontSize: 15, paddingRight: 8, height: '100%' },
  iconBtn: { padding: 6, borderRadius: 16, marginRight: 4 },
  sendButton: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },

  // Modal chips
  typeChip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, height: 32 },
  typeChipText: { fontSize: 12, fontWeight: '600' },
  personaChip: { paddingHorizontal: 16, paddingVertical: 6, borderRadius: 16, height: 32, justifyContent: 'center', alignItems: 'center' },
  personaChipText: { fontSize: 12, fontWeight: '600' },
});