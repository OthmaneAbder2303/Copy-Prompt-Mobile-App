import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  Modal,
  Image,
  Animated,
  Easing,
  Platform,
} from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import ApiService from '../services/ApiService';
import { ExplorePrompt, ReportReason } from '../types';
import { useAuth } from '../context/AuthContext';
import { useTranslation } from 'react-i18next';
import '../../global.css';

// ─── Fade + slide-up reveal (identique à ContextDetailScreen) ───────────────
function FadeSlideIn({
  children,
  delay = 0,
  distance = 18,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  distance?: number;
  style?: any;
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

  return (
    <Animated.View style={[{ opacity, transform: [{ translateY }] }, style]}>
      {children}
    </Animated.View>
  );
}

// ─── Pressable with spring scale (identique à ContextDetailScreen) ──────────
function SpringPress({
  children,
  onPress,
  style,
  activeOpacity = 0.85,
  disabled = false,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  style?: any;
  activeOpacity?: number;
  disabled?: boolean;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const pressIn = () => {
    Animated.spring(scale, {
      toValue: 0.94,
      useNativeDriver: true,
      speed: 40,
      bounciness: 4,
    }).start();
  };

  const pressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 30,
      bounciness: 10,
    }).start();
  };

  return (
    <TouchableOpacity
      onPress={onPress}
      onPressIn={pressIn}
      onPressOut={pressOut}
      activeOpacity={1}
      disabled={disabled}
    >
      <Animated.View style={[{ transform: [{ scale }] }, style]}>
        {children}
      </Animated.View>
    </TouchableOpacity>
  );
}

// ─── Pulsing ring derrière un point (identique à ContextDetailScreen) ───────
function PulsingDot({ color }: { color: string }) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 1400, easing: Easing.out(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 2.2] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] });

  return (
    <Animated.View
      style={{
        position: 'absolute',
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: color,
        transform: [{ scale }],
        opacity,
      }}
    />
  );
}

// ─── Animated star ────────────────────────────────────────────────────────────
function AnimatedStar({
  filled,
  onPress,
  color,
}: {
  filled: boolean;
  onPress: () => void;
  color: string;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const rotate = useRef(new Animated.Value(0)).current;

  const handlePress = () => {
    rotate.setValue(0);
    scale.setValue(0.7);
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        speed: 20,
        bounciness: 14,
      }),
      Animated.timing(rotate, {
        toValue: 1,
        duration: 300,
        easing: Easing.out(Easing.back(2)),
        useNativeDriver: true,
      }),
    ]).start();
    onPress();
  };

  const spin = rotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['-20deg', '0deg'],
  });

  return (
    <TouchableOpacity onPress={handlePress} style={{ padding: 6 }}>
      <Animated.View style={{ transform: [{ scale }, { rotate: spin }] }}>
        <Ionicons
          name={filled ? 'star' : 'star-outline'}
          size={28}
          color={color}
        />
      </Animated.View>
    </TouchableOpacity>
  );
}

// ─── Animated comment card ────────────────────────────────────────────────────
function CommentCard({
  item,
  index,
  theme,
  formatDate,
}: {
  item: any;
  index: number;
  theme: any;
  formatDate: (d: string) => string;
}) {
  return (
    <FadeSlideIn delay={index * 60} style={[styles.commentCard, { borderBottomColor: theme.border }]}>
      <View style={styles.commentUserHeader}>
        <View style={[styles.commentAvatarPlaceholder, { backgroundColor: theme.subtext + '30' }]}>
          <Text style={[styles.commentAvatarLetter, { color: theme.text }]}>
            {(item.user?.name || item.author?.name || 'U').charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.commentUserName, { color: theme.text }]}>
            {item.user?.name || item.author?.name || 'User'}
          </Text>
          <Text style={[styles.commentDate, { color: theme.subtext }]}>
            {formatDate(item.created_at)}
          </Text>
        </View>
      </View>
      <Text style={[styles.commentBodyText, { color: theme.text }]}>
        {item.content || item.body}
      </Text>
    </FadeSlideIn>
  );
}

