import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  FlatList,
  ScrollView,
  Alert,
  Modal,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useTheme } from '../../context/ThemeContext';
import { useTabBarVisibility } from '../../context/TabBarVisibilityContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import ApiService from '../../services/ApiService';
import { Persona, HighlightItem, LegendItem } from '../../types';
import { useTranslation } from 'react-i18next';
import '../../global.css';

const GENERATION_TYPES = [
  { id: 'GENERAL_CHAT', labelKey: 'categories.general_chat', icon: 'chatbox-outline' },
  { id: 'IMAGE_GENERATION', labelKey: 'categories.image_generation', icon: 'image-outline' },
  { id: 'VIDEO_GENERATION', labelKey: 'categories.video_generation', icon: 'videocam-outline' },
  { id: 'CODE_GENERATION', labelKey: 'categories.code_generation', icon: 'code-slash-outline' },
  { id: 'STORY_WRITING', labelKey: 'categories.story_writing', icon: 'book-outline' },
  { id: 'REASONING', labelKey: 'categories.reasoning', icon: 'git-network-outline' },
  { id: 'STRATEGY', labelKey: 'categories.strategy', icon: 'trending-up-outline' },
  { id: 'ROLEPLAY', labelKey: 'categories.roleplay', icon: 'people-outline' },
  { id: 'LONG_FORM', labelKey: 'categories.long_form', icon: 'document-text-outline' },
  { id: 'DATA_ANALYSIS', labelKey: 'categories.data_analysis', icon: 'analytics-outline' },
  { id: 'VOICE', labelKey: 'categories.voice', icon: 'mic-outline' },
  { id: 'OTHER', labelKey: 'categories.other', icon: 'ellipsis-horizontal-outline' },
];

