import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Dimensions,
  ActivityIndicator,
  TextInput,
  SectionList,
  Animated,
  TouchableWithoutFeedback,
} from 'react-native';
import Modal from 'react-native-modal';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PromptBuilder from '../../components/PromptBuilder';
import ContextWizard from '../../components/ContextWizard';
import ApiService from '../../services/ApiService';

const { width } = Dimensions.get('window');

export default function CreateScreen({ navigation, route }: any) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const [mode, setMode] = useState<'prompt' | 'context'>('prompt');
  const [isWizardVisible, setIsWizardVisible] = useState(false);
  const [isHistoryVisible, setIsHistoryVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isEnhanced, setIsEnhanced] = useState(false);  // ← NEW

  const [history, setHistory] = useState<{ prompts: any[], contexts: any[] }>({ prompts: [], contexts: [] });
  const [loadingHistory, setLoadingHistory] = useState(false);

  const apiService = ApiService;

  const animatePress = (toValue: number) => {
    Animated.spring(scaleAnim, {
      toValue,
      useNativeDriver: true,
      damping: 15,
      mass: 1,
      stiffness: 200,
    }).start();
  };

  const handleModeChange = (newMode: 'prompt' | 'context') => {
    setMode(newMode);
    setIsEnhanced(false); // reset bandeau quand on change de mode
  };

  const fetchHistory = async () => {
    setIsHistoryVisible(true);
    setLoadingHistory(true);
    try {
      const [prompts, contexts] = await Promise.all([
        apiService.getCreatedPrompts(),
        apiService.getPersonas()
      ]);
      setHistory({ prompts, contexts });
    } catch (error) {
      console.error('Error fetching history:', error);
    } finally {
      setLoadingHistory(false);
    }
  };

  const filteredPrompts = history.prompts.filter(p => p.title?.toLowerCase().includes(searchQuery.toLowerCase()));
  const filteredContexts = history.contexts.filter(c => c.title?.toLowerCase().includes(searchQuery.toLowerCase()));

  const infoText = mode === 'prompt' ? t('createScreen.infoPrompt') : t('createScreen.infoContext');

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>

      {/* ── Header ────────────────────────────────────────────── */}
      <View style={{
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 16, paddingTop: insets.top + 10, paddingBottom: 14,
        borderBottomWidth: 1, borderBottomColor: theme.border, backgroundColor: theme.card,
      }}>
        <TouchableWithoutFeedback
          onPressIn={() => animatePress(0.85)}
          onPressOut={() => animatePress(1)}
          onPress={fetchHistory}
        >
          <Animated.View style={{
            transform: [{ scale: scaleAnim }],
            width: 36, height: 36, borderRadius: 18, backgroundColor: theme.background,
            borderWidth: 1, borderColor: theme.border, alignItems: 'center', justifyContent: 'center',
            shadowColor: theme.text, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 3,
          }}>
            <Ionicons name="menu-outline" size={20} color={theme.text} />
          </Animated.View>
        </TouchableWithoutFeedback>

        <View style={{ flexDirection: 'row', backgroundColor: theme.background, borderRadius: 24, padding: 3, borderWidth: 1, borderColor: theme.border }}>
          {(['prompt', 'context'] as const).map((m) => (
            <TouchableOpacity key={m} onPress={() => handleModeChange(m)} style={{
              paddingVertical: 7, paddingHorizontal: 20, borderRadius: 20,
              backgroundColor: mode === m ? theme.primary : 'transparent',
            }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: mode === m ? '#FFF' : theme.subtext, textTransform: 'capitalize' }}>
                {m === 'prompt' ? t('createScreen.modePrompt') : t('createScreen.modeContext')}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ width: 36 }} />
      </View>

      {/* ── Bandeau info — caché quand enhanced, sans espace résiduel ── */}
      {!isEnhanced && (
        <View style={{ marginHorizontal: 16, marginTop: 12, marginBottom: 0, padding: 10, borderRadius: 10, backgroundColor: `${theme.primary}10`, flexDirection: 'row', gap: 7 }}>
          <Ionicons name="bulb-outline" size={14} color={theme.primary} />
          <Text style={{ fontSize: 12, color: theme.primary, flex: 1 }}>{infoText}</Text>
        </View>
      )}

      <View style={{ flex: 1, marginTop: isEnhanced ? 0 : 0 }}>
        {mode === 'prompt' ? (
          <PromptBuilder
            navigation={navigation}
            route={route}
            onEnhanced={setIsEnhanced}
          />
        ) : (
          <ContextHome theme={theme} onStart={() => setIsWizardVisible(true)} />
        )}
      </View>

      {/* ── Modal Historique ───────────────────────────────────────── */}
      <Modal
        isVisible={isHistoryVisible}
        onBackdropPress={() => setIsHistoryVisible(false)}
        animationIn="slideInLeft" animationOut="slideOutLeft"
        animationInTiming={400} animationOutTiming={300}
        backdropOpacity={0.5} style={{ margin: 0, justifyContent: 'flex-start' }}
      >
        <View style={{ width: width * 0.85, height: '100%', backgroundColor: theme.background, paddingTop: insets.top, elevation: 10, shadowColor: '#000', shadowOffset: { width: 4, height: 0 }, shadowOpacity: 0.2, shadowRadius: 10 }}>
          <View style={{ paddingHorizontal: 20, marginBottom: 15 }}>
            <Text style={{ fontSize: 20, fontWeight: 'bold', color: theme.text, marginBottom: 15 }}>{t('createScreen.history')}</Text>
            <TextInput 
              placeholder={t('createScreen.search')} placeholderTextColor={theme.subtext}
              value={searchQuery} onChangeText={setSearchQuery}
              style={{ backgroundColor: theme.card, padding: 12, borderRadius: 10, color: theme.text, borderWidth: 1, borderColor: theme.border }}
            />
          </View>

          {loadingHistory ? (
            <ActivityIndicator color={theme.primary} style={{ marginTop: 20 }} />
          ) : (
            <SectionList
              sections={[
                { title: t('createScreen.sections.prompts'), data: filteredPrompts },
                { title: t('createScreen.sections.contexts'), data: filteredContexts },
              ]}
              keyExtractor={(item, index) => index.toString()}
              renderSectionHeader={({ section: { title } }) => (
                <Text style={{ fontSize: 12, fontWeight: '800', color: theme.subtext, paddingHorizontal: 20, paddingVertical: 10, textTransform: 'uppercase', backgroundColor: theme.background }}>{title}</Text>
              )}
              renderItem={({ item, section }) => {
                const createdAt = item.createdAt || item.created_at;
                const updatedAt = item.updatedAt || item.updated_at;
                return (
                  <TouchableOpacity 
                    style={{ paddingHorizontal: 20, paddingVertical: 12, borderBottomWidth: 0.5, borderBottomColor: theme.border }}
                    onPress={() => {
                      setIsHistoryVisible(false);
                      navigation.navigate(section.title === t('createScreen.sections.prompts') ? 'PromptDetail' : 'ContextDetail', { 
                        [section.title === t('createScreen.sections.prompts') ? 'promptItem' : 'context']: item 
                      });
                    }}
                  >
                    <Text style={{ color: theme.text, fontSize: 15, fontWeight: '600' }}>
                      {item.title || t('createScreen.emptyTitle')}
                    </Text>
                    <View style={{ marginTop: 4 }}>
                      {createdAt && (
                        <Text style={{ color: theme.subtext, fontSize: 11 }}>
                          {t('createScreen.created')}{new Date(createdAt).toLocaleDateString()}
                        </Text>
                      )}
                      {updatedAt && (
                        <Text style={{ color: theme.subtext, fontSize: 11 }}>
                          {t('createScreen.modified')}{new Date(updatedAt).toLocaleDateString()}
                        </Text>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              }}
            />
          )}
        </View>
      </Modal>

      <ContextWizard visible={isWizardVisible} onClose={() => setIsWizardVisible(false)} onSuccess={() => setIsWizardVisible(false)} />
    </View>
  );
}

function ContextHome({ theme, onStart }: { theme: any; onStart: () => void }) {
  const { t } = useTranslation();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 }}>
      <Ionicons name="person-circle-outline" size={64} color={theme.primary} />
      <Text style={{ fontSize: 18, fontWeight: '700', color: theme.text, marginTop: 20 }}>{t('contextHome.title')}</Text>
      <TouchableOpacity onPress={onStart} style={{ marginTop: 32, backgroundColor: theme.primary, padding: 14, borderRadius: 14 }}>
        <Text style={{ color: '#FFF', fontWeight: '700' }}>{t('contextHome.button')}</Text>
      </TouchableOpacity>
    </View>
  );
}