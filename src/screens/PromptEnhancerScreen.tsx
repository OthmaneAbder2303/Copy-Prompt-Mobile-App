import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  FlatList,
  Alert,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useTheme } from '../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import ApiService from '../services/ApiService';
import { Persona } from '../types';

export default function PromptEnhancerScreen({ navigation }: { navigation: any }) {
  const { theme, isDarkMode } = useTheme();
  const insets = useSafeAreaInsets();

  // États applicatifs
  const [prompt, setPrompt] = useState('');
  const [enhancedPrompt, setEnhancedPrompt] = useState('');
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [selectedPersonaId, setSelectedPersonaId] = useState<string | null>(null);
  
  // États de contrôle UI
  const [loadingPersonas, setLoadingPersonas] = useState(true);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [isListening, setIsListening] = useState(false);

  useEffect(() => {
    const loadPersonas = async () => {
      try {
        setLoadingPersonas(true);
        const data = await ApiService.getPersonas();
        setPersonas(data);
        
        // Sélectionne le premier persona disponible par défaut
        if (data && data.length > 0) {
          setSelectedPersonaId(data[0].id);
        }
      } catch (err) {
        console.error('Erreur personas:', err);
        Alert.alert('Erreur', 'Impossible de récupérer la liste des personas.');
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
      
      // Adaptation à l'ApiService : text, personaId, et category
      const result = await ApiService.enhancePrompt(
        prompt.trim(), 
        selectedPersonaId, 
        'GENERAL_CHAT'
      );
      
      setEnhancedPrompt(result.enhanced_text);
    } catch (err) {
      console.error(err);
      Alert.alert('Erreur', "Une erreur est survenue pendant l'optimisation.");
    } finally {
      setIsEnhancing(false);
    }
  };

  const toggleListening = () => {
    setIsListening(!isListening);
    if (!isListening) {
      setPrompt("Exemple de texte dicté au micro...");
    }
  };

  const copyToClipboard = async () => {
    if (!enhancedPrompt) return;
    await Clipboard.setStringAsync(enhancedPrompt);
    Alert.alert('Succès', 'Le prompt optimisé a été copié !');
  };

  return (
    <View style={[styles.mainContainer, { backgroundColor: theme.background, paddingTop: insets.top > 0 ? insets.top + 10 : 20 }]}>
      
      {/* En-tête fixe épurée */}
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>
        
        <View style={styles.titleWrapper}>
          <Ionicons name="sparkles-sharp" size={18} color={theme.primary} style={{ marginRight: 6 }} />
          <Text style={[styles.mainTitle, { color: theme.text }]}>Copy & Prompt</Text>
        </View>

        <View style={{ width: 32 }} /> 
      </View>

      {/* ZONE CENTRALE DYNAMIQUE */}
      <View style={styles.centerContent}>
        {!enhancedPrompt ? (
          <View style={styles.centerOrbWrapper}>
            <View style={[styles.orbBackground, { backgroundColor: isDarkMode ? 'rgba(255, 159, 28, 0.08)' : 'rgba(255, 159, 28, 0.12)' }]}>
              <View style={[styles.orbMain, { backgroundColor: theme.card, borderColor: theme.border }]}>
                {isEnhancing ? (
                  <ActivityIndicator size="large" color={theme.primary} />
                ) : isListening ? (
                  <View style={styles.voiceWaveContainer}>
                    <Text style={[styles.orbStatusText, { color: theme.text }]}>Écoute en cours...</Text>
                    <View style={styles.waveRow}>
                      <View style={[styles.waveBar, { backgroundColor: theme.primary, height: 24 }]} />
                      <View style={[styles.waveBar, { backgroundColor: theme.primary, height: 40 }]} />
                      <View style={[styles.waveBar, { backgroundColor: theme.primary, height: 16 }]} />
                    </View>
                  </View>
                ) : (
                  <Text style={[styles.orbText, { color: theme.text }]}>
                    {prompt.trim() ? "Instruction prête" : "Prêt à transformer vos\nidées"}
                  </Text>
                )}
              </View>
            </View>
          </View>
        ) : (
          /* AFFICHAGE COMPACT AVANT / APRÈS */
          <View style={styles.comparisonContainer}>
            <View style={[styles.diffBox, { backgroundColor: theme.background, borderColor: theme.border }]}>
              <View style={styles.diffHeader}>
                <Text style={[styles.diffBadgeText, { color: theme.subtext }]}>INITIAL</Text>
                <TouchableOpacity onPress={() => setEnhancedPrompt('')} style={styles.resetButton}>
                  <Ionicons name="refresh-outline" size={14} color={theme.subtext} />
                </TouchableOpacity>
              </View>
              <Text style={[styles.diffContent, { color: theme.subtext }]} numberOfLines={2}>
                {prompt}
              </Text>
            </View>

            <View style={[styles.resultBox, { backgroundColor: theme.card, borderColor: theme.primary }]}>
              <View style={styles.resultHeader}>
                <Text style={[styles.diffBadgeText, { color: theme.primary }]}>OPTIMISÉ</Text>
                <TouchableOpacity onPress={copyToClipboard} style={styles.copyButton}>
                  <Ionicons name="copy-outline" size={16} color={theme.primary} />
                  <Text style={[styles.copyText, { color: theme.primary }]}>Copier</Text>
                </TouchableOpacity>
              </View>
              <Text style={[styles.resultContent, { color: theme.text }]} numberOfLines={8}>
                {enhancedPrompt}
              </Text>
            </View>
          </View>
        )}
      </View>

      {/* ZONE BASSE COMPACTE */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 70 : 0}
        style={[styles.bottomWrapper, { paddingBottom: insets.bottom > 0 ? insets.bottom + 8 : 16 }]}
      >
        <Text style={[styles.sectionLabel, { color: theme.subtext }]}>CHOIX DU PERSONA EXPERT</Text>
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
                  style={[
                    styles.personaChip,
                    { 
                      backgroundColor: isSelected 
                        ? (isDarkMode ? 'rgba(255, 159, 28, 0.15)' : 'rgba(255, 159, 28, 0.1)') 
                        : theme.card, 
                      borderColor: isSelected ? theme.primary : theme.border,
                      borderWidth: 1
                    }
                  ]}
                >
                  <Text style={[styles.personaChipText, { color: isSelected ? theme.primary : theme.text }]}>
                    {item.title || item.description}
                  </Text>
                </TouchableOpacity>
              );
            }}
            style={styles.personaList}
          />
        )}

        {/* Input Bar Adaptative */}
        <View style={[styles.searchBarWrapper, { backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 }]}>
          <TextInput
            placeholder="Optimise mon idée de prompt..."
            placeholderTextColor={theme.subtext}
            style={[styles.bottomInput, { color: theme.text }]}
            value={prompt}
            onChangeText={setPrompt}
          />
          
          <TouchableOpacity 
            onPress={toggleListening} 
            style={[styles.iconMicrophone, isListening && { backgroundColor: theme.primary + '20' }]}
          >
            <Ionicons name={isListening ? "mic" : "mic-outline"} size={20} color={theme.primary} />
          </TouchableOpacity>

          {prompt.trim().length > 0 && (
            <TouchableOpacity 
              onPress={handleEnhance} 
              style={[styles.sendButton, { backgroundColor: theme.primary }]}
            >
              <Ionicons name="sparkles" size={14} color="#FFF" />
            </TouchableOpacity>
          )}
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginTop: 6, height: 44 },
  backButton: { padding: 4, width: 32 },
  titleWrapper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  mainTitle: { fontSize: 18, fontWeight: '700', letterSpacing: -0.3 },
  centerContent: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  centerOrbWrapper: { justifyContent: 'center', alignItems: 'center', width: '100%' },
  orbBackground: { width: 290, height: 290, borderRadius: 145, justifyContent: 'center', alignItems: 'center' },
  orbMain: { width: 256, height: 256, borderRadius: 128, borderWidth: 1, justifyContent: 'center', alignItems: 'center', padding: 30, ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.03, shadowRadius: 8 }, android: { elevation: 1 } }) },
  orbText: { fontSize: 14, textAlign: 'center', fontWeight: '600', lineHeight: 20, opacity: 0.85 },
  orbStatusText: { fontSize: 13, fontWeight: '600', marginBottom: 10 },
  voiceWaveContainer: { alignItems: 'center' },
  waveRow: { flexDirection: 'row', gap: 6, alignItems: 'center' },
  waveBar: { width: 4, borderRadius: 2 },
  comparisonContainer: { width: '100%', gap: 12 },
  diffBox: { padding: 12, borderRadius: 10, borderWidth: 1, borderStyle: 'dashed' },
  diffHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  resetButton: { padding: 2 },
  diffBadgeText: { fontSize: 10, fontWeight: '800', marginBottom: 4, letterSpacing: 1 },
  diffContent: { fontSize: 13 },
  resultBox: { padding: 14, borderRadius: 12, borderWidth: 1 },
  resultHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  copyButton: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  copyText: { fontSize: 13, fontWeight: '600' },
  resultContent: { fontSize: 14, lineHeight: 20 },
  bottomWrapper: { width: '100%', paddingHorizontal: 20, justifyContent: 'flex-end' },
  sectionLabel: { fontSize: 10, fontWeight: '700', marginBottom: 8, letterSpacing: 0.8 },
  personaList: { marginBottom: 14, marginHorizontal: -20, paddingHorizontal: 20, maxHeight: 36 },
  personaChip: { paddingHorizontal: 16, paddingVertical: 6, borderRadius: 16, marginRight: 8, height: 32, justifyContent: 'center', alignItems: 'center' },
  personaChipText: { fontSize: 12, fontWeight: '600' },
  searchBarWrapper: { flexDirection: 'row', alignItems: 'center', borderRadius: 28, paddingHorizontal: 16, height: 54, marginBottom: 4 },
  bottomInput: { flex: 1, fontSize: 15, paddingRight: 8, height: '100%' },
  iconMicrophone: { padding: 6, borderRadius: 16, marginRight: 4 },
  sendButton: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
});