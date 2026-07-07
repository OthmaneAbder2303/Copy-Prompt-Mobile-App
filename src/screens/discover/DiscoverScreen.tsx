import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Platform,
  Alert,
  Share,
  ActivityIndicator,
  Image,
  Animated,
  Easing,
} from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import ApiService from '../../services/ApiService';
import { ExplorePrompt, ExplorePromptAuthor, Persona } from '../../types';
import { useTranslation } from 'react-i18next';
import FilterBottomSheet, { DiscoverFilters, FilterTab } from './FilterBottomSheet';

const PER_PAGE = 100;
const RAIL_SIZE = 10;

type ViewMode = 'home' | 'results';

const DEFAULT_FILTERS: DiscoverFilters = {
  tab: 'PROMPTS',
  tags: [],
  sort: 'NEW',
  category: 'ALL',
};

const HORIZONTAL_CARD_WIDTH = 260;

// ─── Fade + slide-up reveal (identique aux autres screens) ──────────────────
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

// ─── Pressable with spring scale (identique aux autres screens) ─────────────
function SpringPress({
  children,
  onPress,
  style,
  disabled = false,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  style?: any;
  disabled?: boolean;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const pressIn = () => {
    Animated.spring(scale, { toValue: 0.95, useNativeDriver: true, speed: 40, bounciness: 4 }).start();
  };
  const pressOut = () => {
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 10 }).start();
  };

  return (
    <TouchableOpacity
      activeOpacity={1}
      onPress={onPress}
      onPressIn={pressIn}
      onPressOut={pressOut}
      disabled={disabled}
    >
      <Animated.View style={[{ transform: [{ scale }] }, style]}>{children}</Animated.View>
    </TouchableOpacity>
  );
}

