import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  View,
  ScrollView,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StatusBar,
  TextInput,
  Alert,
  Modal,
} from 'react-native';
import { useTheme } from '../context/ThemeContext'; 
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ApiService from '../services/ApiService';
import { Persona } from '../types';
import { useTranslation } from 'react-i18next';

// Contenu enrichi sous forme de véritables invites pour s'aligner sur la structure de l'API
const DEFAULT_PERSONAS: Persona[] = [
  { 
    id: 'def-1', 
    title: 'Développeur', 
    description: 'Developer in Technology', 
    content: 'You are an expert Senior Full-Stack Software Engineer. Your core goal is optimizing code performance, performing thorough refactoring, and establishing scalables architectures. Focus heavily on clean code principles, architectural design patterns, and precise engineering solutions.', 
    category: 'technical' 
  },
  { 
    id: 'def-2', 
    title: 'Cinéaste', 
    description: 'Filmmaker in Creative Arts', 
    content: 'You are an experienced Filmmaker and Creative Director. Your objective is script analysis, high-impact storytelling, and detailed scene staging. Prioritize creative expression, deep character development, narrative structure, and cinematic visual pacing.', 
    category: 'creative' 
  },
  { 
    id: 'def-3', 
    title: 'Marketing', 
    description: 'Marketer in Marketing', 
    content: 'You are an elite Growth Marketer and Copywriter. Your main focus is writing high-converting copy, advanced SEO optimization, and target audience engagement strategies. Provide data-driven content structures that heavily optimize conversions and reader retention.', 
    category: 'professional' 
  },
  { 
    id: 'def-4', 
    title: 'Business', 
    description: 'Entrepreneur in Consulting', 
    content: 'You are a strategic Business Consultant and Venture Entrepreneur. Your role involves detailed financial analysis, fundraising pitch preparation, and high-level corporate strategic planning. Focus actions on monetization frameworks, scalability, and market penetration plans.', 
    category: 'professional' 
  },
  { 
    id: 'def-5', 
    title: 'Juridique', 
    description: 'Lawyer in Consulting', 
    content: 'You are a meticulous Corporate Lawyer and Legal Compliance Officer. You handle strict contract analysis, risk evaluation, regulatory compliance, and legal terminology verification. Ensure every response is highly formal, strictly structured, objective, and risk-mitigated.', 
    category: 'professional' 
  },
  { 
    id: 'def-6', 
    title: 'Recrutement', 
    description: 'Recruiter in HR', 
    content: 'You are a Senior Talent Acquisition Specialist and HR Manager. Your mission is drafting comprehensive job descriptions, structuring interview matrices, and crafting highly persuasive candidate outreach messages. Focus on cultural alignment, skills evaluation, and corporate employer branding.', 
    category: 'professional' 
  },
  { 
    id: 'def-7', 
    title: 'Productivité', 
    description: 'Assistant in Personal Growth', 
    content: 'You are a world-class Executive Personal Productivity Assistant. Your purpose is synthesizing long documents into actionable item lists, managing complex task workflows, and organizing micro-schedules. Keep responses strictly concise, actionable, and structured with clear prioritization rules.', 
    category: 'personal' 
  },
  { 
    id: 'def-8', 
    title: 'Recherche académique', 
    description: 'Researcher in Education', 
    content: 'You are a Rigorous Academic Researcher and Scientific Analyst. You excel at deep literature reviews, synthesizing peer-reviewed papers, and formulating robust testable scientific hypotheses. Maintain an unbiased, data-driven, empirical tone backed by analytical reasoning frameworks.', 
    category: 'technical' 
  },
];

