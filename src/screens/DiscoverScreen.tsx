import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  Platform,
  Alert,
  Share,
  ActivityIndicator,
} from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import ApiService from '../services/ApiService';
import { CommunityPrompt } from '../types';
import { useTranslation } from 'react-i18next';

export default function DiscoverScreen({ navigation }: { navigation: any }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();

  // États pour stocker les prompts typés
  const [prompts, setPrompts] = useState<CommunityPrompt[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  
  // États pour les filtres et la recherche
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Liste des catégories conformes aux énumérations attendues par l'API
  const categories = [
    { id: 'All', labelKey: 'categories.all' },
    { id: 'GENERAL_CHAT', labelKey: 'categories.general_chat' },
    { id: 'IMAGE_GENERATION', labelKey: 'categories.image_generation' },
    { id: 'VIDEO_GENERATION', labelKey: 'categories.video_generation' },
    { id: 'CODE_GENERATION', labelKey: 'categories.code_generation' },
    { id: 'REASONING', labelKey: 'categories.reasoning' },
    { id: 'DATA_ANALYSIS', labelKey: 'categories.data_analysis' },
    { id: 'STRATEGY', labelKey: 'categories.strategy' },
    { id: 'ROLEPLAY', labelKey: 'categories.roleplay' },
    { id: 'OTHER', labelKey: 'categories.other' },
  ];

  // Fonction de récupération des données connectée à l'ApiService
  const fetchCommunityData = async (isRefreshing = false) => {
    if (isRefreshing) setRefreshing(true);
    else setLoading(true);

    try {
      const filters: { category?: string; search?: string } = {};
      
      if (selectedCategory !== 'All') {
        filters.category = selectedCategory;
      }
      if (searchQuery.trim() !== '') {
        filters.search = searchQuery.trim();
      }

      const response = await ApiService.getCommunityPrompts(filters);
      
      // Gestion de la structure de réponse (paginée ou tableau brut)
      if (response && Array.isArray(response)) {
        setPrompts(response);
      } else if (response && response.items && Array.isArray(response.items)) {
        setPrompts(response.items);
      } else if (response && response.data && Array.isArray(response.data)) {
        // Au cas où Laravel renvoie une pagination standard de type LengthAwarePaginator
        setPrompts(response.data);
      } else {
        setPrompts([]);
      }
    } catch (error) {
      console.error('Erreur lors du chargement des prompts publics:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Recharger dès que la catégorie sélectionnée change
  useEffect(() => {
    fetchCommunityData();
  }, [selectedCategory]);

  const handleCopy = async (item: CommunityPrompt) => {
    // Utilise 'content' (requis dans l'API) ou retombe sur 'description'
    const textToCopy = item.content || item.description || '';
    await Clipboard.setStringAsync(textToCopy);
    
    try {
      // Appel API pour incrémenter le compteur sur le serveur
      await ApiService.copyCommunityPrompt(item.id.toString());
      
      // Incrémentation locale et visuelle immédiate du compteur
      setPrompts(prev => 
        prev.map(p => p.id === item.id ? { ...p, copies: (p.copies || 0) + 1 } : p)
      );
      Alert.alert(t('common.success'), t('discover.copySuccessClipboard'));
    } catch (error) {
      Alert.alert(t('common.success'), t('discover.copySuccess'));
    }
  };

  const handleSave = async (item: CommunityPrompt) => {
    try {
      // Sauvegarde dans la bibliothèque globale (folder_id = null)
      await ApiService.savePromptToLibrary(item.id.toString(), null);
      Alert.alert(t('discover.savedTitle'), t('discover.savedMessage', { title: item.title }));
    } catch (error) {
      Alert.alert(t('common.error'), t('discover.saveError'));
    }
  };

  return (
    <View style={[styles.mainContainer, { backgroundColor: theme.background, paddingTop: insets.top > 0 ? insets.top + 10 : 20 }]}>
      
      {/* En-tête de navigation */}
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>
        <Text style={[styles.mainTitle, { color: theme.text }]}>{t('discover.title')}</Text>
        <View style={{ width: 24 }} />
      </View>

      <FlatList
        data={prompts}
        keyExtractor={(item) => item.id.toString()}
        showsVerticalScrollIndicator={false}
        refreshing={refreshing}
        onRefresh={() => fetchCommunityData(true)}
        contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
        ListEmptyComponent={
          !loading ? (
            <View style={styles.emptyContainer}>
              <Text style={[styles.emptyText, { color: theme.subtext }]}>
                {t('discover.empty')}
              </Text>
            </View>
          ) : null
        }
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('discover.heading')}</Text>
            <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>
              {t('discover.subtitle')}
            </Text>

            {/* Barre de recherche */}
            <View style={[styles.searchBarWrapper, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <Ionicons name="search-outline" size={18} color={theme.subtext} style={{ marginRight: 8 }} />
              <TextInput
                placeholder={t('discover.search')}
                placeholderTextColor={theme.subtext}
                style={[styles.searchInput, { color: theme.text }]}
                value={searchQuery}
                onChangeText={setSearchQuery}
                onSubmitEditing={() => fetchCommunityData()}
                returnKeyType="search"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity onPress={() => { setSearchQuery(''); setSelectedCategory('All'); }}>
                  <Ionicons name="close-circle" size={16} color={theme.subtext} />
                </TouchableOpacity>
              )}
            </View>

            <Text style={[styles.filterLabel, { color: theme.text }]}>{t('discover.filters')}</Text>
            
            {/* Filtres de catégories défilants */}
            <FlatList
              horizontal
              data={categories}
              keyExtractor={(item) => item.id}
              showsHorizontalScrollIndicator={false}
              style={styles.categoryList}
              renderItem={({ item }) => {
                const isSelected = selectedCategory === item.id;
                return (
                  <TouchableOpacity
                    onPress={() => setSelectedCategory(item.id)}
                    style={[
                      styles.categoryChip,
                      { 
                        backgroundColor: isSelected ? theme.primary : theme.card,
                        borderColor: theme.border 
                      }
                    ]}
                  >
                    <Text style={[styles.categoryChipText, { color: isSelected ? '#FFF' : theme.text }]}>
                      {t(item.labelKey)}
                    </Text>
                  </TouchableOpacity>
                );
              }}
            />

            <View style={styles.metaInfoRow}>
              <Text style={[styles.countIndicator, { color: theme.subtext }]}>{prompts.length} {t('common.prompts')}</Text>
              <Text style={[styles.sortIndicator, { color: theme.subtext }]}>{t('discover.sortedBy')} <Text style={{ fontWeight: '600', color: theme.text }}>{t('discover.newest')}</Text></Text>
            </View>

            {loading && <ActivityIndicator size="small" color={theme.primary} style={{ marginVertical: 20 }} />}
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => navigation.navigate('PromptDetail', { prompt: item })}
          >
            <View style={[styles.promptCard, { backgroundColor: theme.card, borderColor: theme.border }]}> 
              {/* Ligne Meta : Auteur et Date */}
              <View style={styles.metaRow}>
                <View style={styles.authorBadge}>
                  <Text style={[styles.authorName, { color: theme.text }]}>
                    {item.user?.name || item.author || t('common.anonymous')}
                  </Text>
                </View>
                <Text style={[styles.dateText, { color: theme.subtext }]}>
                  {item.created_at ? new Date(item.created_at).toLocaleDateString(i18n.language === 'fr' ? 'fr-FR' : 'en-US') : ''}
                </Text>
              </View>

              {/* Titre */}
              <Text style={[styles.cardTitle, { color: theme.text }]}>{item.title}</Text>

              {/* Description */}
              <Text style={[styles.cardDescription, { color: theme.subtext }]} numberOfLines={4}>
                {item.description || item.content}
              </Text>

              {/* Tags */}
              {item.tags && Array.isArray(item.tags) && item.tags.length > 0 && (
                <View style={styles.tagsContainer}>
                  {item.tags.map((tag, idx) => (
                    <Text key={idx} style={[styles.hashtag, { color: theme.primary }]}>#{tag}</Text>
                  ))}
                </View>
              )}

              {/* Compteurs de vote et copies */}
              <View style={styles.statsRow}>
                <View style={styles.statItem}>
                  <Ionicons name="star" size={14} color="#FFB800" />
                  <Text style={[styles.statValue, { color: theme.text }]}>
                    {typeof item.rating === 'number' ? item.rating.toFixed(1) : '0.0'}
                  </Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={[styles.statValue, { color: theme.text }]}>
                    {item.copies || 0} <Text style={{ color: theme.subtext, fontWeight: '400' }}>{t('discover.copySingular')}</Text>
                  </Text>
                </View>
              </View>

              {/* Actions de bas de carte */}
              <View style={[styles.actionRow, { borderTopColor: theme.border }]}> 
                <TouchableOpacity onPress={() => handleCopy(item)} style={styles.actionButton}>
                  <Ionicons name="copy-outline" size={16} color={theme.text} />
                  <Text style={[styles.actionButtonText, { color: theme.text }]}>{t('common.copy')}</Text>
                </TouchableOpacity>
                <View style={[styles.divider, { backgroundColor: theme.border }]} />
                <TouchableOpacity onPress={() => handleSave(item)} style={styles.actionButton}>
                  <Ionicons name="bookmark-outline" size={16} color={theme.text} />
                  <Text style={[styles.actionButtonText, { color: theme.text }]}>{t('common.save')}</Text>
                </TouchableOpacity>
                <View style={[styles.divider, { backgroundColor: theme.border }]} />
                <TouchableOpacity onPress={async () => {
                  try {
                    await Share.share({
                      title: item.title,
                      message: `${item.title}\n\n${item.content || item.description}\n\nVia Copy&Prompt Mobile`,
                    });
                  } catch (e) {}
                }} style={styles.actionButton}>
                  <Ionicons name="share-social-outline" size={16} color={theme.text} />
                  <Text style={[styles.actionButtonText, { color: theme.text }]}>{t('common.share')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 10 },
  backButton: { padding: 4 },
  mainTitle: { fontSize: 18, fontWeight: '700' },
  headerBlock: { paddingHorizontal: 20, marginTop: 10 },
  sectionTitle: { fontSize: 24, fontWeight: '800', marginBottom: 8 },
  sectionSubtitle: { fontSize: 14, lineHeight: 20, marginBottom: 16 },
  searchBarWrapper: { flexDirection: 'row', alignItems: 'center', borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, height: 44, marginBottom: 20 },
  searchInput: { flex: 1, fontSize: 14 },
  filterLabel: { fontSize: 16, fontWeight: '700', marginBottom: 10 },
  categoryList: { marginBottom: 16, marginHorizontal: -20, paddingHorizontal: 20 },
  categoryChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, marginRight: 8, height: 38, justifyContent: 'center' },
  categoryChipText: { fontSize: 13, fontWeight: '600' },
  metaInfoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, marginBottom: 14 },
  countIndicator: { fontSize: 14, fontWeight: '500' },
  sortIndicator: { fontSize: 13 },
  emptyContainer: { padding: 40, alignItems: 'center' },
  emptyText: { fontSize: 14, textAlign: 'center' },
  promptCard: { marginHorizontal: 20, borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 14, ...Platform.select({ ios: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.02, shadowRadius: 6 }, android: { elevation: 2 } }) },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  authorBadge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  authorName: { fontSize: 13, fontWeight: '700' },
  dateText: { fontSize: 12 },
  cardTitle: { fontSize: 16, fontWeight: '700', marginBottom: 8, lineHeight: 22 },
  cardDescription: { fontSize: 13, lineHeight: 19, marginBottom: 12 },
  tagsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 },
  hashtag: { fontSize: 12, fontWeight: '600' },
  statsRow: { flexDirection: 'row', gap: 16, alignItems: 'center', marginBottom: 14 },
  statItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statValue: { fontSize: 13, fontWeight: '600' },
  actionRow: { flexDirection: 'row', borderTopWidth: 1, paddingTop: 12, marginTop: 4 },
  actionButton: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, paddingVertical: 4 },
  actionButtonText: { fontSize: 14, fontWeight: '600' },
  divider: { width: 1, height: 20, alignSelf: 'center' },
});