export default function DiscoverScreen({ navigation }: { navigation: any }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();

  const [prompts, setPrompts] = useState<ExplorePrompt[]>([]);
  const [contexts, setContexts] = useState<Persona[]>([]);
  const [total, setTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const [viewMode, setViewMode] = useState<ViewMode>('home');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [filters, setFilters] = useState<DiscoverFilters>(DEFAULT_FILTERS);
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);

  // Tracks which user IDs the current user is following, loaded once on mount.
  const [followingIds, setFollowingIds] = useState<Set<number>>(new Set());

  // ── DATA FETCHING ──────────────────────────────────────────────────────────

  const fetchCommunityData = async (isRefreshing = false) => {
    if (isRefreshing) setRefreshing(true);
    else setLoading(true);

    try {
      const [promptsRes, followingRes] = await Promise.allSettled([
        ApiService.getCommunityPrompts({ page: 1, per_page: PER_PAGE }),
        ApiService.getFollowing(),
      ]);

      if (promptsRes.status === 'fulfilled') {
        setPrompts(Array.isArray(promptsRes.value?.prompts) ? promptsRes.value.prompts : []);
        setTotal(typeof promptsRes.value?.total === 'number' ? promptsRes.value.total : 0);
      } else {
        setPrompts([]);
      }

      if (followingRes.status === 'fulfilled') {
        // The API may return objects with an `id` field; normalise to a Set of numbers.
        const ids = (followingRes.value ?? []).map((u: any) => Number(u.id ?? u));
        setFollowingIds(new Set(ids));
      }

      setContexts([]);
    } catch (error) {
      console.error('Erreur chargement discover:', error);
      setPrompts([]);
      setContexts([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchCommunityData(); }, []);

  // ── DERIVED DATA ──────────────────────────────────────────────────────────

  const topPrompts = useMemo(() =>
    [...prompts]
      .sort((a, b) => (b.copies_count + b.likes_count + b.views) - (a.copies_count + a.likes_count + a.views))
      .slice(0, RAIL_SIZE),
    [prompts]);

  const topUsers = useMemo(() => {
    const byAuthor = new Map<number, ExplorePromptAuthor & { promptCount: number }>();
    for (const p of prompts) {
      if (!p.author) continue;
      const existing = byAuthor.get(p.author.id);
      if (existing) existing.promptCount += 1;
      else byAuthor.set(p.author.id, { ...p.author, promptCount: 1 });
    }
    return Array.from(byAuthor.values())
      .sort((a, b) => (b.exp + b.total_prompts_created) - (a.exp + a.total_prompts_created))
      .slice(0, RAIL_SIZE);
  }, [prompts]);

  const topContexts = useMemo(() =>
    [...contexts]
      .sort((a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime())
      .slice(0, RAIL_SIZE),
    [contexts]);

  // ── FILTERED LISTS (results mode) ─────────────────────────────────────────

  const filteredPrompts = useMemo(() => {
    let list = [...prompts];
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(p =>
        p.title?.toLowerCase().includes(q) ||
        p.description?.toLowerCase().includes(q) ||
        p.author?.name?.toLowerCase().includes(q));
    }
    // ── Filtre catégorie (ignoré si 'ALL' ou absent) ──────────────────────
    // C'était le premier bug : filters.category n'était jamais consulté ici,
    // donc le sélecteur de catégorie du bottom sheet n'avait aucun effet.
    if (filters.category && filters.category !== 'ALL') {
      list = list.filter(p => p.category === filters.category);
    }
    if (filters.tags.length > 0) {
      list = list.filter(p =>
        filters.tags.every(tag => p.tags?.some(pt => pt.toLowerCase() === tag.toLowerCase())));
    }
    // ── Tri : les 4 options doivent être gérées explicitement. Avant, seul
    // 'NEW' était testé et TOUT le reste (MOST_COPIED, MOST_LIKED, TOP_RATED)
    // retombait sur le même tri par copies_count — donc MOST_LIKED/TOP_RATED
    // semblaient ne "rien faire" puisqu'ils donnaient le même résultat que
    // MOST_COPIED.
    switch (filters.sort) {
      case 'NEW':
        list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
        break;
      case 'MOST_COPIED':
        list.sort((a, b) => (b.copies_count || 0) - (a.copies_count || 0));
        break;
      case 'MOST_LIKED':
        list.sort((a, b) => (b.likes_count || 0) - (a.likes_count || 0));
        break;
      case 'TOP_RATED':
        list.sort((a, b) => (b.average_rating || 0) - (a.average_rating || 0));
        break;
    }
    return list;
  }, [prompts, searchQuery, filters]);

  const filteredContexts = useMemo(() => {
    let list = [...contexts];
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(c =>
        c.title?.toLowerCase().includes(q) ||
        c.description?.toLowerCase().includes(q) ||
        c.category?.toLowerCase().includes(q));
    }
    switch (filters.sort) {
      case 'MOST_COPIED':
        // Les contexts n'ont pas de copies_count dans leur schéma : on
        // retombe sur un tri alphabétique plutôt que de filtrer sur un champ
        // inexistant.
        list.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case 'NEW':
      default:
        list.sort((a, b) => new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime());
        break;
    }
    return list;
  }, [contexts, searchQuery, filters]);

  const filteredUsers = useMemo(() => {
    let list = topUsers;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(u => u.name?.toLowerCase().includes(q));
    }
    return list;
  }, [topUsers, searchQuery]);

  const isContributorsMode = viewMode === 'results' && filters.tab === 'CONTRIBUTORS';
  const isContentMode = viewMode === 'results' && filters.tab === 'CONTENT';

  const activeResultsList = isContributorsMode
    ? filteredUsers
    : isContentMode
      ? filteredContexts
      : filteredPrompts;

  const resultsCount = activeResultsList.length;

  // ── ACTIONS ──────────────────────────────────────────────────────────────

  const handleCopyPrompt = async (item: ExplorePrompt) => {
    await Clipboard.setStringAsync(item.content || item.description || '');
    try {
      await ApiService.copyCommunityPrompt(item.id.toString());
      setPrompts(prev => prev.map(p => p.id === item.id ? { ...p, copies_count: (p.copies_count || 0) + 1 } : p));
      Alert.alert(t('common.success'), t('discover.copySuccessClipboard'));
    } catch {
      Alert.alert(t('common.success'), t('discover.copySuccess'));
    }
  };

  const handleSavePrompt = async (item: ExplorePrompt) => {
    try {
      await ApiService.savePromptToLibrary(item.id.toString(), null);
      Alert.alert(t('discover.savedTitle'), t('discover.savedMessage', { title: item.title }));
    } catch {
      Alert.alert(t('common.error'), t('discover.saveError'));
    }
  };

  const handleCopyContext = async (item: Persona) => {
    await Clipboard.setStringAsync(item.content || '');
    Alert.alert(t('common.success'), t('discover.copySuccessClipboard'));
  };

  const handleSaveContext = async (item: Persona) => {
    try {
      await (ApiService as any).saveContextToLibrary?.(item.id);
      Alert.alert(t('discover.savedTitle'), t('discover.savedMessage', { title: item.title }));
    } catch {
      Alert.alert(t('common.error'), t('discover.saveError'));
    }
  };

  const openSeeAll = (section: 'USERS' | 'PROMPTS' | 'CONTENT') => {
    const tabMap: Record<typeof section, FilterTab> = {
      USERS: 'CONTRIBUTORS',
      PROMPTS: 'PROMPTS',
      CONTENT: 'CONTENT',
    };
    setFilters(prev => ({ ...prev, tab: tabMap[section] }));
    setViewMode('results');
  };

  const handleApplyFilters = (newFilters: DiscoverFilters) => {
    setFilters(newFilters);
    setViewMode('results');
  };

  const handleBackToHome = () => {
    setViewMode('home');
    setSearchQuery('');
  };

  // Navigate to UserProfile and inject the real is_following state derived
  // from the followingIds set fetched at mount time.
  const navigateToUserProfile = (item: ExplorePromptAuthor & { promptCount?: number }) => {
    navigation.navigate('UserProfile', {
      user: {
        ...item,
        is_following: followingIds.has(item.id),
        followers_count: item.followers_count ?? 0,
      },
    });
  };

  // ── RENDER: PROMPT CARD ───────────────────────────────────────────────────

  const renderPromptCard = (item: ExplorePrompt, horizontal: boolean, index: number = 0) => (
    <FadeSlideIn
      delay={Math.min(index, 8) * (horizontal ? 70 : 50)}
      distance={14}
      style={horizontal ? { width: HORIZONTAL_CARD_WIDTH, marginRight: 14 } : undefined}
    >
      <SpringPress onPress={() => navigation.navigate('PromptDetail', { promptItem: item })}>
        <View style={[styles.contentCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={[styles.categoryBadge, { backgroundColor: theme.primary + '18' }]}>
            <Ionicons name="flash-outline" size={11} color={theme.primary} />
            <Text style={[styles.categoryBadgeText, { color: theme.primary }]}>
              {t('discover.promptBadge')}
            </Text>
          </View>

          <View style={styles.metaRow}>
            <Text style={[styles.authorName, { color: theme.text }]} numberOfLines={1}>
              {item.author?.name || t('common.anonymous')}
            </Text>
            <Text style={[styles.dateText, { color: theme.subtext }]}>
              {item.created_at
                ? new Date(item.created_at).toLocaleDateString(i18n.language === 'fr' ? 'fr-FR' : 'en-US')
                : ''}
            </Text>
          </View>

          <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={2}>{item.title}</Text>
          <Text style={[styles.cardDescription, { color: theme.subtext }]} numberOfLines={3}>
            {item.description || item.content}
          </Text>

          {item.tags && item.tags.length > 0 && (
            <View style={styles.tagsContainer}>
              {item.tags.slice(0, 3).map((tag, idx) => (
                <Text key={idx} style={[styles.hashtag, { color: theme.primary }]}>#{tag}</Text>
              ))}
            </View>
          )}

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Ionicons name="star" size={13} color="#FFB800" />
              <Text style={[styles.statValue, { color: theme.text }]}>
                {typeof item.average_rating === 'number' ? item.average_rating.toFixed(1) : '0.0'}
              </Text>
            </View>
            <View style={styles.statItem}>
              <Ionicons name="copy-outline" size={13} color={theme.subtext} />
              <Text style={[styles.statValue, { color: theme.subtext }]}>{item.copies_count || 0}</Text>
            </View>
          </View>

          <View style={[styles.actionRow, { borderTopColor: theme.border }]}>
            <TouchableOpacity onPress={() => handleCopyPrompt(item)} style={styles.actionButton}>
              <Ionicons name="copy-outline" size={15} color={theme.text} />
              <Text style={[styles.actionButtonText, { color: theme.text }]}>{t('common.copy')}</Text>
            </TouchableOpacity>
            <View style={[styles.divider, { backgroundColor: theme.border }]} />
            <TouchableOpacity onPress={() => handleSavePrompt(item)} style={styles.actionButton}>
              <Ionicons name="bookmark-outline" size={15} color={theme.text} />
              <Text style={[styles.actionButtonText, { color: theme.text }]}>{t('common.save')}</Text>
            </TouchableOpacity>
            <View style={[styles.divider, { backgroundColor: theme.border }]} />
            <TouchableOpacity
              onPress={async () => {
                try {
                  await Share.share({ title: item.title, message: `${item.title}\n\n${item.content || item.description}` });
                } catch {}
              }}
              style={styles.actionButton}
            >
              <Ionicons name="share-social-outline" size={15} color={theme.text} />
              <Text style={[styles.actionButtonText, { color: theme.text }]}>{t('common.share')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SpringPress>
    </FadeSlideIn>
  );

  // ── RENDER: CONTEXT CARD ─────────────────────────────────────────────────

  const renderContextCard = (item: Persona, horizontal: boolean, index: number = 0) => (
    <FadeSlideIn
      delay={Math.min(index, 8) * (horizontal ? 70 : 50)}
      distance={14}
      style={horizontal ? { width: HORIZONTAL_CARD_WIDTH, marginRight: 14 } : undefined}
    >
      <SpringPress onPress={() => navigation.navigate('ContextDetail', { context: item })}>
        <View style={[styles.contentCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={[styles.categoryBadge, { backgroundColor: '#7C3AED18' }]}>
            <Ionicons name="person-outline" size={11} color="#7C3AED" />
            <Text style={[styles.categoryBadgeText, { color: '#7C3AED' }]}>
              {item.category || t('discover.contextBadge')}
            </Text>
          </View>

          <View style={styles.metaRow}>
            <Text style={[styles.authorName, { color: theme.subtext }]} numberOfLines={1}>
              {t('discover.contextBadge')}
            </Text>
            <Text style={[styles.dateText, { color: theme.subtext }]}>
              {item.created_at
                ? new Date(item.created_at).toLocaleDateString(i18n.language === 'fr' ? 'fr-FR' : 'en-US')
                : ''}
            </Text>
          </View>

          <Text style={[styles.cardTitle, { color: theme.text }]} numberOfLines={2}>{item.title}</Text>
          <Text style={[styles.cardDescription, { color: theme.subtext }]} numberOfLines={3}>
            {item.description || item.content}
          </Text>

          <View style={styles.tagsContainer}>
            {item.category ? (
              <Text style={[styles.hashtag, { color: '#7C3AED' }]}>#{item.category}</Text>
            ) : (
              <Text style={[styles.hashtag, { color: theme.subtext, opacity: 0 }]}>{'#'}</Text>
            )}
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statItem}>
              <Ionicons name="document-text-outline" size={13} color={theme.subtext} />
              <Text style={[styles.statValue, { color: theme.subtext }]}>
                {item.content?.length ?? 0} {t('discover.chars')}
              </Text>
            </View>
          </View>

          <View style={[styles.actionRow, { borderTopColor: theme.border }]}>
            <TouchableOpacity onPress={() => handleCopyContext(item)} style={styles.actionButton}>
              <Ionicons name="copy-outline" size={15} color={theme.text} />
              <Text style={[styles.actionButtonText, { color: theme.text }]}>{t('common.copy')}</Text>
            </TouchableOpacity>
            <View style={[styles.divider, { backgroundColor: theme.border }]} />
            <TouchableOpacity onPress={() => handleSaveContext(item)} style={styles.actionButton}>
              <Ionicons name="bookmark-outline" size={15} color={theme.text} />
              <Text style={[styles.actionButtonText, { color: theme.text }]}>{t('common.save')}</Text>
            </TouchableOpacity>
            <View style={[styles.divider, { backgroundColor: theme.border }]} />
            <TouchableOpacity
              onPress={async () => {
                try {
                  await Share.share({ title: item.title, message: `${item.title}\n\n${item.content}` });
                } catch {}
              }}
              style={styles.actionButton}
            >
              <Ionicons name="share-social-outline" size={15} color={theme.text} />
              <Text style={[styles.actionButtonText, { color: theme.text }]}>{t('common.share')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SpringPress>
    </FadeSlideIn>
  );

  // ── RENDER: USER CARD ─────────────────────────────────────────────────────

  const renderUserCard = (item: ExplorePromptAuthor & { promptCount?: number }, horizontal: boolean, index: number = 0) => (
    <FadeSlideIn
      key={item.id}
      delay={Math.min(index, 8) * (horizontal ? 70 : 50)}
      distance={14}
      style={horizontal ? { width: 220, marginRight: 12 } : { marginBottom: 12 }}
    >
      <SpringPress onPress={() => navigateToUserProfile(item)}>
        <View style={[styles.userCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
          {item.avatar_url ? (
            <Image source={{ uri: item.avatar_url }} style={styles.userAvatar} />
          ) : (
            <View style={[styles.userAvatarFallback, { backgroundColor: theme.primary }]}>
              <Text style={styles.userAvatarLetter}>{(item.name || 'A').charAt(0).toUpperCase()}</Text>
            </View>
          )}
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={{ color: theme.text, fontWeight: '700', fontSize: 13 }} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={{ color: theme.subtext, fontSize: 11, marginTop: 2 }}>
              {t('promptDetail.level', { level: item.level || 1 })}
            </Text>
          </View>
          <View style={{ alignItems: 'flex-end', gap: 4 }}>
            <View style={[styles.xpBadge, { backgroundColor: '#FFB80015' }]}>
              <Text style={{ color: '#FFB800', fontSize: 11, fontWeight: '700' }}>+{item.exp || 0} XP</Text>
            </View>
            {/* Show following pill on the card so the user has a visual hint */}
            {followingIds.has(item.id) && (
              <View style={[styles.xpBadge, { backgroundColor: theme.primary + '15' }]}>
                <Text style={{ color: theme.primary, fontSize: 10, fontWeight: '700' }}>
                  {t('userProfile.following')}
                </Text>
              </View>
            )}
          </View>
        </View>
      </SpringPress>
    </FadeSlideIn>
  );

  // ── RENDER: SEARCH BAR (shared) ───────────────────────────────────────────

  const renderSearchBar = (withFilterButton = true, showClearButton = false) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
      <View style={[styles.searchBar, { backgroundColor: theme.card, borderColor: theme.border, flex: 1, marginRight: withFilterButton ? 8 : 0 }]}>
        <Ionicons name="search-outline" size={18} color={theme.subtext} style={{ marginRight: 8 }} />
        <TextInput
          placeholder={t('discover.search')}
          placeholderTextColor={theme.subtext}
          style={{ flex: 1, fontSize: 14, color: theme.text }}
          value={searchQuery}
          onChangeText={setSearchQuery}
          onSubmitEditing={() => setViewMode('results')}
          returnKeyType="search"
        />
        {showClearButton && searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={16} color={theme.subtext} />
          </TouchableOpacity>
        )}
      </View>
      {withFilterButton && (
        <SpringPress
          onPress={() => setFilterSheetVisible(true)}
          style={[styles.filterButton, { backgroundColor: theme.card, borderColor: theme.border }]}
        >
          <Ionicons name="options-outline" size={20} color={theme.text} />
        </SpringPress>
      )}
    </View>
  );

  // ── RENDER: HOME ──────────────────────────────────────────────────────────

  const renderHome = () => (
    <FlatList
      data={[]}
      keyExtractor={() => 'home'}
      renderItem={null}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
      ListHeaderComponent={
        <View style={styles.headerBlock}>
          <FadeSlideIn delay={0}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('discover.heading')}</Text>
            <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>{t('discover.subtitle')}</Text>
          </FadeSlideIn>

          <FadeSlideIn delay={60}>
            {renderSearchBar(true, false)}
          </FadeSlideIn>

          {loading && <ActivityIndicator size="small" color={theme.primary} style={{ marginVertical: 30 }} />}

          {!loading && topUsers.length > 0 && (
            <FadeSlideIn delay={120} style={{ marginBottom: 28 }}>
              <View style={styles.railHeader}>
                <Text style={[styles.railTitle, { color: theme.text }]}>{t('discover.rails.topUsers')}</Text>
                <TouchableOpacity onPress={() => openSeeAll('USERS')}>
                  <Text style={[styles.seeAll, { color: theme.primary }]}>{t('discover.seeAll')}</Text>
                </TouchableOpacity>
              </View>
              <FlatList
                horizontal
                data={topUsers}
                keyExtractor={u => u.id.toString()}
                showsHorizontalScrollIndicator={false}
                renderItem={({ item, index }) => renderUserCard(item, true, index)}
              />
            </FadeSlideIn>
          )}

          {!loading && topPrompts.length > 0 && (
            <FadeSlideIn delay={190} style={{ marginBottom: 28 }}>
              <View style={styles.railHeader}>
                <Text style={[styles.railTitle, { color: theme.text }]}>{t('discover.rails.topPrompts')}</Text>
                <TouchableOpacity onPress={() => openSeeAll('PROMPTS')}>
                  <Text style={[styles.seeAll, { color: theme.primary }]}>{t('discover.seeAll')}</Text>
                </TouchableOpacity>
              </View>
              <FlatList
                horizontal
                data={topPrompts}
                keyExtractor={p => p.id.toString()}
                showsHorizontalScrollIndicator={false}
                renderItem={({ item, index }) => renderPromptCard(item, true, index)}
              />
            </FadeSlideIn>
          )}

          {!loading && topContexts.length > 0 && (
            <FadeSlideIn delay={260} style={{ marginBottom: 12 }}>
              <View style={styles.railHeader}>
                <Text style={[styles.railTitle, { color: theme.text }]}>{t('discover.rails.topContexts')}</Text>
                <TouchableOpacity onPress={() => openSeeAll('CONTENT')}>
                  <Text style={[styles.seeAll, { color: theme.primary }]}>{t('discover.seeAll')}</Text>
                </TouchableOpacity>
              </View>
              <FlatList
                horizontal
                data={topContexts}
                keyExtractor={c => c.id}
                showsHorizontalScrollIndicator={false}
                renderItem={({ item, index }) => renderContextCard(item, true, index)}
              />
            </FadeSlideIn>
          )}

          {!loading && prompts.length === 0 && contexts.length === 0 && (
            <FadeSlideIn delay={100} style={{ padding: 40, alignItems: 'center' }}>
              <Text style={{ fontSize: 14, color: theme.subtext, textAlign: 'center' }}>{t('discover.empty')}</Text>
            </FadeSlideIn>
          )}
        </View>
      }
    />
  );

  // ── RENDER: RESULTS ───────────────────────────────────────────────────────

  const renderResults = () => (
    <FlatList
      data={activeResultsList as any[]}
      keyExtractor={(item: any) => item.id?.toString()}
      showsVerticalScrollIndicator={false}
      refreshing={refreshing}
      onRefresh={() => fetchCommunityData(true)}
      contentContainerStyle={{ paddingBottom: insets.bottom + 20, paddingHorizontal: 20 }}
      ListHeaderComponent={
        <View style={{ marginBottom: 16 }}>
          <FadeSlideIn delay={0} distance={-8}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <TouchableOpacity onPress={handleBackToHome} style={{ padding: 4 }}>
                <Ionicons name="arrow-back" size={24} color={theme.text} />
              </TouchableOpacity>
              <Text style={{ color: theme.text, fontWeight: '700', fontSize: 15 }}>
                {t('discover.resultsCount', { count: resultsCount })}
              </Text>
              <SpringPress
                onPress={() => setFilterSheetVisible(true)}
                style={[styles.filterButton, { width: 36, height: 36, backgroundColor: theme.card, borderColor: theme.border }]}
              >
                <Ionicons name="options-outline" size={18} color={theme.text} />
              </SpringPress>
            </View>
          </FadeSlideIn>

          <FadeSlideIn delay={60}>
            {renderSearchBar(false, true)}

            {filters.tags.length > 0 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                {filters.tags.map(tag => (
                  <View key={tag} style={[styles.activeTag, { backgroundColor: theme.primary + '15' }]}>
                    <Text style={{ color: theme.primary, fontSize: 11, fontWeight: '600' }}>#{tag}</Text>
                  </View>
                ))}
              </View>
            )}
          </FadeSlideIn>

          {loading && <ActivityIndicator size="small" color={theme.primary} style={{ marginVertical: 20 }} />}
        </View>
      }
      ListEmptyComponent={
        !loading ? (
          <FadeSlideIn delay={100} style={{ padding: 40, alignItems: 'center' }}>
            <Text style={{ fontSize: 14, color: theme.subtext, textAlign: 'center' }}>{t('discover.empty')}</Text>
          </FadeSlideIn>
        ) : null
      }
      renderItem={({ item, index }) => {
        if (isContributorsMode) return renderUserCard(item, false, index);
        if (isContentMode) return <View style={{ marginBottom: 14 }}>{renderContextCard(item, false, index)}</View>;
        return <View style={{ marginBottom: 14 }}>{renderPromptCard(item, false, index)}</View>;
      }}
    />
  );

  // ── ROOT ──────────────────────────────────────────────────────────────────

  return (
    <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top > 0 ? insets.top + 10 : 20 }}>
      {viewMode === 'home' && (
        <FadeSlideIn delay={0} distance={-8}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 8 }}>
            <SpringPress onPress={() => navigation.goBack()} style={{ padding: 8 }}>
              <Ionicons name="arrow-back" size={24} color={theme.text} />
            </SpringPress>
            <Text style={{ fontSize: 18, fontWeight: '800', color: theme.text }}>{t('discover.title')}</Text>
            <View style={{ width: 24 }} />
          </View>
        </FadeSlideIn>
      )}

      {viewMode === 'home' ? renderHome() : renderResults()}

      <FilterBottomSheet
        visible={filterSheetVisible}
        onClose={() => setFilterSheetVisible(false)}
        onApply={handleApplyFilters}
        initialFilters={filters}
        theme={theme}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  headerBlock: { paddingHorizontal: 20, marginTop: 10 },
  sectionTitle: { fontSize: 24, fontWeight: '800', marginBottom: 8 },
  sectionSubtitle: { fontSize: 14, lineHeight: 20, marginBottom: 16 },
  railHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  railTitle: { fontSize: 16, fontWeight: '700' },
  seeAll: { fontSize: 13, fontWeight: '600' },
  searchBar: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 12, paddingHorizontal: 12, height: 44,
    borderWidth: 1,
  },
  filterButton: {
    width: 44, height: 44, borderRadius: 12,
    justifyContent: 'center', alignItems: 'center', borderWidth: 1,
  },
  contentCard: {
    borderRadius: 16, borderWidth: 1, padding: 16,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.03, shadowRadius: 8 },
      android: { elevation: 2 },
    }),
  },
  categoryBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    alignSelf: 'flex-start', borderRadius: 20,
    paddingHorizontal: 8, paddingVertical: 3, marginBottom: 10,
  },
  categoryBadgeText: { fontSize: 11, fontWeight: '700' },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  authorName: { fontSize: 13, fontWeight: '700', flex: 1, marginRight: 8 },
  dateText: { fontSize: 11 },
  cardTitle: { fontSize: 15, fontWeight: '700', marginBottom: 6, lineHeight: 21 },
  cardDescription: { fontSize: 13, lineHeight: 19, marginBottom: 10 },
  tagsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10, minHeight: 20 },
  hashtag: { fontSize: 12, fontWeight: '600' },
  statsRow: { flexDirection: 'row', gap: 14, alignItems: 'center', marginBottom: 12 },
  statItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statValue: { fontSize: 12, fontWeight: '600' },
  actionRow: { flexDirection: 'row', borderTopWidth: 1, paddingTop: 12, marginTop: 2 },
  actionButton: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 5, paddingVertical: 4 },
  actionButtonText: { fontSize: 13, fontWeight: '600' },
  divider: { width: 1, height: 18, alignSelf: 'center' },
  userCard: {
    flexDirection: 'row', alignItems: 'center',
    borderRadius: 14, borderWidth: 1, padding: 12,
  },
  userAvatar: { width: 42, height: 42, borderRadius: 21 },
  userAvatarFallback: {
    width: 42, height: 42, borderRadius: 21,
    justifyContent: 'center', alignItems: 'center',
  },
  userAvatarLetter: { fontSize: 16, fontWeight: '800', color: '#FFF' },
  xpBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 20 },
  activeTag: { paddingHorizontal: 12, paddingVertical: 4, borderRadius: 20 },
});