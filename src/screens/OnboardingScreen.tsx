import React from 'react';
import { Text, View, TouchableOpacity, Platform, Linking, ScrollView, StyleSheet } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import '../../global.css';

export default function OnboardingScreen({ 
  onComplete 
}: { 
  onComplete: () => void; 
}) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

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

  const stepsToShow = (isIOS ? iosSteps : androidSteps).map((step, index) => ({ id: String(index + 1), ...step }));

  return (
    <View className="flex-1" style={{ backgroundColor: theme.background, paddingTop: insets.top > 0 ? insets.top + 16 : 24, paddingBottom: insets.bottom > 0 ? insets.bottom + 12 : 20 }}>
      {/* En-tête */}
      <View className="items-center mt-2 px-6 mb-3">
        <View className="w-14 h-14 rounded-2xl justify-center items-center mb-3" style={{ backgroundColor: theme.card }}>
          <Ionicons name="sparkles" size={30} color={theme.primary} />
        </View>
        <Text className="text-xl font-extrabold" style={{ color: theme.text }}>{t('onboarding.title')}</Text>
        <Text className="text-sm text-center mt-2" style={{ color: theme.subtext }}>{isIOS ? t('onboarding.iosSubtitle') : t('onboarding.androidSubtitle')}</Text>
      </View>

      <View className="flex-1">
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 20 }}>
          <View className="space-y-2">
            {stepsToShow.map((item, index) => (
              <View key={item.id} className="flex-row p-3 rounded-xl items-start" style={{ backgroundColor: theme.card, borderColor: theme.border, borderWidth: 1 }}>
                <View className="w-6 h-6 rounded-full justify-center items-center mr-3" style={{ backgroundColor: theme.primary }}>
                  <Text className="text-xs font-bold text-white">{index + 1}</Text>
                </View>
                <View className="flex-1">
                  <Text className="font-bold" style={{ color: theme.text }}>{item.title}</Text>
                  <Text className="text-sm mt-1" style={{ color: theme.subtext }}>{item.description}</Text>
                </View>
              </View>
            ))}
          </View>
        </ScrollView>
      </View>

      <View className="w-full px-6 pt-3">
        <TouchableOpacity className="flex-row items-center justify-center h-12 rounded-2xl mb-2" style={{ backgroundColor: theme.primary }} onPress={openSettings} activeOpacity={0.8}>
          <Ionicons name="settings-outline" size={18} color="#FFF" style={{ marginRight: 8 }} />
          <Text className="text-white font-bold">{isIOS ? t('onboarding.openIos') : t('onboarding.openSettings')}</Text>
        </TouchableOpacity>

        <TouchableOpacity className="flex-row items-center justify-center py-3" onPress={onComplete} activeOpacity={0.6}>
          <Text className="font-bold" style={{ color: theme.primary }}>{t('onboarding.done')}</Text>
          <Ionicons name="arrow-forward" size={16} color={theme.primary} style={{ marginLeft: 8 }} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

// styles removed - using Tailwind + inline theme colors
// kept small fallback StyleSheet for potential external references
const styles = StyleSheet.create({});
