import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  Share,
  StyleSheet,
  Platform,
  Animated,
  Easing,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  ActivityIndicator,
} from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useTranslation } from 'react-i18next';
import ApiService from '../services/ApiService';
import { Persona } from '../types';

// ─── Fade + slide-up reveal ──────────────────────────────────────────────────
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

// ─── Press scale wrapper ─────────────────────────────────────────────────────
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

// ─── Pulsing ring behind the category dot (uses theme.primary only) ─────────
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

// ─── Flash animation value (interpolated by caller against theme colors) ────
function useFlash() {
  const flash = useRef(new Animated.Value(0)).current;
  const trigger = () => {
    flash.setValue(1);
    Animated.timing(flash, { toValue: 0, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: false }).start();
  };
  return { flash, trigger };
}

export default function ContextDetailScreen({ route, navigation }: { route: any; navigation: any }) {
  // ── On récupère un flag isOwner explicite, transmis par l'écran appelant
  // (ProfileScreen / UserProfileScreen), qui sait déjà de façon fiable si
  // le contexte affiché appartient à l'utilisateur courant.
  const {
    context: initialContext,
    isOwner: isOwnerParam,
  }: { context: Persona; isOwner?: boolean } = route.params;

  const { theme } = useTheme();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const { language } = useLanguage();

  // Copie locale du context affiché : permet de refléter une modif/suppression
  // sans attendre un refetch complet de l'écran précédent.
  const [personaData, setPersonaData] = useState<Persona>(initialContext);

  // ── Priorité au flag explicite isOwnerParam s'il est fourni. Sinon
  // (rétro-compatibilité si un appelant ne le passe pas encore), on retombe
  // sur la détection par comparaison de champs, avec une comparaison souple
  // (String()) pour éviter les faux négatifs number vs string.
  const isOwner =
    isOwnerParam !== undefined
      ? isOwnerParam
      : !!user &&
        (
          [
            (personaData as any).user_id,
            (personaData as any).owner_id,
            (personaData as any).created_by,
            (personaData as any).userId,
            (personaData as any).user?.id,
          ].some(v => v !== undefined && v !== null && String(v) === String(user.id))
          || (personaData as any).isOwner === true
        );

  const [saved, setSaved] = useState(false);
  const [copiedInline, setCopiedInline] = useState(false);

  // ── Edition ──────────────────────────────────────────────────────────────
  const [editVisible, setEditVisible] = useState(false);
  const [editTitle, setEditTitle] = useState(initialContext.title || '');
  const [editDescription, setEditDescription] = useState(initialContext.description || '');
  const [editContent, setEditContent] = useState(initialContext.content || '');
  const [editCategory, setEditCategory] = useState(initialContext.category || '');
  const [savingEdit, setSavingEdit] = useState(false);

  // ── Suppression ──────────────────────────────────────────────────────────
  const [deleting, setDeleting] = useState(false);

  const scrollY = useRef(new Animated.Value(0)).current;
  const navAnim = useReveal(0, -8);
  const badgeAnim = useReveal(80);
  const titleAnim = useReveal(150);
  const descAnim = useReveal(220);
  const contentAnim = useReveal(290);
  const actionsAnim = useReveal(360);

  const { flash: contentFlash, trigger: triggerContentFlash } = useFlash();
  const saveBounce = useRef(new Animated.Value(1)).current;

  const headerOpacity = scrollY.interpolate({
    inputRange: [0, 60, 100],
    outputRange: [0, 0, 1],
    extrapolate: 'clamp',
  });

  const handleCopy = async (fromContent = false) => {
    await Clipboard.setStringAsync(personaData.content || '');
    if (fromContent) {
      triggerContentFlash();
      setCopiedInline(true);
      setTimeout(() => setCopiedInline(false), 1600);
    } else {
      Alert.alert(t('common.success'), t('discover.copySuccessClipboard'));
    }
  };

  const handleSave = async () => {
    try {
      const saveFn =
        (ApiService as any).saveContextToLibrary ||
        (ApiService as any).saveContext ||
        (ApiService as any).addContextToLibrary;
      if (!saveFn) throw new Error('save function not available on ApiService');
      await saveFn(personaData.id);
      setSaved(true);
      Animated.sequence([
        Animated.spring(saveBounce, { toValue: 1.18, useNativeDriver: true, speed: 40, bounciness: 12 }),
        Animated.spring(saveBounce, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 8 }),
      ]).start();
      Alert.alert(t('discover.savedTitle'), t('discover.savedMessage', { title: personaData.title }));
    } catch {
      Alert.alert(t('common.error'), t('discover.saveError'));
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({ title: personaData.title, message: `${personaData.title}\n\n${personaData.content}` });
    } catch {}
  };

  const openEditModal = () => {
    setEditTitle(personaData.title || '');
    setEditDescription(personaData.description || '');
    setEditContent(personaData.content || '');
    setEditCategory(personaData.category || '');
    setEditVisible(true);
  };

  const handleUpdate = async () => {
    if (!editTitle.trim() || !editContent.trim()) {
      Alert.alert(t('common.error'), t('contextDetail.editRequiredFields'));
      return;
    }
    try {
      setSavingEdit(true);
      const updates: Partial<Persona> = {
        title: editTitle.trim(),
        description: editDescription.trim() ? editDescription.trim() : (null as any),
        content: editContent.trim(),
        category: editCategory.trim() ? editCategory.trim() : (null as any),
      };
      const updated = await ApiService.updatePersona(personaData.id, updates);
      setPersonaData(updated);
      setEditVisible(false);
      Alert.alert(t('common.success'), t('contextDetail.updateSuccess'));
    } catch {
      Alert.alert(t('common.error'), t('contextDetail.updateError'));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      t('contextDetail.deleteTitle'),
      t('contextDetail.deleteMessage'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: async () => {
            try {
              setDeleting(true);
              await ApiService.deletePersona(personaData.id);
              navigation.goBack();
            } catch {
              Alert.alert(t('common.error'), t('contextDetail.deleteError'));
            } finally {
              setDeleting(false);
            }
          },
        },
      ]
    );
  };

  const formattedDate = personaData.created_at
    ? new Date(personaData.created_at).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', {
        year: 'numeric', month: 'long', day: 'numeric',
      })
    : '';

  // N'affiche "modifié le" que si la maj est distincte de la création (>1min d'écart)
  const wasEdited =
    !!personaData.updated_at &&
    !!personaData.created_at &&
    new Date(personaData.updated_at).getTime() - new Date(personaData.created_at).getTime() > 60000;

  const formattedUpdatedDate = wasEdited
    ? new Date(personaData.updated_at as string).toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', {
        year: 'numeric', month: 'long', day: 'numeric',
      })
    : '';

  const contentFlashBg = contentFlash.interpolate({
    inputRange: [0, 1],
    outputRange: [theme.card, `${theme.primary}1F`],
  });

  const dangerColor = (theme as any).danger || (theme as any).error || '#E5484D';

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      {/* Sticky header background, fades in on scroll */}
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

      {/* Ambient wash behind hero, built only from theme.primary */}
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

      {/* Nav bar */}
      <Animated.View style={[styles.navBar, { paddingTop: insets.top > 0 ? insets.top + 6 : 16, zIndex: 10 }, navAnim]}>
        <Pressable onPress={() => navigation.goBack()} style={[styles.navIconBtn, { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 }]}>
          <Ionicons name="arrow-back" size={20} color={theme.text} />
        </Pressable>

        <Text style={[styles.navTitle, { color: theme.text }]} numberOfLines={1}>
          {t('contextDetail.title')}
        </Text>

        <Pressable onPress={handleShare} style={[styles.navIconBtn, { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 }]}>
          <Ionicons name="share-social-outline" size={19} color={theme.text} />
        </Pressable>
      </Animated.View>

      <Animated.ScrollView
        showsVerticalScrollIndicator={false}
        onScroll={Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], { useNativeDriver: false })}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 4, paddingBottom: insets.bottom + 30 }}
      >
        {/* Category badge */}
        {personaData.category && (
          <Animated.View style={badgeAnim}>
            <View style={[styles.badge, { backgroundColor: `${theme.primary}1F` }]}>
              <View style={styles.dotWrap}>
                <PulsingDot color={theme.primary} />
                <View style={[styles.dotCore, { backgroundColor: theme.primary }]} />
              </View>
              <Text style={[styles.badgeText, { color: theme.primary }]}>{personaData.category}</Text>
            </View>
          </Animated.View>
        )}

        {/* Title */}
        <Animated.View style={titleAnim}>
          <Text style={[styles.title, { color: theme.text }]}>{personaData.title}</Text>
          {formattedDate ? (
            <View style={styles.dateRow}>
              <Ionicons name="time-outline" size={13} color={theme.subtext} />
              <Text style={[styles.date, { color: theme.subtext }]}>{formattedDate}</Text>
              {wasEdited && (
                <>
                  <Text style={[styles.date, { color: theme.subtext }]}> · </Text>
                  <Ionicons name="create-outline" size={12} color={theme.subtext} />
                  <Text style={[styles.date, { color: theme.subtext }]}>
                    {t('contextDetail.editedOn', { date: formattedUpdatedDate })}
                  </Text>
                </>
              )}
            </View>
          ) : null}
        </Animated.View>

        {/* Description */}
        {personaData.description ? (
          <Animated.View style={[styles.descriptionBox, { backgroundColor: theme.card, borderColor: theme.border }, descAnim]}>
            <View style={styles.labelRow}>
              <View style={[styles.labelBar, { backgroundColor: theme.primary }]} />
              <Text style={[styles.descriptionLabel, { color: theme.subtext }]}>
                {t('contextDetail.descriptionLabel')}
              </Text>
            </View>
            <Text style={[styles.descriptionText, { color: theme.text }]}>{personaData.description}</Text>
          </Animated.View>
        ) : null}

        {/* Content */}
        <Animated.View style={contentAnim}>
          <Animated.View style={[styles.contentBox, { backgroundColor: contentFlashBg as any, borderColor: theme.border }]}>
            <View style={styles.contentHeader}>
              <View style={styles.labelRow}>
                <View style={[styles.labelBar, { backgroundColor: theme.primary }]} />
                <Text style={[styles.contentLabel, { color: theme.subtext }]}>
                  {t('contextDetail.contentLabel')}
                </Text>
              </View>
              <Pressable onPress={() => handleCopy(true)} style={styles.copyInline}>
                <Ionicons
                  name={copiedInline ? 'checkmark-circle' : 'copy-outline'}
                  size={16}
                  color={theme.primary}
                />
                <Text style={[styles.copyInlineText, { color: theme.primary }]}>
                  {copiedInline ? t('common.done') : t('common.copy')}
                </Text>
              </Pressable>
            </View>
            <Text style={[styles.contentText, { color: theme.text }]}>{personaData.content}</Text>
          </Animated.View>
        </Animated.View>

        {/* ── Action bar : fait partie du scroll, même background que le screen, visible seulement en bas ── */}
        <Animated.View style={[styles.actionsInline, { borderTopColor: theme.border }, actionsAnim]}>
          <Pressable onPress={() => handleCopy(false)} style={[styles.bottomBtn, { borderColor: theme.border }]}>
            <Ionicons name="copy-outline" size={16} color={theme.text} />
            <Text
              style={[styles.bottomBtnText, { color: theme.text }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
            >
              {t('common.copy')}
            </Text>
          </Pressable>

          {isOwner ? (
            <>
              <Pressable onPress={openEditModal} style={[styles.bottomBtn, { borderColor: theme.border }]}>
                <Ionicons name="create-outline" size={16} color={theme.text} />
                <Text
                  style={[styles.bottomBtnText, { color: theme.text }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                >
                  {t('common.edit')}
                </Text>
              </Pressable>

              <Pressable
                onPress={handleDelete}
                disabled={deleting}
                style={[styles.bottomBtnPrimary, { backgroundColor: dangerColor, opacity: deleting ? 0.6 : 1 }]}
              >
                {deleting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Ionicons name="trash-outline" size={16} color="#fff" />
                )}
                <Text
                  style={[styles.bottomBtnPrimaryText, { color: '#fff' }]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.8}
                >
                  {t('common.delete')}
                </Text>
              </Pressable>
            </>
          ) : (
            <Pressable
              onPress={handleSave}
              disabled={saved}
              style={[
                styles.bottomBtnPrimary,
                {
                  backgroundColor: theme.primary,
                  opacity: saved ? 0.6 : 1,
                  transform: [{ scale: saveBounce }],
                },
              ]}
            >
              <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={16} color={theme.card} />
              <Text
                style={[styles.bottomBtnPrimaryText, { color: theme.card }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                {t(saved ? 'discover.saved' : 'common.save')}
              </Text>
            </Pressable>
          )}
        </Animated.View>
      </Animated.ScrollView>

      {/* ── Modale d'édition (propriétaire uniquement) ────────────────────── */}
      <Modal visible={editVisible} animationType="slide" transparent onRequestClose={() => setEditVisible(false)}>
        <View style={styles.modalOverlay}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.modalKeyboardWrap}
          >
            <View style={[styles.modalCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={styles.modalHeader}>
                <Text style={[styles.modalTitle, { color: theme.text }]}>
                  {t('contextDetail.editTitle')}
                </Text>
                <Pressable onPress={() => setEditVisible(false)} style={styles.modalCloseBtn}>
                  <Ionicons name="close" size={22} color={theme.subtext} />
                </Pressable>
              </View>

              <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: 420 }}>
                <Text style={[styles.fieldLabel, { color: theme.subtext }]}>
                  {t('contextDetail.fieldTitle')} *
                </Text>
                <TextInput
                  value={editTitle}
                  onChangeText={setEditTitle}
                  maxLength={150}
                  placeholder={t('contextDetail.fieldTitle')}
                  placeholderTextColor={theme.subtext}
                  style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.background }]}
                />
                <Text style={[styles.charCount, { color: theme.subtext }]}>{editTitle.length}/150</Text>

                <Text style={[styles.fieldLabel, { color: theme.subtext }]}>
                  {t('contextDetail.fieldCategory')}
                </Text>
                <TextInput
                  value={editCategory}
                  onChangeText={setEditCategory}
                  maxLength={50}
                  placeholder={t('contextDetail.fieldCategory')}
                  placeholderTextColor={theme.subtext}
                  style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.background }]}
                />
                <Text style={[styles.charCount, { color: theme.subtext }]}>{editCategory.length}/50</Text>

                <Text style={[styles.fieldLabel, { color: theme.subtext }]}>
                  {t('contextDetail.fieldDescription')}
                </Text>
                <TextInput
                  value={editDescription}
                  onChangeText={setEditDescription}
                  maxLength={300}
                  multiline
                  placeholder={t('contextDetail.fieldDescription')}
                  placeholderTextColor={theme.subtext}
                  style={[styles.input, styles.textArea, { color: theme.text, borderColor: theme.border, backgroundColor: theme.background }]}
                />
                <Text style={[styles.charCount, { color: theme.subtext }]}>{editDescription.length}/300</Text>

                <Text style={[styles.fieldLabel, { color: theme.subtext }]}>
                  {t('contextDetail.fieldContent')} *
                </Text>
                <TextInput
                  value={editContent}
                  onChangeText={setEditContent}
                  maxLength={5000}
                  multiline
                  placeholder={t('contextDetail.fieldContent')}
                  placeholderTextColor={theme.subtext}
                  style={[styles.input, styles.textAreaLarge, { color: theme.text, borderColor: theme.border, backgroundColor: theme.background }]}
                />
                <Text style={[styles.charCount, { color: theme.subtext }]}>{editContent.length}/5000</Text>
              </ScrollView>

              <View style={styles.modalActions}>
                <Pressable onPress={() => setEditVisible(false)} style={[styles.modalBtn, { borderColor: theme.border }]}>
                  <Text style={[styles.modalBtnText, { color: theme.text }]}>{t('common.cancel')}</Text>
                </Pressable>

                {/* ── FIX : le style (flex:1, hauteur, couleur) est maintenant appliqué
                    directement sur le Pressable, comme pour le bouton Annuler ci-dessus.
                    Avant, ce style était posé sur une View imbriquée à l'intérieur d'un
                    Pressable sans aucun style : le flex:1 n'avait alors aucun effet et
                    le bouton se retrouvait avec une largeur nulle, donc invisible. ── */}
                <Pressable
                  onPress={handleUpdate}
                  disabled={savingEdit}
                  style={[styles.modalBtnPrimary, { backgroundColor: theme.primary, opacity: savingEdit ? 0.7 : 1 }]}
                >
                  {savingEdit ? (
                    <ActivityIndicator size="small" color={theme.card} />
                  ) : (
                    <Text style={[styles.modalBtnPrimaryText, { color: theme.card }]}>{t('common.save')}</Text>
                  )}
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  navBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 10,
  },
  navIconBtn: {
    width: 38, height: 38, borderRadius: 19,
    alignItems: 'center', justifyContent: 'center',
  },
  navTitle: { fontSize: 16, fontWeight: '700', flex: 1, textAlign: 'center' },
  badge: {
    flexDirection: 'row', alignItems: 'center', gap: 7,
    alignSelf: 'flex-start', borderRadius: 20,
    paddingHorizontal: 12, paddingVertical: 6, marginBottom: 16, marginTop: 8,
  },
  dotWrap: { width: 8, height: 8, alignItems: 'center', justifyContent: 'center' },
  dotCore: { width: 6, height: 6, borderRadius: 3 },
  badgeText: { fontSize: 12, fontWeight: '700' },
  title: { fontSize: 26, fontWeight: '800', lineHeight: 33, marginBottom: 6, letterSpacing: -0.4 },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 22 },
  date: { fontSize: 12.5 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  labelBar: { width: 3, height: 12, borderRadius: 2 },
  descriptionBox: {
    borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 16,
  },
  descriptionLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 8 },
  descriptionText: { fontSize: 14, lineHeight: 22 },
  contentBox: {
    borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 16,
  },
  contentHeader: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14,
  },
  contentLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8 },
  copyInline: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 4, paddingHorizontal: 8 },
  copyInlineText: { fontSize: 13, fontWeight: '700' },
  contentText: { fontSize: 14.5, lineHeight: 23 },

  // Action bar : fait partie du scroll, même background que le screen (transparent)
  actionsInline: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
    marginTop: 8,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    backgroundColor: 'transparent',
  },
  bottomBtn: {
    height: 48, borderRadius: 24, borderWidth: 1.5,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6,
    paddingHorizontal: 20,
  },
  bottomBtnText: { fontSize: 13, fontWeight: '700' },
  bottomBtnPrimary: {
    height: 48, borderRadius: 24,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6,
    paddingHorizontal: 22,
  },
  bottomBtnPrimaryText: { fontSize: 13, fontWeight: '700' },

  // ── Modale d'édition ──────────────────────────────────────────────────────
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalKeyboardWrap: {
    width: '100%',
  },
  modalCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    padding: 20,
    paddingBottom: 28,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 17, fontWeight: '800' },
  modalCloseBtn: { padding: 4 },
  fieldLabel: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 12, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  textArea: { minHeight: 70, textAlignVertical: 'top' },
  textAreaLarge: { minHeight: 130, textAlignVertical: 'top' },
  charCount: { fontSize: 11, textAlign: 'right', marginTop: 4 },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  modalBtn: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnText: { fontSize: 14, fontWeight: '700' },
  modalBtnPrimary: {
    flex: 1,
    height: 46,
    borderRadius: 23,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  modalBtnPrimaryText: { fontSize: 14, fontWeight: '700' },
});