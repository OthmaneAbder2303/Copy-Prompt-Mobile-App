import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  Image,
  TouchableOpacity,
  Dimensions,
  Animated,
  StatusBar,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t } from 'i18next';

const { width } = Dimensions.get('window');
const HEADER_HEIGHT = 72;

const MOCK_FEED = [
  {
    id: '1',
    user: 'ranim_design',
    avatar: 'https://i.pravatar.cc/100?u=ranim',
    description: 'Une interface propre pour la V3 🚀',
    promptTitle: 'Minimalist glassmorphism dashboard',
    result: 'https://picsum.photos/800/800?random=1',
    likes: 1240,
  },
  {
    id: '2',
    user: 'tech_guru',
    avatar: 'https://i.pravatar.cc/100?u=tech',
    description: 'Cyberpunk style city.',
    promptTitle: 'Cyberpunk city neon concept art',
    result: 'https://picsum.photos/800/801?random=2',
    likes: 850,
  },
];

// ── Single post, with its own entrance + like animations ──────────────────
function FeedPost({ item, index, theme }: any) {
  const entrance = useRef(new Animated.Value(0)).current;
  const likeScale = useRef(new Animated.Value(1)).current;
  const [isLiked, setIsLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(item.likes);

  useEffect(() => {
    Animated.timing(entrance, {
      toValue: 1,
      duration: 420,
      delay: Math.min(index, 4) * 70,
      useNativeDriver: true,
    }).start();
  }, []);

  const handleLike = () => {
    const next = !isLiked;
    setIsLiked(next);
    setLikeCount((c: number) => (next ? c + 1 : c - 1));
    Animated.sequence([
      Animated.spring(likeScale, { toValue: 1.35, useNativeDriver: true, speed: 30, bounciness: 14 }),
      Animated.spring(likeScale, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 8 }),
    ]).start();
  };

  return (
    <Animated.View
      className="mb-8"
      style={{
        opacity: entrance,
        transform: [
          {
            translateY: entrance.interpolate({ inputRange: [0, 1], outputRange: [18, 0] }),
          },
        ],
      }}
    >
      {/* 1. Header: Avatar + Nom */}
      <View className="flex-row items-center px-3 py-2">
        <Image source={{ uri: item.avatar }} className="w-9 h-9 rounded-full mr-3" />
        <Text className="font-bold text-sm" style={{ color: theme.text }}>{item.user}</Text>
      </View>

      {/* 2. Description + hyperlien fusionnés en une seule combinaison */}
      <View className="px-3 mb-3">
        <Text className="text-sm leading-5" style={{ color: theme.text }}>
          {item.description}
          {item.description ? '  ' : ''}
          <Text
            onPress={() => {/* open prompt detail */}}
            className="font-semibold"
            style={{ color: theme.primary }}
          >
            <Ionicons name="link" size={12} color={theme.primary} />
            {' '}
            {item.promptTitle}
          </Text>
        </Text>
      </View>

      {/* 3. Actions (Hearts, Comments, Bookmark) */}
      <View className="flex-row justify-between px-3 py-3">
        <View className="flex-row gap-4">
          <TouchableOpacity onPress={handleLike}>
            <Animated.View style={{ transform: [{ scale: likeScale }] }}>
              <Ionicons
                name={isLiked ? 'heart' : 'heart-outline'}
                size={28}
                color={isLiked ? '#FF3B30' : theme.text}
              />
            </Animated.View>
          </TouchableOpacity>
          <TouchableOpacity><Ionicons name="chatbubble-outline" size={26} color={theme.text} /></TouchableOpacity>
        </View>
        <TouchableOpacity><Ionicons name="bookmark-outline" size={28} color={theme.text} /></TouchableOpacity>
      </View>

      {/* 4. Likes */}
      <View className="px-3 mb-3">
        <Text className="font-bold text-sm" style={{ color: theme.text }}>
          {likeCount} {t('feed.likes')}
        </Text>
      </View>

      {/* 5. Assets (tout en bas) */}
      {item.assets && item.assets.length > 0 && (
        <View className="mt-2">
          {item.assets.map((asset: any, idx: number) => (
            <View key={idx} className="px-3 mb-2">
              {asset.type === 'image' && (
                <Image
                  source={{ uri: asset.uri }}
                  style={{ width: width - 24, height: width * 0.8 }}
                  className="rounded-lg bg-gray-200"
                />
              )}
              {asset.type === 'pdf' && (
                <View className="p-4 rounded-lg bg-gray-100 flex-row items-center">
                  <Ionicons name="document-text" size={24} color={theme.primary} />
                  <Text className="ml-3 font-semibold">{t('feed.viewPdf')}</Text>
                </View>
              )}
            </View>
          ))}
        </View>
      )}
    </Animated.View>
  );
}