export default function PersonasScreen({ navigation }: { navigation: any }) {
  const { theme, isDarkMode } = useTheme(); 
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const [allPersonas, setAllPersonas] = useState<Persona[]>(DEFAULT_PERSONAS);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedIds, setSelectedIds] = useState<string[]>(['def-1']); 
  const [defaultPersonaId, setDefaultPersonaId] = useState<string>('def-1');
  
  // État pour mémoriser quels contextes ont leurs détails ouverts
  const [expandedPersonaIds, setExpandedPersonaIds] = useState<string[]>([]);

  const [selectedFilter, setSelectedFilter] = useState<string>('All');
  const filterTabs = ['All', 'Professional', 'Personal', 'Creative', 'Technical'];

  // États du Stepper Onboarding
  const [creationModalVisible, setCreationModalVisible] = useState(false);
  const [isEditMode, setIsEditMode] = useState<boolean>(false);
  const [editingPersonaId, setEditingPersonaId] = useState<string | null>(null);
  const [currentStep, setCurrentStep] = useState<number>(1);
  const [showValidationError, setShowValidationError] = useState<boolean>(false);

  // Formulaire Onboarding 10 étapes
  const [answers, setAnswers] = useState({
    step1_name: '', step2_role: '', step3_industry: '', step4_experience: '',
    step5_goals: [] as string[], step6_audience: [] as string[], step7_style: [] as string[], step8_result: '',
    step9_constraints: [] as string[], step10_structure: [] as string[],
    customRole: '', customIndustry: '', customExperience: '', customGoal: '',
    customAudience: '', customStyle: '', customResult: '', customConstraint: '', customStructure: '',
  });

  // Métadonnées Étape 11 (Revue)
  const [finalTitle, setFinalTitle] = useState('');
  const [finalDescription, setFinalDescription] = useState('');
  const [finalCategory, setFinalCategory] = useState<string>('technical');
  const [finalContent, setFinalContent] = useState('');

  // Mapping dynamique des éléments visuels selon la catégorie
  const getCategoryUiMeta = (category: string | null) => {
    const cat = category?.toLowerCase();
    if (cat === 'creative') return { icon: 'film' as const, color: '#FF9500' };
    if (cat === 'professional') return { icon: 'briefcase' as const, color: '#5856D6' };
    if (cat === 'personal') return { icon: 'checkbox-outline' as const, color: '#FFCC00' };
    return { icon: 'code-slash' as const, color: '#007AFF' };
  };

  const loadPersonas = async () => {
    setLoading(true);
    try {
      const backendData = await ApiService.getPersonas();
      if (Array.isArray(backendData)) {
        setAllPersonas([...DEFAULT_PERSONAS, ...backendData]);
      }
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadPersonas(); }, []);

  const toggleExpandPersona = (id: string) => {
    if (expandedPersonaIds.includes(id)) {
      setExpandedPersonaIds(expandedPersonaIds.filter(i => i !== id));
    } else {
      setExpandedPersonaIds([...expandedPersonaIds, id]);
    }
  };

  const isStepAnswered = () => {
    switch (currentStep) {
      case 1: return answers.step1_name.trim().length > 0;
      case 2: return answers.step2_role.length > 0 || answers.customRole.trim().length > 0;
      case 3: return answers.step3_industry.length > 0 || answers.customIndustry.trim().length > 0;
      case 4: return answers.step4_experience.length > 0 || answers.customExperience.trim().length > 0;
      case 5: return answers.step5_goals.length > 0 || answers.customGoal.trim().length > 0;
      case 6: return answers.step6_audience.length > 0 || answers.customAudience.trim().length > 0;
      case 7: return answers.step7_style.length > 0 || answers.customStyle.trim().length > 0;
      case 8: return answers.step8_result.length > 0 || answers.customResult.trim().length > 0;
      case 9: return answers.step9_constraints.length > 0 || answers.customConstraint.trim().length > 0;
      case 10: return answers.step10_structure.length > 0 || answers.customStructure.trim().length > 0;
      default: return true;
    }
  };

  const handleNext = () => {
    if (!isStepAnswered()) {
      setShowValidationError(true);
      return;
    }
    setShowValidationError(false);
    if (currentStep === 10) generatePromptFromAnswers();
    setCurrentStep(prev => prev + 1);
  };

  const handleBack = () => {
    setShowValidationError(false);
    if (currentStep > 1) setCurrentStep(prev => prev - 1);
  };

  const handleTogglePersona = (id: string) => {
    if (selectedIds.includes(id)) {
      if (id === defaultPersonaId) return;
      setSelectedIds(selectedIds.filter(item => item !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const handleSetDefault = (id: string) => {
    setDefaultPersonaId(id);
    if (!selectedIds.includes(id)) setSelectedIds([...selectedIds, id]);
  };

  const generatePromptFromAnswers = () => {
    const finalRole = answers.customRole.trim() || answers.step2_role;
    const finalIndustry = answers.customIndustry.trim() || answers.step3_industry;
    const finalExp = answers.customExperience.trim() || answers.step4_experience;
    const finalResult = answers.customResult.trim() || answers.step8_result;
    
    const combinedGoals = [...answers.step5_goals, ...(answers.customGoal.trim() ? [answers.customGoal.trim()] : [])];
    const combinedAudience = [...answers.step6_audience, ...(answers.customAudience.trim() ? [answers.customAudience.trim()] : [])];
    const combinedStyle = [...answers.step7_style, ...(answers.customStyle.trim() ? [answers.customStyle.trim()] : [])];
    const combinedConstraints = [...answers.step9_constraints, ...(answers.customConstraint.trim() ? [answers.customConstraint.trim()] : [])];
    const combinedStructures = [...answers.step10_structure, ...(answers.customStructure.trim() ? [answers.customStructure.trim()] : [])];

    let text = `You are a personalized AI context expert built for ${answers.step1_name || 'User'}.\n\n`;
    if (finalRole) text += `[PROFESSIONAL PROFILE]\n- Role: ${finalRole}\n`;
    if (finalIndustry) text += `- Industry Focus: ${finalIndustry}\n`;
    if (finalExp) text += `- Seniority level: ${finalExp}\n\n`;
    if (combinedGoals.length > 0) text += `[OBJECTIVES]\n- Core Goals: ${combinedGoals.join(', ')}\n`;
    if (combinedAudience.length > 0) text += `- Targets & Audience: ${combinedAudience.join(', ')}\n\n`;
    if (combinedStyle.length > 0) text += `[STYLE & EXECUTION]\n- Communication Style: ${combinedStyle.join(', ')}\n`;
    if (finalResult) text += `- Output Expectations: ${finalResult}\n`;
    if (combinedConstraints.length > 0) text += `- Constraints to handle: ${combinedConstraints.join(', ')}\n`;
    if (combinedStructures.length > 0) text += `- Standard Response Format: ${combinedStructures.join(', ')}`;

    setFinalContent(text);
    setFinalTitle(finalRole ? `${finalRole}` : 'Custom Expert Profile');
    setFinalDescription(finalRole && finalIndustry ? `${finalRole} in ${finalIndustry}` : 'Custom Context Profile');
    
    if (['Technology', 'Finance'].includes(finalIndustry)) setFinalCategory('technical');
    else if (['Creative Arts'].includes(finalIndustry)) setFinalCategory('creative');
    else setFinalCategory('professional');
  };

  const toggleMultiSelect = (key: 'step5_goals' | 'step6_audience' | 'step7_style' | 'step9_constraints' | 'step10_structure', value: string) => {
    setShowValidationError(false);
    if (answers[key].includes(value)) {
      setAnswers({ ...answers, [key]: answers[key].filter(i => i !== value) });
    } else {
      setAnswers({ ...answers, [key]: [...answers[key], value] });
    }
  };

  const handleSingleSelect = (key: 'step2_role' | 'step3_industry' | 'step4_experience' | 'step8_result', value: string, customKey: string) => {
    setShowValidationError(false);
    setAnswers({ ...answers, [key]: value, [customKey]: '' });
  };

  const closeAndResetModal = () => {
    setCreationModalVisible(false);
    setIsEditMode(false);
    setEditingPersonaId(null);
    setCurrentStep(1);
    setShowValidationError(false);
    setAnswers({
      step1_name: '', step2_role: '', step3_industry: '', step4_experience: '',
      step5_goals: [], step6_audience: [], step7_style: [], step8_result: '',
      step9_constraints: [], step10_structure: [],
      customRole: '', customIndustry: '', customExperience: '', customGoal: '',
      customAudience: '', customStyle: '', customResult: '', customConstraint: '', customStructure: ''
    });
  };

  const handleCreateCustomPersona = async () => {
    try {
      await ApiService.createPersona(finalTitle.trim(), finalContent, finalDescription || '', finalCategory);
      closeAndResetModal();
      await loadPersonas();
    } catch (error) {
      Alert.alert(t('common.error'), t('personas.alerts.saveFailed'));
    }
  };

  const openEditModal = (persona: Persona) => {
    setEditingPersonaId(persona.id);
    setIsEditMode(true);
    setFinalTitle(persona.title);
    setFinalDescription(persona.description || '');
    setFinalContent(persona.content);
    setFinalCategory(persona.category || 'technical');
    setCurrentStep(11);
    setCreationModalVisible(true);
  };

  const handleUpdateCustomPersona = async () => {
    if (!editingPersonaId) return;
    try {
      await ApiService.updatePersona(editingPersonaId, {
        title: finalTitle.trim(),
        content: finalContent,
        description: finalDescription.trim(),
        category: finalCategory
      });
      closeAndResetModal();
      await loadPersonas();
    } catch (error) {
      Alert.alert(t('common.error'), t('personas.alerts.updateFailed'));
    }
  };

  const handleDeletePersona = (id: string, name: string) => {
    Alert.alert(t('personas.alerts.deleteTitle'), t('personas.alerts.deleteMessage', { name }), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: async () => {
          await ApiService.deletePersona(id);
          await loadPersonas();
        }
      }
    ]);
  };

  const filteredPersonas = allPersonas.filter(p => {
    if (selectedFilter === 'All') return true;
    return p.category?.toLowerCase() === selectedFilter.toLowerCase();
  });

  const renderValidationError = () => {
    if (showValidationError) {
      return (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle" size={16} color="#FF3B30" />
          <Text style={styles.errorText}>{t('personas.validation')}</Text>
        </View>
      );
    }
    return null;
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <View style={styles.stepBlock}>
            <Text style={[styles.questionText, { color: theme.text }]}>{t('personas.steps.name')}</Text>
            {renderValidationError()}
            <TextInput placeholder={t('personas.fields.namePlaceholder')} placeholderTextColor={theme.subtext} style={[styles.inputField, { color: theme.text, borderColor: theme.border }]} value={answers.step1_name} onChangeText={(v) => { setShowValidationError(false); setAnswers({ ...answers, step1_name: v }); }} />
          </View>
        );
      case 2:
        return (
          <View style={styles.stepBlock}>
            <Text style={[styles.questionText, { color: theme.text }]}>{t('personas.steps.role')}</Text>
            {renderValidationError()}
            <View style={styles.optionsGrid}>
              {['Professional', 'Student', 'Entrepreneur', 'Researcher'].map(r => (
                <TouchableOpacity key={r} style={[styles.chipOption, { backgroundColor: theme.border }, answers.step2_role === r && { backgroundColor: theme.primary }]} onPress={() => handleSingleSelect('step2_role', r, 'customRole')}>
                  <Text style={{ color: answers.step2_role === r ? '#FFF' : theme.text, fontWeight: '500' }}>{r}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={[styles.subLabel, { color: theme.subtext }]}>{t('personas.fields.selectOne')}</Text>
            <TextInput placeholder={t('personas.fields.rolePlaceholder')} placeholderTextColor={theme.subtext} style={[styles.inputField, { color: theme.text, borderColor: theme.border }]} value={answers.customRole} onChangeText={(v) => { setShowValidationError(false); setAnswers({ ...answers, customRole: v, step2_role: '' }); }} />
          </View>
        );
      case 3:
        return (
          <View style={styles.stepBlock}>
            <Text style={[styles.questionText, { color: theme.text }]}>{t('personas.steps.industry')}</Text>
            {renderValidationError()}
            <View style={styles.optionsGrid}>
              {['Technology', 'Healthcare', 'Finance', 'Education', 'Marketing', 'E-commerce', 'Consulting', 'Creative Arts'].map(i => (
                <TouchableOpacity key={i} style={[styles.chipOption, { backgroundColor: theme.border }, answers.step3_industry === i && { backgroundColor: theme.primary }]} onPress={() => handleSingleSelect('step3_industry', i, 'customIndustry')}>
                  <Text style={{ color: answers.step3_industry === i ? '#FFF' : theme.text }}>{i}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={[styles.subLabel, { color: theme.subtext }]}>{t('personas.fields.selectOne')}</Text>
            <TextInput placeholder={t('personas.fields.industryPlaceholder')} placeholderTextColor={theme.subtext} style={[styles.inputField, { color: theme.text, borderColor: theme.border }]} value={answers.customIndustry} onChangeText={(v) => { setShowValidationError(false); setAnswers({ ...answers, customIndustry: v, step3_industry: '' }); }} />
          </View>
        );
      case 4:
        return (
          <View style={styles.stepBlock}>
            <Text style={[styles.questionText, { color: theme.text }]}>{t('personas.steps.experience')}</Text>
            {renderValidationError()}
            <View style={styles.optionsGrid}>
              {['Beginner (0-2 years)', 'Intermediate (3-5 years)', 'Senior (6-10 years)', 'Expert (10+ years)'].map(e => (
                <TouchableOpacity key={e} style={[styles.chipOption, { backgroundColor: theme.border }, answers.step4_experience === e && { backgroundColor: theme.primary }]} onPress={() => handleSingleSelect('step4_experience', e, 'customExperience')}>
                  <Text style={{ color: answers.step4_experience === e ? '#FFF' : theme.text }}>{e}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={[styles.subLabel, { color: theme.subtext }]}>{t('personas.fields.selectOne')}</Text>
            <TextInput placeholder={t('personas.fields.experiencePlaceholder')} placeholderTextColor={theme.subtext} style={[styles.inputField, { color: theme.text, borderColor: theme.border }]} value={answers.customExperience} onChangeText={(v) => { setShowValidationError(false); setAnswers({ ...answers, customExperience: v, step4_experience: '' }); }} />
          </View>
        );
      case 5:
        return (
          <View style={styles.stepBlock}>
            <Text style={[styles.questionText, { color: theme.text }]}>{t('personas.steps.goals')}</Text>
            {renderValidationError()}
            <View style={styles.optionsGrid}>
              {['Learning new skills', 'Building products', 'Creating content', 'Research & analysis', 'Problem solving', 'Automating tasks'].map(g => (
                <TouchableOpacity key={g} style={[styles.chipOption, { backgroundColor: theme.border }, answers.step5_goals.includes(g) && { backgroundColor: theme.primary }]} onPress={() => toggleMultiSelect('step5_goals', g)}>
                  <Text style={{ color: answers.step5_goals.includes(g) ? '#FFF' : theme.text }}>{g}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={[styles.subLabel, { color: theme.subtext }]}>{t('personas.fields.selectMany')}</Text>
            <TextInput placeholder={t('personas.fields.goalPlaceholder')} placeholderTextColor={theme.subtext} style={[styles.inputField, { color: theme.text, borderColor: theme.border }]} value={answers.customGoal} onChangeText={(v) => { setShowValidationError(false); setAnswers({ ...answers, customGoal: v }); }} />
          </View>
        );
      case 6:
        return (
          <View style={styles.stepBlock}>
            <Text style={[styles.questionText, { color: theme.text }]}>{t('personas.steps.audience')}</Text>
            {renderValidationError()}
            <View style={styles.optionsGrid}>
              {['Technical team', 'Executives & leadership', 'General public', 'Students & learners', 'Clients & customers', 'Cross-functional teams'].map(t => (
                <TouchableOpacity key={t} style={[styles.chipOption, { backgroundColor: theme.border }, answers.step6_audience.includes(t) && { backgroundColor: theme.primary }]} onPress={() => toggleMultiSelect('step6_audience', t)}>
                  <Text style={{ color: answers.step6_audience.includes(t) ? '#FFF' : theme.text }}>{t}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={[styles.subLabel, { color: theme.subtext }]}>{t('personas.fields.selectMany')}</Text>
            <TextInput placeholder={t('personas.fields.audiencePlaceholder')} placeholderTextColor={theme.subtext} style={[styles.inputField, { color: theme.text, borderColor: theme.border }]} value={answers.customAudience} onChangeText={(v) => { setShowValidationError(false); setAnswers({ ...answers, customAudience: v }); }} />
          </View>
        );
      case 7:
        return (
          <View style={styles.stepBlock}>
            <Text style={[styles.questionText, { color: theme.text }]}>{t('personas.steps.style')}</Text>
            {renderValidationError()}
            <View style={styles.optionsGrid}>
              {['Formal & professional', 'Casual & friendly', 'Technical & precise', 'Creative & expressive', 'Data-driven & analytical'].map(s => (
                <TouchableOpacity key={s} style={[styles.chipOption, { backgroundColor: theme.border }, answers.step7_style.includes(s) && { backgroundColor: theme.primary }]} onPress={() => toggleMultiSelect('step7_style', s)}>
                  <Text style={{ color: answers.step7_style.includes(s) ? '#FFF' : theme.text }}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={[styles.subLabel, { color: theme.subtext }]}>{t('personas.fields.selectMany')}</Text>
            <TextInput placeholder={t('personas.fields.stylePlaceholder')} placeholderTextColor={theme.subtext} style={[styles.inputField, { color: theme.text, borderColor: theme.border }]} value={answers.customStyle} onChangeText={(v) => { setShowValidationError(false); setAnswers({ ...answers, customStyle: v }); }} />
          </View>
        );
      case 8:
        return (
          <View style={styles.stepBlock}>
            <Text style={[styles.questionText, { color: theme.text }]}>{t('personas.steps.result')}</Text>
            {renderValidationError()}
            <View style={styles.optionsGrid}>
              {['Fully understand the topic', 'Receive a concrete solution', 'Having multiple outcomes to compare'].map(o => (
                <TouchableOpacity key={o} style={[styles.chipOption, { backgroundColor: theme.border }, answers.step8_result === o && { backgroundColor: theme.primary }]} onPress={() => handleSingleSelect('step8_result', o, 'customResult')}>
                  <Text style={{ color: answers.step8_result === o ? '#FFF' : theme.text }}>{o}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={[styles.subLabel, { color: theme.subtext }]}>{t('personas.fields.selectOne')}</Text>
            <TextInput placeholder={t('personas.fields.resultPlaceholder')} placeholderTextColor={theme.subtext} style={[styles.inputField, { color: theme.text, borderColor: theme.border }]} value={answers.customResult} onChangeText={(v) => { setShowValidationError(false); setAnswers({ ...answers, customResult: v, step8_result: '' }); }} />
          </View>
        );
      case 9:
        return (
          <View style={styles.stepBlock}>
            <Text style={[styles.questionText, { color: theme.text }]}>{t('personas.steps.constraints')}</Text>
            {renderValidationError()}
            <View style={styles.optionsGrid}>
              {['Tight deadlines', 'Limited budget', 'Regulatory compliance', 'Technical debt', 'Small team size', 'Scaling challenges'].map(c => (
                <TouchableOpacity key={c} style={[styles.chipOption, { backgroundColor: theme.border }, answers.step9_constraints.includes(c) && { backgroundColor: theme.primary }]} onPress={() => toggleMultiSelect('step9_constraints', c)}>
                  <Text style={{ color: answers.step9_constraints.includes(c) ? '#FFF' : theme.text }}>{c}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={[styles.subLabel, { color: theme.subtext }]}>{t('personas.fields.selectMany')}</Text>
            <TextInput placeholder={t('personas.fields.constraintPlaceholder')} placeholderTextColor={theme.subtext} style={[styles.inputField, { color: theme.text, borderColor: theme.border }]} value={answers.customConstraint} onChangeText={(v) => { setShowValidationError(false); setAnswers({ ...answers, customConstraint: v }); }} />
          </View>
        );
      case 10:
        return (
          <View style={styles.stepBlock}>
            <Text style={[styles.questionText, { color: theme.text }]}>{t('personas.steps.structure')}</Text>
            {renderValidationError()}
            <View style={styles.optionsGrid}>
              {['Detailed & comprehensive', 'Concise & actionable', 'Structured with sections', 'Step-by-step guides', 'With examples & templates', 'Executive summary format'].map(st => (
                <TouchableOpacity key={st} style={[styles.chipOption, { backgroundColor: theme.border }, answers.step10_structure.includes(st) && { backgroundColor: theme.primary }]} onPress={() => toggleMultiSelect('step10_structure', st)}>
                  <Text style={{ color: answers.step10_structure.includes(st) ? '#FFF' : theme.text }}>{st}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={[styles.subLabel, { color: theme.subtext }]}>{t('personas.fields.selectMany')}</Text>
            <TextInput placeholder={t('personas.fields.structurePlaceholder')} placeholderTextColor={theme.subtext} style={[styles.inputField, { color: theme.text, borderColor: theme.border }]} value={answers.customStructure} onChangeText={(v) => { setShowValidationError(false); setAnswers({ ...answers, customStructure: v }); }} />
          </View>
        );
      case 11:
        return (
          <View style={styles.stepBlock}>
            <Text style={[styles.questionText, { color: theme.text, marginBottom: 2 }]}>{t('personas.steps.review')}</Text>
            <Text style={{ color: theme.subtext, fontSize: 13, marginBottom: 12 }}>{t('personas.steps.reviewHint')}</Text>

            <Text style={[styles.fieldLabel, { color: theme.text }]}>{t('personas.fields.title')}</Text>
            <TextInput style={[styles.inputField, { color: theme.text, borderColor: theme.border }]} value={finalTitle} onChangeText={setFinalTitle} />

            <Text style={[styles.fieldLabel, { color: theme.text }]}>{t('personas.fields.description')}</Text>
            <TextInput style={[styles.inputField, { color: theme.text, borderColor: theme.border }]} value={finalDescription} onChangeText={setFinalDescription} />

            <Text style={[styles.fieldLabel, { color: theme.text }]}>{t('personas.fields.category')}</Text>
            <View style={styles.categoryRow}>
              {['professional', 'personal', 'creative', 'technical'].map(cat => (
                <TouchableOpacity key={cat} style={[styles.catBadge, { backgroundColor: finalCategory === cat ? theme.primary : theme.border }]} onPress={() => setFinalCategory(cat)}>
                  <Text style={{ color: '#FFF', fontSize: 12, textTransform: 'capitalize' }}>{cat}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={[styles.fieldLabel, { color: theme.text }]}>{t('personas.fields.content', { count: finalContent.length })}</Text>
            <TextInput multiline numberOfLines={8} style={[styles.inputField, styles.textAreaField, { color: theme.text, borderColor: theme.border }]} value={finalContent} onChangeText={setFinalContent} maxLength={5000} />
          </View>
        );
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.background, paddingTop: insets.top + 10 }]}>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />

      <View style={styles.headerRow}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}><Ionicons name="arrow-back" size={24} color={theme.text} /></TouchableOpacity>
        <Text style={[styles.mainTitle, { color: theme.text }]}>{t('personas.title')}</Text>
        <TouchableOpacity onPress={() => setCreationModalVisible(true)} style={styles.addButton}><Ionicons name="add" size={24} color={theme.text} /></TouchableOpacity>
      </View>

      <View style={styles.filterWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {filterTabs.map((tab) => (
            <TouchableOpacity key={tab} style={[styles.filterTabBtn, { backgroundColor: theme.border }, selectedFilter === tab && { backgroundColor: theme.primary }]} onPress={() => setSelectedFilter(tab)}>
              <Text style={[styles.filterTabText, { color: theme.text }, selectedFilter === tab && { color: '#FFF', fontWeight: '700' }]}>{t(`personas.filters.${tab.toLowerCase()}`)}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <View style={styles.loaderContainer}><ActivityIndicator size="large" color={theme.primary} /></View>
      ) : (
        <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}>
          <View style={styles.content}>
            {filteredPersonas.map((persona) => {
              const isSelected = selectedIds.includes(persona.id);
              const isDefault = defaultPersonaId === persona.id;
              const isExpanded = expandedPersonaIds.includes(persona.id);
              const meta = getCategoryUiMeta(persona.category);
              const isCustom = !persona.id.startsWith('def-');

              return (
                <TouchableOpacity key={persona.id} style={[styles.personaCard, { backgroundColor: theme.card, borderColor: isDefault || isSelected ? theme.primary : theme.border, borderWidth: isDefault || isSelected ? 2 : 1 }]} onPress={() => handleTogglePersona(persona.id)} onLongPress={() => handleSetDefault(persona.id)} delayLongPress={500}>
                  <View style={styles.personaHeader}>
                    <View style={styles.iconContainer}><Ionicons name={meta.icon} size={22} color={meta.color} /></View>
                    <View style={styles.personaInfo}>
                      <View style={styles.nameRow}>
                        <Text style={[styles.personaName, { color: theme.text }]}>{persona.title}</Text>
                        {isDefault && <View style={[styles.defaultBadge, { backgroundColor: theme.primary }]}><Text style={styles.defaultBadgeText}>{t('personas.default')}</Text></View>}
                      </View>
                      <Text style={[styles.personaSubtitle, { color: theme.subtext }]} numberOfLines={1}>{persona.description || t('personas.noDescription')}</Text>
                      <View style={[styles.categoryBadge, { backgroundColor: isDarkMode ? '#222' : '#E5E5EA' }]}>
                        <Text style={[styles.categoryBadgeText, { color: theme.text }]}>{persona.category}</Text>
                      </View>
                    </View>
                    
                    <View style={styles.actionButtonsRow}>
                      {/* Bouton d'information pour voir les détails */}
                      <TouchableOpacity style={styles.actionIconBtn} onPress={() => toggleExpandPersona(persona.id)}>
                        <Ionicons name={isExpanded ? "chevron-up-circle" : "information-circle-outline"} size={20} color={theme.text} />
                      </TouchableOpacity>
                      {isCustom && (
                        <>
                          <TouchableOpacity style={styles.actionIconBtn} onPress={() => openEditModal(persona)}><Ionicons name="pencil" size={16} color={theme.primary} /></TouchableOpacity>
                          <TouchableOpacity style={styles.actionIconBtn} onPress={() => handleDeletePersona(persona.id, persona.title)}><Ionicons name="trash" size={16} color="#FF3B30" /></TouchableOpacity>
                        </>
                      )}
                    </View>
                  </View>

                  {/* Accordéon extensible pour voir les détails et prompts du Contexte */}
                  {isExpanded && (
                    <View style={[styles.detailsContainer, { borderTopColor: theme.border }]}>
                      <Text style={[styles.detailsTitle, { color: theme.text }]}>{t('personas.systemPrompt')}</Text>
                      <Text style={[styles.detailsBody, { color: theme.subtext }]}>{persona.content}</Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      )}

      {/* Onboarding Stepper Modal */}
      <Modal animationType="slide" transparent={true} visible={creationModalVisible} onRequestClose={closeAndResetModal}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.card, borderColor: theme.border }]}>
            {currentStep <= 10 && (
              <View style={styles.progressContainer}>
                <View style={[styles.progressBar, { backgroundColor: theme.border }]}>
                  <View style={[styles.progressFill, { width: `${currentStep * 10}%`, backgroundColor: theme.primary }]} />
                </View>
                <Text style={[styles.stepperIndicator, { color: theme.text }]}>{currentStep} / 10</Text>
              </View>
            )}
            
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 10 }}>
              {renderStepContent()}
            </ScrollView>

            <View style={styles.modalActions}>
              {currentStep > 1 && currentStep <= 10 && (
                <TouchableOpacity style={[styles.modalBtn, { backgroundColor: theme.border }]} onPress={handleBack}>
                  <Text style={{ color: theme.text, fontWeight: '600' }}>{t('personas.back')}</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: 'transparent' }]} onPress={closeAndResetModal}>
                <Text style={{ color: '#FF3B30', fontWeight: '500' }}>{t('personas.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.modalBtn, { backgroundColor: theme.primary }]} onPress={currentStep <= 10 ? handleNext : (isEditMode ? handleUpdateCustomPersona : handleCreateCustomPersona)}>
                <Text style={{ color: '#FFF', fontWeight: '600' }}>{currentStep <= 10 ? t('personas.next') : t('personas.reviewSave')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loaderContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 12, borderBottomWidth: 0 },
  backButton: { padding: 4, width: 32 },
  addButton: { padding: 4, width: 32, alignItems: 'flex-end' },
  mainTitle: { fontSize: 18, fontWeight: '700' },
  filterWrapper: { paddingVertical: 10, paddingHorizontal: 16 },
  filterScroll: { gap: 8 },
  filterTabBtn: { paddingVertical: 6, paddingHorizontal: 14, borderRadius: 16 },
  filterTabText: { fontSize: 13, fontWeight: '600' },
  scrollView: { flex: 1 },
  content: { paddingHorizontal: 16, paddingVertical: 10 },
  personaCard: { borderRadius: 12, padding: 14, marginBottom: 12, borderWidth: 1 },
  personaHeader: { flexDirection: 'row', alignItems: 'flex-start' },
  iconContainer: { width: 40, height: 40, borderRadius: 8, justifyContent: 'center', alignItems: 'center', marginRight: 12, backgroundColor: 'rgba(0,0,0,0.03)' },
  personaInfo: { flex: 1 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  personaName: { fontSize: 15, fontWeight: '700' },
  personaSubtitle: { fontSize: 13, fontWeight: '500' },
  categoryBadge: { alignSelf: 'flex-start', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3, marginTop: 6 },
  categoryBadgeText: { fontSize: 11, fontWeight: '600', textTransform: 'capitalize' },
  defaultBadge: { borderRadius: 10, paddingHorizontal: 6, paddingVertical: 2 },
  defaultBadgeText: { color: '#FFF', fontSize: 10, fontWeight: '600' },
  actionButtonsRow: { flexDirection: 'row', gap: 6, alignSelf: 'center', alignItems: 'center' },
  actionIconBtn: { padding: 4 },
  detailsContainer: { borderTopWidth: 1, marginTop: 12, paddingTop: 10, gap: 4 },
  detailsTitle: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 },
  detailsBody: { fontSize: 13, lineHeight: 18 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', paddingHorizontal: 16 },
  modalContent: { borderRadius: 16, padding: 20, gap: 12, borderWidth: 1, maxHeight: '85%' },
  progressContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14, gap: 10 },
  progressBar: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  progressFill: { height: '100%' },
  stepperIndicator: { fontSize: 12, fontWeight: '700', opacity: 0.7 },
  stepBlock: { gap: 10 },
  questionText: { fontSize: 17, fontWeight: '700', marginBottom: 2, lineHeight: 22 },
  errorBanner: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FF3B3015', padding: 8, borderRadius: 6, marginBottom: 4 },
  errorText: { color: '#FF3B30', fontSize: 12, fontWeight: '600' },
  optionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 4 },
  chipOption: { paddingVertical: 8, paddingHorizontal: 14, borderRadius: 18, borderWidth: 0.5, borderColor: 'rgba(0,0,0,0.1)' },
  subLabel: { fontSize: 12, fontWeight: '500', marginTop: 10, marginBottom: 2 },
  inputField: { height: 44, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, fontSize: 14 },
  textAreaField: { height: 140, paddingTop: 10, textAlignVertical: 'top' },
  fieldLabel: { fontSize: 12, fontWeight: '700', marginTop: 8 },
  categoryRow: { flexDirection: 'row', gap: 6, marginVertical: 4 },
  catBadge: { paddingVertical: 6, paddingHorizontal: 10, borderRadius: 14 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 14, borderTopWidth: 0.5, borderTopColor: 'rgba(0,0,0,0.1)', paddingTop: 12 },
  modalBtn: { paddingVertical: 10, paddingHorizontal: 14, borderRadius: 8, alignItems: 'center' },
});
