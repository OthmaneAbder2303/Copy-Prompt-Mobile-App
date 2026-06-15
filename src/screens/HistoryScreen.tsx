import React, { useEffect } from 'react';
import { StyleSheet, View, Text, TouchableOpacity, ActivityIndicator, FlatList, RefreshControl, StatusBar } from 'react-native';
import { useFavorites } from '../context/FavoritesContext';
import { useTheme } from '../context/ThemeContext'; // Import du hook de thème
import { Ionicons } from '@expo/vector-icons';
import { PromptHistory } from '../types'; 
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';

export default function HistoryScreen() {
  const { favorites, loading, error, fetchFavorites, removeFavorite } = useFavorites();
  const { theme, isDarkMode } = useTheme(); // Consommation du thème global
  const { t } = useTranslation();
  const [refreshing, setRefreshing] = React.useState(false);

  const insets = useSafeAreaInsets();

  useEffect(() => {
    loadFavorites();
  }, []);

  const loadFavorites = async () => {
    try {
      await fetchFavorites();
    } catch (err) {
      console.error('Failed to load favorites:', err);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await fetchFavorites();
    } finally {
      setRefreshing(false);
    }
  };

  const handleRemove = async (id: string) => {
    try {
      await removeFavorite(id);
    } catch (err) {
      console.error('Failed to remove favorite:', err);
    }
  };

  if (loading && favorites.length === 0) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: theme.background, paddingTop: insets.top }]}>
        <ActivityIndicator size="large" color={theme.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.background, paddingTop: insets.top }]}>
      {/* Ajustement automatique des icônes de la barre d'état supérieure */}
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} backgroundColor="transparent" translucent />

      {/* En-tête */}
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <Text style={[styles.title, { color: theme.text }]}>{t('history.title')}</Text>
        <TouchableOpacity 
          onPress={handleRefresh} 
          style={[styles.refreshButton, { backgroundColor: theme.card, borderColor: theme.border }]}
        >
          <Ionicons name="refresh" size={20} color={theme.primary} />
        </TouchableOpacity>
      </View>

      {/* Message d'erreur s'il y en a un */}
      {error && (
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}

      {/* Liste des favoris */}
      {favorites.length > 0 ? (
        <FlatList
          data={favorites}
          keyExtractor={(item: PromptHistory) => item.id}
          contentContainerStyle={[
            styles.listContainer,
            { paddingBottom: insets.bottom + 16 }
          ]}
          style={styles.flatList}
          refreshControl = {
            <RefreshControl 
              refreshing={refreshing} 
              onRefresh={handleRefresh} 
              tintColor={theme.primary} 
              colors={[theme.primary]}
              progressBackgroundColor={theme.card}
            />
          }
          renderItem={({ item }: { item: PromptHistory }) => (
            <View style={[styles.favoriteCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
              <View style={styles.favoriteContent}>
                <Text style={[styles.favoriteTitle, { color: theme.primary }]} numberOfLines={1}>
                  {item.original_text}
                </Text>
                <Text style={[styles.favoriteDescription, { color: theme.text }]} numberOfLines={3}>
                  {item.enhanced_text}
                </Text>
                <Text style={[styles.favoriteDate, { color: theme.subtext }]}>
                  {new Date(item.created_at).toLocaleDateString()}
                </Text>
              </View>
              <TouchableOpacity
                style={[styles.deleteButton, { backgroundColor: theme.background }]}
                onPress={() => handleRemove(item.id)}
                activeOpacity={0.7}
              >
                <Ionicons name="trash-outline" size={20} color="#FF3B30" />
              </TouchableOpacity>
            </View>
          )}
        />
      ) : (
        // État vide adapté au thème
        <View style={[styles.emptyContainer, { paddingBottom: insets.bottom + 80 }]}>
          <Ionicons name="bookmark-outline" size={64} color={isDarkMode ? '#3A3A3C' : '#D1D1D6'} />
          <Text style={[styles.emptyText, { color: theme.text }]}>{t('history.emptyTitle')}</Text>
          <Text style={[styles.emptySubtext, { color: theme.subtext }]}>
            {t('history.emptySubtitle')}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8, 
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  refreshButton: {
    padding: 6,
    borderRadius: 15,
    borderWidth: 1,
  },
  errorContainer: {
    backgroundColor: '#FF3B30',
    marginHorizontal: 16,
    marginVertical: 12,
    borderRadius: 10,
    padding: 12,
  },
  errorText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
  flatList: {
    flex: 1,
  },
  listContainer: {
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  favoriteCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderWidth: 1,
  },
  favoriteContent: {
    flex: 1,
    paddingRight: 12,
  },
  favoriteTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 6,
  },
  favoriteDescription: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 10,
  },
  favoriteDate: {
    fontSize: 11,
  },
  deleteButton: {
    padding: 6,
    borderRadius: 8,
    marginTop: 2,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 32,
  },
  emptyText: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 13,
    marginTop: 6,
    textAlign: 'center',
    lineHeight: 18,
  },
});
