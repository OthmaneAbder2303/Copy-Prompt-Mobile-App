import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  Text,
  Alert,
  FlatList,
  Image,
  ScrollView,
  Animated,
  Modal,
  Pressable,
  Keyboard,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../../context/ThemeContext';
import { useAuth } from '../../../context/AuthContext';

type PromptFilter = 'personal' | 'shared' | 'general';

interface PromptItem {
  id: string;
  title: string;
  content: string;
  source: PromptFilter;
  tags?: string[];
  author?: { name: string };
  average_rating?: string;
  category?: string;
}

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const SHEET_HEIGHT = Math.round(SCREEN_HEIGHT * 0.78);

const MOCK_PROMPTS: PromptItem[] = [
  {
    id: 'p1',
    title: 'Convert product spec to user stories',
    content: 'Transform any product specification document into well-structured, developer-ready user stories with acceptance criteria.',
    source: 'personal',
    tags: ['product', 'agile'],
    author: { name: 'You' },
    average_rating: '4.8',
    category: 'productivity',
  },
  {
    id: 'p2',
    title: 'Generate onboarding emails',
    content: 'Create a sequence of personalized onboarding emails that guide new users through key features and drive activation.',
    source: 'shared',
    tags: ['email', 'marketing'],
    author: { name: 'Team' },
    average_rating: '4.5',
    category: 'marketing',
  },
  {
    id: 'p3',
    title: 'Create marketing plan outline',
    content: 'Build a comprehensive go-to-market plan with positioning, channels, budget allocation and KPI tracking framework.',
    source: 'general',
    tags: ['marketing', 'strategy'],
    author: { name: 'Community' },
    average_rating: '4.2',
    category: 'business',
  },
  {
    id: 'p4',
    title: 'Code review checklist',
    content: 'A systematic checklist to evaluate pull requests for readability, performance, security and maintainability.',
    source: 'personal',
    tags: ['dev', 'review'],
    author: { name: 'You' },
    average_rating: '4.9',
    category: 'engineering',
  },
  {
    id: 'p5',
    title: 'Weekly team retrospective',
    content: 'Facilitate a structured retrospective to surface blockers, celebrate wins and align on improvements.',
    source: 'shared',
    tags: ['team', 'agile'],
    author: { name: 'Team' },
    average_rating: '4.6',
    category: 'productivity',
  },
];

// ── Section wrapper ────────────────────────────────────────────────────────
function Section({
  label,
  badge,
  children,
  theme,
}: {
  label: string;
  badge?: React.ReactNode;
  children: React.ReactNode;
  theme: any;
}) {
  return (
    <View style={{ marginBottom: 20 }}>
      {/* Section header row */}
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
        <Text
          style={{
            fontSize: 11,
            fontWeight: '600',
            color: theme.subtext,
            textTransform: 'uppercase',
            letterSpacing: 0.7,
          }}
        >
          {label}
        </Text>
        {badge}
      </View>
      {/* Section box */}
      <View
        style={{
          borderWidth: 1,
          borderColor: theme.border,
          borderRadius: 14,
          padding: 12,
          backgroundColor: theme.card,
        }}
      >
        {children}
      </View>
    </View>
  );
}

// ── Required badge ─────────────────────────────────────────────────────────
function RequiredBadge({ theme }: { theme: any }) {
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        marginLeft: 6,
        paddingHorizontal: 7,
        paddingVertical: 2,
        borderRadius: 20,
        backgroundColor: `${theme.primary}14`,
        borderWidth: 1,
        borderColor: `${theme.primary}30`,
      }}
    >
      <Ionicons name="alert-circle-outline" size={10} color={theme.primary} style={{ marginRight: 3 }} />
      <Text style={{ fontSize: 10, fontWeight: '600', color: theme.primary }}>Required</Text>
    </View>
  );
}

