import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  ActivityIndicator,
  Alert,
  Share,
} from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  withSpring,
  withSequence,
  Easing,
  interpolate,
  Extrapolation,
  FadeInDown,
  FadeIn,
  FadeOut,
  Layout,
} from 'react-native-reanimated';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme, hexAlpha } from '../context/ThemeContext';
import { useTranslation } from 'react-i18next';
import ApiService from '../services/ApiService';
import { Persona } from '../types';

interface ContextWizardProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
  // Pour le mode édition — passer un persona existant
  editingPersona?: Persona | null;
}

// ── Step definitions ───────────────────────────────────────────────────────
// Les libellés (question / placeholder / options) ne sont plus stockés ici :
// ils sont résolus dynamiquement via i18n (namespace `wizard`), en se basant
// sur l'index du step (wizard.steps.{index}.question / .placeholder) et sur
// des clés stables pour les options (wizard.optionLabels.{key}).
type StepDef = {
  key: string;
  customKey?: string;
  type: 'text' | 'chips';
  multi: boolean;
  optionKeys: string[];
};

const STEPS: StepDef[] = [
  { key: 'step1_name', type: 'text', multi: false, optionKeys: [] },
  {
    key: 'step2_role',
    customKey: 'customRole',
    type: 'chips',
    multi: false,
    optionKeys: ['professional', 'student', 'entrepreneur', 'researcher'],
  },
  {
    key: 'step3_industry',
    customKey: 'customIndustry',
    type: 'chips',
    multi: false,
    optionKeys: ['technology', 'healthcare', 'finance', 'education', 'marketing', 'ecommerce', 'consulting', 'creativeArts'],
  },
  {
    key: 'step4_experience',
    customKey: 'customExperience',
    type: 'chips',
    multi: false,
    optionKeys: ['beginner', 'intermediate', 'senior', 'expert'],
  },
  {
    key: 'step5_goals',
    customKey: 'customGoal',
    type: 'chips',
    multi: true,
    optionKeys: ['learningNewSkills', 'buildingProducts', 'creatingContent', 'researchAnalysis', 'problemSolving', 'automatingTasks'],
  },
  {
    key: 'step6_audience',
    customKey: 'customAudience',
    type: 'chips',
    multi: true,
    optionKeys: ['technicalTeam', 'executivesLeadership', 'generalPublic', 'studentsLearners', 'clientsCustomers', 'crossFunctionalTeams'],
  },
  {
    key: 'step7_style',
    customKey: 'customStyle',
    type: 'chips',
    multi: true,
    optionKeys: ['formalProfessional', 'casualFriendly', 'technicalPrecise', 'creativeExpressive', 'dataDrivenAnalytical'],
  },
  {
    key: 'step8_result',
    customKey: 'customResult',
    type: 'chips',
    multi: false,
    optionKeys: ['fullyUnderstand', 'concreteSolution', 'multipleOutcomes'],
  },
  {
    key: 'step9_constraints',
    customKey: 'customConstraint',
    type: 'chips',
    multi: true,
    optionKeys: ['tightDeadlines', 'limitedBudget', 'regulatoryCompliance', 'technicalDebt', 'smallTeamSize', 'scalingChallenges'],
  },
  {
    key: 'step10_structure',
    customKey: 'customStructure',
    type: 'chips',
    multi: true,
    optionKeys: ['detailedComprehensive', 'conciseActionable', 'structuredSections', 'stepByStepGuides', 'examplesTemplates', 'executiveSummary'],
  },
];

const TOTAL_STEPS = STEPS.length;

// ── Helpers ────────────────────────────────────────────────────────────────
function extractVariables(text: string): string[] {
  const vars: string[] = [];
  const re = /\[([^\]]+)\]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m[1]) vars.push(m[1].trim());
  }
  return Array.from(new Set(vars));
}

// Résout la valeur affichable d'une réponse "single choice" : priorité au
// texte libre saisi par l'utilisateur (déjà dans sa langue), sinon on
// traduit la clé d'option sélectionnée.
function resolveSingleAnswer(selectedKey: string, customValue: string, t: (k: string, opts?: any) => string): string {
  if (customValue && customValue.trim()) return customValue.trim();
  if (selectedKey) return t(`wizard.optionLabels.${selectedKey}`);
  return '';
}

// Idem pour les réponses "multi choice".
function resolveMultiAnswers(selectedKeys: string[], customValue: string, t: (k: string, opts?: any) => string): string[] {
  const parts = (selectedKeys || []).map((k) => t(`wizard.optionLabels.${k}`));
  if (customValue && customValue.trim()) parts.push(customValue.trim());
  return parts;
}

