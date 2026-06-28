import React from 'react';
import { Text, View, ScrollView, TouchableOpacity } from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import '../../../global.css';

export default function ReleaseNotesScreen({ navigation }: { navigation: any }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  const logs = t('releaseNotes.logs', { returnObjects: true }) as {
    version: string;
    title: string;
    date: string;
    description?: string;
    sections: { heading: string; items: string[] }[];
  }[];

  return (
    <ScrollView className="flex-1" style={{ backgroundColor: theme.background, paddingTop: insets.top + 16 }}>
      <View className="flex-row items-center justify-between px-5 mb-3">
        <TouchableOpacity onPress={() => navigation.goBack()} className="p-2">
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </TouchableOpacity>
        <Text className="text-lg font-bold" style={{ color: theme.text }}>{t('releaseNotes.title')}</Text>
        <View className="w-8" />
      </View>

      <Text className="px-5 text-sm mb-4" style={{ color: theme.subtext }}>{t('releaseNotes.subtitle')}</Text>

      <View className="px-5 pb-10">
        {logs.map((log) => (
          <View key={log.version} className="rounded-md p-4 mb-4" style={{ backgroundColor: theme.card, borderLeftWidth: 4, borderLeftColor: theme.primary, borderColor: theme.border }}>
            <View className="flex-row justify-between items-center mb-2">
              <Text className="font-bold" style={{ color: theme.text }}>{log.version}</Text>
              <Text className="text-xs" style={{ color: theme.subtext }}>{log.date}</Text>
            </View>

            <Text className="text-base font-semibold mb-2" style={{ color: theme.text }}>{log.title}</Text>

            {log.description ? (
              <Text className="mb-2" style={{ color: theme.subtext }}>{log.description}</Text>
            ) : null}

            {log.sections.map((sec, idx) => (
              <View key={idx} className="mt-2">
                <Text className="font-bold mb-1" style={{ color: theme.text }}>{sec.heading}</Text>
                {sec.items.map((it: string, j: number) => (
                  <Text key={j} className="mb-1" style={{ color: theme.subtext }}>• {it}</Text>
                ))}
              </View>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