export default function NewPostScreen({ navigation }: any) {
  const { theme, isDarkMode } = useTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();

  const [desc, setDesc] = useState('');

  // Multi-prompt state (replaces single selectedPrompt)
  const [selectedPrompts, setSelectedPrompts] = useState<PromptItem[]>([]);

  // Prompt sheet state
  const [sheetVisible, setSheetVisible] = useState(false);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<PromptFilter>('personal');
  const [results, setResults] = useState<PromptItem[]>(
    MOCK_PROMPTS.filter((p) => p.source === 'personal')
  );

  // Assets sheet state
  const [assetsMenuVisible, setAssetsMenuVisible] = useState(false);
  const [assets, setAssets] = useState<{ uri: string; type: 'image' | 'video' | 'pdf' }[]>([]);
  const isPickerActive = useRef(false);

  // Animations
  const sheetTranslateY = useRef(new Animated.Value(SHEET_HEIGHT)).current;
  const sheetBackdrop = useRef(new Animated.Value(0)).current;
  const assetsMenuAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    (async () => {
      try {
        const lib = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (lib.status !== 'granted') {
          Alert.alert('Permissions required', 'Permission to access media library is required.');
        }
        await ImagePicker.requestCameraPermissionsAsync();
      } catch (e) {
        console.warn('Permission request failed', e);
      }
    })();
  }, []);

  // ── Prompt sheet ───────────────────────────────────────────────────────
  const openSheet = () => {
    Keyboard.dismiss();
    setSheetVisible(true);
    Animated.parallel([
      Animated.spring(sheetTranslateY, {
        toValue: 0,
        useNativeDriver: true,
        damping: 18,
        mass: 0.9,
        stiffness: 140,
      }),
      Animated.timing(sheetBackdrop, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeSheet = () => {
    Animated.parallel([
      Animated.timing(sheetTranslateY, {
        toValue: SHEET_HEIGHT,
        duration: 220,
        useNativeDriver: true,
      }),
      Animated.timing(sheetBackdrop, {
        toValue: 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start(() => setSheetVisible(false));
  };

  // ── Assets menu ────────────────────────────────────────────────────────
  const openAssetsMenu = () => {
    Keyboard.dismiss();
    setAssetsMenuVisible(true);
    Animated.spring(assetsMenuAnim, {
      toValue: 1,
      useNativeDriver: true,
      damping: 16,
      mass: 0.7,
      stiffness: 180,
    }).start();
  };

  const closeAssetsMenu = () => {
    Animated.timing(assetsMenuAnim, {
      toValue: 0,
      duration: 160,
      useNativeDriver: true,
    }).start(() => setAssetsMenuVisible(false));
  };

  const pickFromGallery = async () => {
    closeAssetsMenu();
    if (isPickerActive.current) return;
    isPickerActive.current = true;
    try {
      const result: any = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        allowsMultipleSelection: false,
        quality: 0.8,
      });
      const cancelled = result.cancelled ?? result.canceled;
      const asset = result.assets ? result.assets[0] : result;
      if (!cancelled && asset?.uri) {
        const type = asset.type === 'video' || asset.mediaType === 'video' ? 'video' : 'image';
        setAssets((prev) => [...prev, { uri: asset.uri, type }]);
      }
    } catch (e) {
      console.error('Gallery pick error', e);
    } finally {
      isPickerActive.current = false;
    }
  };

  const pickFromCamera = async () => {
    closeAssetsMenu();
    if (isPickerActive.current) return;
    isPickerActive.current = true;
    try {
      const result: any = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images', 'videos'],
        quality: 0.8,
      });
      const cancelled = result.cancelled ?? result.canceled;
      const asset = result.assets ? result.assets[0] : result;
      if (!cancelled && asset?.uri) {
        const type = asset.type === 'video' || asset.mediaType === 'video' ? 'video' : 'image';
        setAssets((prev) => [...prev, { uri: asset.uri, type }]);
      }
    } catch (e) {
      console.error('Camera pick error', e);
    } finally {
      isPickerActive.current = false;
    }
  };

  const pickDocument = async () => {
    closeAssetsMenu();
    if (isPickerActive.current) return;
    isPickerActive.current = true;
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: '*/*' });
      if (res.type === 'success' && res.uri) {
        const isPdf = res.name?.toLowerCase().endsWith('.pdf');
        setAssets((prev) => [...prev, { uri: res.uri, type: isPdf ? 'pdf' : 'image' }]);
      }
    } catch (e) {
      console.error('Document pick error', e);
    } finally {
      isPickerActive.current = false;
    }
  };

  const removeAsset = (idx: number) => setAssets((prev) => prev.filter((_, i) => i !== idx));

  // ── Prompt search/filter ───────────────────────────────────────────────
  const performSearch = (q: string, activeFilter: PromptFilter = filter) => {
    setQuery(q);
    const filtered = MOCK_PROMPTS.filter((p) => {
      const matchesFilter = activeFilter === 'general' ? true : p.source === activeFilter;
      const matchesQuery =
        q.trim() === '' ||
        p.title.toLowerCase().includes(q.toLowerCase()) ||
        p.content.toLowerCase().includes(q.toLowerCase()) ||
        (p.tags || []).some((t) => t.toLowerCase().includes(q.toLowerCase()));
      return matchesFilter && matchesQuery;
    });
    setResults(filtered);
  };

  const handleFilterChange = (f: PromptFilter) => {
    setFilter(f);
    performSearch(query, f);
  };

  // Toggle prompt selection (multi-select)
  const togglePrompt = (item: PromptItem) => {
    setSelectedPrompts((prev) =>
      prev.find((p) => p.id === item.id)
        ? prev.filter((p) => p.id !== item.id)
        : [...prev, item]
    );
  };

  const removePrompt = (id: string) =>
    setSelectedPrompts((prev) => prev.filter((p) => p.id !== id));

  // ── Continue ───────────────────────────────────────────────────────────
  const canContinue = selectedPrompts.length > 0 && desc.trim().length > 0;

  const handleContinue = () => {
    if (selectedPrompts.length === 0) {
      Alert.alert('Prompt requis', 'Sélectionnez au moins un prompt avant de continuer.');
      return;
    }
    if (!desc.trim()) {
      Alert.alert('Description manquante', 'Ajoutez une description avant de continuer.');
      return;
    }
    navigation.navigate('ReviewPost', {
      description: desc.trim(),
      selectedPrompts,
      assets,
    });
  };

  const filterButtons: { key: PromptFilter; label: string; icon: string }[] = [
    { key: 'personal', label: 'Mine', icon: 'person-outline' },
    { key: 'shared', label: 'Shared', icon: 'people-outline' },
    { key: 'general', label: 'General', icon: 'globe-outline' },
  ];

  const backdropOpacity = sheetBackdrop.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.45],
  });

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 16,
          paddingTop: insets.top + 8,
          paddingBottom: 12,
          borderBottomWidth: 1,
          borderBottomColor: theme.border,
          backgroundColor: theme.card,
        }}
      >
        <TouchableOpacity onPress={() => navigation.goBack()} style={{ padding: 4 }}>
          <Ionicons name="close" size={24} color={theme.text} />
        </TouchableOpacity>
        <Text style={{ fontSize: 16, fontWeight: '700', color: theme.text }}>New Post</Text>
        <TouchableOpacity
          onPress={handleContinue}
          disabled={!canContinue}
          style={{
            paddingHorizontal: 16,
            paddingVertical: 7,
            borderRadius: 20,
            backgroundColor: canContinue ? theme.primary : theme.border,
          }}
        >
          <Text style={{ fontSize: 13, fontWeight: '700', color: canContinue ? '#FFF' : theme.subtext }}>
            Next
          </Text>
        </TouchableOpacity>
      </View>

      {/* ── Scrollable body ────────────────────────────────────────────── */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: 12 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >

        {/* ── SECTION: Prompt ─────────────────────────────────────────── */}
        <Section
          label="Prompt"
          badge={selectedPrompts.length === 0 ? <RequiredBadge theme={theme} /> : null}
          theme={theme}
        >
          {/* Search trigger */}
          <TouchableOpacity
            onPress={openSheet}
            activeOpacity={0.75}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: theme.background,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: theme.border,
              paddingHorizontal: 10,
              height: 40,
              marginBottom: selectedPrompts.length > 0 ? 10 : 0,
            }}
          >
            <Ionicons name="search-outline" size={15} color={theme.subtext} style={{ marginRight: 7 }} />
            <Text style={{ fontSize: 13, color: theme.subtext, flex: 1 }}>Search prompts…</Text>
            <Ionicons name="chevron-down-outline" size={14} color={theme.subtext} />
          </TouchableOpacity>

          {/* Selected prompt chips */}
          {selectedPrompts.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 7, alignItems: 'center' }}>
              {selectedPrompts.map((p) => (
                <View
                  key={p.id}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    paddingLeft: 10,
                    paddingRight: 6,
                    paddingVertical: 5,
                    borderRadius: 20,
                    backgroundColor: `${theme.primary}14`,
                    borderWidth: 1,
                    borderColor: `${theme.primary}40`,
                    maxWidth: 220,
                  }}
                >
                  <Ionicons name="link-outline" size={12} color={theme.primary} style={{ marginRight: 5 }} />
                  <Text
                    numberOfLines={1}
                    style={{ fontSize: 12, fontWeight: '600', color: theme.primary, flex: 1 }}
                  >
                    {p.title}
                  </Text>
                  <TouchableOpacity onPress={() => removePrompt(p.id)} style={{ marginLeft: 5 }}>
                    <Ionicons name="close-circle" size={15} color={theme.primary} />
                  </TouchableOpacity>
                </View>
              ))}
              {/* Add more */}
              <TouchableOpacity
                onPress={openSheet}
                style={{
                  width: 28,
                  height: 28,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: theme.border,
                  borderStyle: 'dashed',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="add-outline" size={16} color={theme.subtext} />
              </TouchableOpacity>
            </View>
          )}
        </Section>

        {/* ── SECTION: Description ────────────────────────────────────── */}
        <Section label="Description" theme={theme}>
          <TextInput
            placeholder="What's on your mind?"
            placeholderTextColor={theme.subtext}
            multiline
            value={desc}
            onChangeText={setDesc}
            style={{
              color: theme.text,
              fontSize: 15,
              lineHeight: 22,
              textAlignVertical: 'top',
              minHeight: 90,
              backgroundColor: theme.background,
              borderRadius: 10,
              borderWidth: 1,
              borderColor: theme.border,
              padding: 10,
              marginBottom: 6,
            }}
          />
          <Text style={{ fontSize: 11, color: theme.subtext, textAlign: 'right' }}>
            {desc.length} chars
          </Text>
        </Section>

        {/* ── SECTION: Assets ─────────────────────────────────────────── */}
        <Section label="Assets" theme={theme}>
          {/* Upload button */}
          <TouchableOpacity
            onPress={openAssetsMenu}
            activeOpacity={0.75}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              borderWidth: 1,
              borderStyle: 'dashed',
              borderColor: theme.border,
              borderRadius: 10,
              padding: 14,
              backgroundColor: theme.background,
            }}
          >
            <Ionicons name="cloud-upload-outline" size={19} color={theme.primary} />
            <View>
              <Text style={{ fontSize: 13, fontWeight: '600', color: theme.text }}>
                PNG / PDF / Video
                {assets.length > 0 ? `  (${assets.length})` : ''}
              </Text>
              <Text style={{ fontSize: 11, color: theme.subtext }}>Tap to attach files</Text>
            </View>
          </TouchableOpacity>

          {/* Previews */}
          {assets.length > 0 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={{ marginTop: 10 }}
              contentContainerStyle={{ gap: 8 }}
            >
              {assets.map((item, idx) => (
                <View key={`${item.uri}-${idx}`} style={{ position: 'relative' }}>
                  {item.type === 'image' && (
                    <Image source={{ uri: item.uri }} style={{ width: 60, height: 60, borderRadius: 10 }} />
                  )}
                  {item.type === 'video' && (
                    <View
                      style={{
                        width: 60,
                        height: 60,
                        borderRadius: 10,
                        backgroundColor: '#111',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ionicons name="videocam" size={20} color="#FFF" />
                    </View>
                  )}
                  {item.type === 'pdf' && (
                    <View
                      style={{
                        width: 60,
                        height: 60,
                        borderRadius: 10,
                        backgroundColor: isDarkMode ? '#1C1C1E' : '#F3F4F6',
                        alignItems: 'center',
                        justifyContent: 'center',
                        borderWidth: 1,
                        borderColor: theme.border,
                      }}
                    >
                      <Ionicons name="document-text" size={20} color={theme.primary} />
                    </View>
                  )}
                  <TouchableOpacity
                    onPress={() => removeAsset(idx)}
                    style={{
                      position: 'absolute',
                      top: -5,
                      right: -5,
                      backgroundColor: '#FF3B30',
                      borderRadius: 8,
                      width: 16,
                      height: 16,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons name="close" size={10} color="#FFF" />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          )}
        </Section>

      </ScrollView>

      {/* ── Footer: Continue button ─────────────────────────────────────── */}
      <View
        style={{
          paddingHorizontal: 16,
          paddingTop: 12,
          paddingBottom: insets.bottom + 12,
          borderTopWidth: 1,
          borderTopColor: theme.border,
          backgroundColor: theme.card,
        }}
      >
        <TouchableOpacity
          onPress={handleContinue}
          disabled={!canContinue}
          activeOpacity={0.85}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            backgroundColor: canContinue ? theme.primary : theme.border,
            borderRadius: 14,
            paddingVertical: 14,
          }}
        >
          <Ionicons name="send-outline" size={17} color={canContinue ? '#FFF' : theme.subtext} />
          <Text
            style={{
              fontSize: 15,
              fontWeight: '700',
              color: canContinue ? '#FFF' : theme.subtext,
            }}
          >
            Continue
          </Text>
        </TouchableOpacity>
      </View>

      {/* ── Assets popover ──────────────────────────────────────────────── */}
      <Modal visible={assetsMenuVisible} transparent animationType="none" onRequestClose={closeAssetsMenu}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.3)' }} onPress={closeAssetsMenu}>
          <View style={{ flex: 1, justifyContent: 'flex-end' }}>
            <Animated.View
              style={{
                backgroundColor: theme.card,
                borderTopLeftRadius: 20,
                borderTopRightRadius: 20,
                paddingBottom: insets.bottom + 16,
                paddingTop: 8,
                opacity: assetsMenuAnim,
                transform: [
                  {
                    translateY: assetsMenuAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [60, 0],
                    }),
                  },
                ],
              }}
            >
              <View
                style={{
                  width: 36,
                  height: 4,
                  borderRadius: 2,
                  backgroundColor: theme.border,
                  alignSelf: 'center',
                  marginVertical: 8,
                }}
              />
              {[
                { icon: 'image-outline', label: 'Photo Library', action: pickFromGallery },
                { icon: 'camera-outline', label: 'Camera', action: pickFromCamera },
                { icon: 'videocam-outline', label: 'Video', action: pickFromGallery },
                { icon: 'folder-open-outline', label: 'Files / PDF', action: pickDocument },
              ].map((opt) => (
                <TouchableOpacity
                  key={opt.label}
                  onPress={opt.action}
                  style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14 }}
                  activeOpacity={0.7}
                >
                  <View
                    style={{
                      width: 36,
                      height: 36,
                      borderRadius: 18,
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginRight: 14,
                      backgroundColor: `${theme.primary}18`,
                    }}
                  >
                    <Ionicons name={opt.icon as any} size={18} color={theme.primary} />
                  </View>
                  <Text style={{ fontSize: 15, fontWeight: '500', color: theme.text }}>{opt.label}</Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                onPress={closeAssetsMenu}
                style={{
                  alignItems: 'center',
                  paddingVertical: 14,
                  marginTop: 8,
                  borderTopWidth: 1,
                  borderTopColor: theme.border,
                }}
              >
                <Text style={{ fontSize: 15, fontWeight: '700', color: theme.subtext }}>Cancel</Text>
              </TouchableOpacity>
            </Animated.View>
          </View>
        </Pressable>
      </Modal>

      {/* ── Prompt bottom sheet ─────────────────────────────────────────── */}
      <Modal visible={sheetVisible} transparent animationType="none" onRequestClose={closeSheet}>
        <View style={{ flex: 1 }}>
          <Animated.View
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: '#000',
              opacity: backdropOpacity,
            }}
          >
            <Pressable style={{ flex: 1 }} onPress={closeSheet} />
          </Animated.View>

          <Animated.View
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              height: SHEET_HEIGHT,
              backgroundColor: theme.background,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              transform: [{ translateY: sheetTranslateY }],
              overflow: 'hidden',
            }}
          >
            {/* Handle */}
            <View
              style={{
                width: 40,
                height: 5,
                borderRadius: 3,
                backgroundColor: theme.border,
                alignSelf: 'center',
                marginTop: 10,
                marginBottom: 6,
              }}
            />

            {/* Sheet header */}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 20,
                paddingTop: 4,
                paddingBottom: 12,
              }}
            >
              <View>
                <Text style={{ fontSize: 16, fontWeight: '700', color: theme.text }}>Select prompts</Text>
                {selectedPrompts.length > 0 && (
                  <Text style={{ fontSize: 12, color: theme.primary, marginTop: 1 }}>
                    {selectedPrompts.length} selected
                  </Text>
                )}
              </View>
              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                {selectedPrompts.length > 0 && (
                  <TouchableOpacity
                    onPress={closeSheet}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 6,
                      borderRadius: 20,
                      backgroundColor: theme.primary,
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '700', color: '#FFF' }}>Done</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity onPress={closeSheet}>
                  <Ionicons name="close" size={22} color={theme.subtext} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Search bar */}
            <View style={{ paddingHorizontal: 20 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  borderRadius: 12,
                  paddingHorizontal: 12,
                  height: 42,
                  marginBottom: 10,
                  backgroundColor: theme.card,
                  borderWidth: 1,
                  borderColor: theme.border,
                }}
              >
                <Ionicons name="search-outline" size={16} color={theme.subtext} style={{ marginRight: 8 }} />
                <TextInput
                  placeholder="Search prompts…"
                  placeholderTextColor={theme.subtext}
                  value={query}
                  onChangeText={(q) => performSearch(q)}
                  style={{ flex: 1, color: theme.text, fontSize: 14 }}
                />
                {query.length > 0 && (
                  <TouchableOpacity onPress={() => performSearch('')}>
                    <Ionicons name="close-circle" size={16} color={theme.subtext} />
                  </TouchableOpacity>
                )}
              </View>

              {/* Filter pills */}
              <View style={{ flexDirection: 'row', marginBottom: 12, gap: 8 }}>
                {filterButtons.map(({ key, label, icon }) => {
                  const active = filter === key;
                  return (
                    <TouchableOpacity
                      key={key}
                      onPress={() => handleFilterChange(key)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        paddingHorizontal: 12,
                        paddingVertical: 7,
                        borderRadius: 20,
                        backgroundColor: active ? theme.primary : theme.card,
                        borderWidth: 1,
                        borderColor: active ? theme.primary : theme.border,
                      }}
                    >
                      <Ionicons
                        name={icon as any}
                        size={13}
                        color={active ? '#FFF' : theme.subtext}
                        style={{ marginRight: 4 }}
                      />
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '600',
                          color: active ? '#FFF' : theme.text,
                        }}
                      >
                        {label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Results */}
            {results.length === 0 ? (
              <View style={{ alignItems: 'center', paddingTop: 40 }}>
                <Ionicons name="search-outline" size={30} color={theme.subtext} />
                <Text style={{ fontSize: 14, color: theme.subtext, marginTop: 8 }}>No prompts found</Text>
              </View>
            ) : (
              <FlatList
                data={results}
                keyExtractor={(i) => i.id}
                contentContainerStyle={{
                  paddingHorizontal: 20,
                  paddingBottom: insets.bottom + 24,
                  gap: 8,
                }}
                renderItem={({ item }) => {
                  const isSelected = !!selectedPrompts.find((p) => p.id === item.id);
                  return (
                    <TouchableOpacity
                      activeOpacity={0.85}
                      onPress={() => togglePrompt(item)}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        borderRadius: 12,
                        paddingHorizontal: 14,
                        paddingVertical: 13,
                        backgroundColor: isSelected
                          ? isDarkMode ? `${theme.primary}22` : `${theme.primary}0f`
                          : theme.card,
                        borderWidth: isSelected ? 1.5 : 1,
                        borderColor: isSelected ? theme.primary : theme.border,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, paddingRight: 12 }}>
                        <Ionicons
                          name="link-outline"
                          size={15}
                          color={isSelected ? theme.primary : theme.subtext}
                          style={{ marginRight: 10 }}
                        />
                        <Text
                          numberOfLines={1}
                          style={{
                            fontSize: 14,
                            fontWeight: '600',
                            flex: 1,
                            color: isSelected ? theme.primary : theme.text,
                          }}
                        >
                          {item.title}
                        </Text>
                      </View>
                      {isSelected
                        ? <Ionicons name="checkmark-circle" size={20} color={theme.primary} />
                        : <Ionicons name="add-circle-outline" size={20} color={theme.subtext} />
                      }
                    </TouchableOpacity>
                  );
                }}
              />
            )}
          </Animated.View>
        </View>
      </Modal>
    </View>
  );
}