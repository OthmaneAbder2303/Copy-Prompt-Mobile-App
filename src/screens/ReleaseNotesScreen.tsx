import React from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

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
    <ScrollView style={[styles.container, { backgroundColor: theme.background, paddingTop: insets.top + 16 }]}> 
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </TouchableOpacity>
        <Text style={[styles.mainTitle, { color: theme.text }]}>{t('releaseNotes.title')}</Text>
        <View style={{ width: 32 }} />
      </View>

      <Text style={[styles.subtitle, { color: theme.subtext }]}>{t('releaseNotes.subtitle')}</Text>

      {logs.map((log) => (
        <View key={log.version} style={[styles.logCard, { backgroundColor: theme.card, borderLeftColor: theme.primary, borderColor: theme.border }]}> 
          <View style={styles.logHeader}>
            <Text style={[styles.versionTag, { color: theme.text }]}>{log.version}</Text>
            <Text style={[styles.dateText, { color: theme.subtext }]}>{log.date}</Text>
          </View>

          <Text style={[styles.logTitle, { color: theme.text }]}>{log.title}</Text>

          {log.description ? (
            <Text style={[styles.descriptionText, { color: theme.subtext }]}>{log.description}</Text>
          ) : null}

          {log.sections.map((sec, idx) => (
            <View key={idx} style={styles.sectionBlock}>
              <Text style={[styles.sectionHeading, { color: theme.text }]}>{sec.heading}</Text>
              {sec.items.map((it: string, j: number) => (
                <Text key={j} style={[styles.changeItem, { color: theme.subtext }]}>• {it}</Text>
              ))}
            </View>
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 20 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 4, marginBottom: 8, height: 44 },
  backButton: { padding: 6, width: 36 },
  mainTitle: { fontSize: 18, fontWeight: '700', textAlign: 'center' },
  title: { fontSize: 24, fontWeight: '800', marginBottom: 6 },
  subtitle: { fontSize: 14, marginBottom: 20 },
  logCard: { borderLeftWidth: 4, padding: 16, borderRadius: 8, marginBottom: 18 },
  logHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  versionTag: { fontWeight: '700', fontSize: 16 },
  dateText: { fontSize: 12 },
  logTitle: { fontSize: 16, fontWeight: '600', marginBottom: 8 },
  descriptionText: { fontSize: 14, marginBottom: 10 },
  sectionBlock: { marginTop: 6 },
  sectionHeading: { fontSize: 14, fontWeight: '700', marginBottom: 6 },
  changeItem: { fontSize: 14, lineHeight: 20, marginBottom: 4 }
});
