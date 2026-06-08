import React from 'react';
import { StyleSheet, Text, View, ScrollView, TouchableOpacity } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

export default function ReleaseNotesScreen({ navigation }: { navigation: any }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  const logs = [
    {
      version: '2.0',
      title: 'Complete platform overhaul',
      date: 'May 7, 2026',
      description:
        "This major version marks a complete redesign of Copy&Prompt: new interface, new library features, and many improvements to make your experience even smoother.",
      sections: []
    },
    {
      version: 'v2.0.2',
      title: 'Minor bug fixes',
      date: 'May 7, 2026',
      sections: [
        { heading: 'New features', items: ["Added the 'Release Notes' page", 'Displaying a history prompt'] },
        { heading: 'Fixes', items: ['Disable PWA install button'] }
      ]
    },
    {
      version: 'v2.0.1',
      title: 'Changes to functionality',
      date: 'May 7, 2026',
      description:
        'Organise your saved prompts into custom folders to quickly find what you need.',
      sections: [
        {
          heading: 'New features',
          items: [
            'Create folders in your personal library',
            'Create contexts',
            'Link between the extension and the app',
            'Move prompts between your folders with a single click',
            'Hierarchical view of your prompt collections',
            'Ability to rename and delete your folders',
            'Saving of prompts generated with the extension',
            'History of generated prompts',
            'Update page to track app developments',
            'Multilingual website',
            'User settings management',
            'Linking your profile to Google and LinkedIn',
            'Adding 2FA',
            'Exporting user data'
          ]
        },
        {
          heading: 'Fixes',
          items: ['Fixed a display issue with saved prompts', 'Improved library loading speed']
        }
      ]
    }
  ];

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.background, paddingTop: insets.top + 16 }]}> 
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={22} color={theme.text} />
        </TouchableOpacity>
        <Text style={[styles.mainTitle, { color: theme.text }]}>Release Notes</Text>
        <View style={{ width: 32 }} />
      </View>

      <Text style={[styles.subtitle, { color: theme.subtext }]}>Discover the improvements and new features added to Copy&Prompt.</Text>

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