export default function PromptEnhancerScreen({ route, navigation }: { route: any, navigation: any }) {
  const { theme, isDarkMode } = useTheme();
  const { hide, show } = useTabBarVisibility();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const contextId = route?.params?.contextId || route?.params?.folderId || null;

  // États applicatifs principaux
  const [prompt, setPrompt] = useState('');
  const [enhancedPrompt, setEnhancedPrompt] = useState('');
  const [isEditingText, setIsEditingText] = useState(false);
  
  // Métadonnées d'édition pour la sauvegarde/publication
  const [metaTitle, setMetaTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [metaTags, setMetaTags] = useState<string[]>([]);
  const [newTagInput, setNewTagInput] = useState('');

  // États d'analyse du prompt
  const [analysis, setAnalysis] = useState<{ highlights?: HighlightItem[]; legend?: LegendItem[] }>({});
  const [loadingMeta, setLoadingMeta] = useState(false);

  // Portion active sélectionnée au clic
  const [activeSegment, setActiveSegment] = useState<HighlightItem | null>(null);

  // Config Experts & Catégories
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [selectedPersonaId, setSelectedPersonaId] = useState<string | null>(null);
  const [selectedGenType, setSelectedGenType] = useState('GENERAL_CHAT');
  
  // États de chargement
  const [loadingPersonas, setLoadingPersonas] = useState(true);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isPublishing, setIsPublishing] = useState(false);
  const [genOptionsVisible, setGenOptionsVisible] = useState(false);

  useEffect(() => {
    const loadPersonas = async () => {
      try {
        setLoadingPersonas(true);
        const data = await ApiService.getPersonas();
        setPersonas(data);
        if (data && data.length > 0) setSelectedPersonaId(data[0].id);
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingPersonas(false);
      }
    };
    loadPersonas();
  }, []);

  const handleEnhance = async () => {
    if (!prompt.trim()) return;
    try {
      setIsEnhancing(true);
      const result = await ApiService.enhancePrompt(
        prompt.trim(), 
        selectedPersonaId, 
        selectedGenType
      ) as any;
      
      const optimizedText = result.optimized_prompt || result.improvedPrompt || result.enhanced_text || '';
      setEnhancedPrompt(optimizedText);

      if (optimizedText) {
        fetchAiMetadata(optimizedText);
      }
    } catch (err) {
      console.error(err);
      Alert.alert(t('common.error'), t('enhancer.enhanceError'));
    } finally {
      setIsEnhancing(false);
    }
  };

  const fetchAiMetadata = async (targetText: string) => {
    try {
      setLoadingMeta(true);
      const [metaRes, tagsRes, highlightRes] = await Promise.all([
        ApiService.generateMeta(targetText).catch(() => ({ title: t('enhancer.newPrompt'), description: '' })),
        ApiService.generateTags(targetText).catch(() => ({ tags: [] })),
        ApiService.highlightPrompt(targetText).catch(() => ({}))
      ]);

      setMetaTitle(metaRes.title);
      setMetaDescription(metaRes.description);
      setMetaTags(tagsRes.tags || []);
      setAnalysis(highlightRes || {});
    } catch (err) {
      console.error('Meta extraction failure:', err);
    } finally {
      setLoadingMeta(false);
    }
  };

  const handleRegenerateMetaWithAi = () => {
    if (!enhancedPrompt) return;
    fetchAiMetadata(enhancedPrompt);
  };

  const handleRemoveTag = (indexToRemove: number) => {
    setMetaTags(prev => prev.filter((_, idx) => idx !== indexToRemove));
  };

  const handleAddTag = () => {
    if (!newTagInput.trim()) return;
    const cleanTag = newTagInput.trim().toLowerCase().replace('#', '');
    if (cleanTag.length > 30) {
      Alert.alert(t('common.error'), t('enhancer.tagTooLong'));
      return;
    }
    if (metaTags.length >= 8) {
      Alert.alert(t('enhancer.limitReached'), t('enhancer.maxTags'));
      return;
    }
    if (!metaTags.includes(cleanTag)) {
      setMetaTags(prev => [...prev, cleanTag]);
    }
    setNewTagInput('');
  };

    const handlePublish = async (shouldBePublic: boolean) => {
      if (!metaTitle.trim()) {
        Alert.alert(t('common.error'), t('enhancer.titleRequired'));
        return;
      }
      if (!enhancedPrompt.trim()) {
        Alert.alert(t('common.error'), t('enhancer.contentRequired'));
        return;
      }

      try {
        setIsPublishing(true);
        const payload = {
          title: metaTitle.trim(),
          content: enhancedPrompt.trim(),
          description: metaDescription.trim() || null, 
          category: selectedGenType, 
          is_public: shouldBePublic,
          is_published: shouldBePublic,
          tags: metaTags.length > 0 ? metaTags : null, 
          original_content: prompt.trim() || null
        };

        await ApiService.publishCommunityPrompt(payload);
        Alert.alert(t('common.success'), shouldBePublic ? t('enhancer.published') : t('enhancer.saved'));
        // Reset the screen to its initial state so the user can send a new prompt
        handleStartOver();
      } catch (err: any) {
        console.error('Submission error:', err);
        Alert.alert(t('common.error'), t('enhancer.publishError'));
      } finally {
        setIsPublishing(false);
      }
    };

  const toggleListening = () => {
    setIsListening(!isListening);
    if (!isListening) setPrompt("Explain data and finance");
  };

  const copyToClipboard = async () => {
    if (!enhancedPrompt) return;
    await Clipboard.setStringAsync(enhancedPrompt);
    Alert.alert(t('common.success'), t('enhancer.copied'));
  };

  const handleStartOver = () => {
    // Clear both input and generated state to return to the initial screen
    setPrompt('');
    setEnhancedPrompt('');
    setAnalysis({});
    setMetaTitle('');
    setMetaDescription('');
    setMetaTags([]);
    setActiveSegment(null);
    setIsEditingText(false);
  };

  return (
    <View className="flex-1" style={{ backgroundColor: theme.background, paddingTop: insets.top > 0 ? insets.top + 10 : 20 }}>
      
      {/* En-tête fixe */}
      <View className="flex-row items-center justify-between px-4 mt-1 h-11">
        <TouchableOpacity onPress={() => navigation.goBack()} className="p-2 w-8">
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>
        <View className="flex-1 items-center">
          <Text className="text-lg font-bold" style={{ color: theme.text }}>{t('enhancer.title')}</Text>
        </View>
        <View className="w-8" />
      </View>

      {/* ZONE DYNAMIQUE PRINCIPALE */}
      {!enhancedPrompt ? (
        <View className="flex-1 justify-center items-center px-6">
          <View className="justify-center items-center w-full">
            <View className="rounded-full" style={{ width: 290, height: 290, backgroundColor: isDarkMode ? 'rgba(255,159,28,0.08)' : 'rgba(255,159,28,0.12)', justifyContent: 'center', alignItems: 'center' }}>
              <View className="rounded-full justify-center items-center" style={{ width: 256, height: 256, borderRadius: 128, borderWidth: 1, backgroundColor: theme.card, borderColor: theme.border, padding: 30 }}>
                {isEnhancing ? (
                  <ActivityIndicator size="large" color={theme.primary} />
                ) : isListening ? (
                  <View className="items-center">
                    <Text className="font-semibold mb-2" style={{ color: theme.text }}>{t('enhancer.listening')}</Text>
                    <View className="flex-row items-center">
                      <View style={{ width: 4, borderRadius: 2, backgroundColor: theme.primary, height: 24, marginRight: 6 }} />
                      <View style={{ width: 4, borderRadius: 2, backgroundColor: theme.primary, height: 40, marginRight: 6 }} />
                      <View style={{ width: 4, borderRadius: 2, backgroundColor: theme.primary, height: 16 }} />
                    </View>
                  </View>
                ) : (
                  <Text className="text-center font-semibold" style={{ color: theme.text }}>{prompt.trim() ? t('enhancer.instructionReady') : t('enhancer.ready')}</Text>
                )}
              </View>
            </View>
          </View>
        </View>
      ) : (
        <ScrollView
          className="flex-1"
           contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
           onScrollBeginDrag={() => hide()}
           onScrollEndDrag={() => show()}
           onMomentumScrollBegin={() => hide()}
           onMomentumScrollEnd={() => show()}
        >
          
          <TouchableOpacity onPress={handleStartOver} className="flex-row items-center self-start rounded-full px-3 py-2 border mb-4" style={{ borderColor: theme.border }}>
            <Ionicons name="refresh-outline" size={16} color={theme.subtext} />
            <Text className="text-xs font-semibold ml-2" style={{ color: theme.subtext }}>{t('enhancer.startOver')}</Text>
          </TouchableOpacity>

          {/* Draft Initial */}
          <View className="mb-5">
            <Text className="text-xs font-black uppercase tracking-wider mb-2" style={{ color: theme.subtext }}>{t('enhancer.originalDraft')}</Text>
            <Text className="text-base italic opacity-80" style={{ color: theme.text }}>&quot;{prompt}&quot;</Text>
          </View>

          {/* Bloc Affichage Text Imbriqué Inline */}
          <View className="mb-5">
            <View className="flex-row justify-between items-center mb-2">
              <Text className="text-xs font-black uppercase tracking-wider" style={{ color: theme.subtext }}>{t('enhancer.enhancedPrompt')}</Text>
              <View className="flex-row items-center">
                <TouchableOpacity onPress={() => setIsEditingText(!isEditingText)} className="flex-row items-center mr-3">
                  <Ionicons name={isEditingText ? "eye-outline" : "create-outline"} size={16} color={theme.primary} />
                  <Text className="text-sm font-semibold ml-2" style={{ color: theme.primary }}>{isEditingText ? t('enhancer.visualView') : t('enhancer.editText')}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={copyToClipboard} className="flex-row items-center">
                  <Ionicons name="copy-outline" size={16} color={theme.primary} />
                  <Text className="text-sm font-semibold ml-2" style={{ color: theme.primary }}>{t('common.copy')}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Fenêtre d'analyse contextuelle (Info-bulle s'affichant au clic d'un segment) */}
            {activeSegment && !isEditingText && (
              <View className="rounded-lg p-3 mb-3 border" style={{ backgroundColor: theme.card, borderColor: theme.primary }}>
                <View className="flex-row justify-between items-center mb-2">
                  <View className="flex-row items-center">
                    <Ionicons name="sparkles" size={14} color={theme.primary} style={{ marginRight: 6 }} />
                    <Text className="text-xs font-black" style={{ color: theme.primary }}>{activeSegment.type}</Text>
                  </View>
                  <TouchableOpacity onPress={() => setActiveSegment(null)}>
                    <Ionicons name="close-circle" size={18} color={theme.subtext} />
                  </TouchableOpacity>
                </View>
                <Text style={{ color: theme.text, fontSize: 13, lineHeight: 19 }}>{activeSegment.explanation}</Text>
              </View>
            )}
            
            {isEditingText ? (
              <TextInput
                multiline
                className="rounded-lg p-3 min-h-[140px]"
                style={{ color: theme.text, backgroundColor: theme.card, borderColor: theme.primary, borderWidth: 1 }}
                value={enhancedPrompt}
                onChangeText={setEnhancedPrompt}
              />
            ) : (
              /* TEXTE GROUPÉ INTERACTIF : Rendu continu inline avec couleurs spécifiques */
              <View className="rounded-lg p-3 min-h-[140px] border" style={{ backgroundColor: theme.card, borderColor: theme.border }}>
                <Text className="text-base leading-6">
                  {analysis?.highlights && Array.isArray(analysis.highlights) && analysis.highlights.length > 0 ? (
                    analysis.highlights.map((item, idx) => {
                      const matchingLegend = analysis.legend?.find(l => l.type === item.type);
                      const textColor = matchingLegend?.color || theme.primary;
                      const isSelected = activeSegment?.substring === item.substring;

                      return (
                        <Text
                          key={`inline-segment-${idx}`}
                          onPress={() => setActiveSegment(item)}
                          style={{
                            color: textColor,
                            fontWeight: isSelected ? '700' : '500',
                            backgroundColor: isSelected ? `${textColor}20` : 'transparent'
                          }}
                        >
                          {item.substring || item.improved || ''}{' '}
                        </Text>
                      );
                    })
                  ) : (
                    <Text style={{ color: theme.text }}>{enhancedPrompt}</Text>
                  )}
                </Text>
              </View>
            )}
          </View>

          {/* Légende Compacte des Couleurs */}
          {analysis?.legend && Array.isArray(analysis.legend) && analysis.legend.length > 0 && (
            <View className="rounded-lg p-3 mb-5 border" style={{ backgroundColor: theme.card, borderColor: theme.border }}>
              <View>
                <Text className="text-xs font-black mb-2" style={{ color: theme.subtext }}>{t('enhancer.analysis')}</Text>
                <View className="flex-row flex-wrap">
                  {analysis.legend.map((leg, idx) => (
                    <View key={`legend-${idx}`} className="flex-row items-center mr-3 mb-2">
                      <View className="w-2 h-2 rounded-full mr-2" style={{ backgroundColor: leg.color || '#6B7280' }} />
                      <Text style={{ color: theme.text, fontWeight: '600' }}>{leg.label}</Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>
          )}

          {/* Formulaire de Publication Complet */}
          <View className="pt-5 border-t mt-2" style={{ borderTopColor: theme.border }}>
            <View className="flex-row justify-between items-center mb-2">
              <Text className="text-lg font-bold" style={{ color: theme.text }}>{t('enhancer.publishTitle')}</Text>
              <TouchableOpacity onPress={handleRegenerateMetaWithAi} className="flex-row items-center px-3 py-1 rounded-full border" style={{ borderColor: 'rgba(255,122,0,0.2)' }}>
                <Ionicons name="sparkles" size={14} color={theme.primary} />
                <Text className="text-xs font-bold ml-2" style={{ color: theme.primary }}>{t('enhancer.generateWithAi')}</Text>
              </TouchableOpacity>
            </View>
            <Text className="text-sm mb-3" style={{ color: theme.subtext }}>{t('enhancer.publishSubtitle')}</Text>

            {loadingMeta && <ActivityIndicator size="small" color={theme.primary} style={{ marginVertical: 10 }} />}

            {/* Édition Titre */}
            <Text className="text-sm font-semibold mb-2" style={{ color: theme.text }}>{t('enhancer.titleField')}</Text>
            <TextInput
              className="h-11 rounded-md px-3"
              style={{ color: theme.text, borderColor: theme.border, backgroundColor: theme.card, borderWidth: 1 }}
              value={metaTitle}
              onChangeText={setMetaTitle}
              maxLength={100}
              placeholder={t('enhancer.titlePlaceholder')}
              placeholderTextColor={theme.subtext}
            />
            <Text className="text-xs text-right mt-1" style={{ color: theme.subtext }}>{metaTitle.length}/100</Text>

            {/* Édition Description */}
            <Text className="text-sm font-semibold mt-3 mb-2" style={{ color: theme.text }}>{t('enhancer.description')}</Text>
            <TextInput
              multiline
              numberOfLines={3}
              className="rounded-md px-3"
              style={{ color: theme.text, borderColor: theme.border, backgroundColor: theme.card, borderWidth: 1, minHeight: 80, paddingTop: 10 }}
              value={metaDescription}
              onChangeText={setMetaDescription}
              maxLength={500}
              placeholder={t('enhancer.descriptionPlaceholder')}
              placeholderTextColor={theme.subtext}
            />
            <Text className="text-xs text-right mt-1" style={{ color: theme.subtext }}>{metaDescription.length}/500</Text>

            {/* REINTEGRATION DE LA GESTION ACTIVE DES TAGS */}
            <Text className="text-sm font-semibold mt-3 mb-2" style={{ color: theme.text }}>{t('enhancer.tags')}</Text>
            <View className="flex-row items-center mb-3">
              <TextInput
                className="flex-1 h-10 rounded-md px-3"
                style={{ color: theme.text, borderColor: theme.border, backgroundColor: theme.card, borderWidth: 1 }}
                placeholder={t('enhancer.tagPlaceholder')}
                placeholderTextColor={theme.subtext}
                value={newTagInput}
                onChangeText={setNewTagInput}
                onSubmitEditing={handleAddTag}
              />
              <TouchableOpacity onPress={handleAddTag} className="w-10 h-10 rounded-md ml-2 justify-center items-center" style={{ backgroundColor: theme.primary }}>
                <Ionicons name="add" size={20} color="#FFF" />
              </TouchableOpacity>
            </View>

            <View className="flex-row flex-wrap mb-6">
              {metaTags.map((tag, idx) => (
                <View key={idx} className="flex-row items-center px-3 py-1 rounded-full mr-2 mb-2" style={{ backgroundColor: isDarkMode ? '#2C2C2E' : '#E5E5EA' }}>
                  <Text className="text-xs font-semibold mr-2" style={{ color: theme.text }}>#{tag}</Text>
                  <TouchableOpacity onPress={() => handleRemoveTag(idx)}>
                    <Ionicons name="close-circle" size={14} color={theme.subtext} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>

            {/* Actions de Soumission */}
            {isPublishing ? (
              <ActivityIndicator size="large" color={theme.primary} style={{ marginTop: 20 }} />
            ) : (
              <View className="flex-row space-x-3">
                <TouchableOpacity onPress={() => handlePublish(false)} className="flex-1 h-12 rounded-full justify-center items-center border" style={{ borderColor: theme.border }}>
                  <Text className="font-semibold" style={{ color: theme.text }}>{t('enhancer.savePrivate')}</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => handlePublish(true)} className="flex-1 h-12 rounded-full justify-center items-center" style={{ backgroundColor: theme.primary }}>
                  <Text className="font-bold text-white">{t('enhancer.publish')}</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </ScrollView>
      )}

      {/* ZONE BASSE STATIQUE (Visible uniquement en mode édition / pré-génération) */}
      {!enhancedPrompt && (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 70 : 0} style={{ paddingBottom: insets.bottom > 0 ? insets.bottom + 8 : 16 }}>
          <View className="flex-row items-center rounded-full px-4 h-14 mx-5" style={{ backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border }}>
            <TextInput placeholder={t('enhancer.inputPlaceholder')} placeholderTextColor={theme.subtext} className="flex-1 text-base" style={{ color: theme.text }} value={prompt} onChangeText={setPrompt} />
            <TouchableOpacity onPress={toggleListening} className="p-2 rounded-lg" style={isListening ? { backgroundColor: theme.primary + '20' } : undefined}>
              <Ionicons name={isListening ? 'mic' : 'mic-outline'} size={20} color={theme.primary} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setGenOptionsVisible(true)} className="p-2 ml-2">
              <Ionicons name="ellipsis-horizontal" size={20} color={theme.text} />
            </TouchableOpacity>
            {prompt.trim().length > 0 && (
              <TouchableOpacity onPress={handleEnhance} className="w-8 h-8 rounded-full ml-2 justify-center items-center" style={{ backgroundColor: theme.primary }}>
                <Ionicons name="sparkles" size={14} color="#FFF" />
              </TouchableOpacity>
            )}
          </View>

          {/* Modal showing the hidden selectors */}
          <Modal visible={genOptionsVisible} transparent animationType="slide" onRequestClose={() => setGenOptionsVisible(false)}>
            <View className="flex-1 justify-end" style={{ backgroundColor: 'rgba(0,0,0,0.4)' }}>
              <View className="rounded-t-xl p-4" style={{ backgroundColor: theme.card, maxHeight: '60%' }}>
                <View className="flex-row justify-between items-center mb-3">
                  <Text className="font-bold" style={{ color: theme.text }}>{t('enhancer.options')}</Text>
                  <TouchableOpacity onPress={() => setGenOptionsVisible(false)} className="p-2">
                    <Ionicons name="close" size={20} color={theme.subtext} />
                  </TouchableOpacity>
                </View>

                <Text className="text-xs font-bold mb-2" style={{ color: theme.subtext }}>{t('enhancer.generationType')}</Text>
                <FlatList
                  horizontal
                  data={GENERATION_TYPES}
                  keyExtractor={(item) => item.id}
                  showsHorizontalScrollIndicator={false}
                  renderItem={({ item }) => {
                    const isSelected = selectedGenType === item.id;
                    return (
                      <TouchableOpacity
                        onPress={() => setSelectedGenType(item.id)}
                        className="flex-row items-center rounded-full px-3 py-2 mr-2 border"
                        style={{ backgroundColor: isSelected ? theme.primary : theme.card, borderColor: isSelected ? theme.primary : theme.border }}
                      >
                        <Ionicons name={item.icon as any} size={14} color={isSelected ? '#FFF' : theme.primary} style={{ marginRight: 6 }} />
                        <Text className="text-sm font-semibold" style={{ color: isSelected ? '#FFF' : theme.text }}>{t(item.labelKey)}</Text>
                      </TouchableOpacity>
                    );
                  }}
                  style={{ marginBottom: 12 }}
                />

                <Text className="text-xs font-bold mb-2" style={{ color: theme.subtext }}>{t('enhancer.expertPersona')}</Text>
                {loadingPersonas ? (
                  <ActivityIndicator size="small" color={theme.primary} style={{ marginVertical: 8 }} />
                ) : (
                  <FlatList
                    horizontal
                    data={personas}
                    keyExtractor={(item) => item.id}
                    showsHorizontalScrollIndicator={false}
                    renderItem={({ item }) => {
                      const isSelected = selectedPersonaId === item.id;
                      return (
                        <TouchableOpacity
                          onPress={() => setSelectedPersonaId(item.id)}
                          className="rounded-full px-4 py-2 mr-2 border"
                          style={{ backgroundColor: isSelected ? (isDarkMode ? 'rgba(255, 159, 28, 0.15)' : 'rgba(255, 159, 28, 0.1)') : theme.card, borderColor: isSelected ? theme.primary : theme.border }}
                        >
                          <Text className="text-sm font-semibold" style={{ color: isSelected ? theme.primary : theme.text }}>{item.title || item.description}</Text>
                        </TouchableOpacity>
                      );
                    }}
                  />
                )}

                <View className="flex-row justify-end mt-3">
                  <TouchableOpacity onPress={() => setGenOptionsVisible(false)} className="h-10 px-3 rounded-md border justify-center items-center" style={{ borderColor: theme.border }}>
                    <Text style={{ color: theme.text }}>{t('common.done')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Modal>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}
