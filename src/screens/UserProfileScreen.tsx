import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  Image,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Platform,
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
type FollowButtonState = 'follow' | 'following' | 'follow_back';

// ─── Fade + slide-up reveal (identique à ContextDetailScreen) ───────────────
function useReveal(delay = 0, distance = 16) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(distance)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 460,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 460,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  return { opacity, transform: [{ translateY }] };
}

// ─── Press scale wrapper (identique à ContextDetailScreen) ──────────────────
function Pressable({
  children,
  onPress,
  style,
  disabled,
}: {
  children: React.ReactNode;
  onPress?: () => void;
  style?: any;
  disabled?: boolean;
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const pressIn = () => {
    Animated.spring(scale, { toValue: 0.94, useNativeDriver: true, speed: 40, bounciness: 4 }).start();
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
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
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

// ─── Carte animée pour prompts / contexts (staggered reveal) ────────────────
function AnimatedCard({
  index,
  onPress,
  theme,
  children,
}: {
  index: number;
  onPress: () => void;
  theme: any;
  children: React.ReactNode;
}) {
  const reveal = useReveal(Math.min(index, 8) * 55, 14);
  return (
    <Animated.View style={reveal}>
      <Pressable
        onPress={onPress}
        style={[styles.card, { backgroundColor: theme.card, borderColor: theme.border }]}
      >
        {children}
      </Pressable>
    </Animated.View>
  );
}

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
  const followBounce = useRef(new Animated.Value(1)).current;

  // ── Suivi réciproque : est-ce que initialUser ME suit ? ────────────────────
  // null = pas encore vérifié (on n'affiche pas "Suivre en retour" tant qu'on
  // ne le sait pas, pour éviter un flash "Suivre" -> "Suivre en retour").
  const [isFollowedBy, setIsFollowedBy] = useState<boolean | null>(null);

  useEffect(() => {
    if (isSelf) return;
    let cancelled = false;

    (async () => {
      try {
        const followers = await ApiService.getFollowers(); // liste des gens qui ME suivent
        if (cancelled) return;
        setIsFollowedBy(followers.some((f: any) => f.id === initialUser.id));
      } catch (err) {
        // silencieux : on retombe sur le cas "Follow" par défaut
        if (!cancelled) setIsFollowedBy(false);
      }
    })();

    return () => { cancelled = true; };
  }, [initialUser.id, isSelf]);

  // ── État du bouton, façon Instagram : Follow / Following / Follow Back ─────
  const followState: FollowButtonState = isFollowing
    ? 'following'
    : isFollowedBy
      ? 'follow_back'
      : 'follow';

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

  // ── Animations d'entrée pour les blocs du header ───────────────────────────
  const avatarReveal = useReveal(60, 20);
  const nameReveal = useReveal(120);
  const badgeReveal = useReveal(170);
  const bioReveal = useReveal(210);
  const followReveal = useReveal(250);
  const statsReveal = useReveal(300);
  const tabsReveal = useReveal(340, 10);

  // ── Barre de navigation sticky, apparaît au scroll ─────────────────────────
  const scrollY = useRef(new Animated.Value(0)).current;
  const headerOpacity = scrollY.interpolate({
    inputRange: [0, 60, 100],
    outputRange: [0, 0, 1],
    extrapolate: 'clamp',
  });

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

  // ── Follow / Unfollow (action réelle, appelée après confirmation) ──────────
  const performFollowToggle = async () => {
    if (loadingFollow) return;
    setLoadingFollow(true);

    const wasFollowing = isFollowing;
    setIsFollowing(!wasFollowing);
    setFollowersCount(prev => wasFollowing ? Math.max(0, prev - 1) : prev + 1);

    Animated.sequence([
      Animated.spring(followBounce, { toValue: 1.15, useNativeDriver: true, speed: 40, bounciness: 12 }),
      Animated.spring(followBounce, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 8 }),
    ]).start();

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

  // ── Point d'entrée du bouton : confirmation avant unfollow, direct sinon ───
  const handleFollowToggle = () => {
    if (loadingFollow) return;

    if (isFollowing) {
      Alert.alert(
        t('userProfile.unfollowTitle', { name }),
        undefined,
        [
          { text: t('common.cancel', { defaultValue: 'Annuler' }), style: 'cancel' },
          {
            text: t('userProfile.unfollow', { defaultValue: 'Ne plus suivre' }),
            style: 'destructive',
            onPress: performFollowToggle,
          },
        ]
      );
      return;
    }

    performFollowToggle();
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
  //
  // ── MODIFIÉ : on transmet aussi `isOwner: isSelf` explicitement.
  // C'est cet écran qui sait de façon fiable si le profil consulté est celui
  // de l'utilisateur courant (via `isSelf`), plutôt que de laisser
  // ContextDetailScreen deviner à partir d'un champ user_id qui peut être
  // absent ou mal typé selon l'endpoint d'origine (CreatorContext n'a pas
  // du tout de user_id, par exemple).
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

    navigation.navigate('ContextDetail', { context: contextForDetail, isOwner: isSelf });
  };

  // ── Rendu des items ─────────────────────────────────────────────────────────
  const renderPromptItem = ({ item, index }: { item: CreatorPromptItem; index: number }) => (
    <AnimatedCard index={index} onPress={() => handlePromptPress(item)} theme={theme}>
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
    </AnimatedCard>
  );

  const renderContextItem = ({ item, index }: { item: CreatorContext; index: number }) => (
    <AnimatedCard index={index} onPress={() => handleContextPress(item)} theme={theme}>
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
    </AnimatedCard>
  );

  const currentData = activeTab === 'prompts' ? prompts : contexts;
  const currentLoadingMore = activeTab === 'prompts' ? loadingMorePrompts : loadingMoreContexts;

  const handleTabChange = (tab: Tab) => {
    if (tab === activeTab) return;
    setActiveTab(tab);
  };

  // ── Header (profil + stats + tabs) ──────────────────────────────────────────
  const ListHeader = (
    <View>
      {/* Wash ambiant, construit uniquement à partir de theme.primary */}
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

      <View style={{ paddingHorizontal: 20, paddingTop: insets.top + 10, marginBottom: 20 }}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={[styles.navIconBtn, { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1, alignSelf: 'flex-start' }]}
        >
          <Ionicons name="arrow-back" size={20} color={theme.text} />
        </Pressable>
      </View>

      <View style={{ alignItems: 'center', paddingHorizontal: 20 }}>
        <Animated.View style={avatarReveal}>
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatarFallback, { backgroundColor: theme.primary + '20' }]}>
              <Text style={[styles.avatarLetter, { color: theme.primary }]}>{initials}</Text>
            </View>
          )}
        </Animated.View>

        <Animated.View style={nameReveal}>
          <Text style={[styles.name, { color: theme.text }]}>{name}</Text>
          {!!username && (
            <Text style={[styles.username, { color: theme.subtext }]}>@{username}</Text>
          )}
        </Animated.View>

        {!!plan && (
          <Animated.View style={[styles.badge, { backgroundColor: theme.primary + '15' }, badgeReveal]}>
            <View style={styles.dotWrap}>
              <PulsingDot color={theme.primary} />
              <View style={[styles.dotCore, { backgroundColor: theme.primary }]} />
            </View>
            <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13 }}>{plan}</Text>
          </Animated.View>
        )}

        {!!bio && (
          <Animated.View style={bioReveal}>
            <Text style={[styles.bio, { color: theme.text }]}>{bio}</Text>
          </Animated.View>
        )}

        {/* ── Bouton follow, façon Instagram : Follow / Following / Follow Back ── */}
        {!isSelf && (
          <Animated.View style={followReveal}>
            <Pressable onPress={handleFollowToggle} disabled={loadingFollow}>
              <Animated.View
                style={[
                  styles.followButton,
                  followState === 'following'
                    ? {
                        backgroundColor: 'transparent',
                        borderColor: theme.border,
                        borderWidth: 1,
                      }
                    : {
                        backgroundColor: theme.primary,
                        borderColor: theme.primary,
                        borderWidth: 1,
                      },
                  { transform: [{ scale: followBounce }] },
                ]}
              >
                {loadingFollow ? (
                  <ActivityIndicator size="small" color={followState === 'following' ? theme.subtext : '#FFF'} />
                ) : (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text
                      style={[
                        styles.followButtonText,
                        { color: followState === 'following' ? theme.text : '#FFF' },
                      ]}
                    >
                      {followState === 'following'
                        ? t('userProfile.following', { defaultValue: 'Suivi(e)' })
                        : followState === 'follow_back'
                          ? t('userProfile.followBack', { defaultValue: 'Suivre en retour' })
                          : t('userProfile.follow', { defaultValue: 'Suivre' })}
                    </Text>
                    {followState === 'following' && (
                      <Ionicons name="chevron-down" size={14} color={theme.subtext} />
                    )}
                  </View>
                )}
              </Animated.View>
            </Pressable>
          </Animated.View>
        )}

        {/* Stats */}
        {loadingProfile ? (
          <ActivityIndicator style={{ marginTop: 28 }} color={theme.primary} />
        ) : (
          <Animated.View style={[styles.statsContainer, { borderTopColor: theme.border }, statsReveal]}>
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
          </Animated.View>
        )}
      </View>

      {/* Tab switcher */}
      <Animated.View style={[styles.tabRow, { borderColor: theme.border }, tabsReveal]}>
        <View style={{ flex: 1 }}>
          <Pressable
            style={[styles.tabButton, activeTab === 'prompts' && { borderBottomColor: theme.primary, borderBottomWidth: 2 }]}
            onPress={() => handleTabChange('prompts')}
          >
            <Text style={{ color: activeTab === 'prompts' ? theme.primary : theme.subtext, fontWeight: '700' }}>
              {t('profile.tabs.prompts', { defaultValue: 'Prompts' })} ({prompts.length})
            </Text>
          </Pressable>
        </View>

        <View style={{ flex: 1 }}>
          <Pressable
            style={[styles.tabButton, activeTab === 'contexts' && { borderBottomColor: theme.primary, borderBottomWidth: 2 }]}
            onPress={() => handleTabChange('contexts')}
          >
            <Text style={{ color: activeTab === 'contexts' ? theme.primary : theme.subtext, fontWeight: '700' }}>
              {t('profile.tabs.contexts', { defaultValue: 'Contexts' })} ({contexts.length})
            </Text>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  );

  if (profileError && !loadingProfile && !creator) {
    return (
      <View style={[styles.centeredContainer, { backgroundColor: theme.background }]}>
        <Text style={{ color: theme.subtext }}>{t('common.error')}</Text>
        <Pressable onPress={() => navigation.goBack()} style={{ marginTop: 12 }}>
          <Text style={{ color: theme.primary, fontWeight: '700' }}>{t('common.back', { defaultValue: 'Back' })}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      {/* Barre sticky, apparaît au scroll (même style que ContextDetailScreen) */}
      <Animated.View
        pointerEvents="none"
        style={[
          StyleSheet.absoluteFill,
          {
            height: insets.top + 60,
            backgroundColor: theme.card,
            opacity: headerOpacity,
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: theme.border,
            zIndex: 5,
          },
        ]}
      />
      <Animated.View
        style={[
          styles.navBar,
          { paddingTop: insets.top > 0 ? insets.top + 6 : 16, zIndex: 10, opacity: headerOpacity },
        ]}
        pointerEvents="box-none"
      >
        <Pressable
          onPress={() => navigation.goBack()}
          style={[styles.navIconBtn, { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 }]}
        >
          <Ionicons name="arrow-back" size={20} color={theme.text} />
        </Pressable>
        <Text style={[styles.navTitle, { color: theme.text }]} numberOfLines={1}>
          {name}
        </Text>
        <View style={{ width: 38 }} />
      </Animated.View>

      <Animated.FlatList
        data={currentData}
        keyExtractor={(item: any) => item.id}
        renderItem={activeTab === 'prompts' ? (renderPromptItem as any) : (renderContextItem as any)}
        ListHeaderComponent={ListHeader}
        contentContainerStyle={{ paddingBottom: 40, paddingHorizontal: 20 }}
        onEndReachedThreshold={0.4}
        onEndReached={activeTab === 'prompts' ? loadMorePrompts : loadMoreContexts}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })}
        scrollEventThrottle={16}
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
  navBar: {
    position: 'absolute',
    top: 0, left: 0, right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 10,
  },
  navIconBtn: {
    width: 38, height: 38, borderRadius: 19,
    alignItems: 'center', justifyContent: 'center',
  },
  navTitle: { fontSize: 16, fontWeight: '700', flex: 1, textAlign: 'center' },
  avatar: { width: 100, height: 100, borderRadius: 50 },
  avatarFallback: { width: 100, height: 100, borderRadius: 50, justifyContent: 'center', alignItems: 'center' },
  avatarLetter: { fontSize: 36, fontWeight: '800' },
  name: { fontSize: 22, fontWeight: '800', marginTop: 16, textAlign: 'center' },
  username: { fontSize: 14, marginTop: 4, textAlign: 'center' },
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, marginTop: 10,
  },
  dotWrap: { width: 8, height: 8, alignItems: 'center', justifyContent: 'center' },
  dotCore: { width: 6, height: 6, borderRadius: 3 },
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