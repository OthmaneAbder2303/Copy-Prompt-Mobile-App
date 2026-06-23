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
import { useTheme } from '../../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import ApiService from '../../services/ApiService';
import { ExplorePrompt } from '../../types';
import { useTranslation } from 'react-i18next';

// Nombre de résultats chargés par requête (pas de pagination/scroll infini :
// on charge directement un lot large de résultats).
const PER_PAGE = 50;

export default function DiscoverScreen({ navigation }: { navigation: any }) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();

  // États pour stocker les prompts typés selon la réponse réelle de /prompts/explore
  const [prompts, setPrompts] = useState<ExplorePrompt[]>([]);
  const [total, setTotal] = useState<number>(0);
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

  // Fonction de récupération des données connectée à l'ApiService (/prompts/explore)
  const fetchCommunityData = async (isRefreshing = false) => {
    if (isRefreshing) setRefreshing(true);
    else setLoading(true);

    try {
      const params: { category?: string; search?: string; page?: number; per_page?: number } = {
        page: 1,
        per_page: PER_PAGE,
      };

      if (selectedCategory !== 'All') {
        params.category = selectedCategory;
      }
      if (searchQuery.trim() !== '') {
        params.search = searchQuery.trim();
      }

      // La réponse de /prompts/explore a la forme : { prompts, total, page, per_page }
      const response = await ApiService.getCommunityPrompts(params);

      setPrompts(Array.isArray(response?.prompts) ? response.prompts : []);
      setTotal(typeof response?.total === 'number' ? response.total : 0);
    } catch (error) {
      console.error('Erreur lors du chargement des prompts publics:', error);
      setPrompts([]);
      setTotal(0);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Recharger dès que la catégorie sélectionnée change
  useEffect(() => {
    fetchCommunityData();
  }, [selectedCategory]);

  const handleCopy = async (item: ExplorePrompt) => {
    const textToCopy = item.content || item.description || '';
    await Clipboard.setStringAsync(textToCopy);
    
    try {
      // Appel API pour incrémenter le compteur sur le serveur
      await ApiService.copyCommunityPrompt(item.id.toString());
      
      // Incrémentation locale et visuelle immédiate du compteur
      setPrompts(prev => 
        prev.map(p => p.id === item.id ? { ...p, copies_count: (p.copies_count || 0) + 1 } : p)
      );
      Alert.alert(t('common.success'), t('discover.copySuccessClipboard'));
    } catch (error) {
      Alert.alert(t('common.success'), t('discover.copySuccess'));
    }
  };

  const handleSave = async (item: ExplorePrompt) => {
    try {
      // Sauvegarde dans la bibliothèque globale (folder_id = null)
      await ApiService.savePromptToLibrary(item.id.toString(), null);
      Alert.alert(t('discover.savedTitle'), t('discover.savedMessage', { title: item.title }));
    } catch (error) {
      Alert.alert(t('common.error'), t('discover.saveError'));
    }
  };

  return (
    <View className="flex-1" style={{ backgroundColor: theme.background, paddingTop: insets.top > 0 ? insets.top + 10 : 20 }}>
      
      {/* En-tête de navigation */}
      <View className="flex-row justify-between items-center px-5 mb-2">
        <TouchableOpacity onPress={() => navigation.goBack()} className="p-2">
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>
        <Text className="text-lg font-bold" style={{ color: theme.text }}>{t('discover.title')}</Text>
        <View className="w-6" />
      </View>

      <FlatList
        data={prompts}
        keyExtractor={(item) => item.id.toString()}
        showsVerticalScrollIndicator={false}
        refreshing={refreshing}
        onRefresh={() => fetchCommunityData(true)}
        contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
        ListEmptyComponent={!loading ? (
            <View className="p-10 items-center">
              <Text className="text-sm text-center" style={{ color: theme.subtext }}>{t('discover.empty')}</Text>
            </View>
          ) : null}
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            <Text style={[styles.sectionTitle, { color: theme.text }]}>{t('discover.heading')}</Text>
            <Text style={[styles.sectionSubtitle, { color: theme.subtext }]}>
              {t('discover.subtitle')}
            </Text>

            {/* Barre de recherche */}
            <View className="flex-row items-center rounded-lg px-3 h-11 mb-4" style={{ backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border }}>
              <Ionicons name="search-outline" size={18} color={theme.subtext} style={{ marginRight: 8 }} />
              <TextInput placeholder={t('discover.search')} placeholderTextColor={theme.subtext} className="flex-1 text-sm" style={{ color: theme.text }} value={searchQuery} onChangeText={setSearchQuery} onSubmitEditing={() => fetchCommunityData()} returnKeyType="search" />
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
              <Text style={[styles.countIndicator, { color: theme.subtext }]}>
                {prompts.length}{total > prompts.length ? ` / ${total}` : ''} {t('common.prompts')}
              </Text>
              <Text style={[styles.sortIndicator, { color: theme.subtext }]}>{t('discover.sortedBy')} <Text style={{ fontWeight: '600', color: theme.text }}>{t('discover.newest')}</Text></Text>
            </View>

            {loading && <ActivityIndicator size="small" color={theme.primary} style={{ marginVertical: 20 }} />}
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => navigation.navigate('PromptDetail', { promptItem: item })}
          >
            <View style={[styles.promptCard, { backgroundColor: theme.card, borderColor: theme.border }]}> 
              {/* Ligne Meta : Auteur et Date */}
              <View style={styles.metaRow}>
                <View style={styles.authorBadge}>
                  <Text style={[styles.authorName, { color: theme.text }]}>
                    {item.author?.name || t('common.anonymous')}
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

              {/* Compteurs de note et copies */}
              <View style={styles.statsRow}>
                <View style={styles.statItem}>
                  <Ionicons name="star" size={14} color="#FFB800" />
                  <Text style={[styles.statValue, { color: theme.text }]}>
                    {typeof item.average_rating === 'number' ? item.average_rating.toFixed(1) : '0.0'}
                  </Text>
                </View>
                <View style={styles.statItem}>
                  <Text style={[styles.statValue, { color: theme.text }]}>
                    {item.copies_count || 0} <Text style={{ color: theme.subtext, fontWeight: '400' }}>{t('discover.copySingular')}</Text>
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
  headerBlock: { paddingHorizontal: 20, marginTop: 10 },
  sectionTitle: { fontSize: 24, fontWeight: '800', marginBottom: 8 },
  sectionSubtitle: { fontSize: 14, lineHeight: 20, marginBottom: 16 },
  filterLabel: { fontSize: 16, fontWeight: '700', marginBottom: 10 },
  categoryList: { marginBottom: 16, marginHorizontal: -20, paddingHorizontal: 20 },
  categoryChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, marginRight: 8, height: 38, justifyContent: 'center' },
  categoryChipText: { fontSize: 13, fontWeight: '600' },
  metaInfoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, marginBottom: 14 },
  countIndicator: { fontSize: 14, fontWeight: '500' },
  sortIndicator: { fontSize: 13 },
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