// ─── Main screen ──────────────────────────────────────────────────────────────
export default function PromptDetailScreen({ route, navigation }: { route: any; navigation: any }) {
  const promptData: ExplorePrompt = route.params.promptItem;
  const promptId = promptData.id;

  const { theme, isDarkMode } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { t, i18n } = useTranslation();

  const isOwner = user?.id === promptData.author?.id;

  const [commentText, setCommentText] = useState('');
  const [comments, setComments] = useState<any[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [userRating, setUserRating] = useState<number>(0);
  const [isPublished, setIsPublished] = useState(promptData.is_published ?? false);
  const [ownerActionLoading, setOwnerActionLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  // id of the entry in the user's library if this prompt is already saved, else null
  const [savedPromptId, setSavedPromptId] = useState<string | null>(null);
  const [checkingSaved, setCheckingSaved] = useState(false);
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [additionalDetails, setAdditionalDetails] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [checkingReport, setCheckingReport] = useState(false);

  // ─── Local copy of editable fields (so the screen reflects edits made via Update) ─
  const [displayTitle, setDisplayTitle] = useState(promptData.title);
  const [displayDescription, setDisplayDescription] = useState(promptData.description ?? '');
  const [displayTags, setDisplayTags] = useState<string[]>(promptData.tags ?? []);

  // ─── Edit prompt modal (title / description / tags) ─────────────────────
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editTitle, setEditTitle] = useState(promptData.title);
  const [editDescription, setEditDescription] = useState(promptData.description ?? '');
  const [editTags, setEditTags] = useState<string[]>(promptData.tags ?? []);
  const [tagInput, setTagInput] = useState('');

  // Scroll-driven top bar opacity (même comportement que ContextDetailScreen)
  const scrollY = useRef(new Animated.Value(0)).current;
  const topBarBg = scrollY.interpolate({
    inputRange: [0, 60, 100],
    outputRange: [0, 0, 1],
    extrapolate: 'clamp',
  });

  const saveBounce = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const fetchComments = async () => {
      try {
        setLoadingComments(true);
        const data = await ApiService.getPromptComments(promptId);
        setComments(data ?? []);
      } catch (err) {
        console.error('Error fetching comments:', err);
      } finally {
        setLoadingComments(false);
      }
    };
    fetchComments();
  }, [promptId]);

  // ─── Check if this prompt is already saved in the user's library ────────
  // Confirmed shape from GET /library/saved:
  // { saved_prompt_id, folder_id, folder_name, saved_at, prompt: { id, title, ... } }
  useEffect(() => {
    if (isOwner) return; // owners don't need the save/unsave button at all
    const checkIfSaved = async () => {
      try {
        setCheckingSaved(true);
        const saved = await ApiService.getSavedPrompts();
        const match = (saved ?? []).find(
          (sp: any) => String(sp.prompt?.id) === String(promptId)
        );
        setSavedPromptId(match ? match.saved_prompt_id : null);
      } catch (err) {
        console.error('Error checking saved status:', err);
      } finally {
        setCheckingSaved(false);
      }
    };
    checkIfSaved();
  }, [promptId, isOwner]);

  const reportReasonsList = [
    { label: t('promptDetail.reasons.inappropriate'), value: 'INAPPROPRIATE' },
    { label: t('promptDetail.reasons.spam'), value: 'SPAM' },
    { label: t('promptDetail.reasons.copyright'), value: 'COPYRIGHT' },
    { label: t('promptDetail.reasons.misleading'), value: 'MISLEADING' },
    { label: t('promptDetail.reasons.other'), value: 'OTHER' },
  ];

  // ─── Unpublish: PATCH /prompts/{id}/unpublish ────────────────────────────
  const handleUnpublish = () => {
    Alert.alert(
      t('promptDetail.unpublishTitle'),
      t('promptDetail.unpublishMessage'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.confirm'),
          style: 'destructive',
          onPress: async () => {
            try {
              setOwnerActionLoading(true);
              await ApiService.unpublishPrompt(promptId);
              setIsPublished(false);
              Alert.alert(
                t('common.success'),
                t('promptDetail.publishSuccess', { status: t('promptDetail.unpublished') })
              );
            } catch {
              Alert.alert(t('common.error'), t('promptDetail.actionFailed'));
            } finally {
              setOwnerActionLoading(false);
            }
          },
        },
      ]
    );
  };

  // ─── Republish existing: PATCH /prompts/{id}/publish ────────────────────
  // Uses updatePublishedPrompt which requires at least a title.
  const handleRepublish = () => {
    Alert.alert(
      t('promptDetail.publishTitle'),
      t('promptDetail.publishMessage'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.confirm'),
          onPress: async () => {
            try {
              setOwnerActionLoading(true);
              await ApiService.updatePublishedPrompt(promptId, {
                title: displayTitle,
                description: displayDescription || null,
                tags: displayTags.length > 0 ? displayTags : null,
              });
              setIsPublished(true);
              Alert.alert(
                t('common.success'),
                t('promptDetail.publishSuccess', { status: t('promptDetail.published') })
              );
            } catch {
              Alert.alert(t('common.error'), t('promptDetail.actionFailed'));
            } finally {
              setOwnerActionLoading(false);
            }
          },
        },
      ]
    );
  };

  // ─── Open the edit modal, pre-filled with current values ────────────────
  const handleUpdate = () => {
    setEditTitle(displayTitle);
    setEditDescription(displayDescription);
    setEditTags(displayTags);
    setTagInput('');
    setEditModalVisible(true);
  };

  // ─── Add / remove tag chips in the edit modal ────────────────────────────
  const handleAddTag = () => {
    const cleaned = tagInput.trim().replace(/^#/, '');
    if (!cleaned) return;
    if (editTags.some(tg => tg.toLowerCase() === cleaned.toLowerCase())) {
      setTagInput('');
      return;
    }
    setEditTags(prev => [...prev, cleaned]);
    setTagInput('');
  };

  const handleRemoveTag = (tag: string) => {
    setEditTags(prev => prev.filter(tg => tg !== tag));
  };

  // ─── Submit the edited title / description / tags ────────────────────────
  const handleSaveEdit = async () => {
    if (!editTitle.trim()) {
      Alert.alert(t('common.error'), t('promptDetail.titleRequired'));
      return;
    }
    try {
      setOwnerActionLoading(true);
      await ApiService.updatePublishedPrompt(promptId, {
        title: editTitle.trim(),
        description: editDescription.trim() || null,
        tags: editTags.length > 0 ? editTags : null,
      });
      setDisplayTitle(editTitle.trim());
      setDisplayDescription(editDescription.trim());
      setDisplayTags(editTags);
      setEditModalVisible(false);
      Alert.alert(t('common.success'), t('promptDetail.updated'));
    } catch {
      Alert.alert(t('common.error'), t('promptDetail.updateFailed'));
    } finally {
      setOwnerActionLoading(false);
    }
  };

  const showOwnerMenu = () => {
    const publishToggleOption = isPublished
      ? {
          text: `🚫 ${t('promptDetail.unpublishCommunity')}`,
          style: 'destructive' as const,
          onPress: handleUnpublish,
        }
      : {
          text: `🚀 ${t('promptDetail.publishCommunity')}`,
          style: 'default' as const,
          onPress: handleRepublish,
        };

    Alert.alert(
      t('promptDetail.ownerMenuTitle'),
      t('promptDetail.ownerMenuMessage'),
      [
        { text: `✏️ ${t('promptDetail.updatePrompt')}`, onPress: handleUpdate },
        publishToggleOption,
        { text: t('common.cancel'), style: 'cancel' },
      ]
    );
  };

  // ─── Save / Unsave to library (non-owner) ────────────────────────────────
  const handleSavePrivately = async () => {
    if (saving) return;
    try {
      setSaving(true);
      if (savedPromptId) {
        // already saved -> unsave it
        await ApiService.removeSavedPrompt(savedPromptId);
        setSavedPromptId(null);
        Alert.alert(t('common.success'), t('promptDetail.removedFromLibrary'));
      } else {
        // not saved yet -> save it. savePromptToLibrary resolves with the new saved-prompt id.
        const newSavedId = await ApiService.savePromptToLibrary(promptId, null);
        setSavedPromptId(newSavedId ?? null);
        Animated.sequence([
          Animated.spring(saveBounce, { toValue: 1.18, useNativeDriver: true, speed: 40, bounciness: 12 }),
          Animated.spring(saveBounce, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 8 }),
        ]).start();
        Alert.alert(t('common.success'), t('promptDetail.savedToLibrary'));
      }
    } catch (err: any) {
      Alert.alert(
        t('common.error'),
        savedPromptId ? t('promptDetail.unsaveError') : t('promptDetail.saveError')
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddComment = async () => {
    if (!commentText.trim()) {
      Alert.alert(t('common.error'), t('promptDetail.commentEmpty'));
      return;
    }
    try {
      setSubmittingComment(true);
      const newComment = await ApiService.addPromptComment(promptId, commentText.trim());
      setComments(prev => [newComment, ...prev]);
      setCommentText('');
      Alert.alert(t('common.success'), t('promptDetail.commentPublished'));
    } catch (err) {
      Alert.alert(t('common.error'), t('promptDetail.commentError'));
    } finally {
      setSubmittingComment(false);
    }
  };

  const formatDate = useCallback(
    (dateString: string) => {
      if (!dateString) return '';
      return new Date(dateString).toLocaleDateString(
        i18n.language === 'fr' ? 'fr-FR' : 'en-US',
        { day: 'numeric', month: 'long', year: 'numeric' }
      );
    },
    [i18n.language]
  );

  const handleCopyContent = async () => {
    if (!promptData.content) return;
    await Clipboard.setStringAsync(promptData.content);
    Alert.alert(t('common.success'), t('promptDetail.copySuccess'));
    try {
      await ApiService.copyCommunityPrompt(promptId);
    } catch (e) {
      console.error(e);
    }
  };

  const handleRate = async (ratingValue: number) => {
    setUserRating(ratingValue);
    try {
      await ApiService.ratePrompt(promptId, ratingValue);
      Alert.alert(t('common.success'), t('promptDetail.ratingSaved'));
    } catch (err) {
      Alert.alert(t('common.error'), t('promptDetail.ratingError'));
    }
  };

  const handleSubmitReport = async () => {
    if (!selectedReason) {
      Alert.alert(t('common.error'), t('promptDetail.reportReasonRequired'));
      return;
    }
    try {
      await ApiService.reportPrompt(promptId, selectedReason as ReportReason, additionalDetails.trim() || null);
      Alert.alert(t('promptDetail.reportSubmitted'), t('promptDetail.reportThanks'));
      setReportModalVisible(false);
      setSelectedReason('');
      setAdditionalDetails('');
      setDropdownOpen(false);
    } catch (err) {
      Alert.alert(t('common.error'), t('promptDetail.reportError'));
    }
  };

  const handleReportPress = async () => {
    if (checkingReport) return;
    try {
      setCheckingReport(true);
      await ApiService.checkPromptReportStatus(promptId);
      setReportModalVisible(true);
    } catch (err: any) {
      if (err?.response?.status === 422) {
        Alert.alert(t('common.notice'), t('promptDetail.alreadyReported'));
      } else {
        setReportModalVisible(true);
      }
    } finally {
      setCheckingReport(false);
    }
  };

  const handleAuthorPress = () => {
    if (!promptData.author) return;
    navigation.navigate('UserProfile', {
      user: {
        id: promptData.author.id,
        name: promptData.author.name,
        username: promptData.author.username,
        avatar_url: promptData.author.avatar_url,
        plan: promptData.author.plan,
        bio: promptData.author.bio,
        exp: promptData.author.exp,
        level: promptData.author.level,
        total_prompts_created: promptData.author.total_prompts_created,
        followers_count: promptData.author.followers_count ?? 0,
        is_following: promptData.author.is_following ?? false,
      },
    });
  };

  const metrics = [
    { icon: 'eye-outline', value: promptData.views || 0, label: t('promptDetail.views') },
    { icon: 'copy-outline', value: promptData.copies_count || 0, label: t('promptDetail.copies') },
    { icon: 'heart-outline', value: promptData.likes_count || 0, label: t('promptDetail.likes') },
    { icon: 'chatbubble-outline', value: promptData.comments_count || 0, label: t('promptDetail.comments') },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      {/* Wash ambiant, construit uniquement à partir de theme.primary (identique à ContextDetailScreen) */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          top: -60,
          left: -40,
          right: -40,
          height: 260,
          backgroundColor: `${theme.primary}1A`,
          borderBottomLeftRadius: 200,
          borderBottomRightRadius: 200,
        }}
      />

      {/* ── Scroll-reactive top bar background ── */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            height: insets.top + 60,
            backgroundColor: theme.card,
            opacity: topBarBg,
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: theme.border,
            zIndex: 10,
          },
        ]}
      />
      <View style={[styles.topBarContent, { paddingTop: insets.top }]}>
        <SpringPress
          onPress={() => navigation.goBack()}
          style={[styles.iconBtn, { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 }]}
        >
          <Ionicons name="arrow-back" size={20} color={theme.text} />
        </SpringPress>

        <Animated.Text
          style={[styles.topBarTitle, { color: theme.text, opacity: topBarBg }]}
          numberOfLines={1}
        >
          {displayTitle || t('promptDetail.title')}
        </Animated.Text>

        <View style={styles.topBarRight}>
          {isOwner && (
            <SpringPress
              onPress={ownerActionLoading ? undefined : showOwnerMenu}
              style={[styles.iconBtn, { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 }]}
              disabled={ownerActionLoading}
            >
              {ownerActionLoading
                ? <ActivityIndicator size="small" color={theme.text} />
                : <Ionicons name="ellipsis-vertical" size={18} color={theme.text} />
              }
            </SpringPress>
          )}
          <SpringPress
            onPress={handleReportPress}
            style={[styles.iconBtn, { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 }]}
            disabled={checkingReport}
          >
            {checkingReport
              ? <ActivityIndicator size="small" color="#FF3B30" />
              : <Ionicons name="flag-outline" size={18} color="#FF3B30" />}
          </SpringPress>
        </View>
      </View>

      {/* ── Scrollable content ── */}
      <Animated.ScrollView
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false }
        )}
        scrollEventThrottle={16}
        contentContainerStyle={{
          paddingTop: insets.top + 52,
          paddingHorizontal: 20,
          paddingBottom: insets.bottom + 30,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Statut de publication */}
        <FadeSlideIn delay={20} distance={10}>
          <View
            style={[
              styles.badge,
              { backgroundColor: isPublished ? `${theme.primary}1F` : theme.subtext + '15', alignSelf: 'flex-start', marginBottom: 10 },
            ]}
          >
            <View style={styles.dotWrap}>
              {isPublished && <PulsingDot color={theme.primary} />}
              <View style={[styles.dotCore, { backgroundColor: isPublished ? theme.primary : theme.subtext }]} />
            </View>
            <Text style={[styles.badgeStatusText, { color: isPublished ? theme.primary : theme.subtext }]}>
              {isPublished ? t('promptDetail.published') : t('promptDetail.unpublished')}
            </Text>
          </View>
        </FadeSlideIn>

        {/* Title block */}
        <FadeSlideIn delay={60}>
          <Text style={[styles.title, { color: theme.text }]}>
            {displayTitle || t('promptDetail.untitled')}
          </Text>
          {displayDescription ? (
            <Text style={[styles.description, { color: theme.subtext }]}>
              {displayDescription}
            </Text>
          ) : null}
          <Text style={[styles.dateText, { color: theme.subtext }]}>
            {t('promptDetail.publishedOn', { date: formatDate(promptData.created_at) })}
          </Text>
        </FadeSlideIn>

        {/* Author card */}
        <FadeSlideIn delay={140}>
          <SpringPress
            onPress={handleAuthorPress}
            style={[styles.authorCard, { backgroundColor: theme.card, borderColor: theme.border }]}
          >
            <View style={styles.authorRow}>
              {promptData.author?.avatar_url ? (
                <Image
                  source={{ uri: promptData.author.avatar_url }}
                  style={styles.authorAvatar}
                />
              ) : (
                <View style={[styles.authorAvatarFallback, { backgroundColor: theme.primary }]}>
                  <Text style={styles.authorAvatarLetter}>
                    {(promptData.author?.name || 'A').charAt(0).toUpperCase()}
                  </Text>
                </View>
              )}
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[styles.authorName, { color: theme.text }]}>
                  {promptData.author?.name || 'Anonymous'}
                </Text>
                <View style={styles.badgeRow}>
                  <View style={[styles.authorBadge, { backgroundColor: theme.primary + '18' }]}>
                    <Text style={[styles.authorBadgeText, { color: theme.primary }]}>
                      {promptData.author?.plan || 'FREE'}
                    </Text>
                  </View>
                  <View style={[styles.authorBadge, { backgroundColor: '#FFB80018' }]}>
                    <Text style={[styles.authorBadgeText, { color: '#FFB800' }]}>
                      {promptData.author?.badge || 'Newbie'}
                    </Text>
                  </View>
                  <Text style={[styles.levelText, { color: theme.subtext }]}>
                    {t('promptDetail.level', { level: promptData.author?.level || 1 })}
                  </Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={16} color={theme.subtext} style={{ opacity: 0.45 }} />
            </View>
            <View style={[styles.authorStats, { borderTopColor: theme.border }]}>
              <View style={styles.authorStatBox}>
                <Text style={[styles.authorStatValue, { color: theme.text }]}>
                  {promptData.author?.total_prompts_created || 0}
                </Text>
                <Text style={[styles.authorStatLabel, { color: theme.subtext }]}>
                  {t('promptDetail.promptsCreated')}
                </Text>
              </View>
              <View style={styles.authorStatBox}>
                <Text style={[styles.authorStatValue, { color: theme.text }]}>
                  {promptData.author?.exp || 0}
                </Text>
                <Text style={[styles.authorStatLabel, { color: theme.subtext }]}>
                  {t('promptDetail.xpPoints')}
                </Text>
              </View>
            </View>
          </SpringPress>
        </FadeSlideIn>

        {/* Metrics row */}
        <FadeSlideIn delay={210}>
          <View style={[styles.metricsRow, { backgroundColor: theme.card, borderColor: theme.border }]}>
            {metrics.map((metric, i) => (
              <React.Fragment key={i}>
                <View style={styles.metricItem}>
                  <Ionicons name={metric.icon as any} size={14} color={theme.subtext} />
                  <Text style={[styles.metricValue, { color: theme.text }]}>{metric.value}</Text>
                  <Text style={[styles.metricLabel, { color: theme.subtext }]}>{metric.label}</Text>
                </View>
                {i < metrics.length - 1 && (
                  <View style={[styles.metricDivider, { backgroundColor: theme.border }]} />
                )}
              </React.Fragment>
            ))}
          </View>
        </FadeSlideIn>

        {/* Tags */}
        {displayTags && displayTags.length > 0 && (
          <FadeSlideIn delay={270}>
            <View style={styles.tagWrapper}>
              {displayTags.map((tag: string, index: number) => (
                <View
                  key={index}
                  style={[styles.tagBadge, { backgroundColor: isDarkMode ? '#1C1C1E' : '#E5E5EA' }]}
                >
                  <Text style={[styles.tagText, { color: theme.text }]}>#{tag}</Text>
                </View>
              ))}
            </View>
          </FadeSlideIn>
        )}

        {/* Content */}
        <FadeSlideIn delay={320}>
          <View style={styles.sectionHeader}>
            <View style={styles.labelRow}>
              <View style={[styles.labelBar, { backgroundColor: theme.primary }]} />
              <Text style={[styles.sectionTitle, { color: theme.text }]}>
                {t('promptDetail.promptContent')}
              </Text>
            </View>
            <SpringPress onPress={handleCopyContent}>
              <View style={[styles.copyBadgeButton, { backgroundColor: theme.primary }]}>
                <Ionicons name="copy" size={13} color="#FFF" style={{ marginRight: 4 }} />
                <Text style={styles.copyBadgeText}>{t('common.copy')}</Text>
              </View>
            </SpringPress>
          </View>
          <View style={[styles.contentBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.contentText, { color: theme.text }]}>{promptData.content}</Text>
          </View>
        </FadeSlideIn>

        {/* Rating */}
        <FadeSlideIn delay={380}>
          <View style={[styles.ratingContainer, { borderColor: theme.border }]}>
            <Text style={[styles.ratingPromptText, { color: theme.text }]}>
              {t('promptDetail.averageRating', {
                rating: promptData.average_rating?.toFixed?.(1) ?? '0.0',
              })}
            </Text>
            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map(star => (
                <AnimatedStar
                  key={star}
                  filled={star <= userRating}
                  onPress={() => handleRate(star)}
                  color="#FFB800"
                />
              ))}
            </View>
          </View>
        </FadeSlideIn>

        {/* Comments */}
        <FadeSlideIn delay={440}>
          <View style={[styles.commentsSection, { borderTopColor: theme.border }]}>
            <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 12 }]}>
              {t('promptDetail.comments')} ({comments.length})
            </Text>

            <View style={[styles.commentInputWrapper, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <TextInput
                placeholder={t('promptDetail.writeComment')}
                placeholderTextColor={theme.subtext}
                multiline
                maxLength={250}
                value={commentText}
                onChangeText={setCommentText}
                style={[styles.commentTextInput, { color: theme.text }]}
              />
              <View style={styles.commentInputFooter}>
                <Text style={[styles.commentCharCount, { color: theme.subtext }]}>
                  {commentText.length}/250
                </Text>
                <SpringPress
                  onPress={handleAddComment}
                  disabled={submittingComment || !commentText.trim()}
                >
                  <View
                    style={[
                      styles.sendCommentBtn,
                      { backgroundColor: commentText.trim() ? theme.primary : theme.primary + '50' },
                    ]}
                  >
                    {submittingComment
                      ? <ActivityIndicator size="small" color="#FFF" />
                      : <Ionicons name="send" size={14} color="#FFF" />}
                  </View>
                </SpringPress>
              </View>
            </View>

            {loadingComments ? (
              <ActivityIndicator size="small" color={theme.primary} style={{ marginTop: 20 }} />
            ) : comments.length === 0 ? (
              <Text style={[styles.noCommentsText, { color: theme.subtext }]}>
                {t('promptDetail.noComments')}
              </Text>
            ) : (
              <View style={styles.commentsList}>
                {comments.map((item, idx) => (
                  <CommentCard
                    key={item.id || idx}
                    item={item}
                    index={idx}
                    theme={theme}
                    formatDate={formatDate}
                  />
                ))}
              </View>
            )}
          </View>
        </FadeSlideIn>

        {/* ── Action bar : fait partie du scroll, même background que le screen ── */}
        <FadeSlideIn delay={40}>
          <View
            style={[
              styles.actionsInline,
              { borderTopColor: theme.border },
              !isOwner && { justifyContent: 'center' },
            ]}
          >
            {isOwner ? (
          <>
            <SpringPress
              onPress={ownerActionLoading ? undefined : handleUpdate}
              disabled={ownerActionLoading}
              style={[styles.bottomBtn, { flex: 1, borderColor: theme.border }]}
            >
              <Ionicons name="create-outline" size={16} color={theme.text} />
              <Text
                style={[styles.bottomBtnText, { color: theme.text }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.85}
              >
                {t('promptDetail.updatePrompt')}
              </Text>
            </SpringPress>

            <SpringPress
              onPress={ownerActionLoading ? undefined : (isPublished ? handleUnpublish : handleRepublish)}
              disabled={ownerActionLoading}
              style={{ flex: 1.3 }}
            >
              <View
                style={[
                  styles.bottomBtnPrimary,
                  {
                    backgroundColor: isPublished ? 'transparent' : theme.primary,
                    borderWidth: isPublished ? 1.5 : 0,
                    borderColor: '#FF3B30',
                  },
                ]}
              >
                {ownerActionLoading ? (
                  <ActivityIndicator size="small" color={isPublished ? '#FF3B30' : '#FFF'} />
                ) : (
                  <>
                    <Ionicons
                      name={isPublished ? 'eye-off-outline' : 'earth-outline'}
                      size={16}
                      color={isPublished ? '#FF3B30' : '#FFF'}
                    />
                    <Text
                      style={[styles.bottomBtnPrimaryText, { color: isPublished ? '#FF3B30' : '#FFF' }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.8}
                    >
                      {isPublished ? t('promptDetail.unpublishCommunity') : t('promptDetail.publishCommunity')}
                    </Text>
                  </>
                )}
              </View>
            </SpringPress>
          </>
        ) : (
          <SpringPress
            onPress={handleSavePrivately}
            disabled={saving || checkingSaved}
            style={{ width: '70%', minWidth: 220 }}
          >
            <Animated.View
              style={[
                styles.bottomBtnPrimary,
                savedPromptId
                  ? { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: '#FF3B30' }
                  : { backgroundColor: theme.primary },
                { transform: [{ scale: saveBounce }] },
              ]}
            >
              {saving || checkingSaved ? (
                <ActivityIndicator size="small" color={savedPromptId ? '#FF3B30' : '#FFF'} />
              ) : (
                <>
                  <Ionicons
                    name={savedPromptId ? 'bookmark' : 'bookmark-outline'}
                    size={18}
                    color={savedPromptId ? '#FF3B30' : '#FFF'}
                  />
                  <Text
                    style={[
                      styles.bottomBtnPrimaryText,
                      { color: savedPromptId ? '#FF3B30' : '#FFF' },
                    ]}
                    numberOfLines={1}
                  >
                    {savedPromptId ? t('promptDetail.unsave') : t('promptDetail.savePrivately')}
                  </Text>
                </>
              )}
            </Animated.View>
          </SpringPress>
            )}
          </View>
        </FadeSlideIn>
      </Animated.ScrollView>

      {/* ── Report Modal ── */}
      <Modal
        animationType="slide"
        transparent
        visible={reportModalVisible}
        onRequestClose={() => setReportModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, { color: theme.text }]}>
                  {t('promptDetail.reportPrompt')}
                </Text>
                <Text style={[styles.modalSubtitle, { color: theme.subtext }]}>
                  {t('promptDetail.additionalDetails')}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setReportModalVisible(false)} style={styles.iconBtn}>
                <Ionicons name="close" size={20} color={theme.text} />
              </TouchableOpacity>
            </View>

            <Text style={[styles.modalLabel, { color: theme.text }]}>
              {t('promptDetail.reason')}{' '}
              <Text style={{ color: '#FF3B30' }}>*</Text>
            </Text>

            <View style={{ zIndex: 10 }}>
              <TouchableOpacity
                activeOpacity={1}
                onPress={() => setDropdownOpen(!dropdownOpen)}
                style={[styles.dropdown, { backgroundColor: theme.background, borderColor: theme.border }]}
              >
                <Text style={{ color: selectedReason ? theme.text : theme.subtext, fontSize: 14 }}>
                  {selectedReason
                    ? reportReasonsList.find(r => r.value === selectedReason)?.label
                    : t('promptDetail.selectReason')}
                </Text>
                <Ionicons
                  name={dropdownOpen ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={theme.subtext}
                />
              </TouchableOpacity>

              {dropdownOpen && (
                <View style={[styles.dropdownList, { backgroundColor: theme.card, borderColor: theme.border }]}>
                  {reportReasonsList.map(item => (
                    <TouchableOpacity
                      key={item.value}
                      style={[
                        styles.dropdownItem,
                        selectedReason === item.value && { backgroundColor: theme.primary + '15' },
                      ]}
                      onPress={() => { setSelectedReason(item.value); setDropdownOpen(false); }}
                    >
                      <Text
                        style={[
                          { color: theme.text },
                          selectedReason === item.value && { fontWeight: '600', color: theme.primary },
                        ]}
                      >
                        {item.label}
                      </Text>
                      {selectedReason === item.value && (
                        <Ionicons name="checkmark" size={16} color={theme.primary} />
                      )}
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            <Text style={[styles.modalLabel, { color: theme.text, marginTop: 16 }]}>
              {t('promptDetail.additionalDetails')}{' '}
              <Text style={[styles.optionalText, { color: theme.subtext }]}>
                {t('promptDetail.optional')}
              </Text>
            </Text>

            <TextInput
              placeholder={t('promptDetail.detailsPlaceholder')}
              placeholderTextColor={theme.subtext}
              multiline
              numberOfLines={4}
              maxLength={500}
              style={[
                styles.reportTextInput,
                { color: theme.text, borderColor: theme.border, backgroundColor: theme.background },
              ]}
              value={additionalDetails}
              onChangeText={setAdditionalDetails}
            />
            <Text style={[styles.commentCharCount, { color: theme.subtext, textAlign: 'right', marginTop: 4 }]}>
              {additionalDetails.length}/500
            </Text>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalCancelBtn, { borderColor: theme.border }]}
                onPress={() => setReportModalVisible(false)}
              >
                <Text style={{ color: theme.text }}>{t('common.cancel')}</Text>
              </TouchableOpacity>
              <SpringPress onPress={handleSubmitReport} disabled={!selectedReason}>
                <View
                  style={[
                    styles.modalSubmitBtn,
                    { backgroundColor: selectedReason ? '#F4A261' : '#F4A26160' },
                  ]}
                >
                  <Text style={styles.modalSubmitText}>{t('promptDetail.submitReport')}</Text>
                </View>
              </SpringPress>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── Edit Prompt Modal ── */}
      <Modal
        animationType="slide"
        transparent
        visible={editModalVisible}
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={[styles.modalTitle, { color: theme.text }]}>
                  {t('promptDetail.editPrompt')}
                </Text>
                <Text style={[styles.modalSubtitle, { color: theme.subtext }]}>
                  {t('promptDetail.editPromptSubtitle')}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setEditModalVisible(false)} style={styles.iconBtn}>
                <Ionicons name="close" size={20} color={theme.text} />
              </TouchableOpacity>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              style={{ flexGrow: 0, flexShrink: 1 }}
              showsVerticalScrollIndicator={false}
            >
              {/* Title */}
              <Text style={[styles.modalLabel, { color: theme.text }]}>
                {t('promptDetail.editTitleLabel')}{' '}
                <Text style={{ color: '#FF3B30' }}>*</Text>
              </Text>
              <TextInput
                value={editTitle}
                onChangeText={setEditTitle}
                placeholder={t('promptDetail.editTitlePlaceholder')}
                placeholderTextColor={theme.subtext}
                maxLength={120}
                style={[
                  styles.editTextInput,
                  { color: theme.text, borderColor: theme.border, backgroundColor: theme.background },
                ]}
              />

              {/* Description */}
              <Text style={[styles.modalLabel, { color: theme.text, marginTop: 16 }]}>
                {t('promptDetail.editDescriptionLabel')}{' '}
                <Text style={[styles.optionalText, { color: theme.subtext }]}>
                  {t('promptDetail.optional')}
                </Text>
              </Text>
              <TextInput
                value={editDescription}
                onChangeText={setEditDescription}
                placeholder={t('promptDetail.editDescriptionPlaceholder')}
                placeholderTextColor={theme.subtext}
                multiline
                numberOfLines={3}
                maxLength={300}
                style={[
                  styles.editTextArea,
                  { color: theme.text, borderColor: theme.border, backgroundColor: theme.background },
                ]}
              />
              <Text style={[styles.commentCharCount, { color: theme.subtext, textAlign: 'right', marginTop: 4 }]}>
                {editDescription.length}/300
              </Text>

              {/* Tags */}
              <Text style={[styles.modalLabel, { color: theme.text, marginTop: 12 }]}>
                {t('promptDetail.editTagsLabel')}{' '}
                <Text style={[styles.optionalText, { color: theme.subtext }]}>
                  {t('promptDetail.optional')}
                </Text>
              </Text>

              <View style={styles.tagInputRow}>
                <TextInput
                  value={tagInput}
                  onChangeText={setTagInput}
                  onSubmitEditing={handleAddTag}
                  placeholder={t('promptDetail.editTagsPlaceholder')}
                  placeholderTextColor={theme.subtext}
                  maxLength={24}
                  returnKeyType="done"
                  style={[
                    styles.tagInputField,
                    { color: theme.text, borderColor: theme.border, backgroundColor: theme.background },
                  ]}
                />
                <SpringPress onPress={handleAddTag} disabled={!tagInput.trim()}>
                  <View
                    style={[
                      styles.tagAddBtn,
                      { backgroundColor: tagInput.trim() ? theme.primary : theme.primary + '50' },
                    ]}
                  >
                    <Ionicons name="add" size={18} color="#FFF" />
                  </View>
                </SpringPress>
              </View>

              {editTags.length > 0 && (
                <View style={[styles.tagWrapper, { marginTop: 10, marginBottom: 4 }]}>
                  {editTags.map(tag => (
                    <View
                      key={tag}
                      style={[
                        styles.editableTagBadge,
                        { backgroundColor: isDarkMode ? '#1C1C1E' : '#E5E5EA' },
                      ]}
                    >
                      <Text style={[styles.tagText, { color: theme.text }]}>#{tag}</Text>
                      <TouchableOpacity onPress={() => handleRemoveTag(tag)} style={{ marginLeft: 6 }}>
                        <Ionicons name="close-circle" size={14} color={theme.subtext} />
                      </TouchableOpacity>
                    </View>
                  ))}
                </View>
              )}
            </ScrollView>

            <View style={styles.modalActions}>
              <TouchableOpacity
                style={[styles.modalCancelBtn, { borderColor: theme.border }]}
                onPress={() => setEditModalVisible(false)}
                disabled={ownerActionLoading}
              >
                <Text style={{ color: theme.text }}>{t('common.cancel')}</Text>
              </TouchableOpacity>
              <SpringPress
                onPress={handleSaveEdit}
                disabled={ownerActionLoading || !editTitle.trim()}
                style={{ flex: 1 }}
              >
                <View
                  style={[
                    styles.modalSubmitBtn,
                    { backgroundColor: theme.primary, opacity: editTitle.trim() ? 1 : 0.5 },
                  ]}
                >
                  {ownerActionLoading ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <Text style={styles.modalSubmitText}>{t('common.save')}</Text>
                  )}
                </View>
              </SpringPress>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  // Top bar
  topBarContent: {
    position: 'absolute',
    top: 0, left: 0, right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 10,
    zIndex: 11,
  },
  topBarTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
    marginHorizontal: 8,
  },
  topBarRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },
  // Status badge (avec pulsing dot, identique au badge catégorie de ContextDetailScreen)
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6,
  },
  dotWrap: { width: 8, height: 8, alignItems: 'center', justifyContent: 'center' },
  dotCore: { width: 6, height: 6, borderRadius: 3 },
  badgeStatusText: { fontSize: 12, fontWeight: '700' },

  // Action bar : fait partie du scroll, même background que le screen (transparent)
  actionsInline: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    backgroundColor: 'transparent',
  },
  bottomBtn: {
    height: 48, borderRadius: 24, borderWidth: 1.5,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6,
    paddingHorizontal: 10,
  },
  bottomBtnText: { fontSize: 13, fontWeight: '700' },
  bottomBtnPrimary: {
    height: 48, borderRadius: 24,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6,
    paddingHorizontal: 10,
  },
  bottomBtnPrimaryText: { fontSize: 13, fontWeight: '700' },

  // Content
  title: { fontSize: 22, fontWeight: '800', marginBottom: 6 },
  description: { fontSize: 14, lineHeight: 20, marginBottom: 8 },
  dateText: { fontSize: 11, fontStyle: 'italic', marginBottom: 20 },

  // Author card
  authorCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 16,
  },
  authorRow: { flexDirection: 'row', alignItems: 'center' },
  authorAvatar: { width: 46, height: 46, borderRadius: 23 },
  authorAvatarFallback: {
    width: 46,
    height: 46,
    borderRadius: 23,
    justifyContent: 'center',
    alignItems: 'center',
  },
  authorAvatarLetter: { fontSize: 16, fontWeight: '800', color: '#FFF' },
  authorName: { fontSize: 14, fontWeight: '700', marginBottom: 5 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  authorBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  authorBadgeText: { fontSize: 11, fontWeight: '700' },
  levelText: { fontSize: 11 },
  authorStats: {
    flexDirection: 'row',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  authorStatBox: { flex: 1, alignItems: 'center' },
  authorStatValue: { fontSize: 15, fontWeight: '800' },
  authorStatLabel: { fontSize: 11, marginTop: 2 },

  // Metrics
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 10,
    marginBottom: 16,
  },
  metricItem: { flex: 1, alignItems: 'center', gap: 2 },
  metricDivider: { width: StyleSheet.hairlineWidth, height: 28 },
  metricValue: { fontSize: 13, fontWeight: '700' },
  metricLabel: { fontSize: 10 },

  // Tags
  tagWrapper: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 20 },
  tagBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  tagText: { fontSize: 11, fontWeight: '600' },

  // Content block
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  labelBar: { width: 3, height: 12, borderRadius: 2 },
  sectionTitle: { fontSize: 15, fontWeight: '700' },
  copyBadgeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  copyBadgeText: { color: '#FFF', fontSize: 11, fontWeight: '600' },
  contentBox: { borderRadius: 14, borderWidth: 1, padding: 16, marginBottom: 20 },
  contentText: { fontSize: 13, lineHeight: 20 },

  // Rating
  ratingContainer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 18,
    alignItems: 'center',
    marginBottom: 10,
  },
  ratingPromptText: { fontSize: 13, fontWeight: '600', marginBottom: 8 },
  starsRow: { flexDirection: 'row', gap: 2 },

  // Comments
  commentsSection: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 22,
    marginTop: 10,
  },
  commentInputWrapper: { borderRadius: 14, borderWidth: 1, padding: 12, marginBottom: 16 },
  commentTextInput: { fontSize: 13, minHeight: 46, textAlignVertical: 'top', paddingBottom: 6 },
  commentInputFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderTopWidth: 0.5,
    borderTopColor: 'rgba(0,0,0,0.06)',
    paddingTop: 8,
    marginTop: 4,
  },
  commentCharCount: { fontSize: 11 },
  sendCommentBtn: { width: 34, height: 34, borderRadius: 17, justifyContent: 'center', alignItems: 'center' },
  noCommentsText: { fontSize: 12, textAlign: 'center', fontStyle: 'italic', marginTop: 10 },
  commentsList: { marginTop: 6 },
  commentCard: { borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 12, gap: 6 },
  commentUserHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  commentAvatarPlaceholder: { width: 30, height: 30, borderRadius: 15, justifyContent: 'center', alignItems: 'center' },
  commentAvatarLetter: { fontSize: 12, fontWeight: '700' },
  commentUserName: { fontSize: 12, fontWeight: '700' },
  commentDate: { fontSize: 10, marginTop: 1 },
  commentBodyText: { fontSize: 13, lineHeight: 18, paddingLeft: 4 },

  // Modal
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    backgroundColor: 'rgba(0,0,0,0.42)',
  },
  modalCard: {
    width: '100%',
    maxWidth: '100%',
    alignSelf: 'center',
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 17, fontWeight: '700' },
  modalSubtitle: { fontSize: 13, marginTop: 2 },
  modalLabel: { fontSize: 13, fontWeight: '600', marginBottom: 8 },
  optionalText: { fontSize: 11, fontWeight: '400' },
  dropdown: {
    height: 44,
    borderRadius: 10,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
  },
  dropdownList: { marginTop: 6, borderRadius: 10, overflow: 'hidden', borderWidth: 1 },
  dropdownItem: {
    height: 42,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reportTextInput: {
    height: 88,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingTop: 10,
    fontSize: 13,
    borderWidth: 1,
    textAlignVertical: 'top',
  },
  editTextInput: {
    height: 44,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 14,
    borderWidth: 1,
  },
  editTextArea: {
    height: 80,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingTop: 10,
    fontSize: 13,
    borderWidth: 1,
    textAlignVertical: 'top',
  },
  tagInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tagInputField: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 13,
    borderWidth: 1,
  },
  tagAddBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  editableTagBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    maxWidth: '100%',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  modalCancelBtn: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalSubmitBtn: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    minWidth: 130,
  },
  modalSubmitText: { color: '#FFF', fontWeight: '700', fontSize: 14 },
});