import React, { useState } from 'react';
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

export default function PromptDetailScreen({ route, navigation }: { route: any; navigation: any }) {
  // L'écran Discover navigue avec { promptItem: item }, où item est un ExplorePrompt
  // tel que renvoyé par /prompts/explore.
  const promptData: ExplorePrompt = route.params.promptItem;
  const promptId = promptData.id;

  const { theme, isDarkMode } = useTheme();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { t, i18n } = useTranslation();

  // --- LOGIQUE PROPRIÉTAIRE ---
  const isOwner = user?.id === promptData.author?.id;

  // App States
  const [commentText, setCommentText] = useState('');
  const [comments, setComments] = useState<any[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);
  const [userRating, setUserRating] = useState<number>(0);
  const [isPublished, setIsPublished] = useState(promptData.is_published ?? true);

  // Report Modal States
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [additionalDetails, setAdditionalDetails] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);

  // Loading state for report check
  const [checkingReport, setCheckingReport] = useState(false);

  // Dropdown list options
  const reportReasonsList = [
    { label: t('promptDetail.reasons.inappropriate'), value: 'INAPPROPRIATE' },
    { label: t('promptDetail.reasons.spam'), value: 'SPAM' },
    { label: t('promptDetail.reasons.copyright'), value: 'COPYRIGHT' },
    { label: t('promptDetail.reasons.misleading'), value: 'MISLEADING' },
    { label: t('promptDetail.reasons.other'), value: 'OTHER' },
  ];

  // --- LOGIQUE PUBLICATION ---
  const handleTogglePublish = async () => {
    const newStatus = !isPublished;
    Alert.alert(
      newStatus ? t('promptDetail.publishTitle') : t('promptDetail.unpublishTitle'),
      newStatus ? t('promptDetail.publishMessage') : t('promptDetail.unpublishMessage'),
      [
        { text: t('common.cancel'), style: "cancel" },
        { text: t('common.confirm'), onPress: async () => {
          try {
            if (newStatus) {
              await ApiService.publishCommunityPrompt({ ...promptData, is_published: true });
            } else {
              await ApiService.unpublishPrompt(promptId);
            }
            setIsPublished(newStatus);
            Alert.alert(t('common.success'), t('promptDetail.publishSuccess', { status: newStatus ? t('promptDetail.published') : t('promptDetail.unpublished') }));
          } catch (e) { Alert.alert(t('common.error'), t('promptDetail.actionFailed')); }
        }}
      ]
    );
  };

  const handleUpdate = async () => {
    try {
      await ApiService.updatePublishedPrompt(promptId, {
        title: promptData.title,
        description: promptData.description,
        tags: promptData.tags
      });
      Alert.alert(t('common.success'), t('promptDetail.updated'));
    } catch (e) { Alert.alert(t('common.error'), t('promptDetail.updateFailed')); }
  };

  const showOwnerMenu = () => {
    Alert.alert(t('promptDetail.ownerMenuTitle'), t('promptDetail.ownerMenuMessage'), [
      { text: `✏️ ${t('promptDetail.updatePrompt')}`, onPress: handleUpdate },
      { 
        text: isPublished ? `🚫 ${t('promptDetail.unpublishCommunity')}` : `🚀 ${t('promptDetail.publishCommunity')}`, 
        style: isPublished ? "destructive" : "default",
        onPress: handleTogglePublish 
      },
      { text: t('common.cancel'), style: "cancel" }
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
      
      // Dynamically prepends the newly created comment object to the feed array
      setComments((prev) => [newComment, ...prev]);
      setCommentText('');
      
      Alert.alert(t('common.success'), t('promptDetail.commentPublished'));
    } catch (err) {
      console.error('Error adding comment:', err);
      Alert.alert(t('common.error'), t('promptDetail.commentError'));
    } finally {
      setSubmittingComment(false);
    }
  };

  const formatDate = (dateString: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString(i18n.language === 'fr' ? 'fr-FR' : 'en-US', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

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
      await ApiService.reportPrompt(
        promptId,
        selectedReason as ReportReason,
        additionalDetails.trim() || null
      );

      Alert.alert(t('promptDetail.reportSubmitted'), t('promptDetail.reportThanks'));
      setReportModalVisible(false);
      setSelectedReason('');
      setAdditionalDetails('');
      setDropdownOpen(false);
    } catch (err) {
      console.error(err);
      Alert.alert(t('common.error'), t('promptDetail.reportError'));
    }
  };

  // Function to verify if user already reported this prompt before opening modal
  const handleReportPress = async () => {
    if (checkingReport) return;
    try {
      setCheckingReport(true);
      // This endpoint returns 204 if not reported, 422 if already reported
      await ApiService.checkPromptReportStatus(promptId);
      // If no error, allow reporting
      setReportModalVisible(true);
    } catch (err: any) {
      // If backend returns 422 -> already reported
      if (err?.response?.status === 422) {
        Alert.alert(t('common.notice'), t('promptDetail.alreadyReported'));
      } else {
        // Fallback: open modal to allow report
        setReportModalVisible(true);
      }
    } finally {
      setCheckingReport(false);
    }
  };

  return (
    <View className="flex-1" style={{ backgroundColor: theme.background, paddingTop: insets.top }}>
      {/* Navigation Top Bar */}
      <View className="flex-row items-center justify-between px-3 mb-3">
        <TouchableOpacity onPress={() => navigation.goBack()} className="p-2">
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>
        <Text className="text-base font-bold" style={{ color: theme.text }} numberOfLines={1}>{t('promptDetail.title')}</Text>
        <View className="flex-row items-center">
          {isOwner && (
            <TouchableOpacity onPress={showOwnerMenu} className="p-2 mr-1">
              <Ionicons name="ellipsis-vertical" size={22} color={theme.text} />
            </TouchableOpacity>
          )}
          <TouchableOpacity onPress={handleReportPress} className="p-2" disabled={checkingReport}>
            {checkingReport ? <ActivityIndicator size="small" color="#FF3B30" /> : <Ionicons name="flag-outline" size={22} color="#FF3B30" />}
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 30 }} showsVerticalScrollIndicator={false}>
        
        {/* Title & Description */}
        <Text style={[styles.title, { color: theme.text }]}>{promptData.title || t('promptDetail.untitled')}</Text>
        {promptData.description ? (
          <Text style={[styles.description, { color: theme.subtext }]}>{promptData.description}</Text>
        ) : null}

        {/* Publication Date */}
        <Text style={[styles.dateText, { color: theme.subtext }]}>
          {t('promptDetail.publishedOn', { date: formatDate(promptData.created_at) })}
        </Text>

        {/* --- CREATOR / AUTHOR SECTION --- */}
        <View className="rounded-xl p-4 mb-4" style={{ backgroundColor: theme.card, borderColor: theme.border }}>
          <View className="flex-row items-center">
            {promptData.author?.avatar_url ? (
              <Image source={{ uri: promptData.author.avatar_url }} style={{ width: 44, height: 44, borderRadius: 22 }} />
            ) : (
              <View className="w-11 h-11 rounded-full justify-center items-center" style={{ backgroundColor: theme.primary }}>
                <Text className="text-base font-bold text-white">{(promptData.author?.name || 'A').charAt(0).toUpperCase()}</Text>
              </View>
            )}
            <View className="flex-1 ml-3">
              <Text className="font-bold" style={{ color: theme.text }}>{promptData.author?.name || 'Anonymous'}</Text>
              <View className="flex-row items-center mt-1">
                <View className="px-2 py-1 rounded mr-2" style={{ backgroundColor: theme.primary + '15' }}>
                  <Text className="text-xs font-bold" style={{ color: theme.primary }}>{promptData.author?.plan || 'FREE'}</Text>
                </View>
                <View className="px-2 py-1 rounded mr-2" style={{ backgroundColor: '#FFB80015' }}>
                  <Text className="text-xs font-bold" style={{ color: '#FFB800' }}>{promptData.author?.badge || 'Newbie'}</Text>
                </View>
                <Text className="text-xs" style={{ color: theme.subtext }}>{t('promptDetail.level', { level: promptData.author?.level || 1 })}</Text>
              </View>
            </View>
          </View>
          
          <View className="flex-row mt-4 pt-3" style={{ borderTopWidth: 1, borderTopColor: theme.border }}>
            <View className="flex-1 items-center">
              <Text className="font-bold" style={{ color: theme.text }}>{promptData.author?.total_prompts_created || 0}</Text>
              <Text className="text-xs" style={{ color: theme.subtext }}>{t('promptDetail.promptsCreated')}</Text>
            </View>
            <View className="flex-1 items-center">
              <Text className="font-bold" style={{ color: theme.text }}>{promptData.author?.exp || 0}</Text>
              <Text className="text-xs" style={{ color: theme.subtext }}>{t('promptDetail.xpPoints')}</Text>
            </View>
          </View>
        </View>

        {/* --- PROMPT METRICS GRID --- */}
        <View className="flex-row flex-wrap justify-between mb-4">
          <View className="w-1/2 p-3 rounded-lg" style={{ backgroundColor: theme.card, borderColor: theme.border }}>
            <View className="flex-row items-center">
              <Ionicons name="eye-outline" size={18} color={theme.subtext} />
              <View className="ml-2">
                <Text className="font-bold" style={{ color: theme.text }}>{promptData.views || 0}</Text>
                <Text className="text-xs" style={{ color: theme.subtext }}>{t('promptDetail.views')}</Text>
              </View>
            </View>
          </View>
          <View className="w-1/2 p-3 rounded-lg" style={{ backgroundColor: theme.card, borderColor: theme.border }}>
            <View className="flex-row items-center">
              <Ionicons name="copy-outline" size={18} color={theme.subtext} />
              <View className="ml-2">
                <Text className="font-bold" style={{ color: theme.text }}>{promptData.copies_count || 0}</Text>
                <Text className="text-xs" style={{ color: theme.subtext }}>{t('promptDetail.copies')}</Text>
              </View>
            </View>
          </View>
          <View className="w-1/2 p-3 rounded-lg mt-3" style={{ backgroundColor: theme.card, borderColor: theme.border }}>
            <View className="flex-row items-center">
              <Ionicons name="heart-outline" size={18} color={theme.subtext} />
              <View className="ml-2">
                <Text className="font-bold" style={{ color: theme.text }}>{promptData.likes_count || 0}</Text>
                <Text className="text-xs" style={{ color: theme.subtext }}>{t('promptDetail.likes')}</Text>
              </View>
            </View>
          </View>
          <View className="w-1/2 p-3 rounded-lg mt-3" style={{ backgroundColor: theme.card, borderColor: theme.border }}>
            <View className="flex-row items-center">
              <Ionicons name="chatbubble-outline" size={18} color={theme.subtext} />
              <View className="ml-2">
                <Text className="font-bold" style={{ color: theme.text }}>{promptData.comments_count || 0}</Text>
                <Text className="text-xs" style={{ color: theme.subtext }}>{t('promptDetail.comments')}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Tags Row */}
        {promptData.tags && promptData.tags.length > 0 && (
          <View style={styles.tagWrapper}>
            {promptData.tags.map((tag: string, index: number) => (
              <View key={index} style={[styles.tagBadge, { backgroundColor: isDarkMode ? '#1C1C1E' : '#E5E5EA' }]}>
                <Text style={[styles.tagText, { color: theme.text }]}>#{tag}</Text>
              </View>
            ))}
          </View>
        )}

        {/* --- MAIN TEXT CONTENT --- */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('promptDetail.promptContent')}</Text>
          <TouchableOpacity onPress={handleCopyContent} style={[styles.copyBadgeButton, { backgroundColor: theme.primary }]}>
            <Ionicons name="copy" size={14} color="#FFF" style={{ marginRight: 4 }} />
            <Text style={styles.copyBadgeText}>{t('common.copy')}</Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.contentBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <Text style={[styles.contentText, { color: theme.text }]}>{promptData.content}</Text>
        </View>

        {/* --- RATING CONTAINER --- */}
        <View style={[styles.ratingContainer, { borderColor: theme.border }]}>
          <Text style={[styles.ratingPromptText, { color: theme.text }]}>
            {t('promptDetail.averageRating', { rating: promptData.average_rating?.toFixed?.(1) ?? '0.0' })}
          </Text>
          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <TouchableOpacity key={star} onPress={() => handleRate(star)} style={{ padding: 6 }}>
                <Ionicons
                  name={star <= userRating ? "star" : "star-outline"}
                  size={28}
                  color="#FFB800"
                />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* --- COMMENTS SECTION --- */}
        <View style={[styles.commentsSection, { borderTopColor: theme.border }]}>
          <Text style={[styles.sectionTitle, { color: theme.text, marginBottom: 12 }]}>
            {t('promptDetail.comments')} ({comments.length})
          </Text>

          {/* Comment Input Box */}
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
              <TouchableOpacity 
                onPress={handleAddComment}
                disabled={submittingComment || !commentText.trim()}
                style={[
                  styles.sendCommentBtn, 
                  { backgroundColor: commentText.trim() ? theme.primary : theme.primary + '50' }
                ]}
              >
                {submittingComment ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <Ionicons name="send" size={14} color="#FFF" />
                )}
              </TouchableOpacity>
            </View>
          </View>

          {/* Comments Feed List */}
          {loadingComments ? (
            <ActivityIndicator size="small" color={theme.primary} style={{ marginTop: 20 }} />
          ) : comments.length === 0 ? (
            <Text style={[styles.noCommentsText, { color: theme.subtext }]}>
              {t('promptDetail.noComments')}
            </Text>
          ) : (
            <View style={styles.commentsList}>
              {comments.map((item, idx) => (
                <View key={item.id || idx} style={[styles.commentCard, { borderBottomColor: theme.border }]}>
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
                </View>
              ))}
            </View>
          )}
        </View>

      </ScrollView>

      {/* --- REPORT DIALOG MODAL --- */}
      <Modal animationType="slide" transparent visible={reportModalVisible} onRequestClose={() => setReportModalVisible(false)}>
        <View className="flex-1 justify-center px-5" style={{ backgroundColor: 'rgba(0,0,0,0.4)' }}>
          <View className="rounded-xl p-5" style={{ backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border }}>
            <View className="flex-row justify-between items-start mb-3">
              <View>
                <Text className="text-lg font-bold" style={{ color: theme.text }}>{t('promptDetail.reportPrompt')}</Text>
                <Text className="text-sm" style={{ color: theme.subtext }}>{t('promptDetail.additionalDetails')}</Text>
              </View>
              <TouchableOpacity onPress={() => setReportModalVisible(false)} className="p-2">
                <Ionicons name="close" size={20} color={theme.text} />
              </TouchableOpacity>
            </View>

            <Text className="font-semibold mb-2" style={{ color: theme.text }}>{t('promptDetail.reason')} <Text style={{ color: '#FF3B30' }}>*</Text></Text>

            <View style={{ zIndex: 10 }}>
              <TouchableOpacity activeOpacity={1} onPress={() => setDropdownOpen(!dropdownOpen)} className="h-11 rounded-md px-3 flex-row items-center justify-between" style={{ backgroundColor: theme.background, borderWidth: 1, borderColor: theme.border }}>
                <Text style={{ color: selectedReason ? theme.text : theme.subtext, fontSize: 14 }}>{selectedReason ? reportReasonsList.find(r => r.value === selectedReason)?.label : t('promptDetail.selectReason')}</Text>
                <Ionicons name={dropdownOpen ? 'chevron-up' : 'chevron-down'} size={18} color={theme.subtext} />
              </TouchableOpacity>

              {dropdownOpen && (
                <View className="mt-2 rounded-md overflow-hidden" style={{ backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border }}>
                  {reportReasonsList.map((item) => (
                    <TouchableOpacity key={item.value} className="h-10 px-3 flex-row items-center justify-between" style={selectedReason === item.value ? { backgroundColor: theme.primary + '15' } : undefined} onPress={() => { setSelectedReason(item.value); setDropdownOpen(false); }}>
                      <Text style={[{ color: theme.text }, selectedReason === item.value ? { fontWeight: '600', color: theme.primary } : {}]}>{item.label}</Text>
                      {selectedReason === item.value && <Ionicons name="checkmark" size={16} color={theme.primary} />}
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>

            <Text className="font-semibold mt-4 mb-2" style={{ color: theme.text }}>{t('promptDetail.additionalDetails')} <Text className="text-xs" style={{ color: theme.subtext }}>{t('promptDetail.optional')}</Text></Text>

            <TextInput placeholder={t('promptDetail.detailsPlaceholder')} placeholderTextColor={theme.subtext} multiline numberOfLines={4} maxLength={500} className="h-20 rounded-md px-3" style={{ color: theme.text, borderWidth: 1, borderColor: theme.border, backgroundColor: theme.background, paddingTop: 10 }} value={additionalDetails} onChangeText={setAdditionalDetails} />

            <Text className="text-sm text-right mt-2" style={{ color: theme.subtext }}>{additionalDetails.length}/500</Text>

            <View className="flex-row mt-4 space-x-3">
              <TouchableOpacity className="flex-1 h-11 rounded-full border justify-center items-center" style={{ borderColor: theme.border }} onPress={() => setReportModalVisible(false)}>
                <Text style={{ color: theme.text }}>{t('common.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity className="flex-1 h-11 rounded-full justify-center items-center" style={{ backgroundColor: selectedReason ? '#F4A261' : '#F4A26160' }} disabled={!selectedReason} onPress={handleSubmitReport}>
                <Text className="text-white font-semibold">{t('promptDetail.submitReport')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 12, height: 48, marginBottom: 10 },
  iconButton: { padding: 8 },
  headerTitle: { fontSize: 16, fontWeight: '700', flex: 1, textAlign: 'center' },
  title: { fontSize: 22, fontWeight: '800', marginBottom: 6 },
  description: { fontSize: 14, lineHeight: 20, marginBottom: 8 },
  dateText: { fontSize: 11, fontStyle: 'italic', marginBottom: 16 },
  
  // Author Card
  authorCard: { borderRadius: 14, borderWidth: 1, padding: 14, marginBottom: 16 },
  authorMainRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  authorAvatar: { width: 44, height: 44, borderRadius: 22 },
  authorAvatarPlaceholder: { width: 44, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  avatarLetter: { color: '#FFF', fontSize: 18, fontWeight: '700' },
  authorName: { fontSize: 15, fontWeight: '700' },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  badgeContainer: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  badgeText: { fontSize: 10, fontWeight: '700' },
  authorLevelText: { fontSize: 11, marginLeft: 2 },
  authorMetricsGrid: { flexDirection: 'row', borderTopWidth: 1, marginTop: 12, paddingTop: 12 },
  authorMetricItem: { flex: 1, alignItems: 'center' },
  authorMetricValue: { fontSize: 14, fontWeight: '700' },
  authorMetricLabel: { fontSize: 10, marginTop: 2 },

  // Prompt Grid Stats
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  statsCard: { flex: 1, minWidth: '45%', borderRadius: 10, borderWidth: 1, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 8 },
  statsValue: { fontSize: 13, fontWeight: '700' },
  statsLabel: { fontSize: 11, flex: 1, textAlign: 'right' },

  // Tags
  tagWrapper: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 20 },
  tagBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 6 },
  tagText: { fontSize: 11, fontWeight: '600' },

  // Content Box
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '700' },
  copyBadgeButton: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 },
  copyBadgeText: { color: '#FFF', fontSize: 11, fontWeight: '600' },
  contentBox: { borderRadius: 12, borderWidth: 1, padding: 14, marginBottom: 20 },
  contentText: { fontSize: 13, lineHeight: 19 },

  // Rating Stars
  ratingContainer: { borderTopWidth: 1, paddingTop: 16, alignItems: 'center', marginBottom: 10 },
  ratingPromptText: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  starsRow: { flexDirection: 'row', gap: 4 },

  // Comments Styles
  commentsSection: { borderTopWidth: 1, paddingTop: 20, marginTop: 10 },
  commentInputWrapper: { borderRadius: 12, borderWidth: 1, padding: 10, marginBottom: 16 },
  commentTextInput: { fontSize: 13, minHeight: 46, textAlignVertical: 'top', paddingBottom: 6 },
  commentInputFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderTopWidth: 0.5, borderTopColor: 'rgba(0,0,0,0.05)', paddingTop: 8 },
  commentCharCount: { fontSize: 11 },
  sendCommentBtn: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  noCommentsText: { fontSize: 12, textAlign: 'center', fontStyle: 'italic', marginTop: 10, paddingHorizontal: 20 },
  commentsList: { marginTop: 8 },
  commentCard: { borderBottomWidth: 1, paddingVertical: 12, gap: 6 },
  commentUserHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  commentAvatarPlaceholder: { width: 30, height: 30, borderRadius: 15, justifyContent: 'center', alignItems: 'center' },
  commentAvatarLetter: { fontSize: 12, fontWeight: '700' },
  commentUserName: { fontSize: 12, fontWeight: '700' },
  commentDate: { fontSize: 10, marginTop: 1 },
  commentBodyText: { fontSize: 13, lineHeight: 18, paddingLeft: 4 },

  // Report Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', paddingHorizontal: 20 },
  modalContent: { borderRadius: 16, borderWidth: 1, padding: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  modalMainTitle: { fontSize: 20, fontWeight: '700' },
  modalSub: { fontSize: 13, marginTop: 2 },
  closeModalCross: { padding: 4 },
  fieldLabel: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  optionalText: { fontSize: 11, fontWeight: '400' },
  dropdownTrigger: { height: 44, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  dropdownMenu: { position: 'absolute', top: 46, left: 0, right: 0, borderWidth: 1, borderRadius: 8, overflow: 'hidden', elevation: 3, shadowOpacity: 0.1, shadowRadius: 4 },
  dropdownItem: { height: 40, paddingHorizontal: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 0.5, borderBottomColor: 'rgba(0,0,0,0.05)' },
  dropdownItemText: { fontSize: 13 },
  modalTextInput: { height: 80, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingTop: 10, fontSize: 13, textAlignVertical: 'top' },
  charCounter: { fontSize: 11, textAlign: 'right', marginTop: 4, marginBottom: 16 },
  modalActionsRow: { flexDirection: 'row', gap: 12 },
  modalCancelBtn: { flex: 1, height: 44, borderWidth: 1, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  modalCancelText: { fontSize: 14, fontWeight: '600' },
  modalSubmitBtn: { flex: 1, height: 44, borderRadius: 22, justifyContent: 'center', alignItems: 'center' },
  modalSubmitText: { color: '#FFF', fontSize: 14, fontWeight: '600' },
});