import React from 'react';
import { View, Text, TouchableOpacity, Image, ScrollView, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../context/ThemeContext';
import { useAuth } from '../../../context/AuthContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const { width } = Dimensions.get('window');
const MEDIA_PREVIEW_SIZE = Math.min(150, width * 0.45);

export default function ReviewPostScreen({ navigation, route }: any) {
  const { theme, isDarkMode } = useTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();

  const {
    description = '',
    selectedPrompts = [],
    assets = [],
  } = route.params || {};

  const username = user?.name || user?.username || 'You';
  const avatarUri =
    (user as any)?.avatar || `https://i.pravatar.cc/100?u=${encodeURIComponent(username)}`;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 24 }}
    >
      {/* ── Header ───────────────────────────────────────────────────────── */}
      <View style={{ paddingHorizontal: 20, paddingBottom: 8 }}>
        <Text style={{ fontSize: 20, fontWeight: '700', color: theme.text, marginBottom: 2 }}>
          Review your post
        </Text>
        <Text style={{ fontSize: 12, color: theme.subtext }}>
          Check everything looks good before posting.
        </Text>
      </View>

      {/* ── Post card ────────────────────────────────────────────────────── */}
      <View
        style={{
          marginHorizontal: 20,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: theme.border,
          backgroundColor: theme.card,
          overflow: 'hidden',
          marginBottom: 16,
        }}
      >
        {/* Author row */}
        <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14, paddingBottom: 10 }}>
          <Image
            source={{ uri: avatarUri }}
            style={{ width: 36, height: 36, borderRadius: 18, marginRight: 10 }}
          />
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 14, fontWeight: '700', color: theme.text }}>{username}</Text>
            <Text style={{ fontSize: 11, color: theme.subtext }}>Just now</Text>
          </View>
        </View>

        {/* Description */}
        {description ? (
          <View style={{ paddingHorizontal: 14, paddingBottom: 12 }}>
            <Text style={{ fontSize: 14, lineHeight: 20, color: theme.text }}>{description}</Text>
          </View>
        ) : null}

        {/* Media previews */}
        {assets.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 14, paddingBottom: 14, gap: 10 }}
          >
            {assets.map((a: any, idx: number) => (
              <View key={`${a.uri}-${idx}`}>
                {a.type === 'image' && (
                  <Image
                    source={{ uri: a.uri }}
                    style={{ width: MEDIA_PREVIEW_SIZE, height: MEDIA_PREVIEW_SIZE, borderRadius: 10 }}
                  />
                )}
                {a.type === 'video' && (
                  <View
                    style={{
                      width: MEDIA_PREVIEW_SIZE,
                      height: MEDIA_PREVIEW_SIZE,
                      borderRadius: 10,
                      backgroundColor: '#111',
                      justifyContent: 'center',
                      alignItems: 'center',
                    }}
                  >
                    <Ionicons name="videocam" size={28} color="#FFF" />
                  </View>
                )}
                {a.type === 'pdf' && (
                  <View
                    style={{
                      width: MEDIA_PREVIEW_SIZE,
                      height: MEDIA_PREVIEW_SIZE,
                      borderRadius: 10,
                      backgroundColor: isDarkMode ? '#1C1C1E' : '#F3F4F6',
                      justifyContent: 'center',
                      alignItems: 'center',
                      borderWidth: 1,
                      borderColor: theme.border,
                    }}
                  >
                    <Ionicons name="document-text" size={32} color={theme.primary} />
                  </View>
                )}
              </View>
            ))}
          </ScrollView>
        )}

        {/* Prompts section */}
        {selectedPrompts.length > 0 && (
          <View
            style={{
              borderTopWidth: 1,
              borderTopColor: theme.border,
              padding: 14,
              gap: 8,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 2 }}>
              <Ionicons name="link-outline" size={13} color={theme.subtext} style={{ marginRight: 5 }} />
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '600',
                  color: theme.subtext,
                  textTransform: 'uppercase',
                  letterSpacing: 0.6,
                }}
              >
                {selectedPrompts.length === 1 ? 'Attached prompt' : `${selectedPrompts.length} attached prompts`}
              </Text>
            </View>

            {selectedPrompts.map((p: any) => (
              <View
                key={p.id}
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  backgroundColor: `${theme.primary}0d`,
                  borderRadius: 10,
                  borderWidth: 1,
                  borderColor: `${theme.primary}30`,
                  padding: 10,
                }}
              >
                <Ionicons
                  name="link"
                  size={13}
                  color={theme.primary}
                  style={{ marginRight: 8, marginTop: 2 }}
                />
                <View style={{ flex: 1 }}>
                  <Text
                    style={{ fontSize: 13, fontWeight: '600', color: theme.primary, marginBottom: 2 }}
                    numberOfLines={1}
                  >
                    {p.title}
                  </Text>
                  {p.content ? (
                    <Text style={{ fontSize: 12, color: theme.subtext, lineHeight: 17 }} numberOfLines={2}>
                      {p.content}
                    </Text>
                  ) : null}
                </View>
              </View>
            ))}
          </View>
        )}
      </View>

      {/* ── Actions ──────────────────────────────────────────────────────── */}
      <View style={{ flexDirection: 'row', paddingHorizontal: 20, gap: 12 }}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={{
            flex: 1,
            alignItems: 'center',
            paddingVertical: 14,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: theme.border,
          }}
        >
          <Text style={{ fontWeight: '700', color: theme.text }}>Edit</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={{
            flex: 1,
            alignItems: 'center',
            paddingVertical: 14,
            borderRadius: 14,
            backgroundColor: theme.primary,
          }}
          onPress={() => {/* TODO: publish logic */}}
        >
          <Text style={{ fontWeight: '700', color: '#FFF' }}>Post</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}