function buildPromptText(answers: any, t: (k: string, opts?: any) => string): string {
  const finalRole = resolveSingleAnswer(answers.step2_role, answers.customRole, t);
  const finalIndustry = resolveSingleAnswer(answers.step3_industry, answers.customIndustry, t);
  const finalExp = resolveSingleAnswer(answers.step4_experience, answers.customExperience, t);
  const finalResult = resolveSingleAnswer(answers.step8_result, answers.customResult, t);

  const goals = resolveMultiAnswers(answers.step5_goals, answers.customGoal, t);
  const audience = resolveMultiAnswers(answers.step6_audience, answers.customAudience, t);
  const style = resolveMultiAnswers(answers.step7_style, answers.customStyle, t);
  const constraints = resolveMultiAnswers(answers.step9_constraints, answers.customConstraint, t);
  const structures = resolveMultiAnswers(answers.step10_structure, answers.customStructure, t);

  const name = answers.step1_name?.trim() || t('common.user');

  let text = `${t('wizard.systemPromptIntro', { name })}\n\n`;
  if (finalRole) text += `[${t('wizard.sections.profile')}]\n- ${t('wizard.sections.role')}: ${finalRole}\n`;
  if (finalIndustry) text += `- ${t('wizard.sections.industryFocus')}: ${finalIndustry}\n`;
  if (finalExp) text += `- ${t('wizard.sections.seniority')}: ${finalExp}\n\n`;
  if (goals.length > 0) text += `[${t('wizard.sections.objectives')}]\n- ${t('wizard.sections.coreGoals')}: ${goals.join(', ')}\n`;
  if (audience.length > 0) text += `- ${t('wizard.sections.targetsAudience')}: ${audience.join(', ')}\n\n`;
  if (style.length > 0) text += `[${t('wizard.sections.styleExecution')}]\n- ${t('wizard.sections.communicationStyle')}: ${style.join(', ')}\n`;
  if (finalResult) text += `- ${t('wizard.sections.outputExpectations')}: ${finalResult}\n`;
  if (constraints.length > 0) text += `- ${t('wizard.sections.constraintsToHandle')}: ${constraints.join(', ')}\n`;
  if (structures.length > 0) text += `- ${t('wizard.sections.responseFormat')}: ${structures.join(', ')}`;
  return text;
}

// Basé sur la clé d'industrie (stable, indépendante de la langue) et non
// sur le libellé traduit, pour que la catégorie détectée ne dépende pas
// de la langue active.
function detectCategory(industryKey: string): string {
  if (['technology', 'finance'].includes(industryKey)) return 'technical';
  if (industryKey === 'creativeArts') return 'creative';
  if (industryKey === 'education') return 'personal';
  return 'professional';
}

// Léger retour haptique — on isole l'appel pour pouvoir le no-op si jamais
// expo-haptics n'est pas dispo sur certaines plateformes (web, par ex.)
function tap(style: Haptics.ImpactFeedbackStyle = Haptics.ImpactFeedbackStyle.Light) {
  Haptics.impactAsync(style).catch(() => {});
}
function notify(type: Haptics.NotificationFeedbackType = Haptics.NotificationFeedbackType.Success) {
  Haptics.notificationAsync(type).catch(() => {});
}

// ── Chip animé (scale au press + entrée échelonnée) ────────────────────────
function AnimatedChip({
  label,
  selected,
  primary,
  primarySoft,
  border,
  card,
  text,
  index = 0,
  onPress,
}: {
  label: string;
  selected: boolean;
  primary: string;
  primarySoft: string;
  border: string;
  card: string;
  text: string;
  index?: number;
  onPress: () => void;
}) {
  const scale = useSharedValue(1);

  const animStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePressIn = () => {
    scale.value = withTiming(0.93, { duration: 90 });
  };
  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 12, stiffness: 220 });
  };
  const handlePress = () => {
    tap();
    onPress();
  };

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 35).springify().damping(14)}
      layout={Layout.springify()}
      style={animStyle}
    >
      <TouchableOpacity
        activeOpacity={0.85}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={handlePress}
        className="flex-row items-center gap-1.5 rounded-full border px-3.5 py-2.5"
        style={{
          borderColor: selected ? primary : border,
          backgroundColor: selected ? primarySoft : card,
        }}
      >
        {selected && <Ionicons name="checkmark" size={12} color={primary} />}
        <Text
          className={selected ? 'text-[13px] font-semibold' : 'text-[13px] font-normal'}
          style={{ color: selected ? primary : text }}
        >
          {label}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ── Bouton primaire animé (scale + haptique) ───────────────────────────────
