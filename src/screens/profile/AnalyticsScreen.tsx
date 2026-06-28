import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Dimensions
} from 'react-native';
import { useTheme } from '../../context/ThemeContext';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

const { width } = Dimensions.get('window');

export default function AnalyticsScreen({ navigation }: { navigation: any }) {
  const { theme, isDarkMode } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<'semaine' | 'mois'>('semaine');

  // Données de l'utilisateur (Ticket EF-100)
  const stats = {
    weeklyEnhancements: 28,
    monthlyEnhancements: 114,
    topLLM: "GPT-4o",
    topPersona: "Expert Copywriter",
    evolutionWeek: [3, 5, 2, 7, 4, 6, 1],
    daysLabel: t('analytics.days', { returnObjects: true }) as string[],
    personasDistribution: [
      { name: "Expert Copywriter", count: 48, percentage: 42 },
      { name: "Tech Recruiter", count: 32, percentage: 28 },
      { name: "Code Optimizer", count: 22, percentage: 19 },
      { name: "Product Manager", count: 12, percentage: 11 },
    ]
  };

  const maxEvolutionValue = Math.max(...stats.evolutionWeek);

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />
      
      {/* En-tête sécurisée avec marge accrue pour éviter la barre de statut */}
      <View style={[styles.headerRow, { paddingTop: insets.top + 16 }]}>
        <View style={styles.headerLeft}>
          <TouchableOpacity 
            onPress={() => navigation.goBack()} 
            style={styles.backButton} 
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={26} color={theme.text} />
          </TouchableOpacity>
        </View>
        <View style={styles.headerCenter}>
          <Text style={[styles.mainTitle, { color: theme.text }]} numberOfLines={1}>
            {t('analytics.title')}
          </Text>
        </View>
        <View style={styles.headerRight} />
      </View>

      <ScrollView 
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ 
          paddingBottom: insets.bottom + 32, 
          paddingHorizontal: 16 
        }}
      >
        {/* Sélecteur d'onglet */}
        <View style={[styles.tabContainer, { backgroundColor: theme.card }]}>
          <TouchableOpacity 
            style={[styles.tabButton, activeTab === 'semaine' && { backgroundColor: theme.primary }]}
            onPress={() => setActiveTab('semaine')}
          >
            <Text style={[styles.tabText, { color: activeTab === 'semaine' ? '#FFF' : theme.subtext }]}>{t('analytics.week')}</Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.tabButton, activeTab === 'mois' && { backgroundColor: theme.primary }]}
            onPress={() => setActiveTab('mois')}
          >
            <Text style={[styles.tabText, { color: activeTab === 'mois' ? '#FFF' : theme.subtext }]}>{t('analytics.month')}</Text>
          </TouchableOpacity>
        </View>

        {/* Grille des KPIs Principaux */}
        <View style={styles.kpiGrid}>
          <View style={[styles.kpiCard, { backgroundColor: theme.card }]}>
            <View style={styles.kpiHeader}>
              <Text style={[styles.kpiLabel, { color: theme.subtext }]}>{t('analytics.enhancements')}</Text>
              <Ionicons name="flash-outline" size={18} color={theme.primary} />
            </View>
            <Text style={[styles.kpiValue, { color: theme.text }]}>
              {activeTab === 'semaine' ? stats.weeklyEnhancements : stats.monthlyEnhancements}
            </Text>
            <Text style={[styles.kpiSubtext, { color: '#34C759' }]}>
              <Ionicons name="trending-up" size={12} /> {t('analytics.vsPrevious')}
            </Text>
          </View>

          <View style={[styles.kpiCard, { backgroundColor: theme.card }]}>
            <View style={styles.kpiHeader}>
              <Text style={[styles.kpiLabel, { color: theme.subtext }]}>{t('analytics.favoriteModel')}</Text>
              <Ionicons name="hardware-chip-outline" size={18} color={theme.primary} />
            </View>
            <Text style={[styles.kpiValue, { color: theme.text, fontSize: 17, marginTop: 6 }]} numberOfLines={1}>
              {stats.topLLM}
            </Text>
            <Text style={[styles.kpiSubtext, { color: theme.subtext }]}>{t('analytics.successRate')}</Text>
          </View>
        </View>

        {/* Graphique d'évolution Temporelle */}
        <View style={[styles.chartSection, { backgroundColor: theme.card }]}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>{t('analytics.lastSevenDays')}</Text>
          <View style={styles.chartContainer}>
            {stats.evolutionWeek.map((val, idx) => {
              const barHeight = maxEvolutionValue > 0 ? (val / maxEvolutionValue) * 90 : 4;
              return (
                <View key={idx} style={styles.chartColumn}>
                  <Text style={[styles.barValueLabel, { color: theme.subtext }]}>{val}</Text>
                  <View style={styles.barWrapper}>
                    <View style={[styles.chartBar, { backgroundColor: theme.primary, height: Math.max(barHeight, 6) }]} />
                  </View>
                  <Text style={[styles.chartDayText, { color: theme.subtext }]}>
                    {stats.daysLabel[idx]}
                  </Text>
                </View>
              );
            })}
          </View>
        </View>

        {/* Classement et répartition des Personas */}
        <View style={[styles.personasSection, { backgroundColor: theme.card }]}>
          <View style={styles.sectionHeaderRow}>
            <Text style={[styles.cardTitle, { color: theme.text }]}>{t('analytics.topPersonas')}</Text>
            <Ionicons name="person-circle-outline" size={20} color={theme.subtext} />
          </View>

          {stats.personasDistribution.map((item, index) => (
            <View key={index} style={styles.personaRow}>
              <View style={styles.personaInfo}>
                <Text style={[styles.personaName, { color: theme.text }]}>{item.name}</Text>
                <Text style={[styles.personaCount, { color: theme.subtext }]}>{t('analytics.uses', { count: item.count })}</Text>
              </View>
              <View style={[styles.progressBg, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.08)' : '#E5E5EA' }]}>
                <View style={[styles.progressFill, { backgroundColor: theme.primary, width: `${item.percentage}%` }]} />
              </View>
            </View>
          ))}
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12, 
    minHeight: 56,
    width: '100%',
  },
  headerLeft: {
    flex: 1,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  headerCenter: {
    flex: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerRight: {
    flex: 1,
  },
  backButton: {
    paddingVertical: 6,
    paddingRight: 16,
  },
  mainTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  tabContainer: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 4,
    marginBottom: 16,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
  },
  kpiGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
    width: '100%',
  },
  kpiCard: {
    flex: 1,
    borderRadius: 14,
    padding: 14,
    minHeight: 100,
    justifyContent: 'space-between',
  },
  kpiHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  kpiLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  kpiValue: {
    fontSize: 24,
    fontWeight: '700',
  },
  kpiSubtext: {
    fontSize: 11,
    fontWeight: '500',
  },
  chartSection: {
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 12,
  },
  chartContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    height: 130,
    paddingTop: 6,
  },
  chartColumn: {
    alignItems: 'center',
    flex: 1,
  },
  barValueLabel: {
    fontSize: 10,
    fontWeight: '600',
    marginBottom: 4,
  },
  barWrapper: {
    height: 90,
    justifyContent: 'flex-end',
    width: 16,
  },
  chartBar: {
    width: '100%',
    borderRadius: 4,
  },
  chartDayText: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 8,
  },
  personasSection: {
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  personaRow: {
    marginBottom: 14,
  },
  personaInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  personaName: {
    fontSize: 13,
    fontWeight: '600',
  },
  personaCount: {
    fontSize: 12,
  },
  progressBg: {
    height: 6,
    borderRadius: 3,
    width: '100%',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
});
