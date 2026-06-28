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
  runOnJS,
  interpolate,
  Extrapolation,
} from 'react-native-reanimated';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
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
const STEPS = [
  {
    key: 'step1_name',
    question: "What's your name?",
    type: 'text' as const,
    placeholder: 'e.g. Othmane',
    multi: false,
    options: [],
  },
  {
    key: 'step2_role',
    customKey: 'customRole',
    question: 'What is your role?',
    type: 'chips' as const,
    placeholder: 'Or type your own…',
    multi: false,
    options: ['Professional', 'Student', 'Entrepreneur', 'Researcher'],
  },
  {
    key: 'step3_industry',
    customKey: 'customIndustry',
    question: 'What industry are you in?',
    type: 'chips' as const,
    placeholder: 'Or type your own…',
    multi: false,
    options: ['Technology', 'Healthcare', 'Finance', 'Education', 'Marketing', 'E-commerce', 'Consulting', 'Creative Arts'],
  },
  {
    key: 'step4_experience',
    customKey: 'customExperience',
    question: 'What is your experience level?',
    type: 'chips' as const,
    placeholder: 'Or type your own…',
    multi: false,
    options: ['Beginner (0-2 years)', 'Intermediate (3-5 years)', 'Senior (6-10 years)', 'Expert (10+ years)'],
  },
  {
    key: 'step5_goals',
    customKey: 'customGoal',
    question: 'What are your main goals?',
    type: 'chips' as const,
    placeholder: 'Add a custom goal…',
    multi: true,
    options: ['Learning new skills', 'Building products', 'Creating content', 'Research & analysis', 'Problem solving', 'Automating tasks'],
  },
  {
    key: 'step6_audience',
    customKey: 'customAudience',
    question: 'Who is your primary audience?',
    type: 'chips' as const,
    placeholder: 'Add a custom audience…',
    multi: true,
    options: ['Technical team', 'Executives & leadership', 'General public', 'Students & learners', 'Clients & customers', 'Cross-functional teams'],
  },
  {
    key: 'step7_style',
    customKey: 'customStyle',
    question: 'What communication style do you prefer?',
    type: 'chips' as const,
    placeholder: 'Add a custom style…',
    multi: true,
    options: ['Formal & professional', 'Casual & friendly', 'Technical & precise', 'Creative & expressive', 'Data-driven & analytical'],
  },
  {
    key: 'step8_result',
    customKey: 'customResult',
    question: 'What kind of output do you expect?',
    type: 'chips' as const,
    placeholder: 'Or type your own…',
    multi: false,
    options: ['Fully understand the topic', 'Receive a concrete solution', 'Multiple outcomes to compare'],
  },
  {
    key: 'step9_constraints',
    customKey: 'customConstraint',
    question: 'What constraints should Claude handle?',
    type: 'chips' as const,
    placeholder: 'Add a custom constraint…',
    multi: true,
    options: ['Tight deadlines', 'Limited budget', 'Regulatory compliance', 'Technical debt', 'Small team size', 'Scaling challenges'],
  },
  {
    key: 'step10_structure',
    customKey: 'customStructure',
    question: 'What response format do you prefer?',
    type: 'chips' as const,
    placeholder: 'Add a custom format…',
    multi: true,
    options: ['Detailed & comprehensive', 'Concise & actionable', 'Structured with sections', 'Step-by-step guides', 'With examples & templates', 'Executive summary format'],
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

function buildPromptText(answers: any): string {
  const finalRole = answers.customRole?.trim() || answers.step2_role;
  const finalIndustry = answers.customIndustry?.trim() || answers.step3_industry;
  const finalExp = answers.customExperience?.trim() || answers.step4_experience;
  const finalResult = answers.customResult?.trim() || answers.step8_result;

  const goals = [...(answers.step5_goals || []), ...(answers.customGoal?.trim() ? [answers.customGoal.trim()] : [])];
  const audience = [...(answers.step6_audience || []), ...(answers.customAudience?.trim() ? [answers.customAudience.trim()] : [])];
  const style = [...(answers.step7_style || []), ...(answers.customStyle?.trim() ? [answers.customStyle.trim()] : [])];
  const constraints = [...(answers.step9_constraints || []), ...(answers.customConstraint?.trim() ? [answers.customConstraint.trim()] : [])];
  const structures = [...(answers.step10_structure || []), ...(answers.customStructure?.trim() ? [answers.customStructure.trim()] : [])];

  let text = `You are a personalized AI context expert built for ${answers.step1_name || 'User'}.\n\n`;
  if (finalRole) text += `[PROFESSIONAL PROFILE]\n- Role: ${finalRole}\n`;
  if (finalIndustry) text += `- Industry Focus: ${finalIndustry}\n`;
  if (finalExp) text += `- Seniority level: ${finalExp}\n\n`;
  if (goals.length > 0) text += `[OBJECTIVES]\n- Core Goals: ${goals.join(', ')}\n`;
  if (audience.length > 0) text += `- Targets & Audience: ${audience.join(', ')}\n\n`;
  if (style.length > 0) text += `[STYLE & EXECUTION]\n- Communication Style: ${style.join(', ')}\n`;
  if (finalResult) text += `- Output Expectations: ${finalResult}\n`;
  if (constraints.length > 0) text += `- Constraints to handle: ${constraints.join(', ')}\n`;
  if (structures.length > 0) text += `- Standard Response Format: ${structures.join(', ')}`;
  return text;
}

function detectCategory(industry: string): string {
  if (['Technology', 'Finance'].includes(industry)) return 'technical';
  if (['Creative Arts'].includes(industry)) return 'creative';
  if (['Education'].includes(industry)) return 'personal';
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

// ── Chip animé (scale au press) ─────────────────────────────────────────────
function AnimatedChip({
  label,
  selected,
  primary,
  border,
  card,
  text,
  onPress,
}: {
  label: string;
  selected: boolean;
  primary: string;
  border: string;
  card: string;
  text: string;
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
    <Animated.View style={animStyle}>
      <TouchableOpacity
        activeOpacity={0.85}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        onPress={handlePress}
        className="flex-row items-center gap-1.5 rounded-full border px-3.5 py-2.5"
        style={{
          borderColor: selected ? primary : border,
          backgroundColor: selected ? `${primary}18` : card,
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
        {loading ? <ActivityIndicator size="small" color="#FFF" /> : children}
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

  const initialAnswers = {
    step1_name: '', step2_role: '', step3_industry: '', step4_experience: '',
    step5_goals: [] as string[], step6_audience: [] as string[],
    step7_style: [] as string[], step8_result: '',
    step9_constraints: [] as string[], step10_structure: [] as string[],
    customRole: '', customIndustry: '', customExperience: '', customGoal: '',
    customAudience: '', customStyle: '', customResult: '', customConstraint: '', customStructure: '',
  };
  const [answers, setAnswers] = useState<any>(initialAnswers);

  // Summary fields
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
        setShowSummary(true);
        setStepIndex(0);
      } else {
        // Mode création : reset
        setAnswers(initialAnswers);
        setSummaryTitle('');
        setSummaryDesc('');
        setSummaryContent('');
        setSummaryCategory('professional');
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

  // ── Navigation ──────────────────────────────────────────────────────────
  const goTo = (idx: number, dir: 'forward' | 'backward' = 'forward') => {
    setDirection(dir);
    setStepIndex(idx);
  };

  const handleNext = () => {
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
    } else {
      // Build summary from answers
      notify(Haptics.NotificationFeedbackType.Success);
      const content = buildPromptText(answers);
      const role = answers.customRole?.trim() || answers.step2_role;
      const industry = answers.customIndustry?.trim() || answers.step3_industry;
      setSummaryTitle(role || 'My Context');
      setSummaryDesc(role && industry ? `${role} in ${industry}` : `Professional context for ${answers.step1_name || 'User'}`);
      setSummaryContent(content);
      setSummaryCategory(detectCategory(industry));
      setShowSummary(true);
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

  // ── Save (create ou update) ────────────────────────────────────────────
  const handleSave = async () => {
    if (!summaryTitle.trim()) {
      notify(Haptics.NotificationFeedbackType.Error);
      Alert.alert(t('common.error'), t('personas.fields.title') + ' is required.');
      return;
    }
    setLoading(true);
    try {
      if (isEditMode && editingPersona) {
        await ApiService.updatePersona(editingPersona.id, {
          title: summaryTitle.trim(),
          content: summaryContent,
          description: summaryDesc.trim(),
          category: summaryCategory,
        });
      } else {
        await ApiService.createPersona(summaryTitle.trim(), summaryContent, summaryDesc.trim(), summaryCategory);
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
    Alert.alert(t('common.success'), 'Context copied to clipboard.');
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
    const customKey = (step as any).customKey as string | undefined;
    const customVal = customKey ? answers[customKey] : '';

    return (
      <StepTransition stepKey={step.key} direction={direction}>
        <View className="px-6">
          <Animated.View style={errorShakeStyle}>
            <Text className="mb-1.5 text-[19px] font-bold" style={{ color: theme.text }}>
              {step.question}
            </Text>
            {validationError && (
              <Text className="mb-2.5 text-xs" style={{ color: '#E24B4A' }}>
                {t('personas.validation')}
              </Text>
            )}
          </Animated.View>

          {step.type === 'text' && (
            <TextInput
              autoFocus
              placeholder={step.placeholder}
              placeholderTextColor={theme.subtext}
              value={val}
              onChangeText={(v) => setSingle(step.key, v)}
              className="mt-3 h-12 rounded-xl border px-3.5 text-[15px]"
              style={{ borderColor: theme.border, backgroundColor: theme.card, color: theme.text }}
            />
          )}

          {step.type === 'chips' && (
            <>
              <View className="mt-3 flex-row flex-wrap gap-2">
                {step.options.map((opt) => {
                  const selected = step.multi
                    ? Array.isArray(val) && val.includes(opt)
                    : val === opt;
                  return (
                    <AnimatedChip
                      key={opt}
                      label={opt}
                      selected={selected}
                      primary={theme.primary}
                      border={theme.border}
                      card={theme.card}
                      text={theme.text}
                      onPress={() =>
                        step.multi ? toggleMulti(step.key, opt) : setSingle(step.key, opt, customKey)
                      }
                    />
                  );
                })}
              </View>

              <TextInput
                placeholder={step.placeholder}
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
            </>
          )}
        </View>
      </StepTransition>
    );
  };

  // ── Summary screen ─────────────────────────────────────────────────────
  const renderSummary = () => {
    const renderHighlightedContent = () => {
      const parts = summaryContent.split(/(\[[^\]]+\])/g);
      return (
        <Text className="text-[13px] leading-5" style={{ color: theme.text }}>
          {parts.map((part, i) =>
            /^\[[^\]]+\]$/.test(part) ? (
              <Text
                key={i}
                className="rounded font-semibold"
                style={{ backgroundColor: `${theme.primary}28`, color: theme.primary }}
              >
                {part}
              </Text>
            ) : (
              <Text key={i}>{part}</Text>
            )
          )}
        </Text>
      );
    };

    return (
      <Animated.View style={modalContentStyle} className="flex-1">
        <ScrollView className="flex-1" contentContainerClassName="p-5 pb-10" showsVerticalScrollIndicator={false}>

          {/* Title */}
          <View className="mb-3.5">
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
                placeholder="Context title"
                placeholderTextColor={theme.subtext}
                className="px-3.5 py-3 text-[15px] font-semibold"
                style={{ color: theme.text }}
              />
            </View>
          </View>

          {/* Description */}
          <View className="mb-3.5">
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
                placeholder="Short description"
                placeholderTextColor={theme.subtext}
                className="px-3.5 py-3 text-sm"
                style={{ color: theme.text }}
              />
            </View>
          </View>

          {/* Category */}
          <View className="mb-4">
            <Text
              className="mb-2 text-[11px] font-semibold uppercase tracking-wide"
              style={{ color: theme.subtext }}
            >
              {t('personas.fields.category')}
            </Text>
            <View className="flex-row gap-2">
              {['professional', 'personal', 'creative', 'technical'].map((cat) => (
                <AnimatedChip
                  key={cat}
                  label={cat.charAt(0).toUpperCase() + cat.slice(1)}
                  selected={summaryCategory === cat}
                  primary={theme.primary}
                  border={theme.border}
                  card={theme.card}
                  text={theme.text}
                  onPress={() => setSummaryCategory(cat)}
                />
              ))}
            </View>
          </View>

          {/* Content + Variables */}
          <View className="mb-5">
            <Text
              className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide"
              style={{ color: theme.subtext }}
            >
              {t('personas.fields.content', { count: summaryContent.length })}
            </Text>

            <View className="flex-row gap-2.5">
              <View
                className="flex-1 overflow-hidden rounded-xl border"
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
                <View className="w-[90px] gap-1.5">
                  <Text
                    className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide"
                    style={{ color: theme.subtext }}
                  >
                    Vars
                  </Text>
                  {variables.map((v) => (
                    <View
                      key={v}
                      className="rounded-lg border px-2 py-1.5"
                      style={{ backgroundColor: `${theme.primary}18`, borderColor: `${theme.primary}35` }}
                    >
                      <Text
                        className="text-[10px] font-semibold"
                        style={{ color: theme.primary }}
                        numberOfLines={2}
                      >
                        [{v}]
                      </Text>
                    </View>
                  ))}
                </View>
              )}
            </View>

            <View
              className="mt-2.5 rounded-xl border p-3"
              style={{ backgroundColor: theme.background, borderColor: theme.border }}
            >
              <Text
                className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide"
                style={{ color: theme.subtext }}
              >
                Preview with highlights
              </Text>
              {renderHighlightedContent()}
            </View>
          </View>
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
        {STEPS.map((_, i) => {
          const done = isAnswered(i);
          const active = i === stepIndex;
          return (
            <TouchableOpacity
              key={i}
              onPress={() => {
                tap(Haptics.ImpactFeedbackStyle.Light);
                goTo(i, i > stepIndex ? 'forward' : 'backward');
              }}
            >
              <View
                className={active ? 'h-[7px] w-5 rounded-full' : 'h-[7px] w-[7px] rounded-full'}
                style={{ backgroundColor: active ? theme.primary : done ? `${theme.primary}60` : theme.border }}
              />
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View className="flex-1" style={{ backgroundColor: theme.background }}>

        {/* Header */}
        <View
          className="flex-row items-center justify-between border-b px-4 pb-3"
          style={{ borderBottomColor: theme.border, paddingTop: insets.top + 10 }}
        >
          <TouchableOpacity onPress={handleBack} className="p-1">
            <Ionicons name="arrow-back" size={22} color={theme.text} />
          </TouchableOpacity>

          <Text className="text-[15px] font-bold" style={{ color: theme.text }}>
            {showSummary
              ? (isEditMode ? t('personas.steps.review') : 'Your context')
              : `Context wizard  ${stepIndex + 1}/${TOTAL_STEPS}`}
          </Text>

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
          style={{ borderTopColor: theme.border, paddingBottom: insets.bottom + 12, backgroundColor: theme.card }}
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

              <SecondaryButton onPress={handleCopy} border={theme.border} bg={theme.background}>
                <Ionicons name="copy-outline" size={15} color={theme.text} />
                <Text className="text-sm font-semibold" style={{ color: theme.text }}>
                  {t('common.copy')}
                </Text>
              </SecondaryButton>

              <SecondaryButton onPress={handleShare} border={theme.border} bg={theme.background}>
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
                <Ionicons name="checkmark-done-outline" size={15} color="#FFF" />
                <Text className="text-sm font-bold text-white">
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

              <PrimaryButton onPress={handleNext} bg={theme.primary} hapticStyle={Haptics.ImpactFeedbackStyle.Light}>
                <Text className="text-[15px] font-bold text-white">
                  {stepIndex === TOTAL_STEPS - 1 ? 'Generate context' : t('personas.next')}
                </Text>
                <Ionicons
                  name={stepIndex === TOTAL_STEPS - 1 ? 'sparkles-outline' : 'arrow-forward'}
                  size={17}
                  color="#FFF"
                />
              </PrimaryButton>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}