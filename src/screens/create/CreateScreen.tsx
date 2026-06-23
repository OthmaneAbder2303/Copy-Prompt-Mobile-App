import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  FlatList,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PromptBuilder from '../../components/PromptBuilder';
import ContextWizard from '../../components/ContextWizard';

export default function CreateScreen({ navigation, route }: any) {
  const { theme } = useTheme();
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();

  // 'prompt' | 'context'
  const [mode, setMode] = useState<'prompt' | 'context'>('prompt');
  const [isWizardVisible, setIsWizardVisible] = useState(false);

  const handleModeChange = (newMode: 'prompt' | 'context') => {
    setMode(newMode);
  };

  const infoText = mode === 'prompt'
    ? 'A prompt is a reusable instruction you share with the community.'
    : 'A context defines your professional profile so Claude always responds to your needs.';

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>

      {/* ── Header ─────────────────────────────────────────────────────── */}
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingHorizontal: 16,
          paddingTop: insets.top + 10,
          paddingBottom: 14,
          borderBottomWidth: 1,
          borderBottomColor: theme.border,
          backgroundColor: theme.card,
        }}
      >
        {/* Burger → history drawer */}
        <TouchableOpacity
          onPress={() => navigation.openDrawer()}
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: theme.background,
            borderWidth: 1,
            borderColor: theme.border,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="menu-outline" size={20} color={theme.text} />
        </TouchableOpacity>

        {/* Mode toggle */}
        <View
          style={{
            flexDirection: 'row',
            backgroundColor: theme.background,
            borderRadius: 24,
            padding: 3,
            borderWidth: 1,
            borderColor: theme.border,
          }}
        >
          {(['prompt', 'context'] as const).map((m) => (
            <TouchableOpacity
              key={m}
              onPress={() => handleModeChange(m)}
              style={{
                paddingVertical: 7,
                paddingHorizontal: 20,
                borderRadius: 20,
                backgroundColor: mode === m ? theme.primary : 'transparent',
              }}
            >
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: '600',
                  color: mode === m ? '#FFF' : theme.subtext,
                  textTransform: 'capitalize',
                }}
              >
                {m === 'prompt' ? 'Prompt' : 'Context'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Info button */}
        <TouchableOpacity
          onPress={() => {/* show tooltip / modal */}}
          style={{
            width: 36,
            height: 36,
            borderRadius: 18,
            backgroundColor: theme.background,
            borderWidth: 1,
            borderColor: theme.border,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name="information-circle-outline" size={20} color={theme.text} />
        </TouchableOpacity>
      </View>

      {/* ── Mode hint ──────────────────────────────────────────────────── */}
      <View
        style={{
          marginHorizontal: 16,
          marginTop: 12,
          marginBottom: 4,
          padding: 10,
          borderRadius: 10,
          backgroundColor: `${theme.primary}0d`,
          borderWidth: 1,
          borderColor: `${theme.primary}25`,
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: 7,
        }}
      >
        <Ionicons name="bulb-outline" size={14} color={theme.primary} style={{ marginTop: 1 }} />
        <Text style={{ fontSize: 12, color: theme.primary, flex: 1, lineHeight: 17 }}>
          {infoText}
        </Text>
      </View>

      {/* ── Content ────────────────────────────────────────────────────── */}
      {mode === 'prompt' && (
        <PromptBuilder navigation={navigation} route={route} />
      )}

      {mode === 'context' && (
        <ContextHome
          theme={theme}
          onStart={() => setIsWizardVisible(true)}
        />
      )}

      {/* ── Context Wizard modal ────────────────────────────────────────── */}
      <ContextWizard
        visible={isWizardVisible}
        onClose={() => setIsWizardVisible(false)}
        onSuccess={() => setIsWizardVisible(false)}
      />
    </View>
  );
}

// ── Context home landing ───────────────────────────────────────────────────
function ContextHome({ theme, onStart }: { theme: any; onStart: () => void }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32 }}>
      <View
        style={{
          width: 64,
          height: 64,
          borderRadius: 32,
          backgroundColor: `${theme.primary}14`,
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: 20,
        }}
      >
        <Ionicons name="person-circle-outline" size={32} color={theme.primary} />
      </View>

      <Text style={{ fontSize: 18, fontWeight: '700', color: theme.text, textAlign: 'center', marginBottom: 8 }}>
        Create a new context
      </Text>
      <Text style={{ fontSize: 13, color: theme.subtext, textAlign: 'center', lineHeight: 19, marginBottom: 32 }}>
        Answer a few questions and we'll build a personalized AI profile that shapes every response to your needs.
      </Text>

      <TouchableOpacity
        onPress={onStart}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          backgroundColor: theme.primary,
          paddingHorizontal: 28,
          paddingVertical: 14,
          borderRadius: 14,
        }}
      >
        <Ionicons name="play-outline" size={17} color="#FFF" />
        <Text style={{ fontSize: 15, fontWeight: '700', color: '#FFF' }}>Start wizard</Text>
      </TouchableOpacity>
    </View>
  );
}