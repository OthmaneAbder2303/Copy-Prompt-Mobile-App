import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Image, ActivityIndicator, Modal, TextInput, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import ApiService from '../services/ApiService';
import '../../global.css';
import { Persona } from '../types';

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

    let text = `You are a personalized AI context expert built for ${answers.step1_name || 'User'}.

`;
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
        <View className="flex-row items-center p-2 rounded bg-red-50 mb-2">
          <Ionicons name="alert-circle" size={16} color="#FF3B30" />
          <Text className="text-sm font-semibold ml-2" style={{ color: '#FF3B30' }}>{t('personas.validation')}</Text>
        </View>
      );
    }
    return null;
  };

  const renderStepContent = () => {
    switch (currentStep) {
      case 1:
        return (
          <View className="p-4">
            <Text className="text-base font-bold" style={{ color: theme.text }}>{t('personas.steps.name')}</Text>
            {renderValidationError()}
            <TextInput placeholder={t('personas.fields.namePlaceholder')} placeholderTextColor={theme.subtext} className="h-12 border rounded px-3 mt-3" style={{ color: theme.text, borderColor: theme.border }} value={answers.step1_name} onChangeText={(v) => { setShowValidationError(false); setAnswers({ ...answers, step1_name: v }); }} />
          </View>
        );
      case 2:
        return (
          <View className="p-4">
            <Text className="text-base font-bold" style={{ color: theme.text }}>{t('personas.steps.role')}</Text>
            {renderValidationError()}
            <View className="flex-row flex-wrap mt-3">
              {['Professional', 'Student', 'Entrepreneur', 'Researcher'].map(r => (
                <TouchableOpacity key={r} className="px-4 py-2 rounded-full mr-2 mb-2" style={{ backgroundColor: answers.step2_role === r ? theme.primary : theme.border }} onPress={() => handleSingleSelect('step2_role', r, 'customRole')}>
                  <Text style={{ color: answers.step2_role === r ? '#FFF' : theme.text, fontWeight: '500' }}>{r}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text className="text-xs mt-2" style={{ color: theme.subtext }}>{t('personas.fields.selectOne')}</Text>
            <TextInput placeholder={t('personas.fields.rolePlaceholder')} placeholderTextColor={theme.subtext} className="h-12 border rounded px-3 mt-3" style={{ color: theme.text, borderColor: theme.border }} value={answers.customRole} onChangeText={(v) => { setShowValidationError(false); setAnswers({ ...answers, customRole: v, step2_role: '' }); }} />
          </View>
        );
      case 3:
        return (
          <View className="p-4">
            <Text className="text-base font-bold" style={{ color: theme.text }}>{t('personas.steps.industry')}</Text>
            {renderValidationError()}
            <View className="flex-row flex-wrap mt-3">
              {['Technology', 'Healthcare', 'Finance', 'Education', 'Marketing', 'E-commerce', 'Consulting', 'Creative Arts'].map(i => (
                <TouchableOpacity key={i} className="px-4 py-2 rounded-full mr-2 mb-2" style={{ backgroundColor: answers.step3_industry === i ? theme.primary : theme.border }} onPress={() => handleSingleSelect('step3_industry', i, 'customIndustry')}>
                  <Text style={{ color: answers.step3_industry === i ? '#FFF' : theme.text }}>{i}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text className="text-xs mt-2" style={{ color: theme.subtext }}>{t('personas.fields.selectOne')}</Text>
            <TextInput placeholder={t('personas.fields.industryPlaceholder')} placeholderTextColor={theme.subtext} className="h-12 border rounded px-3 mt-3" style={{ color: theme.text, borderColor: theme.border }} value={answers.customIndustry} onChangeText={(v) => { setShowValidationError(false); setAnswers({ ...answers, customIndustry: v, step3_industry: '' }); }} />
          </View>
        );
      case 4:
        return (
          <View className="p-4">
            <Text className="text-base font-bold" style={{ color: theme.text }}>{t('personas.steps.experience')}</Text>
            {renderValidationError()}
            <View className="flex-row flex-wrap mt-3">
              {['Beginner (0-2 years)', 'Intermediate (3-5 years)', 'Senior (6-10 years)', 'Expert (10+ years)'].map(e => (
                <TouchableOpacity key={e} className="px-4 py-2 rounded-full mr-2 mb-2" style={{ backgroundColor: answers.step4_experience === e ? theme.primary : theme.border }} onPress={() => handleSingleSelect('step4_experience', e, 'customExperience')}>
                  <Text style={{ color: answers.step4_experience === e ? '#FFF' : theme.text }}>{e}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text className="text-xs mt-2" style={{ color: theme.subtext }}>{t('personas.fields.selectOne')}</Text>
            <TextInput placeholder={t('personas.fields.experiencePlaceholder')} placeholderTextColor={theme.subtext} className="h-12 border rounded px-3 mt-3" style={{ color: theme.text, borderColor: theme.border }} value={answers.customExperience} onChangeText={(v) => { setShowValidationError(false); setAnswers({ ...answers, customExperience: v, step4_experience: '' }); }} />
          </View>
        );
      case 5:
        return (
          <View className="p-4">
            <Text className="text-base font-bold" style={{ color: theme.text }}>{t('personas.steps.goals')}</Text>
            {renderValidationError()}
            <View className="flex-row flex-wrap mt-3">
              {['Learning new skills', 'Building products', 'Creating content', 'Research & analysis', 'Problem solving', 'Automating tasks'].map(g => (
                <TouchableOpacity key={g} className="px-4 py-2 rounded-full mr-2 mb-2" style={{ backgroundColor: answers.step5_goals.includes(g) ? theme.primary : theme.border }} onPress={() => toggleMultiSelect('step5_goals', g)}>
                  <Text style={{ color: answers.step5_goals.includes(g) ? '#FFF' : theme.text }}>{g}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text className="text-xs mt-2" style={{ color: theme.subtext }}>{t('personas.fields.selectMany')}</Text>
            <TextInput placeholder={t('personas.fields.goalPlaceholder')} placeholderTextColor={theme.subtext} className="h-12 border rounded px-3 mt-3" style={{ color: theme.text, borderColor: theme.border }} value={answers.customGoal} onChangeText={(v) => { setShowValidationError(false); setAnswers({ ...answers, customGoal: v }); }} />
          </View>
        );
      case 6:
        return (
          <View className="p-4">
            <Text className="text-base font-bold" style={{ color: theme.text }}>{t('personas.steps.audience')}</Text>
            {renderValidationError()}
            <View className="flex-row flex-wrap mt-3">
              {['Technical team', 'Executives & leadership', 'General public', 'Students & learners', 'Clients & customers', 'Cross-functional teams'].map(t2 => (
                <TouchableOpacity key={t2} className="px-4 py-2 rounded-full mr-2 mb-2" style={{ backgroundColor: answers.step6_audience.includes(t2) ? theme.primary : theme.border }} onPress={() => toggleMultiSelect('step6_audience', t2)}>
                  <Text style={{ color: answers.step6_audience.includes(t2) ? '#FFF' : theme.text }}>{t2}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text className="text-xs mt-2" style={{ color: theme.subtext }}>{t('personas.fields.selectMany')}</Text>
            <TextInput placeholder={t('personas.fields.audiencePlaceholder')} placeholderTextColor={theme.subtext} className="h-12 border rounded px-3 mt-3" style={{ color: theme.text, borderColor: theme.border }} value={answers.customAudience} onChangeText={(v) => { setShowValidationError(false); setAnswers({ ...answers, customAudience: v }); }} />
          </View>
        );
      case 7:
        return (
          <View className="p-4">
            <Text className="text-base font-bold" style={{ color: theme.text }}>{t('personas.steps.style')}</Text>
            {renderValidationError()}
            <View className="flex-row flex-wrap mt-3">
              {['Formal & professional', 'Casual & friendly', 'Technical & precise', 'Creative & expressive', 'Data-driven & analytical'].map(s => (
                <TouchableOpacity key={s} className="px-4 py-2 rounded-full mr-2 mb-2" style={{ backgroundColor: answers.step7_style.includes(s) ? theme.primary : theme.border }} onPress={() => toggleMultiSelect('step7_style', s)}>
                  <Text style={{ color: answers.step7_style.includes(s) ? '#FFF' : theme.text }}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text className="text-xs mt-2" style={{ color: theme.subtext }}>{t('personas.fields.selectMany')}</Text>
            <TextInput placeholder={t('personas.fields.stylePlaceholder')} placeholderTextColor={theme.subtext} className="h-12 border rounded px-3 mt-3" style={{ color: theme.text, borderColor: theme.border }} value={answers.customStyle} onChangeText={(v) => { setShowValidationError(false); setAnswers({ ...answers, customStyle: v }); }} />
          </View>
        );
      case 8:
        return (
          <View className="p-4">
            <Text className="text-base font-bold" style={{ color: theme.text }}>{t('personas.steps.result')}</Text>
            {renderValidationError()}
            <View className="flex-row flex-wrap mt-3">
              {['Fully understand the topic', 'Receive a concrete solution', 'Having multiple outcomes to compare'].map(o => (
                <TouchableOpacity key={o} className="px-4 py-2 rounded-full mr-2 mb-2" style={{ backgroundColor: answers.step8_result === o ? theme.primary : theme.border }} onPress={() => handleSingleSelect('step8_result', o, 'customResult')}>
                  <Text style={{ color: answers.step8_result === o ? '#FFF' : theme.text }}>{o}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text className="text-xs mt-2" style={{ color: theme.subtext }}>{t('personas.fields.selectOne')}</Text>
            <TextInput placeholder={t('personas.fields.resultPlaceholder')} placeholderTextColor={theme.subtext} className="h-12 border rounded px-3 mt-3" style={{ color: theme.text, borderColor: theme.border }} value={answers.customResult} onChangeText={(v) => setAnswers({ ...answers, customResult: v, step8_result: '' })} />
          </View>
        );
      case 9:
        return (
          <View className="p-4">
            <Text className="text-base font-bold" style={{ color: theme.text }}>{t('personas.steps.constraints')}</Text>
            {renderValidationError()}
            <View className="flex-row flex-wrap mt-3">
              {['Tight deadlines', 'Limited budget', 'Regulatory compliance', 'Technical debt', 'Small team size', 'Scaling challenges'].map(c => (
                <TouchableOpacity key={c} className="px-4 py-2 rounded-full mr-2 mb-2" style={{ backgroundColor: answers.step9_constraints.includes(c) ? theme.primary : theme.border }} onPress={() => toggleMultiSelect('step9_constraints', c)}>
                  <Text style={{ color: answers.step9_constraints.includes(c) ? '#FFF' : theme.text }}>{c}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text className="text-xs mt-2" style={{ color: theme.subtext }}>{t('personas.fields.selectMany')}</Text>
            <TextInput placeholder={t('personas.fields.constraintPlaceholder')} placeholderTextColor={theme.subtext} className="h-12 border rounded px-3 mt-3" style={{ color: theme.text, borderColor: theme.border }} value={answers.customConstraint} onChangeText={(v) => { setShowValidationError(false); setAnswers({ ...answers, customConstraint: v }); }} />
          </View>
        );
      case 10:
        return (
          <View className="p-4">
            <Text className="text-base font-bold" style={{ color: theme.text }}>{t('personas.steps.structure')}</Text>
            {renderValidationError()}
            <View className="flex-row flex-wrap mt-3">
              {['Detailed & comprehensive', 'Concise & actionable', 'Structured with sections', 'Step-by-step guides', 'With examples & templates', 'Executive summary format'].map(st => (
                <TouchableOpacity key={st} className="px-4 py-2 rounded-full mr-2 mb-2" style={{ backgroundColor: answers.step10_structure.includes(st) ? theme.primary : theme.border }} onPress={() => toggleMultiSelect('step10_structure', st)}>
                  <Text style={{ color: answers.step10_structure.includes(st) ? '#FFF' : theme.text }}>{st}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text className="text-xs mt-2" style={{ color: theme.subtext }}>{t('personas.fields.selectMany')}</Text>
            <TextInput placeholder={t('personas.fields.structurePlaceholder')} placeholderTextColor={theme.subtext} className="h-12 border rounded px-3 mt-3" style={{ color: theme.text, borderColor: theme.border }} value={answers.customStructure} onChangeText={(v) => { setShowValidationError(false); setAnswers({ ...answers, customStructure: v }); }} />
          </View>
        );
      case 11:
        return (
          <View className="p-4">
            <Text className="text-base font-bold mb-2" style={{ color: theme.text }}>{t('personas.steps.review')}</Text>
            <Text className="text-sm" style={{ color: theme.subtext }}>{t('personas.steps.reviewHint')}</Text>

            <Text className="font-bold mt-3" style={{ color: theme.text }}>{t('personas.fields.title')}</Text>
            <TextInput className="h-12 border rounded px-3 mt-2" style={{ color: theme.text, borderColor: theme.border }} value={finalTitle} onChangeText={setFinalTitle} />

            <Text className="font-bold mt-3" style={{ color: theme.text }}>{t('personas.fields.description')}</Text>
            <TextInput className="h-12 border rounded px-3 mt-2" style={{ color: theme.text, borderColor: theme.border }} value={finalDescription} onChangeText={setFinalDescription} />

            <Text className="font-bold mt-3" style={{ color: theme.text }}>{t('personas.fields.category')}</Text>
            <View className="flex-row mt-2">
              {['professional', 'personal', 'creative', 'technical'].map(cat => (
                <TouchableOpacity key={cat} className="px-3 py-2 rounded-full mr-2" style={{ backgroundColor: finalCategory === cat ? theme.primary : theme.border }} onPress={() => setFinalCategory(cat)}>
                  <Text style={{ color: '#FFF', fontSize: 12, textTransform: 'capitalize' }}>{cat}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text className="font-bold mt-3" style={{ color: theme.text }}>{t('personas.fields.content', { count: finalContent.length })}</Text>
            <TextInput multiline numberOfLines={8} className="border rounded p-3 mt-2" style={{ color: theme.text, borderColor: theme.border, height: 140, textAlignVertical: 'top' }} value={finalContent} onChangeText={setFinalContent} maxLength={5000} />
          </View>
        );
    }
  };

  return (
    <View className="flex-1" style={{ backgroundColor: theme.background, paddingTop: insets.top + 10 }}>
      <View className="flex-row items-center justify-between px-4">
        <TouchableOpacity onPress={() => navigation.goBack()} className="p-2"><Ionicons name="arrow-back" size={24} color={theme.text} /></TouchableOpacity>
        <Text className="text-lg font-bold" style={{ color: theme.text }}>{t('personas.title')}</Text>
        <TouchableOpacity onPress={() => setCreationModalVisible(true)} className="p-2"><Ionicons name="add" size={24} color={theme.text} /></TouchableOpacity>
      </View>

      <View className="py-2 px-4">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {filterTabs.map((tab) => (
            <TouchableOpacity key={tab} className="px-4 py-2 rounded-full" style={{ backgroundColor: selectedFilter === tab ? theme.primary : theme.border }} onPress={() => setSelectedFilter(tab)}>
              <Text className="font-semibold" style={{ color: selectedFilter === tab ? '#FFF' : theme.text }}>{t(`personas.filters.${tab.toLowerCase()}`)}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {loading ? (
        <View className="flex-1 justify-center items-center"><ActivityIndicator size="large" color={theme.primary} /></View>
      ) : (
        <ScrollView className="flex-1" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}>
          <View className="px-4 py-2">
            {filteredPersonas.map((persona) => {
              const isSelected = selectedIds.includes(persona.id);
              const isDefault = defaultPersonaId === persona.id;
              const isExpanded = expandedPersonaIds.includes(persona.id);
              const meta = getCategoryUiMeta(persona.category);
              const isCustom = !persona.id.startsWith('def-');

              return (
                <TouchableOpacity key={persona.id} className="rounded-lg p-4 mb-3" style={{ backgroundColor: theme.card, borderColor: isDefault || isSelected ? theme.primary : theme.border, borderWidth: isDefault || isSelected ? 2 : 1 }} onPress={() => handleTogglePersona(persona.id)} onLongPress={() => handleSetDefault(persona.id)} delayLongPress={500}>
                  <View className="flex-row items-start">
                    <View className="w-10 h-10 rounded-md justify-center items-center mr-3" style={{ backgroundColor: 'rgba(0,0,0,0.03)' }}>
                      <Ionicons name={meta.icon} size={22} color={meta.color} />
                    </View>
                    <View className="flex-1">
                      <View className="flex-row items-center justify-between">
                        <View>
                          <Text className="font-bold" style={{ color: theme.text }}>{persona.title}</Text>
                          <Text className="text-sm" style={{ color: theme.subtext }}>{persona.description || t('personas.noDescription')}</Text>
                          <View className="mt-2 px-2 py-1 rounded" style={{ backgroundColor: isDarkMode ? '#222' : '#E5E5EA' }}>
                            <Text className="text-xs" style={{ color: theme.text }}>{persona.category}</Text>
                          </View>
                        </View>
                        <View className="flex-row items-center">
                          <TouchableOpacity className="p-1" onPress={() => toggleExpandPersona(persona.id)}>
                            <Ionicons name={isExpanded ? 'chevron-up-circle' : 'information-circle-outline'} size={20} color={theme.text} />
                          </TouchableOpacity>
                          {isCustom && (
                            <>
                              <TouchableOpacity className="p-1" onPress={() => openEditModal(persona)}><Ionicons name="pencil" size={16} color={theme.primary} /></TouchableOpacity>
                              <TouchableOpacity className="p-1" onPress={() => handleDeletePersona(persona.id, persona.title)}><Ionicons name="trash" size={16} color="#FF3B30" /></TouchableOpacity>
                            </>
                          )}
                        </View>
                      </View>
                      {isExpanded && (
                        <View className="mt-3 pt-2" style={{ borderTopWidth: 1, borderTopColor: theme.border }}>
                          <Text className="text-xs font-bold uppercase" style={{ color: theme.text }}>{t('personas.systemPrompt')}</Text>
                          <Text className="text-sm mt-1" style={{ color: theme.subtext }}>{persona.content}</Text>
                        </View>
                      )}
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      )}

      {/* Onboarding Stepper Modal */}
      <Modal animationType="slide" transparent={true} visible={creationModalVisible} onRequestClose={closeAndResetModal}>
        <View className="flex-1 justify-center" style={{ backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 16 }}>
          <View className="rounded-xl p-5" style={{ backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border, maxHeight: '85%' }}>
            {currentStep <= 10 && (
              <View className="flex-row items-center justify-between mb-3">
                <View className="flex-1 mr-3">
                  <View className="h-2 rounded overflow-hidden" style={{ backgroundColor: theme.border }}>
                    <View className="h-full" style={{ width: `${currentStep * 10}%`, backgroundColor: theme.primary }} />
                  </View>
                </View>
                <Text className="text-sm font-bold" style={{ color: theme.text }}>{currentStep} / 10</Text>
              </View>
            )}
            
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 10 }}>
              {renderStepContent()}
            </ScrollView>

            <View className="flex-row justify-end mt-4 space-x-3 pt-3 border-t" style={{ borderTopColor: theme.border }}>
              {currentStep > 1 && currentStep <= 10 && (
                <TouchableOpacity className="px-4 py-2 rounded" style={{ backgroundColor: theme.border }} onPress={handleBack}>
                  <Text style={{ color: theme.text, fontWeight: '600' }}>{t('personas.back')}</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity className="px-4 py-2 rounded" style={{ backgroundColor: 'transparent' }} onPress={closeAndResetModal}>
                <Text style={{ color: '#FF3B30', fontWeight: '500' }}>{t('personas.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity className="px-4 py-2 rounded" style={{ backgroundColor: theme.primary }} onPress={currentStep <= 10 ? handleNext : (isEditMode ? handleUpdateCustomPersona : handleCreateCustomPersona)}>
                <Text style={{ color: '#FFF', fontWeight: '600' }}>{currentStep <= 10 ? t('personas.next') : t('personas.reviewSave')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
