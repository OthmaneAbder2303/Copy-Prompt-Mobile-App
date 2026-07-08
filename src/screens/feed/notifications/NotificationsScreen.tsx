import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  Animated,
  ScrollView,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card } from '../../../components/ui';
import { FadeSlideIn } from '../../../components/motion';

// ── Types ────────────────────────────────────────────────────────────────────
type PendingInvite = {
  id: string;
  user: string;
  avatar: string;
  mutualFollowers: number;
};

type NotificationActionKey = 'liked' | 'followed' | 'commented' | 'bookmarked';

type Notification = {
  id: string;
  user: string;
  avatar: string;
  actionKey: NotificationActionKey;
  postThumb?: string;
  read: boolean;
};

type Suggestion = {
  id: string;
  user: string;
  avatar: string;
  mutualFollowers: number;
};

// ── Mock data ────────────────────────────────────────────────────────────────
const MOCK_PENDING: PendingInvite[] = [
  { id: 'p1', user: 'yasmine.creates', avatar: 'https://i.pravatar.cc/100?u=yasmine', mutualFollowers: 12 },
  { id: 'p2', user: 'sofiane_dev',     avatar: 'https://i.pravatar.cc/100?u=sofiane', mutualFollowers: 5 },
];

const MOCK_NOTIFS: Notification[] = [
  { id: 'n1', user: 'ranim_design', avatar: 'https://i.pravatar.cc/100?u=ranim', actionKey: 'liked',      postThumb: 'https://picsum.photos/60/60?random=10', read: false },
  { id: 'n2', user: 'tech_guru',    avatar: 'https://i.pravatar.cc/100?u=tech',  actionKey: 'followed',                                                       read: false },
  { id: 'n3', user: 'lina.art',     avatar: 'https://i.pravatar.cc/100?u=lina',  actionKey: 'commented', postThumb: 'https://picsum.photos/60/60?random=11', read: true },
  { id: 'n4', user: 'karim_ux',     avatar: 'https://i.pravatar.cc/100?u=karim', actionKey: 'bookmarked',postThumb: 'https://picsum.photos/60/60?random=12', read: true },
];

const MOCK_SUGGESTIONS: Suggestion[] = [
  { id: 's1', user: 'nour.pixels',   avatar: 'https://i.pravatar.cc/100?u=nour',  mutualFollowers: 34 },
  { id: 's2', user: 'hamza.prompts', avatar: 'https://i.pravatar.cc/100?u=hamza', mutualFollowers: 21 },
];