function PrimaryButton({
  onPress,
  disabled,
  loading,
  bg,
  children,
  className = '',
  hapticStyle = Haptics.ImpactFeedbackStyle.Medium,
}: {
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  bg: string;
  children: React.ReactNode;
  className?: string;
  hapticStyle?: Haptics.ImpactFeedbackStyle;
}) {
  const { theme } = useTheme();
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View style={[animStyle, { flex: 1 }]} className={className}>
      <TouchableOpacity
        activeOpacity={0.9}
        disabled={disabled}
        onPressIn={() => {
          if (!disabled) scale.value = withTiming(0.96, { duration: 90 });
        }}
        onPressOut={() => {
          scale.value = withSpring(1, { damping: 14, stiffness: 220 });
        }}
        onPress={() => {
          if (disabled) return;
          tap(hapticStyle);
          onPress();
        }}
        className="flex-row items-center justify-center gap-1.5 rounded-xl py-3.5"
        style={{ backgroundColor: bg, opacity: disabled ? 0.6 : 1 }}
      >
        {loading ? <ActivityIndicator size="small" color={theme.onPrimary} /> : children}
      </TouchableOpacity>
    </Animated.View>
  );
}

// ── Bouton secondaire animé (outline) ──────────────────────────────────────
function SecondaryButton({
  onPress,
  border,
  bg,
  children,
  className = '',
  style,
}: {
  onPress: () => void;
  border: string;
  bg?: string;
  children: React.ReactNode;
  className?: string;
  style?: object;
}) {
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  return (
    <Animated.View style={[animStyle, { flex: 1 }, style]} className={className}>
      <TouchableOpacity
        activeOpacity={0.85}
        onPressIn={() => {
          scale.value = withTiming(0.96, { duration: 90 });
        }}
        onPressOut={() => {
          scale.value = withSpring(1, { damping: 14, stiffness: 220 });
        }}
        onPress={() => {
          tap(Haptics.ImpactFeedbackStyle.Light);
          onPress();
        }}
        className="flex-row items-center justify-center gap-1.5 rounded-xl border py-3.5"
        style={{ borderColor: border, backgroundColor: bg }}
      >
        {children}
      </TouchableOpacity>
    </Animated.View>
  );
}

// ── Barre de progression animée ─────────────────────────────────────────────
function ProgressBar({
  progress,
  trackColor,
  fillColor,
}: {
  progress: number; // 0..1
  trackColor: string;
  fillColor: string;
}) {
  const animatedProgress = useSharedValue(progress);

  useEffect(() => {
    animatedProgress.value = withTiming(progress, {
      duration: 380,
      easing: Easing.out(Easing.cubic),
    });
  }, [progress]);

  const fillStyle = useAnimatedStyle(() => ({
    width: `${interpolate(animatedProgress.value, [0, 1], [0, 100], Extrapolation.CLAMP)}%`,
  }));

  return (
    <View
      className="h-1.5 w-full overflow-hidden rounded-full"
      style={{ backgroundColor: trackColor }}
    >
      <Animated.View
        className="h-full rounded-full"
        style={[fillStyle, { backgroundColor: fillColor }]}
      />
    </View>
  );
}

// ── Dot de progression animé (grandit + change de teinte en spring) ────────
function ProgressDot({
  active,
  done,
  locked,
  activeColor,
  doneColor,
  mutedColor,
  onPress,
}: {
  active: boolean;
  done: boolean;
  locked: boolean;
  activeColor: string;
  doneColor: string;
  mutedColor: string;
  onPress: () => void;
}) {
  const progress = useSharedValue(active ? 1 : 0);

  useEffect(() => {
    progress.value = withSpring(active ? 1 : 0, { damping: 14, stiffness: 220 });
  }, [active]);

  const style = useAnimatedStyle(() => ({
    width: interpolate(progress.value, [0, 1], [7, 20], Extrapolation.CLAMP),
    backgroundColor: active ? activeColor : done ? doneColor : mutedColor,
    opacity: locked ? 0.4 : 1,
  }));

  return (
    <TouchableOpacity onPress={onPress}>
      <Animated.View style={[{ height: 7, borderRadius: 4 }, style]} />
    </TouchableOpacity>
  );
}