export default function FeedScreen({ navigation }: any) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [feed, setFeed] = useState<any[]>(MOCK_FEED);
  const [feedType, setFeedType] = useState<'forYou' | 'favorite'>('forYou');
  const [showSelector, setShowSelector] = useState(false);

  const scrollY = useRef(new Animated.Value(0)).current;
  const HEADER_TOTAL = HEADER_HEIGHT + insets.top;
  const diffClamp = Animated.diffClamp(scrollY, 0, HEADER_TOTAL);
  const headerTranslateY = diffClamp.interpolate({
    inputRange: [0, HEADER_TOTAL],
    outputRange: [0, -HEADER_TOTAL],
    extrapolate: 'clamp',
  });

  // Animated cross-fade between the logo and the For You / Favorite selector
  const logoOpacity = useRef(new Animated.Value(1)).current;
  const selectorOpacity = useRef(new Animated.Value(0)).current;
  const selectorScale = useRef(new Animated.Value(0.92)).current;

  // Underline indicator for the selector tabs
  const indicatorX = useRef(new Animated.Value(0)).current;
  const TAB_WIDTH = 78;

  useEffect(() => {
    const t = setTimeout(() => {
      setShowSelector(true);
      Animated.timing(logoOpacity, { toValue: 0, duration: 220, useNativeDriver: true }).start();
      Animated.parallel([
        Animated.timing(selectorOpacity, { toValue: 1, duration: 320, useNativeDriver: true }),
        Animated.spring(selectorScale, { toValue: 1, useNativeDriver: true, speed: 16, bounciness: 9 }),
      ]).start();
    }, 2000);
    return () => clearTimeout(t);
  }, []);

  const switchTab = (tab: 'forYou' | 'favorite') => {
    setFeedType(tab);
    Animated.spring(indicatorX, {
      toValue: tab === 'forYou' ? 0 : TAB_WIDTH,
      useNativeDriver: true,
      speed: 18,
      bounciness: 8,
    }).start();
  };

  return (
    <View className="flex-1" style={{ backgroundColor: theme.background }}>
      <StatusBar barStyle="light-content" />

      <Animated.View
        className="absolute top-0 left-0 right-0 z-50"
        style={{
          backgroundColor: theme.background,
          paddingTop: insets.top,
          height: HEADER_TOTAL,
          transform: [{ translateY: headerTranslateY }],
        }}
      >
        <View className="flex-row justify-between items-center px-5" style={{ height: HEADER_HEIGHT }}>
          <TouchableOpacity onPress={() => navigation.navigate('NewPost')}>
            <Ionicons name="add-circle-outline" size={30} color={theme.text} />
          </TouchableOpacity>

          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', height: 32 }}>
            {/* Logo, fading out */}
            <Animated.View style={{ position: 'absolute', opacity: logoOpacity }}>
              <Text className="text-2xl font-black italic" style={{ color: theme.text }}>copyandprompt</Text>
            </Animated.View>

            {/* Selector, fading + scaling in */}
            <Animated.View
              style={{
                position: 'absolute',
                opacity: selectorOpacity,
                transform: [{ scale: selectorScale }],
              }}
              pointerEvents={showSelector ? 'auto' : 'none'}
            >
              <View>
                <View className="flex-row">
                  <TouchableOpacity onPress={() => switchTab('forYou')} style={{ width: TAB_WIDTH, alignItems: 'center' }}>
                    <Text
                      className="font-bold text-base"
                      style={{ color: theme.text, opacity: feedType === 'forYou' ? 1 : 0.45 }}
                    >
                      {t('feed.forYou')}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => switchTab('favorite')} style={{ width: TAB_WIDTH, alignItems: 'center' }}>
                    <Text
                      className="font-bold text-base"
                      style={{ color: theme.text, opacity: feedType === 'favorite' ? 1 : 0.45 }}
                    >
                      {t('feed.favorite')}
                    </Text>
                  </TouchableOpacity>
                </View>
                <View style={{ height: 2, width: TAB_WIDTH, marginTop: 4 }}>
                  <Animated.View
                    style={{
                      height: 2,
                      width: 28,
                      borderRadius: 1,
                      backgroundColor: theme.primary,
                      marginLeft: (TAB_WIDTH - 28) / 2,
                      transform: [{ translateX: indicatorX }],
                    }}
                  />
                </View>
              </View>
            </Animated.View>
          </View>

          <TouchableOpacity onPress={() => navigation.navigate('Notifications')}>
            <Ionicons name="notifications-outline" size={30} color={theme.text} />
          </TouchableOpacity>
        </View>
      </Animated.View>

      <Animated.FlatList
        data={feed}
        renderItem={({ item, index }) => <FeedPost item={item} index={index} theme={theme} />}
        keyExtractor={(item) => item.id}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: true })}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingTop: HEADER_TOTAL + 12 }}
      />
    </View>
  );
}