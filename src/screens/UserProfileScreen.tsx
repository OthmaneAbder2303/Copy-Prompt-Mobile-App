import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Image, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import ApiService from '../services/ApiService';

export default function UserProfileScreen({ navigation, route }: any) {
  const { user } = route.params;
  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  // is_following is now reliably set by DiscoverScreen before navigation,
  // so we no longer need the sourceTab workaround.
  const [isFollowing, setIsFollowing] = useState<boolean>(user.is_following ?? false);
  const [followersCount, setFollowersCount] = useState<number>(user.followers_count ?? 0);
  const [loadingFollow, setLoadingFollow] = useState(false);

  const handleFollowToggle = async () => {
    if (loadingFollow) return;
    setLoadingFollow(true);

    // Optimistic update so the UI feels instant.
    const wasFollowing = isFollowing;
    setIsFollowing(!wasFollowing);
    setFollowersCount(prev => wasFollowing ? Math.max(0, prev - 1) : prev + 1);

    try {
      const res = wasFollowing
        ? await ApiService.unfollowCreator(user.id)
        : await ApiService.followCreator(user.id);

      // Reconcile with the server's authoritative values.
      setIsFollowing(res.is_following);
      setFollowersCount(res.followers_count);
    } catch (err) {
      // Roll back the optimistic update on failure.
      setIsFollowing(wasFollowing);
      setFollowersCount(prev => wasFollowing ? prev + 1 : Math.max(0, prev - 1));
      Alert.alert(t('common.error'), t('common.error'));
    } finally {
      setLoadingFollow(false);
    }
  };

  const name = user.name || user.username || t('common.user');
  const initials = name.substring(0, 2).toUpperCase();

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }}>

        {/* Header */}
        <View style={{ paddingHorizontal: 20, paddingTop: insets.top + 10, marginBottom: 20 }}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 8, alignSelf: 'flex-start' }}>
            <Ionicons name="arrow-back" size={24} color={theme.text} />
          </TouchableOpacity>
        </View>

        {/* Profile */}
        <View style={{ alignItems: 'center', paddingHorizontal: 20 }}>
          {user.avatar_url ? (
            <Image source={{ uri: user.avatar_url }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatarFallback, { backgroundColor: theme.primary + '20' }]}>
              <Text style={[styles.avatarLetter, { color: theme.primary }]}>{initials}</Text>
            </View>
          )}

          <Text style={[styles.name, { color: theme.text }]}>{name}</Text>
          {user.username && (
            <Text style={[styles.username, { color: theme.subtext }]}>@{user.username}</Text>
          )}

          {user.plan && (
            <View style={[styles.badge, { backgroundColor: theme.primary + '15' }]}>
              <Text style={{ color: theme.primary, fontWeight: '700', fontSize: 13 }}>{user.plan}</Text>
            </View>
          )}

          {user.bio && (
            <Text style={[styles.bio, { color: theme.text }]}>{user.bio}</Text>
          )}

          {/* Follow / Unfollow button */}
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

          {/* Stats */}
          <View style={[styles.statsContainer, { borderTopColor: theme.border }]}>
            {user.total_prompts_created !== undefined && (
              <View style={styles.statBox}>
                <Text style={[styles.statValue, { color: theme.text }]}>{user.total_prompts_created}</Text>
                <Text style={[styles.statLabel, { color: theme.subtext }]}>{t('profile.stats.prompts')}</Text>
              </View>
            )}
            <View style={styles.statBox}>
              <Text style={[styles.statValue, { color: theme.text }]}>{followersCount}</Text>
              <Text style={[styles.statLabel, { color: theme.subtext }]}>{t('library.tabs.followers')}</Text>
            </View>
            {user.exp !== undefined && (
              <View style={styles.statBox}>
                <Text style={[styles.statValue, { color: theme.text }]}>{user.exp}</Text>
                <Text style={[styles.statLabel, { color: theme.subtext }]}>XP</Text>
              </View>
            )}
            {user.level !== undefined && (
              <View style={styles.statBox}>
                <Text style={[styles.statValue, { color: theme.text }]}>Lv.{user.level}</Text>
                <Text style={[styles.statLabel, { color: theme.subtext }]}>
                  {t('profile.xpLevel', { level: '' }).trim()}
                </Text>
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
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
  },
  statBox: { alignItems: 'center', gap: 4 },
  statValue: { fontSize: 18, fontWeight: '800' },
  statLabel: { fontSize: 12 },
});