// ── Conteneur de step avec transition slide + fade ─────────────────────────
function StepTransition({
  children,
  stepKey,
  direction,
}: {
  children: React.ReactNode;
  stepKey: string;
  direction: 'forward' | 'backward';
}) {
  const opacity = useSharedValue(0);
  const translateX = useSharedValue(direction === 'forward' ? 24 : -24);

  useEffect(() => {
    opacity.value = 0;
    translateX.value = direction === 'forward' ? 24 : -24;
    opacity.value = withTiming(1, { duration: 260, easing: Easing.out(Easing.cubic) });
    translateX.value = withTiming(0, { duration: 280, easing: Easing.out(Easing.cubic) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stepKey]);

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: translateX.value }],
  }));

  return <Animated.View style={style}>{children}</Animated.View>;
}

// ── Main component ─────────────────────────────────────────────────────────
export default function ContextWizard({ visible, onClose, onSuccess, editingPersona }: ContextWizardProps) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const [stepIndex, setStepIndex] = useState(0);
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
  const [showSummary, setShowSummary] = useState(false);
  const [loading, setLoading] = useState(false);
  const [validationError, setValidationError] = useState(false);

  const isEditMode = !!editingPersona;

  // ── Contexte déjà créé côté serveur (POST fait à la fin du wizard) ─────
  // Tant que null en mode création, "Save" doit encore poster ; une fois
  // rempli, "Save" ne fait plus qu'un PATCH pour éviter un doublon.
  const [createdPersonaId, setCreatedPersonaId] = useState<string | null>(null);

  const initialAnswers = {
    step1_name: '', step2_role: '', step3_industry: '', step4_experience: '',
    step5_goals: [] as string[], step6_audience: [] as string[],
    step7_style: [] as string[], step8_result: '',
    step9_constraints: [] as string[], step10_structure: [] as string[],
    customRole: '', customIndustry: '', customExperience: '', customGoal: '',
    customAudience: '', customStyle: '', customResult: '', customConstraint: '', customStructure: '',
  };
  const [answers, setAnswers] = useState<any>(initialAnswers);

  // Summary fields — reflètent TOUJOURS l'état serveur (réponse du POST/PATCH),
  // jamais une construction locale affichée en parallèle.
  const [summaryTitle, setSummaryTitle] = useState('');
  const [summaryDesc, setSummaryDesc] = useState('');
  const [summaryContent, setSummaryContent] = useState('');
  const [summaryCategory, setSummaryCategory] = useState<string>('professional');
  const variables = extractVariables(summaryContent);

  // Animation d'entrée du modal (contenu) — un léger fade + slide-up au montage
  const modalContentOpacity = useSharedValue(0);
  const modalContentTranslateY = useSharedValue(16);
  const modalContentStyle = useAnimatedStyle(() => ({
    opacity: modalContentOpacity.value,
    transform: [{ translateY: modalContentTranslateY.value }],
  }));

  // Shake d'erreur de validation
  const errorShake = useSharedValue(0);
  const errorShakeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: errorShake.value }],
  }));
  const triggerShake = useCallback(() => {
    errorShake.value = withSequence(
      withTiming(-6, { duration: 45 }),
      withTiming(6, { duration: 45 }),
      withTiming(-4, { duration: 45 }),
      withTiming(4, { duration: 45 }),
      withTiming(0, { duration: 45 }),
    );
  }, [errorShake]);

  // Reset / pre-fill on open
  useEffect(() => {
    if (visible) {
      if (isEditMode && editingPersona) {
        // Mode édition : aller directement au summary pré-rempli
        setSummaryTitle(editingPersona.title);
        setSummaryDesc(editingPersona.description || '');
        setSummaryContent(editingPersona.content);
        setSummaryCategory(editingPersona.category || 'professional');
        setCreatedPersonaId(editingPersona.id);
        setShowSummary(true);
        setStepIndex(0);
      } else {
        // Mode création : reset
        setAnswers(initialAnswers);
        setSummaryTitle('');
        setSummaryDesc('');
        setSummaryContent('');
        setSummaryCategory('professional');
        setCreatedPersonaId(null);
        setStepIndex(0);
        setShowSummary(false);
      }
      setValidationError(false);

      // Animation d'entrée
      modalContentOpacity.value = 0;
      modalContentTranslateY.value = 16;
      modalContentOpacity.value = withTiming(1, { duration: 320, easing: Easing.out(Easing.cubic) });
      modalContentTranslateY.value = withTiming(0, { duration: 320, easing: Easing.out(Easing.cubic) });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // ── Validation ─────────────────────────────────────────────────────────
  const isAnswered = (idx: number) => {
    const s = STEPS[idx];
    const val = answers[s.key];
    const custom = s.customKey ? answers[s.customKey] : '';
    if (s.type === 'text') return typeof val === 'string' && val.trim().length > 0;
    if (Array.isArray(val)) return val.length > 0 || custom?.trim().length > 0;
    return (typeof val === 'string' && val.length > 0) || custom?.trim().length > 0;
  };

  // Un step ne peut être atteint que si tous les steps qui le précèdent
  // sont déjà répondus. On peut toujours revenir en arrière librement.
  const canReachStep = (idx: number) => {
    if (idx <= stepIndex) return true;
    for (let j = 0; j < idx; j++) {
      if (!isAnswered(j)) return false;
    }
    return true;
  };

  // ── Navigation ──────────────────────────────────────────────────────────
  const goTo = (idx: number, dir: 'forward' | 'backward' = 'forward') => {
    setDirection(dir);
    setStepIndex(idx);
  };

  // Au dernier step, on construit title/content/description/category localement
  // UNIQUEMENT pour les envoyer au POST. Le summary n'affiche ensuite que ce
  // que le serveur a retourné — plus de version locale dupliquée à côté.
  const handleNext = async () => {
    if (!isAnswered(stepIndex)) {
      setValidationError(true);
      notify(Haptics.NotificationFeedbackType.Error);
      triggerShake();
      return;
    }
    setValidationError(false);

    if (stepIndex < TOTAL_STEPS - 1) {
      tap(Haptics.ImpactFeedbackStyle.Light);
      goTo(stepIndex + 1, 'forward');
      return;
    }

    const content = buildPromptText(answers, t);
    const role = resolveSingleAnswer(answers.step2_role, answers.customRole, t);
    const industryKey = answers.step3_industry;
    const industryLabel = resolveSingleAnswer(answers.step3_industry, answers.customIndustry, t);
    const name = answers.step1_name?.trim() || t('common.user');

    const title = role || t('wizard.defaultTitle');
    const description = role && industryLabel
      ? t('wizard.defaultDescriptionWithRoleIndustry', { role, industry: industryLabel })
      : t('wizard.defaultDescriptionFallback', { name });
    const category = detectCategory(industryKey);

    setLoading(true);
    try {
      const created = await ApiService.createPersona(title, content, description, category);
      setCreatedPersonaId(created.id);
      setSummaryTitle(created.title);
      setSummaryDesc(created.description || '');
      setSummaryContent(created.content);
      setSummaryCategory(created.category || category);
      notify(Haptics.NotificationFeedbackType.Success);
      setShowSummary(true);
    } catch {
      notify(Haptics.NotificationFeedbackType.Error);
      Alert.alert(t('common.error'), t('personas.alerts.saveFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    setValidationError(false);
    if (showSummary) {
      // En mode édition, fermer directement depuis le summary
      if (isEditMode) {
        onClose();
        return;
      }
      setShowSummary(false);
      return;
    }
    if (stepIndex > 0) goTo(stepIndex - 1, 'backward');
    else onClose();
  };

  // Navigation via les dots de progression : bloquée tant que les steps
  // précédents ne sont pas tous répondus.
  const handleDotPress = (idx: number) => {
    if (!canReachStep(idx)) {
      setValidationError(true);
      notify(Haptics.NotificationFeedbackType.Error);
      triggerShake();
      return;
    }
    tap(Haptics.ImpactFeedbackStyle.Light);
    setValidationError(false);
    goTo(idx, idx > stepIndex ? 'forward' : 'backward');
  };

  // ── Answer helpers ──────────────────────────────────────────────────────
  const setSingle = (key: string, val: string, customKey?: string) => {
    setValidationError(false);
    setAnswers((prev: any) => ({ ...prev, [key]: val, ...(customKey ? { [customKey]: '' } : {}) }));
  };

  const toggleMulti = (key: string, val: string) => {
    setValidationError(false);
    setAnswers((prev: any) => ({
      ...prev,
      [key]: prev[key].includes(val) ? prev[key].filter((x: string) => x !== val) : [...prev[key], val],
    }));
  };

  const setCustom = (customKey: string, val: string, clearKey?: string) => {
    setValidationError(false);
    setAnswers((prev: any) => ({ ...prev, [customKey]: val, ...(clearKey ? { [clearKey]: '' } : {}) }));
  };

  // ── Save (update si déjà créé/édition, sinon create en filet de sécurité) ──
  const handleSave = async () => {
    if (!summaryTitle.trim()) {
      notify(Haptics.NotificationFeedbackType.Error);
      Alert.alert(t('common.error'), t('wizard.titleRequired'));
      return;
    }
    setLoading(true);
    try {
      const targetId = isEditMode ? editingPersona!.id : createdPersonaId;
      if (targetId) {
        await ApiService.updatePersona(targetId, {
          title: summaryTitle.trim(),
          content: summaryContent,
          description: summaryDesc.trim(),
          category: summaryCategory,
        });
      } else {
        // Filet de sécurité si jamais le POST du dernier step a échoué silencieusement
        const created = await ApiService.createPersona(summaryTitle.trim(), summaryContent, summaryDesc.trim(), summaryCategory);
        setCreatedPersonaId(created.id);
      }
      notify(Haptics.NotificationFeedbackType.Success);
      onSuccess();
      onClose();
    } catch {
      notify(Haptics.NotificationFeedbackType.Error);
      Alert.alert(t('common.error'), isEditMode ? t('personas.alerts.updateFailed') : t('personas.alerts.saveFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    await Clipboard.setStringAsync(summaryContent);
    tap(Haptics.ImpactFeedbackStyle.Light);
    Alert.alert(t('common.success'), t('wizard.copiedToClipboard'));
  };

  const handleShare = async () => {
    try {
      await Share.share({ message: summaryContent, title: summaryTitle });
    } catch (e) {
      console.error('Share failed', e);
    }
  };

  // ── Render le step courant (plus de FlatList — un seul step animé à la fois) ──
  const renderCurrentStep = () => {
    const step = STEPS[stepIndex];
    const val = answers[step.key];
    const customKey = step.customKey;
    const customVal = customKey ? answers[customKey] : '';
    const question = t(`wizard.steps.${stepIndex}.question`);
    const placeholder = t(`wizard.steps.${stepIndex}.placeholder`);

    return (
      <StepTransition stepKey={step.key} direction={direction}>
        <View className="px-6">
          <Animated.View style={errorShakeStyle}>
            <Text className="mb-1.5 text-[19px] font-bold" style={{ color: theme.text }}>
              {question}
            </Text>
            {validationError && (
              <Animated.Text
                entering={FadeIn.duration(150)}
                exiting={FadeOut.duration(120)}
                className="mb-2.5 text-xs"
                style={{ color: theme.status.danger }}
              >
                {t('personas.validation')}
              </Animated.Text>
            )}
          </Animated.View>

          {step.type === 'text' && (
            <Animated.View entering={FadeInDown.delay(60).springify()}>
              <TextInput
                autoFocus
                placeholder={placeholder}
                placeholderTextColor={theme.subtext}
                value={val}
                onChangeText={(v) => setSingle(step.key, v)}
                className="mt-3 h-12 rounded-xl border px-3.5 text-[15px]"
                style={{ borderColor: theme.border, backgroundColor: theme.card, color: theme.text }}
              />
            </Animated.View>
          )}

          {step.type === 'chips' && (
            <>
              <View className="mt-3 flex-row flex-wrap gap-2">
                {step.optionKeys.map((optKey, i) => {
                  const label = t(`wizard.optionLabels.${optKey}`);
                  const selected = step.multi
                    ? Array.isArray(val) && val.includes(optKey)
                    : val === optKey;
                  return (
                    <AnimatedChip
                      key={optKey}
                      label={label}
                      selected={selected}
                      primary={theme.primary}
                      primarySoft={theme.primarySoft}
                      border={theme.border}
                      card={theme.card}
                      text={theme.text}
                      index={i}
                      onPress={() =>
                        step.multi ? toggleMulti(step.key, optKey) : setSingle(step.key, optKey, customKey)
                      }
                    />
                  );
                })}
              </View>

              <Animated.View entering={FadeInDown.delay(step.optionKeys.length * 35 + 40).springify()}>
                <TextInput
                  placeholder={placeholder}
                  placeholderTextColor={theme.subtext}
                  value={customVal}
                  onChangeText={(v) => setCustom(customKey!, v, step.multi ? undefined : step.key)}
                  className="mt-3.5 h-11 rounded-xl border px-3.5 text-[13px]"
                  style={{
                    borderColor: customVal?.trim() ? theme.primary : theme.border,
                    backgroundColor: theme.card,
                    color: theme.text,
                  }}
                />
              </Animated.View>
            </>
          )}
        </View>
      </StepTransition>
    );
  };

  // ── Summary screen ─────────────────────────────────────────────────────
  // N'affiche que summaryTitle/summaryDesc/summaryContent/summaryCategory,
  // c'est-à-dire l'état venant de la réponse du POST (ou du PATCH, ou de
  // l'objet Persona passé en édition). Aucun second bloc de "preview" avec
  // une construction locale séparée : le TextInput de contenu ci-dessous
  // EST la preview.
  const renderSummary = () => {
    return (
      <Animated.View style={modalContentStyle} className="flex-1">
        <ScrollView className="flex-1" contentContainerClassName="p-5 pb-10" showsVerticalScrollIndicator={false}>

          {/* Title */}
          <Animated.View entering={FadeInDown.delay(40).springify()} className="mb-3.5">
            <Text
              className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide"
              style={{ color: theme.subtext }}
            >
              {t('personas.fields.title').replace(' *', '')}
            </Text>
            <View className="rounded-xl border" style={{ borderColor: theme.border, backgroundColor: theme.card }}>
              <TextInput
                value={summaryTitle}
                onChangeText={setSummaryTitle}
                placeholder={t('wizard.contextTitlePlaceholder')}
                placeholderTextColor={theme.subtext}
                className="px-3.5 py-3 text-[15px] font-semibold"
                style={{ color: theme.text }}
              />
            </View>
          </Animated.View>

          {/* Description */}
          <Animated.View entering={FadeInDown.delay(90).springify()} className="mb-3.5">
            <Text
              className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide"
              style={{ color: theme.subtext }}
            >
              {t('personas.fields.description')}
            </Text>
            <View className="rounded-xl border" style={{ borderColor: theme.border, backgroundColor: theme.card }}>
              <TextInput
                value={summaryDesc}
                onChangeText={setSummaryDesc}
                placeholder={t('wizard.descriptionPlaceholder')}
                placeholderTextColor={theme.subtext}
                className="px-3.5 py-3 text-sm"
                style={{ color: theme.text }}
              />
            </View>
          </Animated.View>

          {/* Category */}
          <Animated.View entering={FadeInDown.delay(140).springify()} className="mb-4">
            <Text
              className="mb-2 text-[11px] font-semibold uppercase tracking-wide"
              style={{ color: theme.subtext }}
            >
              {t('personas.fields.category')}
            </Text>
            <View className="flex-row gap-2">
              {['professional', 'personal', 'creative', 'technical'].map((cat, i) => (
                <AnimatedChip
                  key={cat}
                  label={t(`categories.${cat}`)}
                  selected={summaryCategory === cat}
                  primary={theme.primary}
                  primarySoft={theme.primarySoft}
                  border={theme.border}
                  card={theme.card}
                  text={theme.text}
                  index={i}
                  onPress={() => setSummaryCategory(cat)}
                />
              ))}
            </View>
          </Animated.View>

          {/* Content (= preview) + Variables détectées */}
          <Animated.View entering={FadeInDown.delay(190).springify()} className="mb-5">
            <Text
              className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide"
              style={{ color: theme.subtext }}
            >
              {t('personas.fields.content', { count: summaryContent.length })}
            </Text>

            <View
              className="overflow-hidden rounded-xl border"
              style={{ borderColor: theme.border, backgroundColor: theme.card }}
            >
              <TextInput
                multiline
                value={summaryContent}
                onChangeText={setSummaryContent}
                placeholderTextColor={theme.subtext}
                maxLength={5000}
                className="p-3 text-[13px] leading-5"
                style={{ color: theme.text, textAlignVertical: 'top', minHeight: 200 }}
              />
            </View>

            {variables.length > 0 && (
              <View className="mt-2.5 gap-1.5">
                <Text
                  className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide"
                  style={{ color: theme.subtext }}
                >
                  {t('wizard.vars')}
                </Text>
                <View className="flex-row flex-wrap gap-1.5">
                  {variables.map((v, i) => (
                    <Animated.View
                      key={v}
                      entering={FadeInDown.delay(i * 40).springify()}
                      className="rounded-lg border px-2 py-1.5"
                      style={{ backgroundColor: theme.primarySoft, borderColor: hexAlpha(theme.primary, 0.35) }}
                    >
                      <Text
                        className="text-[10px] font-semibold"
                        style={{ color: theme.primary }}
                        numberOfLines={1}
                      >
                        [{v}]
                      </Text>
                    </Animated.View>
                  ))}
                </View>
              </View>
            )}
          </Animated.View>
        </ScrollView>
      </Animated.View>
    );
  };

  // ── Progress / dots ──────────────────────────────────────────────────────
  const progress = (stepIndex + 1) / TOTAL_STEPS;

  const renderProgress = () => (
    <View className="px-6 py-3.5">
      <ProgressBar progress={progress} trackColor={theme.border} fillColor={theme.primary} />
      <View className="mt-2.5 flex-row items-center justify-center gap-1.5">
        {STEPS.map((_, i) => (
          <ProgressDot
            key={i}
            active={i === stepIndex}
            done={isAnswered(i)}
            locked={!canReachStep(i)}
            activeColor={theme.primary}
            doneColor={hexAlpha(theme.primary, 0.45)}
            mutedColor={theme.border}
            onPress={() => handleDotPress(i)}
          />
        ))}
      </View>
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View className="flex-1" style={{ backgroundColor: theme.background }}>

        {/* Header */}
        <View
          className="flex-row items-center justify-between border-b px-4 pb-3"
          style={{ borderBottomColor: theme.divider, paddingTop: insets.top + 10 }}
        >
          <TouchableOpacity onPress={handleBack} className="p-1">
            <Ionicons name="arrow-back" size={22} color={theme.text} />
          </TouchableOpacity>

          <Animated.Text
            key={showSummary ? 'summary-title' : `step-title-${stepIndex}`}
            entering={FadeIn.duration(180)}
            exiting={FadeOut.duration(120)}
            className="text-[15px] font-bold"
            style={{ color: theme.text }}
          >
            {showSummary
              ? (isEditMode ? t('personas.steps.review') : t('wizard.headerSummaryNew'))
              : t('wizard.headerStep', { current: stepIndex + 1, total: TOTAL_STEPS })}
          </Animated.Text>

          <TouchableOpacity onPress={onClose} className="p-1">
            <Ionicons name="close" size={22} color={theme.subtext} />
          </TouchableOpacity>
        </View>

        {/* Body */}
        {showSummary ? (
          renderSummary()
        ) : (
          <Animated.View style={[modalContentStyle, { flex: 1 }]}>
            <View className="mt-6 flex-1">{renderCurrentStep()}</View>
            {renderProgress()}
          </Animated.View>
        )}

        {/* Footer */}
        <View
          className="border-t px-4 pt-3"
          style={{ borderTopColor: theme.divider, paddingBottom: insets.bottom + 12, backgroundColor: theme.card }}
        >
          {showSummary ? (
            <View className="flex-row gap-2.5">
              {/* Bouton Back masqué en mode édition (le header suffit) */}
              {!isEditMode && (
                <SecondaryButton onPress={handleBack} border={theme.border}>
                  <Text className="text-sm font-semibold" style={{ color: theme.text }}>
                    {t('personas.back')}
                  </Text>
                </SecondaryButton>
              )}

              <SecondaryButton onPress={handleCopy} border={theme.border} bg={theme.surface}>
                <Ionicons name="copy-outline" size={15} color={theme.text} />
                <Text className="text-sm font-semibold" style={{ color: theme.text }}>
                  {t('common.copy')}
                </Text>
              </SecondaryButton>

              <SecondaryButton onPress={handleShare} border={theme.border} bg={theme.surface}>
                <Ionicons name="share-outline" size={15} color={theme.text} />
                <Text className="text-sm font-semibold" style={{ color: theme.text }}>
                  {t('common.share')}
                </Text>
              </SecondaryButton>

              <PrimaryButton
                onPress={handleSave}
                disabled={loading}
                loading={loading}
                bg={theme.primary}
                className="flex-[1.2]"
                hapticStyle={Haptics.ImpactFeedbackStyle.Medium}
              >
                <Ionicons name="checkmark-done-outline" size={15} color={theme.onPrimary} />
                <Text className="text-sm font-bold" style={{ color: theme.onPrimary }}>
                  {isEditMode ? t('common.save') : t('personas.reviewSave')}
                </Text>
              </PrimaryButton>
            </View>
          ) : (
            <View className="flex-row gap-2.5">
              <SecondaryButton onPress={handleBack} border={theme.border} style={{ flex: 0 }}>
                <Text
                  className="px-2 text-sm font-semibold"
                  style={{ color: theme.text }}
                >
                  {stepIndex === 0 ? t('personas.cancel') : t('personas.back')}
                </Text>
              </SecondaryButton>

              <PrimaryButton
                onPress={handleNext}
                disabled={loading}
                loading={loading && stepIndex === TOTAL_STEPS - 1}
                bg={theme.primary}
                hapticStyle={Haptics.ImpactFeedbackStyle.Light}
              >
                <Text className="text-[15px] font-bold" style={{ color: theme.onPrimary }}>
                  {stepIndex === TOTAL_STEPS - 1 ? t('wizard.generate') : t('personas.next')}
                </Text>
                <Ionicons
                  name={stepIndex === TOTAL_STEPS - 1 ? 'sparkles-outline' : 'arrow-forward'}
                  size={17}
                  color={theme.onPrimary}
                />
              </PrimaryButton>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}