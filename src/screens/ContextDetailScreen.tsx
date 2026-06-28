import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  Share,
  StyleSheet,
  Platform,
} from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useTranslation } from 'react-i18next';
import ApiService from '../services/ApiService';
import { Persona } from '../types';

export default function ContextDetailScreen({ route, navigation }: { route: any; navigation: any }) {
  const { context }: { context: Persona } = route.params;
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();

  const [saved, setSaved] = useState(false);

  const handleCopy = async () => {
    await Clipboard.setStringAsync(context.content || '');
    Alert.alert(t('common.success'), t('discover.copySuccessClipboard'));
  };

  const handleSave = async () => {
    try {
      // Try common method names on ApiService at runtime to avoid TypeScript compile errors
      const saveFn =
        (ApiService as any).saveContextToLibrary ||
        (ApiService as any).saveContext ||
        (ApiService as any).addContextToLibrary;
      if (!saveFn) throw new Error('save function not available on ApiService');
      await saveFn(context.id);
      setSaved(true);
      Alert.alert(t('discover.savedTitle'), t('discover.savedMessage', { title: context.title }));
    } catch {
      Alert.alert(t('common.error'), t('discover.saveError'));
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({ title: context.title, message: `${context.title}\n\n${context.content}` });
    } catch {}
  };

  const formattedDate = context.created_at
    ? new Date(context.created_at).toLocaleDateString(i18n.language === 'fr' ? 'fr-FR' : 'en-US', {
        year: 'numeric', month: 'long', day: 'numeric',
      })
    : '';

  return (
    <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top > 0 ? insets.top : 16 }}>
      {/* Nav bar */}
        <View style={styles.navBar}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={styles.navBack}>
            <Ionicons name="arrow-back" size={24} color={theme.text} />
          </TouchableOpacity>
          
          {/* MODIFICATION ICI : On utilise un label plus neutre ou le titre du contexte */}
          <Text style={[styles.navTitle, { color: theme.text }]} numberOfLines={1}>
            {t('contextDetail.title') || 'Context'} 
          </Text>
          
          <TouchableOpacity onPress={handleShare} style={styles.navBack}>
            <Ionicons name="share-social-outline" size={22} color={theme.text} />
          </TouchableOpacity>
        </View>

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 100 }}
      >
        {/* Category badge */}
        {context.category && (
          <View style={[styles.badge, { backgroundColor: '#7C3AED18' }]}>
            <Ionicons name="person-outline" size={12} color="#7C3AED" />
            <Text style={[styles.badgeText, { color: '#7C3AED' }]}>{context.category}</Text>
          </View>
        )}

        {/* Title */}
        <Text style={[styles.title, { color: theme.text }]}>{context.title}</Text>

        {/* Date */}
        {formattedDate ? (
          <Text style={[styles.date, { color: theme.subtext }]}>{formattedDate}</Text>
        ) : null}

        {/* Description */}
        {context.description ? (
          <View style={[styles.descriptionBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.descriptionLabel, { color: theme.subtext }]}>
              {t('contextDetail.descriptionLabel')}
            </Text>
            <Text style={[styles.descriptionText, { color: theme.text }]}>{context.description}</Text>
          </View>
        ) : null}

        {/* Content */}
        <View style={[styles.contentBox, { backgroundColor: theme.card, borderColor: theme.border }]}>
          <View style={styles.contentHeader}>
            <Text style={[styles.contentLabel, { color: theme.subtext }]}>
              {t('contextDetail.contentLabel')}
            </Text>
            <TouchableOpacity onPress={handleCopy} style={styles.copyInline}>
              <Ionicons name="copy-outline" size={16} color={theme.primary} />
              <Text style={[styles.copyInlineText, { color: theme.primary }]}>{t('common.copy')}</Text>
            </TouchableOpacity>
          </View>
          <Text style={[styles.contentText, { color: theme.text }]}>{context.content}</Text>
        </View>
      </ScrollView>

      {/* Bottom action bar */}
      <View
        style={[
          styles.bottomBar,
          { backgroundColor: theme.card, borderTopColor: theme.border, paddingBottom: insets.bottom + 12 },
        ]}
      >
        <TouchableOpacity onPress={handleCopy} style={[styles.bottomBtn, { borderColor: theme.border }]}>
          <Ionicons name="copy-outline" size={18} color={theme.text} />
          <Text style={[styles.bottomBtnText, { color: theme.text }]}>{t('common.copy')}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleSave}
          style={[styles.bottomBtnPrimary, { backgroundColor: theme.primary }]}
        >
          <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={18} color="#FFF" />
          <Text style={styles.bottomBtnPrimaryText}>{t(saved ? 'discover.saved' : 'common.save')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  navBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 8, marginBottom: 8,
  },
  navBack: { padding: 8 },
  navTitle: { fontSize: 16, fontWeight: '700', flex: 1, textAlign: 'center' },
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    alignSelf: 'flex-start', borderRadius: 20,
    paddingHorizontal: 10, paddingVertical: 4, marginBottom: 14,
  },
  badgeText: { fontSize: 12, fontWeight: '700' },
  title: { fontSize: 22, fontWeight: '800', lineHeight: 30, marginBottom: 8 },
  date: { fontSize: 12, marginBottom: 20 },
  descriptionBox: {
    borderRadius: 14, borderWidth: 1, padding: 16, marginBottom: 16,
  },
  descriptionLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 },
  descriptionText: { fontSize: 14, lineHeight: 22 },
  contentBox: {
    borderRadius: 14, borderWidth: 1, padding: 16, marginBottom: 16,
  },
  contentHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12,
  },
  contentLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8 },
  copyInline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  copyInlineText: { fontSize: 13, fontWeight: '600' },
  contentText: { fontSize: 14, lineHeight: 22 },
  bottomBar: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    flexDirection: 'row', gap: 12, paddingHorizontal: 20, paddingTop: 14,
    borderTopWidth: 1,
    ...Platform.select({
      ios: { shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.05, shadowRadius: 8 },
      android: { elevation: 8 },
    }),
  },
  bottomBtn: {
    flex: 1, height: 48, borderRadius: 24, borderWidth: 1.5,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8,
  },
  bottomBtnText: { fontSize: 14, fontWeight: '700' },
  bottomBtnPrimary: {
    flex: 2, height: 48, borderRadius: 24,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8,
  },
  bottomBtnPrimaryText: { fontSize: 14, fontWeight: '700', color: '#FFF' },
});