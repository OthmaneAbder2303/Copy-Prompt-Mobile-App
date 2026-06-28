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

// ─── Animated section wrapper ────────────────────────────────────────────────
function FadeSlideIn({
  children,
  delay = 0,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  style?: any;
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(18)).current;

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

// ─── Pressable with spring scale ─────────────────────────────────────────────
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
      toValue: 0.95,
      useNativeDriver: true,
      speed: 50,
      bounciness: 4,
    }).start();
  };

  const pressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      useNativeDriver: true,
      speed: 30,
      bounciness: 8,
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
  const [isPublished, setIsPublished] = useState(promptData.is_published ?? true);
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [additionalDetails, setAdditionalDetails] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [checkingReport, setCheckingReport] = useState(false);

  // Scroll-driven top bar opacity
  const scrollY = useRef(new Animated.Value(0)).current;
  const topBarBg = scrollY.interpolate({
    inputRange: [0, 60],
    outputRange: [0, 1],
    extrapolate: 'clamp',
  });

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

  const reportReasonsList = [
    { label: t('promptDetail.reasons.inappropriate'), value: 'INAPPROPRIATE' },
    { label: t('promptDetail.reasons.spam'), value: 'SPAM' },
    { label: t('promptDetail.reasons.copyright'), value: 'COPYRIGHT' },
    { label: t('promptDetail.reasons.misleading'), value: 'MISLEADING' },
    { label: t('promptDetail.reasons.other'), value: 'OTHER' },
  ];

  const handleTogglePublish = async () => {
    const newStatus = !isPublished;
    Alert.alert(
      newStatus ? t('promptDetail.publishTitle') : t('promptDetail.unpublishTitle'),
      newStatus ? t('promptDetail.publishMessage') : t('promptDetail.unpublishMessage'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.confirm'),
          onPress: async () => {
            try {
              if (newStatus) {
                await ApiService.publishCommunityPrompt({ ...promptData, is_published: true });
              } else {
                await ApiService.unpublishPrompt(promptId);
              }
              setIsPublished(newStatus);
              Alert.alert(t('common.success'), t('promptDetail.publishSuccess', {
                status: newStatus ? t('promptDetail.published') : t('promptDetail.unpublished'),
              }));
            } catch (e) {
              Alert.alert(t('common.error'), t('promptDetail.actionFailed'));
            }
          },
        },
      ]
    );
  };

  const handleUpdate = async () => {
    try {
      await ApiService.updatePublishedPrompt(promptId, {
        title: promptData.title,
        description: promptData.description,
        tags: promptData.tags,
      });
      Alert.alert(t('common.success'), t('promptDetail.updated'));
    } catch (e) {
      Alert.alert(t('common.error'), t('promptDetail.updateFailed'));
    }
  };

  const showOwnerMenu = () => {
    Alert.alert(t('promptDetail.ownerMenuTitle'), t('promptDetail.ownerMenuMessage'), [
      { text: `✏️ ${t('promptDetail.updatePrompt')}`, onPress: handleUpdate },
      {
        text: isPublished
          ? `🚫 ${t('promptDetail.unpublishCommunity')}`
          : `🚀 ${t('promptDetail.publishCommunity')}`,
        style: isPublished ? 'destructive' : 'default',
        onPress: handleTogglePublish,
      },
      { text: t('common.cancel'), style: 'cancel' },
    ]);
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
      {/* ── Scroll-reactive top bar ── */}
      <Animated.View
        style={[
          styles.topBar,
          {
            paddingTop: insets.top,
            backgroundColor: theme.background,
            opacity: topBarBg,
            borderBottomColor: theme.border,
          },
        ]}
        pointerEvents="none"
      />
      <View style={[styles.topBarContent, { paddingTop: insets.top }]}>
        <SpringPress onPress={() => navigation.goBack()} style={styles.iconBtn}>
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </SpringPress>

        <Animated.Text
          style={[styles.topBarTitle, { color: theme.text, opacity: topBarBg }]}
          numberOfLines={1}
        >
          {promptData.title || t('promptDetail.title')}
        </Animated.Text>

        <View style={styles.topBarRight}>
          {isOwner && (
            <SpringPress onPress={showOwnerMenu} style={styles.iconBtn}>
              <Ionicons name="ellipsis-vertical" size={20} color={theme.text} />
            </SpringPress>
          )}
          <SpringPress onPress={handleReportPress} style={styles.iconBtn} disabled={checkingReport}>
            {checkingReport
              ? <ActivityIndicator size="small" color="#FF3B30" />
              : <Ionicons name="flag-outline" size={20} color="#FF3B30" />}
          </SpringPress>
        </View>
      </View>

      {/* ── Scrollable content ── */}
      <Animated.ScrollView
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true }
        )}
        scrollEventThrottle={16}
        contentContainerStyle={{
          paddingTop: insets.top + 52,
          paddingHorizontal: 20,
          paddingBottom: insets.bottom + 40,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Title block */}
        <FadeSlideIn delay={60}>
          <Text style={[styles.title, { color: theme.text }]}>
            {promptData.title || t('promptDetail.untitled')}
          </Text>
          {promptData.description ? (
            <Text style={[styles.description, { color: theme.subtext }]}>
              {promptData.description}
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
                  <View style={[styles.badge, { backgroundColor: theme.primary + '18' }]}>
                    <Text style={[styles.badgeText, { color: theme.primary }]}>
                      {promptData.author?.plan || 'FREE'}
                    </Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: '#FFB80018' }]}>
                    <Text style={[styles.badgeText, { color: '#FFB800' }]}>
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

        {/* Metrics row — compact single line */}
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
        {promptData.tags && promptData.tags.length > 0 && (
          <FadeSlideIn delay={270}>
            <View style={styles.tagWrapper}>
              {promptData.tags.map((tag: string, index: number) => (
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
            <Text style={[styles.sectionTitle, { color: theme.text }]}>
              {t('promptDetail.promptContent')}
            </Text>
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

            {/* Comment input */}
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

            {/* Comments list */}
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
    </View>
  );
}

const styles = StyleSheet.create({
  // Top bar
  topBar: {
    position: 'absolute',
    top: 0, left: 0, right: 0,
    height: 96,
    borderBottomWidth: StyleSheet.hairlineWidth,
    zIndex: 10,
  },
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
  topBarRight: { flexDirection: 'row', alignItems: 'center' },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
  },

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
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  badgeText: { fontSize: 11, fontWeight: '700' },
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
  metricItem: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  metricDivider: {
    width: StyleSheet.hairlineWidth,
    height: 28,
  },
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
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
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
  dropdownList: {
    marginTop: 6,
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1,
  },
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
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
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