// ── Pending invite row ───────────────────────────────────────────────────────
function PendingRow({ item, theme, onConfirm, onDelete }: {
  item: PendingInvite; theme: any;
  onConfirm: (id: string) => void;
  onDelete:  (id: string) => void;
}) {
  const { t } = useTranslation();
  const entrance = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(entrance, { toValue: 1, duration: 380, useNativeDriver: true }).start();
  }, []);

  return (
    <Animated.View style={{ opacity: entrance, transform: [{ translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>
      <Card style={{ marginHorizontal: theme.spacing.lg, marginBottom: theme.spacing.sm }} contentStyle={{ padding: theme.spacing.md }}>
        <View className="flex-row items-center">
      <Image source={{ uri: item.avatar }} className="w-10 h-10 rounded-full mr-3" />
      <View className="flex-1">
        <Text className="font-semibold text-sm" style={{ color: theme.text }}>{item.user}</Text>
        <Text className="text-xs" style={{ color: theme.textSecondary }}>
          {item.mutualFollowers} {t('feed.notifications.mutualFollowers')}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', gap: theme.spacing.xs }}>
        <Button label={t('feed.notifications.confirm')} onPress={() => onConfirm(item.id)} size="sm" />
        <Button label={t('feed.notifications.delete')} onPress={() => onDelete(item.id)} size="sm" variant="ghost" />
      </View>
        </View>
      </Card>
    </Animated.View>
  );
}

// ── Notification row ─────────────────────────────────────────────────────────
function NotifRow({ item, theme, index }: { item: Notification; theme: any; index: number }) {
  const { t } = useTranslation();
  const entrance = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(entrance, {
      toValue: 1, duration: 380,
      delay: Math.min(index, 6) * 55,
      useNativeDriver: true,
    }).start();
  }, []);

  return (
    <Animated.View style={{ opacity: entrance, transform: [{ translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }] }}>
      <Card
        style={{ marginHorizontal: theme.spacing.lg, marginBottom: theme.spacing.sm, backgroundColor: !item.read ? theme.primarySofter : theme.card }}
        contentStyle={{ padding: theme.spacing.md }}
      >
        <View className="flex-row items-center">
      <View style={{ position: 'relative', marginRight: 12 }}>
        <Image source={{ uri: item.avatar }} className="w-10 h-10 rounded-full" />
        {!item.read && (
          <View
            style={{
              position: 'absolute', bottom: 0, right: 0,
              width: 9, height: 9, borderRadius: 5,
              backgroundColor: theme.primary,
              borderWidth: 1.5, borderColor: theme.card,
            }}
          />
        )}
      </View>
      <Text className="flex-1 text-sm" style={{ color: theme.text }}>
        <Text className="font-semibold">{item.user}</Text>
        {'  '}{t(`feed.notifications.${item.actionKey}`)}
      </Text>
      {item.postThumb && (
        <Image source={{ uri: item.postThumb }} style={{ width: 42, height: 42, borderRadius: theme.radius.sm, marginLeft: theme.spacing.sm }} />
      )}
        </View>
      </Card>
    </Animated.View>
  );
}

// ── Suggestion row ───────────────────────────────────────────────────────────
function SuggestionRow({ item, theme }: { item: Suggestion; theme: any }) {
  const { t } = useTranslation();
  const [followed, setFollowed] = useState(false);
  const scale = useRef(new Animated.Value(1)).current;

  const handleFollow = () => {
    setFollowed(f => !f);
    Animated.sequence([
      Animated.spring(scale, { toValue: 1.2, useNativeDriver: true, speed: 30, bounciness: 12 }),
      Animated.spring(scale, { toValue: 1,   useNativeDriver: true, speed: 20, bounciness: 6 }),
    ]).start();
  };

  return (
    <Card style={{ marginHorizontal: theme.spacing.lg, marginBottom: theme.spacing.sm }} contentStyle={{ padding: theme.spacing.md }}>
      <View className="flex-row items-center">
      <Image source={{ uri: item.avatar }} className="w-10 h-10 rounded-full mr-3" />
      <View className="flex-1">
        <Text className="font-semibold text-sm" style={{ color: theme.text }}>{item.user}</Text>
        <Text className="text-xs" style={{ color: theme.textSecondary }}>
          {item.mutualFollowers} {t('feed.notifications.mutualFollowers')}
        </Text>
      </View>
      <TouchableOpacity onPress={handleFollow}>
        <Animated.View
          style={{
            transform: [{ scale }],
            backgroundColor: followed ? 'transparent' : theme.primary,
            borderWidth: followed ? 1 : 0,
            borderColor: theme.primary,
            paddingHorizontal: 14, paddingVertical: 5,
            borderRadius: theme.radius.pill,
          }}
        >
          <Text className="text-xs font-bold" style={{ color: followed ? theme.primary : '#fff' }}>
            {followed ? t('feed.notifications.following') : t('feed.notifications.follow')}
          </Text>
        </Animated.View>
      </TouchableOpacity>
      </View>
    </Card>
  );
}

// ── Section header ───────────────────────────────────────────────────────────
function SectionHeader({ title, theme }: { title: string; theme: any }) {
  return (
    <View style={{ paddingHorizontal: theme.spacing.lg, paddingTop: theme.spacing.xl, paddingBottom: theme.spacing.sm }}>
      <Text className="text-xs font-bold uppercase tracking-widest" style={{ color: theme.textSecondary }}>
        {title}
      </Text>
    </View>
  );
}

// ── Main screen ──────────────────────────────────────────────────────────────
export default function NotificationsScreen({ navigation }: any) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const [pending,     setPending]     = useState<PendingInvite[]>(MOCK_PENDING);
  const [notifs,      setNotifs]      = useState<Notification[]>(MOCK_NOTIFS);
  const [suggestions]                 = useState<Suggestion[]>(MOCK_SUGGESTIONS);
  const [notifsShown, setNotifsShown] = useState(3);

  const handleConfirm = (id: string) => setPending(p => p.filter(x => x.id !== id));
  const handleDelete  = (id: string) => setPending(p => p.filter(x => x.id !== id));

  const unreadCount = pending.length + notifs.filter(n => !n.read).length;

  return (
    <View className="flex-1" style={{ backgroundColor: theme.background }}>
      <StatusBar barStyle="light-content" />

      {/* ── Fixed Header ── */}
      <View
        style={{
          paddingTop: insets.top,
          backgroundColor: theme.background,
          borderBottomWidth: 0.5,
          borderBottomColor: theme.border,
        }}
      >
        <View className="flex-row items-center px-4" style={{ height: 52 }}>
          <TouchableOpacity onPress={() => navigation.goBack()} className="mr-3">
            <Ionicons name="arrow-back" size={24} color={theme.text} />
          </TouchableOpacity>
          <Text className="text-base font-bold flex-1" style={{ color: theme.text }}>
            {t('feed.notifications.title')}
            {unreadCount > 0 && (
              <Text style={{ color: theme.primary }}>  ·  {unreadCount}</Text>
            )}
          </Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>

        {/* ── 1. Pending invites ── */}
        {pending.length > 0 && (
          <>
            <SectionHeader
              title={`${t('feed.notifications.pendingInvites')}  +${pending.length}`}
              theme={theme}
            />
            {pending.map(item => (
              <PendingRow
                key={item.id}
                item={item}
                theme={theme}
                onConfirm={handleConfirm}
                onDelete={handleDelete}
              />
            ))}
            <View style={{ height: 1, backgroundColor: theme.border ?? '#2a2a2a', marginHorizontal: 16, marginTop: 8 }} />
          </>
        )}

        {/* ── 2. Notifications ── */}
        <FadeSlideIn delay={60}>
          <SectionHeader title={t('feed.notifications.title')} theme={theme} />
        </FadeSlideIn>
        {notifs.slice(0, notifsShown).map((item, index) => (
          <NotifRow key={item.id} item={item} theme={theme} index={index} />
        ))}
        {notifsShown < notifs.length && (
          <TouchableOpacity
            onPress={() => setNotifsShown(n => n + 3)}
            className="mx-4 mt-2 mb-1 py-2 rounded-lg items-center"
            style={{ borderWidth: 1, borderColor: theme.border, borderRadius: theme.radius.pill }}
          >
            <Text className="text-xs font-semibold" style={{ color: theme.textSecondary }}>
              {t('feed.notifications.loadMore')}
            </Text>
          </TouchableOpacity>
        )}

        <View style={{ height: 1, backgroundColor: theme.border, marginHorizontal: 16, marginTop: 8 }} />

        {/* ── 3. Suggestions ── */}
        <SectionHeader title={t('feed.notifications.suggestions')} theme={theme} />
        {suggestions.map(item => (
          <SuggestionRow key={item.id} item={item} theme={theme} />
        ))}

        <View style={{ height: insets.bottom + 24 }} />
      </ScrollView>
    </View>
  );
}
