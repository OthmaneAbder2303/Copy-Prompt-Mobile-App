import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Text,
  View,
  TouchableOpacity,
  TextInput,
  Platform,
  Linking,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
} from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { LinearGradient } from 'expo-linear-gradient';
import { Button } from '../../components/ui';
import { FadeSlideIn } from '../../components/motion';
import SegmentedProgressBar from '../../components/onboarding/SegmentedProgressBar';
// ⚠️ Ajuste ce chemin si ton ApiService est exporté ailleurs (ex: '../../services/apiService')
import apiService from '../../services/ApiService';
import { User, GenaiToolOrUseCase } from '../../types';
import '../../../global.css';

const SECTOR_PRESETS = ['Tech / IT', 'Marketing', 'Éducation', 'Santé', 'Finance', 'E-commerce', 'Autre'];

type ProfileFormState = {
  username: string;
  job_title: string;
  sector: string;
  company_description: string;
  bio: string;
  location: string;
  website: string;
};

export default function OnboardingScreen({
  onComplete,
  user,
}: {
  onComplete: () => void;
  /** Utilisateur courant (depuis useAuth) — préremplit le formulaire et sert à l'appel updateProfile */
  user: User | null | undefined;
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  // ── Formulaire de complétion de profil (données réelles du backend) ────────
  const [form, setForm] = useState<ProfileFormState>({
    username: user?.username || '',
    job_title: user?.job_title || '',
    sector: user?.sector || '',
    company_description: user?.company_description || '',
    bio: user?.bio || '',
    location: user?.location || '',
    website: user?.website || '',
  });
  const setField = (key: keyof ProfileFormState) => (value: string) => setForm((f) => ({ ...f, [key]: value }));

  // ── Outils IA / cas d'usage (récupérés depuis /users/me/profile) ───────────
  const [metaLoading, setMetaLoading] = useState(true);
  const [genaiTools, setGenaiTools] = useState<GenaiToolOrUseCase[]>([]);
  const [useCases, setUseCases] = useState<GenaiToolOrUseCase[]>([]);
  const [selectedToolIds, setSelectedToolIds] = useState<number[]>([]);
  const [selectedUseCaseIds, setSelectedUseCaseIds] = useState<number[]>([]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const settings = await apiService.getProfileSettings();
        if (cancelled) return;
        setGenaiTools(settings.genaiTools || []);
        setUseCases(settings.useCases || []);
        setSelectedToolIds(settings.userGenaiToolIds || []);
        setSelectedUseCaseIds(settings.userUseCaseIds || []);
      } catch (err) {
        console.error('Erreur de chargement des outils IA / cas d’usage :', err);
      } finally {
        if (!cancelled) setMetaLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const toggleId = (list: number[], setList: (ids: number[]) => void, id: number) => {
    setList(list.includes(id) ? list.filter((i) => i !== id) : [...list, id]);
  };

  const [saving, setSaving] = useState(false);
  const saveProfile = async () => {
    if (!user) return;
    setSaving(true);
    try {
      await apiService.updateProfile({
        name: user.name,
        email: user.email,
        username: form.username || user.username,
        job_title: form.job_title || null,
        sector: form.sector || null,
        company_description: form.company_description || null,
        bio: form.bio || null,
        location: form.location || null,
        website: form.website || null,
        genai_tool_ids: selectedToolIds,
        use_case_ids: selectedUseCaseIds,
      });
      // TODO: si ton AuthContext expose un refreshUser()/setUser(), l'appeler ici
      // pour que le reste de l'app reflète immédiatement le profil mis à jour.
    } catch (err) {
      console.error('Erreur de sauvegarde du profil :', err);
      Alert.alert(
        t('common.error'),
        t('onboarding.saveProfileError', { defaultValue: "Impossible d'enregistrer votre profil pour le moment." })
      );
      throw err;
    } finally {
      setSaving(false);
    }
  };

  const openSettings = async () => {
    try {
      await Linking.openSettings();
    } catch (err) {
      console.error("Impossible d'ouvrir les réglages :", err);
    }
  };

  const isIOS = Platform.OS === 'ios';
  const iosSteps = t('onboarding.iosSteps', { returnObjects: true }) as { title: string; description: string }[];
  const androidSteps = t('onboarding.androidSteps', { returnObjects: true }) as { title: string; description: string }[];
  const extensionSteps = (isIOS ? iosSteps : androidSteps).map((step, index) => ({ id: `ext-${index}`, ...step }));

  // ── Flow fusionné : intro > identité > contexte > présentation > outils IA > cas d'usage > activation extension ──
  const stepsToShow = useMemo(
    () => [
      {
        id: 'intro',
        kind: 'intro' as const,
        title: t('onboarding.title'),
        description: isIOS ? t('onboarding.iosSubtitle') : t('onboarding.androidSubtitle'),
        icon: 'sparkles' as keyof typeof Ionicons.glyphMap,
      },
      {
        id: 'identity',
        kind: 'identity' as const,
        title: t('onboarding.identityTitle', { defaultValue: 'Comment vous appelle-t-on ?' }),
        description: t('onboarding.identitySubtitle', { defaultValue: 'Votre nom d’utilisateur et votre rôle apparaissent sur votre profil public.' }),
        icon: 'person-circle-outline' as keyof typeof Ionicons.glyphMap,
      },
      {
        id: 'context',
        kind: 'context' as const,
        title: t('onboarding.contextTitle', { defaultValue: 'Votre contexte' }),
        description: t('onboarding.contextSubtitle', { defaultValue: 'Ça nous aide à personnaliser vos suggestions de prompts.' }),
        icon: 'briefcase-outline' as keyof typeof Ionicons.glyphMap,
      },
      {
        id: 'presentation',
        kind: 'presentation' as const,
        title: t('onboarding.presentationTitle', { defaultValue: 'Présentez-vous' }),
        description: t('onboarding.presentationSubtitle', { defaultValue: 'Optionnel, mais ça aide la communauté à mieux vous connaître.' }),
        icon: 'chatbubble-ellipses-outline' as keyof typeof Ionicons.glyphMap,
      },
      {
        id: 'tools',
        kind: 'tools' as const,
        title: t('onboarding.toolsTitle', { defaultValue: 'Quels outils IA utilisez-vous ?' }),
        description: t('onboarding.toolsSubtitle', { defaultValue: 'Sélectionnez-en un ou plusieurs.' }),
        icon: 'hardware-chip-outline' as keyof typeof Ionicons.glyphMap,
      },
      {
        id: 'usecases',
        kind: 'usecases' as const,
        title: t('onboarding.usecasesTitle', { defaultValue: 'Pour quels usages ?' }),
        description: t('onboarding.usecasesSubtitle', { defaultValue: 'Ça nous aide à personnaliser votre fil Discover.' }),
        icon: 'options-outline' as keyof typeof Ionicons.glyphMap,
      },
      ...extensionSteps.map((step, index) => ({
        ...step,
        kind: 'extension' as const,
        icon: (index === 0 ? 'settings-outline' : index === 1 ? 'shield-checkmark-outline' : 'checkmark-circle-outline') as keyof typeof Ionicons.glyphMap,
        action: index === extensionSteps.length - 1 ? ('settings' as const) : undefined,
      })),
    ],
    [isIOS, extensionSteps, t]
  );

  const [stepIndex, setStepIndex] = useState(0);
  const activeStep = stepsToShow[Math.min(stepIndex, stepsToShow.length - 1)];
  const isLastStep = stepIndex >= stepsToShow.length - 1;
  const isProfileFinalStep = activeStep.kind === 'usecases';

  const handlePrimary = async () => {
    if ('action' in activeStep && activeStep.action === 'settings') {
      openSettings();
      return;
    }
    if (isProfileFinalStep) {
      try {
        await saveProfile();
      } catch {
        return; // reste sur l'étape en cas d'échec, l'utilisateur peut réessayer
      }
    }
    setStepIndex((current) => Math.min(current + 1, stepsToShow.length - 1));
  };

  const inputStyle = {
    backgroundColor: theme.card,
    borderColor: theme.border,
    color: theme.text,
    borderWidth: 1,
    borderRadius: theme.radius.md,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 12 : 10,
  };

  const renderChips = (
    items: { id: string | number; label: string }[],
    selected: (string | number)[],
    onToggle: (id: any) => void
  ) => (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10, maxWidth: 340 }}>
      {items.map((item) => {
        const isSelected = selected.includes(item.id);
        return (
          <TouchableOpacity
            key={item.id}
            onPress={() => onToggle(item.id)}
            activeOpacity={0.8}
            style={{
              paddingVertical: 10,
              paddingHorizontal: 14,
              borderRadius: theme.radius.pill,
              borderWidth: 1,
              borderColor: isSelected ? theme.primary : theme.border,
              backgroundColor: isSelected ? theme.primarySoft : theme.card,
            }}
          >
            <Text style={{ color: isSelected ? theme.primary : theme.text, fontWeight: '600', fontSize: 13 }}>
              {item.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <LinearGradient
      colors={theme.gradients.background}
      style={{
        flex: 1,
        paddingTop: insets.top > 0 ? insets.top + theme.spacing.lg : theme.spacing.xl,
        paddingBottom: insets.bottom > 0 ? insets.bottom + theme.spacing.md : theme.spacing.xl,
      }}
    >
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <View style={{ flex: 1, paddingHorizontal: theme.spacing.xl }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: theme.spacing.md }}>
            <View style={{ flex: 1, marginRight: theme.spacing.md }}>
              <SegmentedProgressBar segments={stepsToShow.length} activeIndex={stepIndex} variant="brand" />
            </View>
            <TouchableOpacity onPress={onComplete} activeOpacity={0.7} style={{ padding: theme.spacing.sm }}>
              <Text style={[theme.typography.caption, { color: theme.subtext, fontWeight: '700' }]}>{t('onboarding.skip')}</Text>
            </TouchableOpacity>
          </View>

          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
            <FadeSlideIn key={activeStep.id} distance={18}>
              <View style={{ alignItems: 'center', gap: theme.spacing.lg, width: 320 }}>
                <View
                  style={[
                    {
                      width: 96,
                      height: 96,
                      borderRadius: 48,
                      backgroundColor: theme.primarySoft,
                      alignItems: 'center',
                      justifyContent: 'center',
                    },
                    theme.elevation.medium,
                  ]}
                >
                  <View
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: theme.radius.lg,
                      borderCurve: 'continuous',
                      backgroundColor: theme.card,
                      borderWidth: 1,
                      borderColor: theme.border,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons name={activeStep.icon} size={26} color={theme.primary} />
                  </View>
                </View>

                <View style={{ alignItems: 'center', gap: theme.spacing.xs }}>
                  <Text style={[theme.typography.title, { color: theme.text, textAlign: 'center' }]}>{activeStep.title}</Text>
                  <Text style={[theme.typography.body, { color: theme.subtext, textAlign: 'center' }]}>{activeStep.description}</Text>
                </View>

                {/* ── Étape identité : username + job_title ──────────────────────── */}
                {activeStep.kind === 'identity' && (
                  <View style={{ width: '100%', gap: theme.spacing.sm }}>
                    <TextInput
                      style={inputStyle}
                      placeholder={t('onboarding.usernamePlaceholder', { defaultValue: "Nom d'utilisateur" })}
                      placeholderTextColor={theme.subtext}
                      autoCapitalize="none"
                      value={form.username}
                      onChangeText={setField('username')}
                    />
                    <TextInput
                      style={inputStyle}
                      placeholder={t('onboarding.jobTitlePlaceholder', { defaultValue: 'Votre métier (ex: Marketing Manager)' })}
                      placeholderTextColor={theme.subtext}
                      value={form.job_title}
                      onChangeText={setField('job_title')}
                    />
                  </View>
                )}

                {/* ── Étape contexte : secteur (chips) + description entreprise ──── */}
                {activeStep.kind === 'context' && (
                  <View style={{ width: '100%', gap: theme.spacing.md, alignItems: 'center' }}>
                    {renderChips(
                      SECTOR_PRESETS.map((s) => ({ id: s, label: s })),
                      form.sector ? [form.sector] : [],
                      (id) => setField('sector')(id)
                    )}
                    <TextInput
                      style={[inputStyle, { width: '100%', minHeight: 80, textAlignVertical: 'top' }]}
                      placeholder={t('onboarding.companyDescPlaceholder', { defaultValue: 'Décrivez brièvement votre activité (optionnel)' })}
                      placeholderTextColor={theme.subtext}
                      multiline
                      value={form.company_description}
                      onChangeText={setField('company_description')}
                    />
                  </View>
                )}

                {/* ── Étape présentation : bio, localisation, site web ────────────── */}
                {activeStep.kind === 'presentation' && (
                  <View style={{ width: '100%', gap: theme.spacing.sm }}>
                    <TextInput
                      style={[inputStyle, { minHeight: 80, textAlignVertical: 'top' }]}
                      placeholder={t('onboarding.bioPlaceholder', { defaultValue: 'Une courte bio (optionnel)' })}
                      placeholderTextColor={theme.subtext}
                      multiline
                      value={form.bio}
                      onChangeText={setField('bio')}
                    />
                    <TextInput
                      style={inputStyle}
                      placeholder={t('onboarding.locationPlaceholder', { defaultValue: 'Ville / pays (optionnel)' })}
                      placeholderTextColor={theme.subtext}
                      value={form.location}
                      onChangeText={setField('location')}
                    />
                    <TextInput
                      style={inputStyle}
                      placeholder={t('onboarding.websitePlaceholder', { defaultValue: 'Site web (optionnel)' })}
                      placeholderTextColor={theme.subtext}
                      autoCapitalize="none"
                      keyboardType="url"
                      value={form.website}
                      onChangeText={setField('website')}
                    />
                  </View>
                )}

                {/* ── Étape outils IA ──────────────────────────────────────────────── */}
                {activeStep.kind === 'tools' &&
                  (metaLoading ? (
                    <ActivityIndicator color={theme.primary} />
                  ) : genaiTools.length > 0 ? (
                    renderChips(
                      genaiTools.map((tItem) => ({ id: tItem.id, label: tItem.name })),
                      selectedToolIds,
                      (id) => toggleId(selectedToolIds, setSelectedToolIds, id)
                    )
                  ) : (
                    <Text style={{ color: theme.subtext }}>{t('onboarding.noToolsAvailable', { defaultValue: 'Aucun outil disponible pour le moment.' })}</Text>
                  ))}

                {/* ── Étape cas d'usage ────────────────────────────────────────────── */}
                {activeStep.kind === 'usecases' &&
                  (metaLoading ? (
                    <ActivityIndicator color={theme.primary} />
                  ) : useCases.length > 0 ? (
                    renderChips(
                      useCases.map((u) => ({ id: u.id, label: u.name })),
                      selectedUseCaseIds,
                      (id) => toggleId(selectedUseCaseIds, setSelectedUseCaseIds, id)
                    )
                  ) : (
                    <Text style={{ color: theme.subtext }}>{t('onboarding.noUseCasesAvailable', { defaultValue: 'Aucun cas d’usage disponible pour le moment.' })}</Text>
                  ))}
              </View>
            </FadeSlideIn>
          </View>

          <View style={{ gap: theme.spacing.sm }}>
            <Button
              label={
                'action' in activeStep && activeStep.action === 'settings'
                  ? isIOS
                    ? t('onboarding.openIos')
                    : t('onboarding.openSettings')
                  : isLastStep
                  ? t('onboarding.done')
                  : t('common.next')
              }
              onPress={handlePrimary}
              loading={isProfileFinalStep && saving}
              disabled={saving}
              fullWidth
              size="lg"
              iconLeft={'action' in activeStep && activeStep.action === 'settings' ? 'settings-outline' : undefined}
              iconRight={!('action' in activeStep && activeStep.action === 'settings') ? 'arrow-forward' : undefined}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}