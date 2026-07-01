import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Image,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import ApiService from '../services/ApiService';
import {
  CreatorProfile,
  CreatorPromptItem,
  CreatorContext,
  ExplorePrompt,
  Persona,
} from '../types';
import { useAuth } from '../hooks/useAuth';

type Tab = 'prompts' | 'contexts';

export default function UserProfileScreen({ navigation, route }: any) {
  const { user: currentUser } = useAuth();
  const { user: initialUser } = route.params;
  const isSelf = currentUser?.id === initialUser.id;

  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  // ── Follow state (piloté par DiscoverScreen en amont, optimiste ici) ──────
  const [isFollowing, setIsFollowing] = useState<boolean>(initialUser.is_following ?? false);
  const [followersCount, setFollowersCount] = useState<number>(initialUser.followers_count ?? 0);
  const [loadingFollow, setLoadingFollow] = useState(false);

  // ── Profil créateur complet ────────────────────────────────────────────────
  const [creator, setCreator] = useState<CreatorProfile | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(true);
  const [profileError, setProfileError] = useState(false);

  // ── Tabs Prompts / Contexts ────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<Tab>('prompts');

  const [prompts, setPrompts] = useState<CreatorPromptItem[]>([]);
  const [promptsPage, setPromptsPage] = useState(1);
  const [promptsLastPage, setPromptsLastPage] = useState(1);
  const [loadingMorePrompts, setLoadingMorePrompts] = useState(false);

  const [contexts, setContexts] = useState<CreatorContext[]>([]);
  const [contextsPage, setContextsPage] = useState(1);
  const [contextsLastPage, setContextsLastPage] = useState(1);
  const [loadingMoreContexts, setLoadingMoreContexts] = useState(false);

  // ── Chargement initial du profil complet ───────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    const loadProfile = async () => {
      setLoadingProfile(true);
      setProfileError(false);
      try {
        const data = await ApiService.getCreatorProfile(initialUser.id);
        if (cancelled) return;

        setCreator(data.creator);
        setPrompts(data.prompts);
        setContexts(data.contexts);
        setFollowersCount(data.creator.followers_count);
      } catch (err) {
        if (!cancelled) setProfileError(true);
      } finally {
        if (!cancelled) setLoadingProfile(false);
      }
    };

    loadProfile();
    return () => { cancelled = true; };
  }, [initialUser.id]);

  // ── Follow / Unfollow ───────────────────────────────────────────────────────
  const handleFollowToggle = async () => {
    if (loadingFollow) return;
    setLoadingFollow(true);

    const wasFollowing = isFollowing;
    setIsFollowing(!wasFollowing);
    setFollowersCount(prev => wasFollowing ? Math.max(0, prev - 1) : prev + 1);

    try {
      const res = wasFollowing
        ? await ApiService.unfollowCreator(initialUser.id)
        : await ApiService.followCreator(initialUser.id);

      setIsFollowing(res.is_following);
      setFollowersCount(res.followers_count);
    } catch (err) {
      setIsFollowing(wasFollowing);
      setFollowersCount(prev => wasFollowing ? prev + 1 : Math.max(0, prev - 1));
      Alert.alert(t('common.error'), t('common.error'));
    } finally {
      setLoadingFollow(false);
    }
  };

  // ── Pagination : Prompts ────────────────────────────────────────────────────
  const loadMorePrompts = useCallback(async () => {
    if (loadingMorePrompts || promptsPage >= promptsLastPage) return;
    setLoadingMorePrompts(true);
    try {
      const nextPage = promptsPage + 1;
      const res = await ApiService.getCreatorPrompts(initialUser.id, nextPage);
      setPrompts(prev => [...prev, ...res.data]);
      setPromptsPage(res.current_page);
      setPromptsLastPage(res.last_page);
    } catch (err) {
      // silencieux : on ne bloque pas l'UI pour un échec de pagination
    } finally {
      setLoadingMorePrompts(false);
    }
  }, [initialUser.id, promptsPage, promptsLastPage, loadingMorePrompts]);

  // ── Pagination : Contexts ───────────────────────────────────────────────────
  const loadMoreContexts = useCallback(async () => {
    if (loadingMoreContexts || contextsPage >= contextsLastPage) return;
    setLoadingMoreContexts(true);
    try {
      const nextPage = contextsPage + 1;
      const res = await ApiService.getCreatorContexts(initialUser.id, nextPage);
      setContexts(prev => [...prev, ...res.data]);
      setContextsPage(res.current_page);
      setContextsLastPage(res.last_page);
    } catch (err) {
      // silencieux
    } finally {
      setLoadingMoreContexts(false);
    }
  }, [initialUser.id, contextsPage, contextsLastPage, loadingMoreContexts]);

  const name = creator?.name || initialUser.name || initialUser.username || t('common.user');
  const username = creator?.username ?? initialUser.username;
  const avatarUrl = creator?.avatar_url ?? initialUser.avatar_url;
  const bio = creator?.bio ?? initialUser.bio;
  const plan = creator?.plan ?? initialUser.plan;
  const initials = name.substring(0, 2).toUpperCase();

  // ── Navigation vers PromptDetailScreen ──────────────────────────────────────
  // PromptDetailScreen attend un `ExplorePrompt` où `author` est un OBJET.
  // CreatorPromptItem n'a que `author: string | null`.
  // On reconstruit donc l'objet author à partir du `creator` déjà chargé
  // (tous les prompts de cet écran appartiennent à ce même créateur).
  const handlePromptPress = (item: CreatorPromptItem) => {
    const authorObject = creator
      ? {
          id: creator.id,
          name: creator.name,
          username: creator.username,
          avatar_url: creator.avatar_url,
          plan: creator.plan,
          total_prompts_created: creator.total_prompts_created,
          bio: creator.bio,
          exp: creator.exp,
          level: creator.level,
          badge: creator.badge,
          is_following: isFollowing,
          followers_count: followersCount,
        }
      : {
          id: initialUser.id,
          name: initialUser.name,
          username: initialUser.username,
          avatar_url: initialUser.avatar_url,
          plan: initialUser.plan || 'FREE',
          total_prompts_created: initialUser.total_prompts_created || 0,
          bio: initialUser.bio,
          exp: 0,
          level: 1,
          badge: 'Newbie',
          is_following: isFollowing,
          followers_count: followersCount,
        };

    const promptForDetail: ExplorePrompt = {
      id: item.id,
      title: item.title,
      description: item.description,
      content: item.content,
      category: item.category,
      tags: item.tags,
      language: item.language,
      score: item.score,
      is_public: item.is_public,
      is_published: item.is_published,
      author_id: item.author_id ?? authorObject.id,
      folder_id: item.folder_id,
      shared_prompt_id: item.shared_prompt_id,
      author: authorObject,
      copies_count: item.copies_count,
      likes_count: item.likes_count,
      comments_count: item.comments_count,
      views: item.views,
      average_rating: item.average_rating,
      created_at: item.created_at,
      updated_at: item.updated_at,
    };

    navigation.navigate('PromptDetail', { promptItem: promptForDetail });
  };

  // ── Navigation vers ContextDetailScreen ─────────────────────────────────────
  // ContextDetailScreen attend `route.params.context: Persona`.
  // CreatorContext est déjà quasi-compatible (il manque juste user_id, optionnel dans Persona).
  const handleContextPress = (item: CreatorContext) => {
    const contextForDetail: Persona = {
      id: item.id,
      user_id: creator?.id ?? initialUser.id,
      title: item.title,
      description: item.description,
      content: item.content,
      category: item.category,
      created_at: item.created_at,
    };

    navigation.navigate('ContextDetail', { context: contextForDetail });
  };

  // ── Rendu des items ─────────────────────────────────────────────────────────
  const renderPromptItem = ({ item }: { item: CreatorPromptItem }) => (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
      onPress={() => handlePromptPress(item)}
      activeOpacity={0.7}
    >
      <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={1}>{item.title}</Text>
      {!!item.description && (
        <Text style={[styles.cardDescription, { color: theme.subtext }]} numberOfLines={2}>
          {item.description}
        </Text>
      )}
      <View style={styles.cardMetaRow}>
        <View style={styles.cardMetaItem}>
          <Ionicons name="heart-outline" size={13} color={theme.subtext} />
          <Text style={[styles.cardMetaText, { color: theme.subtext }]}>{item.likes_count}</Text>
        </View>
        <View style={styles.cardMetaItem}>
          <Ionicons name="copy-outline" size={13} color={theme.subtext} />
          <Text style={[styles.cardMetaText, { color: theme.subtext }]}>{item.copies_count}</Text>
        </View>
        <View style={styles.cardMetaItem}>
          <Ionicons name="star-outline" size={13} color={theme.subtext} />
          <Text style={[styles.cardMetaText, { color: theme.subtext }]}>{item.average_rating.toFixed(1)}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderContextItem = ({ item }: { item: CreatorContext }) => (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
      onPress={() => handleContextPress(item)}
      activeOpacity={0.7}
    >
      <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={1}>{item.title}</Text>
      {!!item.description && (
        <Text style={[styles.cardDescription, { color: theme.subtext }]} numberOfLines={2}>
          {item.description}
        </Text>
      )}
      {!!item.category && (
        <View style={[styles.categoryPill, { backgroundColor: theme.primary + '15' }]}>
          <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '700' }}>{item.category}</Text>
        </View>
      )}
    </TouchableOpacity>
  );

  const currentData = activeTab === 'prompts' ? prompts : contexts;
  const currentLoadingMore = activeTab === 'prompts' ? loadingMorePrompts : loadingMoreContexts;

  // ── Header (profil + stats + tabs) ──────────────────────────────────────────
  const ListHeader = (
    <View>
      <View style={{ paddingHorizontal: 20, paddingTop: insets.top + 10, marginBottom: 20 }}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 8, alignSelf: 'flex-start' }}>
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>
      </View>

      <View style={{ alignItems: 'center', paddingHorizontal: 20 }}>
        {avatarUrl ? (
          <Image source={{ uri: avatarUrl }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatarFallback, { backgroundColor: theme.primary + '20' }]}>
            <Text style={[styles.avatarLetter, { color: theme.primary }]}>{initials}</Text>
          </View>
        )}

        <Text style={[styles.name, { color: theme.text }]}>{name}</Text>
        {!!username && (
          <Text style={[styles.username, { color: theme.subtext }]}>@{username}</Text>
        )}

        {!!plan && (
          <View style={[styles.badge, { backgroundColor: theme.primary + '15' }]}>
            <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13 }}>{plan}</Text>
          </View>
        )}

        {!!bio && (
          <Text style={[styles.bio, { color: theme.text }]}>{bio}</Text>
        )}

        {!isSelf && (
          <TouchableOpacity
            onPress={handleFollowToggle}
            disabled={loadingFollow}
            style={[
              styles.followButton,
              {
                backgroundColor: isFollowing ? 'transparent' : theme.primary,
                borderColor: isFollowing ? theme.border : theme.primary,
                borderWidth: 1,
              },
            ]}
          >
            {loadingFollow ? (
              <ActivityIndicator size="small" color={isFollowing ? theme.subtext : '#FFF'} />
            ) : (
              <Text style={[styles.followButtonText, { color: isFollowing ? theme.subtext : '#FFF' }]}>
                {isFollowing ? t('userProfile.following') : t('userProfile.follow')}
              </Text>
            )}
          </TouchableOpacity>
        )}

        {/* Stats */}
        {loadingProfile ? (
          <ActivityIndicator style={{ marginTop: 28 }} color={theme.primary} />
        ) : (
          <View style={[styles.statsContainer, { borderTopColor: theme.border }]}>
            <View style={styles.statBox}>
              <Text style={[styles.statValue, { color: theme.text }]}>
                {creator?.total_prompts_created ?? initialUser.total_prompts_created ?? 0}
              </Text>
              <Text style={[styles.statLabel, { color: theme.subtext }]}>{t('profile.stats.prompts')}</Text>
            </View>
            <View style={styles.statBox}>
              <Text style={[styles.statValue, { color: theme.text }]}>{followersCount}</Text>
              <Text style={[styles.statLabel, { color: theme.subtext }]}>{t('library.tabs.followers')}</Text>
            </View>
            {creator?.following_count !== undefined && (
              <View style={styles.statBox}>
                <Text style={[styles.statValue, { color: theme.text }]}>{creator.following_count}</Text>
                <Text style={[styles.statLabel, { color: theme.subtext }]}>{t('library.tabs.following')}</Text>
              </View>
            )}
            {creator?.exp !== undefined && (
              <View style={styles.statBox}>
                <Text style={[styles.statValue, { color: theme.text }]}>{creator.exp}</Text>
                <Text style={[styles.statLabel, { color: theme.subtext }]}>XP</Text>
              </View>
            )}
            {creator?.level !== undefined && (
              <View style={styles.statBox}>
                <Text style={[styles.statValue, { color: theme.text }]}>Lv.{creator.level}</Text>
                <Text style={[styles.statLabel, { color: theme.subtext }]}>
                  {t('profile.xpLevel', { level: '' }).trim()}
                </Text>
              </View>
            )}
          </View>
        )}
      </View>

      {/* Tab switcher */}
      <View style={[styles.tabRow, { borderColor: theme.border }]}>
        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'prompts' && { borderBottomColor: theme.primary, borderBottomWidth: 2 }]}
          onPress={() => setActiveTab('prompts')}
        >
          <Text style={{ color: activeTab === 'prompts' ? theme.primary : theme.subtext, fontWeight: '700' }}>
            {t('profile.tabs.prompts', { defaultValue: 'Prompts' })} ({prompts.length})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.tabButton, activeTab === 'contexts' && { borderBottomColor: theme.primary, borderBottomWidth: 2 }]}
          onPress={() => setActiveTab('contexts')}
        >
          <Text style={{ color: activeTab === 'contexts' ? theme.primary : theme.subtext, fontWeight: '700' }}>
            {t('profile.tabs.contexts', { defaultValue: 'Contexts' })} ({contexts.length})
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  if (profileError && !loadingProfile && !creator) {
    return (
      <View style={[styles.centeredContainer, { backgroundColor: theme.background }]}>
        <Text style={{ color: theme.subtext }}>{t('common.error')}</Text>
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ marginTop: 12 }}>
          <Text style={{ color: theme.primary, fontWeight: '700' }}>{t('common.back', { defaultValue: 'Back' })}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <FlatList
        data={currentData}
        keyExtractor={(item) => item.id}
        renderItem={activeTab === 'prompts' ? (renderPromptItem as any) : (renderContextItem as any)}
        ListHeaderComponent={ListHeader}
        contentContainerStyle={{ paddingBottom: 40, paddingHorizontal: 20 }}
        onEndReachedThreshold={0.4}
        onEndReached={activeTab === 'prompts' ? loadMorePrompts : loadMoreContexts}
        ListEmptyComponent={
          !loadingProfile ? (
            <Text style={[styles.emptyText, { color: theme.subtext }]}>
              {t('common.noResults', { defaultValue: 'No results' })}
            </Text>
          ) : null
        }
        ListFooterComponent={
          currentLoadingMore ? <ActivityIndicator style={{ marginVertical: 16 }} color={theme.primary} /> : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  centeredContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  avatar: { width: 100, height: 100, borderRadius: 50 },
  avatarFallback: { width: 100, height: 100, borderRadius: 50, justifyContent: 'center', alignItems: 'center' },
  avatarLetter: { fontSize: 36, fontWeight: '800' },
  name: { fontSize: 22, fontWeight: '800', marginTop: 16 },
  username: { fontSize: 14, marginTop: 4 },
  badge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20, marginTop: 10 },
  bio: { textAlign: 'center', marginTop: 16, fontSize: 15, paddingHorizontal: 32, lineHeight: 22 },
  followButton: {
    marginTop: 20,
    paddingHorizontal: 36,
    paddingVertical: 10,
    borderRadius: 24,
    minWidth: 140,
    alignItems: 'center',
    justifyContent: 'center',
    height: 42,
  },
  followButtonText: { fontSize: 15, fontWeight: '700' },
  statsContainer: {
    flexDirection: 'row',
    marginTop: 28,
    paddingTop: 24,
    borderTopWidth: 1,
    width: '100%',
    justifyContent: 'space-evenly',
    flexWrap: 'wrap',
  },
  statBox: { alignItems: 'center', gap: 4, minWidth: 60 },
  statValue: { fontSize: 18, fontWeight: '800' },
  statLabel: { fontSize: 12 },
  tabRow: {
    flexDirection: 'row',
    marginTop: 28,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tabButton: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
  },
  card: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginTop: 12,
  },
  cardTitle: { fontSize: 15, fontWeight: '700' },
  cardDescription: { fontSize: 13, marginTop: 4, lineHeight: 18 },
  cardMetaRow: { flexDirection: 'row', gap: 14, marginTop: 10 },
  cardMetaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cardMetaText: { fontSize: 12 },
  categoryPill: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 12, marginTop: 8 },
  emptyText: { textAlign: 'center', marginTop: 24, fontSize: 14 },
});