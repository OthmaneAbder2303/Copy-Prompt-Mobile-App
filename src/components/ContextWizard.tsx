import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Modal,
  ActivityIndicator,
  Alert,
  Dimensions,
  Platform,
  UIManager,
  Animated,
  Share,
  FlatList,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../context/ThemeContext';
import { useTranslation } from 'react-i18next';
import ApiService from '../services/ApiService';

interface ContextWizardProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

const { width: SCREEN_WIDTH } = Dimensions.get('window');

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

// ── Main component ─────────────────────────────────────────────────────────
export default function ContextWizard({ visible, onClose, onSuccess }: ContextWizardProps) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  const flatRef = useRef<FlatList>(null);
  const [stepIndex, setStepIndex] = useState(0); // 0-based wizard steps
  const [showSummary, setShowSummary] = useState(false);
  const [loading, setLoading] = useState(false);
  const [validationError, setValidationError] = useState(false);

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
  const variables = extractVariables(summaryContent);

  // Reset on open
  useEffect(() => {
    if (visible) {
      setAnswers(initialAnswers);
      setStepIndex(0);
      setShowSummary(false);
      setValidationError(false);
    }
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
  const goTo = (idx: number) => {
    setStepIndex(idx);
    flatRef.current?.scrollToIndex({ index: idx, animated: true });
  };

  const handleNext = () => {
    if (!isAnswered(stepIndex)) {
      setValidationError(true);
      return;
    }
    setValidationError(false);
    if (stepIndex < TOTAL_STEPS - 1) {
      goTo(stepIndex + 1);
    } else {
      // Build summary
      const content = buildPromptText(answers);
      const role = answers.customRole?.trim() || answers.step2_role;
      setSummaryTitle(role || 'My Context');
      setSummaryDesc(`Professional context for ${answers.step1_name || 'User'}`);
      setSummaryContent(content);
      setShowSummary(true);
    }
  };

  const handleBack = () => {
    setValidationError(false);
    if (showSummary) {
      setShowSummary(false);
      return;
    }
    if (stepIndex > 0) goTo(stepIndex - 1);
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

  // ── Summary actions ────────────────────────────────────────────────────
  const handleSave = async () => {
    setLoading(true);
    try {
      await ApiService.createPersona(summaryTitle, summaryContent, summaryDesc, 'professional');
      onSuccess();
      onClose();
    } catch {
      Alert.alert(t('common.error'));
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    await Clipboard.setStringAsync(summaryContent);
    Alert.alert('Copied!', 'Context copied to clipboard.');
  };

  const handleShare = async () => {
    try {
      await Share.share({ message: summaryContent, title: summaryTitle });
    } catch (e) {
      console.error('Share failed', e);
    }
  };

  // ── Render a single step ───────────────────────────────────────────────
  const renderStep = ({ item: step, index }: { item: typeof STEPS[0]; index: number }) => {
    const val = answers[step.key];
    const customKey = (step as any).customKey as string | undefined;
    const customVal = customKey ? answers[customKey] : '';
    const isCurrent = index === stepIndex;

    return (
      <View style={{ width: SCREEN_WIDTH, paddingHorizontal: 24 }}>
        {/* Question */}
        <Text style={{ fontSize: 19, fontWeight: '700', color: theme.text, marginBottom: 6 }}>
          {step.question}
        </Text>
        {validationError && isCurrent && (
          <Text style={{ fontSize: 12, color: '#E24B4A', marginBottom: 10 }}>
            Please answer before continuing.
          </Text>
        )}

        {step.type === 'text' && (
          <TextInput
            placeholder={step.placeholder}
            placeholderTextColor={theme.subtext}
            value={val}
            onChangeText={(v) => setSingle(step.key, v)}
            style={{
              marginTop: 12,
              height: 48,
              paddingHorizontal: 14,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: theme.border,
              backgroundColor: theme.card,
              color: theme.text,
              fontSize: 15,
            }}
          />
        )}

        {step.type === 'chips' && (
          <>
            {/* Option chips */}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              {step.options.map((opt) => {
                const selected = step.multi
                  ? Array.isArray(val) && val.includes(opt)
                  : val === opt;
                return (
                  <TouchableOpacity
                    key={opt}
                    onPress={() => step.multi ? toggleMulti(step.key, opt) : setSingle(step.key, opt, customKey)}
                    style={{
                      paddingHorizontal: 14,
                      paddingVertical: 9,
                      borderRadius: 20,
                      borderWidth: 1,
                      borderColor: selected ? theme.primary : theme.border,
                      backgroundColor: selected ? `${theme.primary}18` : theme.card,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    {selected && <Ionicons name="checkmark" size={12} color={theme.primary} />}
                    <Text style={{ fontSize: 13, fontWeight: selected ? '600' : '400', color: selected ? theme.primary : theme.text }}>
                      {opt}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Custom input */}
            <TextInput
              placeholder={step.placeholder}
              placeholderTextColor={theme.subtext}
              value={customVal}
              onChangeText={(v) => setCustom(customKey!, v, step.multi ? undefined : step.key)}
              style={{
                marginTop: 14,
                height: 44,
                paddingHorizontal: 14,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: customVal?.trim() ? theme.primary : theme.border,
                backgroundColor: theme.card,
                color: theme.text,
                fontSize: 13,
              }}
            />
          </>
        )}
      </View>
    );
  };

  // ── Summary screen ─────────────────────────────────────────────────────
  const renderSummary = () => {
    // Split content into segments — highlight [VARIABLE] tokens
    const renderHighlightedContent = () => {
      const parts = summaryContent.split(/(\[[^\]]+\])/g);
      return (
        <Text style={{ fontSize: 13, color: theme.text, lineHeight: 20 }}>
          {parts.map((part, i) =>
            /^\[[^\]]+\]$/.test(part) ? (
              <Text
                key={i}
                style={{
                  backgroundColor: `${theme.primary}28`,
                  color: theme.primary,
                  fontWeight: '600',
                  borderRadius: 4,
                }}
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
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 20, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        {/* Title */}
        <View style={{ marginBottom: 16 }}>
          <Text style={{ fontSize: 11, fontWeight: '600', color: theme.subtext, textTransform: 'uppercase', letterSpacing: 0.7, marginBottom: 6 }}>
            Title
          </Text>
          <View style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 12, backgroundColor: theme.card }}>
            <TextInput
              value={summaryTitle}
              onChangeText={setSummaryTitle}
              placeholder="Context title"
              placeholderTextColor={theme.subtext}
              style={{ paddingHorizontal: 14, paddingVertical: 12, color: theme.text, fontSize: 15, fontWeight: '600' }}
            />
          </View>
        </View>

        {/* Description */}
        <View style={{ marginBottom: 16 }}>
          <Text style={{ fontSize: 11, fontWeight: '600', color: theme.subtext, textTransform: 'uppercase', letterSpacing: 0.7, marginBottom: 6 }}>
            Description
          </Text>
          <View style={{ borderWidth: 1, borderColor: theme.border, borderRadius: 12, backgroundColor: theme.card }}>
            <TextInput
              value={summaryDesc}
              onChangeText={setSummaryDesc}
              placeholder="Short description"
              placeholderTextColor={theme.subtext}
              style={{ paddingHorizontal: 14, paddingVertical: 12, color: theme.text, fontSize: 14 }}
            />
          </View>
        </View>

        {/* Content + Variables side-by-side */}
        <View style={{ marginBottom: 20 }}>
          <Text style={{ fontSize: 11, fontWeight: '600', color: theme.subtext, textTransform: 'uppercase', letterSpacing: 0.7, marginBottom: 6 }}>
            Content
          </Text>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            {/* Editable textarea */}
            <View
              style={{
                flex: 1,
                borderWidth: 1,
                borderColor: theme.border,
                borderRadius: 12,
                backgroundColor: theme.card,
                overflow: 'hidden',
              }}
            >
              <TextInput
                multiline
                value={summaryContent}
                onChangeText={setSummaryContent}
                placeholderTextColor={theme.subtext}
                style={{
                  padding: 12,
                  color: theme.text,
                  fontSize: 13,
                  lineHeight: 20,
                  textAlignVertical: 'top',
                  minHeight: 200,
                }}
              />
            </View>

            {/* Variables pill list */}
            {variables.length > 0 && (
              <View style={{ width: 90, gap: 6 }}>
                <Text style={{ fontSize: 10, fontWeight: '600', color: theme.subtext, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 2 }}>
                  Vars
                </Text>
                {variables.map((v) => (
                  <View
                    key={v}
                    style={{
                      paddingHorizontal: 8,
                      paddingVertical: 5,
                      borderRadius: 8,
                      backgroundColor: `${theme.primary}18`,
                      borderWidth: 1,
                      borderColor: `${theme.primary}35`,
                    }}
                  >
                    <Text style={{ fontSize: 10, fontWeight: '600', color: theme.primary }} numberOfLines={2}>
                      [{v}]
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Highlighted preview */}
          <View
            style={{
              marginTop: 10,
              padding: 12,
              borderRadius: 12,
              backgroundColor: theme.background,
              borderWidth: 1,
              borderColor: theme.border,
            }}
          >
            <Text style={{ fontSize: 10, fontWeight: '600', color: theme.subtext, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 }}>
              Preview with highlights
            </Text>
            {renderHighlightedContent()}
          </View>
        </View>
      </ScrollView>
    );
  };

  // ── Progress dots ──────────────────────────────────────────────────────
  const renderDots = () => (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 14 }}>
      {STEPS.map((_, i) => {
        const done = isAnswered(i);
        const active = i === stepIndex;
        return (
          <TouchableOpacity key={i} onPress={() => goTo(i)}>
            <View
              style={{
                width: active ? 20 : 7,
                height: 7,
                borderRadius: 4,
                backgroundColor: active
                  ? theme.primary
                  : done
                  ? `${theme.primary}60`
                  : theme.border,
              }}
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet">
      <View style={{ flex: 1, backgroundColor: theme.background }}>

        {/* ── Modal header ──────────────────────────────────────────────── */}
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingHorizontal: 16,
            paddingTop: insets.top + 10,
            paddingBottom: 12,
            borderBottomWidth: 1,
            borderBottomColor: theme.border,
          }}
        >
          <TouchableOpacity onPress={handleBack} style={{ padding: 4 }}>
            <Ionicons name="arrow-back" size={22} color={theme.text} />
          </TouchableOpacity>

          <Text style={{ fontSize: 15, fontWeight: '700', color: theme.text }}>
            {showSummary ? 'Your context' : `Context wizard  ${stepIndex + 1}/${TOTAL_STEPS}`}
          </Text>

          <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
            <Ionicons name="close" size={22} color={theme.subtext} />
          </TouchableOpacity>
        </View>

        {/* ── Body ──────────────────────────────────────────────────────── */}
        {showSummary ? (
          renderSummary()
        ) : (
          <>
            {/* Step carousel */}
            <FlatList
              ref={flatRef}
              data={STEPS}
              keyExtractor={(_, i) => String(i)}
              renderItem={renderStep}
              horizontal
              pagingEnabled
              scrollEnabled={false}
              showsHorizontalScrollIndicator={false}
              style={{ flex: 1, marginTop: 24 }}
              getItemLayout={(_, index) => ({
                length: SCREEN_WIDTH,
                offset: SCREEN_WIDTH * index,
                index,
              })}
            />

            {/* Progress dots */}
            {renderDots()}
          </>
        )}

        {/* ── Footer ────────────────────────────────────────────────────── */}
        <View
          style={{
            borderTopWidth: 1,
            borderTopColor: theme.border,
            paddingHorizontal: 16,
            paddingTop: 12,
            paddingBottom: insets.bottom + 12,
            backgroundColor: theme.card,
          }}
        >
          {showSummary ? (
            // Summary action buttons
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                onPress={handleBack}
                style={{
                  flex: 1,
                  alignItems: 'center',
                  paddingVertical: 13,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: theme.border,
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: '600', color: theme.text }}>Back</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleCopy}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  paddingVertical: 13,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: theme.border,
                  backgroundColor: theme.background,
                }}
              >
                <Ionicons name="copy-outline" size={15} color={theme.text} />
                <Text style={{ fontSize: 14, fontWeight: '600', color: theme.text }}>Copy</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleShare}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  paddingVertical: 13,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: theme.border,
                  backgroundColor: theme.background,
                }}
              >
                <Ionicons name="share-outline" size={15} color={theme.text} />
                <Text style={{ fontSize: 14, fontWeight: '600', color: theme.text }}>Share</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleSave}
                disabled={loading}
                style={{
                  flex: 1.2,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  paddingVertical: 13,
                  borderRadius: 12,
                  backgroundColor: theme.primary,
                }}
              >
                {loading
                  ? <ActivityIndicator size="small" color="#FFF" />
                  : <>
                      <Ionicons name="checkmark-done-outline" size={15} color="#FFF" />
                      <Text style={{ fontSize: 14, fontWeight: '700', color: '#FFF' }}>Save</Text>
                    </>
                }
              </TouchableOpacity>
            </View>
          ) : (
            // Wizard next/back buttons
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity
                onPress={handleBack}
                style={{
                  paddingVertical: 13,
                  paddingHorizontal: 20,
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: theme.border,
                }}
              >
                <Text style={{ fontSize: 14, fontWeight: '600', color: theme.text }}>
                  {stepIndex === 0 ? 'Cancel' : 'Back'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleNext}
                style={{
                  flex: 1,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  paddingVertical: 13,
                  borderRadius: 12,
                  backgroundColor: theme.primary,
                }}
              >
                <Text style={{ fontSize: 15, fontWeight: '700', color: '#FFF' }}>
                  {stepIndex === TOTAL_STEPS - 1 ? 'Generate context' : 'Next'}
                </Text>
                <Ionicons
                  name={stepIndex === TOTAL_STEPS - 1 ? 'sparkles-outline' : 'arrow-forward'}
                  size={17}
                  color="#FFF"
                />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}