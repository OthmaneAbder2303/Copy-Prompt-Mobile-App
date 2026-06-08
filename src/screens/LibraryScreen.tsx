import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Alert,
  ScrollView,
  Modal,
} from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import ApiService from '../services/ApiService';

type TabType = 'created' | 'saved' | 'followers' | 'following';

interface UIComponentFolder {
  id: string;
  name: string;
  color: string | null;
}

export default function LibraryScreen({ navigation }: { navigation: any }) {
  const { theme, isDarkMode } = useTheme();
  const insets = useSafeAreaInsets();

  // États applicatifs
  const [activeTab, setActiveTab] = useState<TabType>('created');
  const [selectedFolder, setSelectedFolder] = useState<UIComponentFolder>({ id: 'all', name: 'All prompts', color: null });
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [prompts, setPrompts] = useState<any[]>([]);

  // États des dossiers
  const [folders, setFolders] = useState<UIComponentFolder[]>([]);
  const [folderModalVisible, setFolderModalVisible] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  
  // États pour la modification d'un dossier existant
  const [isEditing, setIsEditing] = useState(false);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);

  // Métriques globales dynamiques
  const [counts, setCounts] = useState({
    created: 0,
    saved: 0,
    followers: 0,
    following: 0,
  });

  // 1. Chargement de tous les dossiers de l'utilisateur
  const loadFolders = async () => {
    try {
      const backendFolders = await ApiService.getFolders();
      setFolders(backendFolders || []);
    } catch (err) {
      console.error('Erreur lors de la récupération des dossiers:', err);
    }
  };

  // 2. Chargement de TOUTES les métriques globales en simultané au démarrage
  const loadGlobalMetrics = async () => {
    try {
      const [createdData, savedData] = await Promise.all([
        ApiService.getCreatedPrompts(),
        ApiService.getSavedPrompts()
      ]);

      setCounts({
        created: createdData?.length || 0,
        saved: savedData?.length || 0,
        followers: 0, 
        following: 0, 
      });
    } catch (err) {
      console.error('Erreur lors du chargement des métriques globales:', err);
    }
  };

  // 3. Chargement de la liste filtrée selon l'onglet et le dossier actif
  const loadPromptsData = async () => {
    try {
      setLoading(true);
      const activeFolderId = selectedFolder.id === 'all' ? undefined : selectedFolder.id;

      if (activeTab === 'created') {
        const createdData = await ApiService.getCreatedPrompts(activeFolderId);
        setPrompts(createdData || []);
      } else if (activeTab === 'saved') {
        const savedData = await ApiService.getSavedPrompts(activeFolderId);
        setPrompts(savedData || []);
      } else {
        setPrompts([]);
      }
    } catch (err) {
      console.error('Erreur Library API Fetch:', err);
      Alert.alert('Erreur', 'Impossible de charger les données.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFolders();
    loadGlobalMetrics();
  }, []);

  useEffect(() => {
    loadPromptsData();
  }, [activeTab, selectedFolder]);

  // Redirection vers la vue détaillée
  const handleViewDetails = (item: any) => {
    navigation.navigate('PromptDetail', { promptItem: item, activeTab });
  };

  // Gestion des options "..." sur un prompt spécifique
  const handlePromptOptions = (item: any) => {
    Alert.alert(
      'Prompt Options',
      'What would you like to do?',
      [
        { text: '📂 Move to folder', onPress: () => handleMovePromptModal(item) },
        { text: '📋 Copy prompt', onPress: () => handleCopy(item) },
        { text: '🔍 View details', onPress: () => handleViewDetails(item) },
        { text: '🗑️ Delete', style: 'destructive', onPress: () => handleDeleteItem(item) },
        { text: 'Cancel', style: 'cancel' }
      ]
    );
  };

  // Attribution / déplacement de dossier pour un prompt
  const handleMovePromptModal = (item: any) => {
    // Extraction sécurisée de l'id réel du prompt imbriqué pour éviter la 404
    const targetId = item.prompt?.id || item.id;
    
    if (!targetId) {
      Alert.alert('Erreur', 'Impossible de localiser l’identifiant unique de ce prompt.');
      return;
    }

    const folderButtons = folders.map(f => ({
      text: `📁 ${f.name}`,
      onPress: async () => {
        try {
          await ApiService.assignFolderToPrompt(targetId, f.id);
          Alert.alert('Succès', `Prompt déplacé dans "${f.name}".`);
          await loadPromptsData(); 
        } catch (err) {
          Alert.alert('Erreur', 'Impossible d’assigner le dossier.');
        }
      }
    }));

    Alert.alert(
      'Move to Folder',
      'Select a destination folder:',
      [
        ...folderButtons, 
        { 
          text: '❌ Remove from folder', 
          onPress: async () => {
            try {
              await ApiService.assignFolderToPrompt(targetId, null);
              await loadPromptsData();
            } catch (e) {}
          }
        }, 
        { text: 'Cancel', style: 'cancel' }
      ]
    );
  };

  // Gestion de l'appui long sur un badge de dossier (Rename/Delete)
  const handleFolderLongPress = (folder: UIComponentFolder) => {
    if (folder.id === 'all') return;

    Alert.alert(
      `Manage "${folder.name}"`,
      'Choose an action for this folder:',
      [
        {
          text: '✏️ Rename folder',
          onPress: () => {
            setIsEditing(true);
            setEditingFolderId(folder.id);
            setNewFolderName(folder.name);
            setFolderModalVisible(true);
          }
        },
        {
          text: '🗑️ Delete folder',
          style: 'destructive',
          onPress: () => handleConfirmDeleteFolder(folder)
        },
        { text: 'Cancel', style: 'cancel' }
      ]
    );
  };

  // Création OU Modification d'un dossier (Validation)
  const handleSaveFolder = async () => {
    if (!newFolderName.trim()) {
      Alert.alert('Erreur', 'Le nom du dossier ne peut pas être vide.');
      return;
    }

    try {
      if (isEditing && editingFolderId) {
        const updated = await ApiService.updateFolder(editingFolderId, newFolderName.trim(), '#007AFF');
        setFolders(prev => prev.map(f => f.id === editingFolderId ? { ...f, name: updated.name } : f));
        if (selectedFolder.id === editingFolderId) {
          setSelectedFolder({ ...selectedFolder, name: updated.name });
        }
        Alert.alert('Succès', 'Dossier renommé.');
      } else {
        const newFolder = await ApiService.createFolder(newFolderName.trim(), '#007AFF');
        setFolders(prev => [...prev, newFolder]);
        setSelectedFolder({ id: newFolder.id, name: newFolder.name, color: newFolder.color });
      }
      closeFolderModal();
    } catch (err) {
      console.error(err);
      Alert.alert('Erreur', 'Opération impossible sur le serveur.');
    }
  };

  // Suppression d'un dossier
  const handleConfirmDeleteFolder = (folder: UIComponentFolder) => {
    Alert.alert(
      'Delete Folder',
      `Are you sure you want to delete "${folder.name}"? The prompts inside will not be deleted.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await ApiService.deleteFolder(folder.id);
              setFolders(prev => prev.filter(f => f.id !== folder.id));
              if (selectedFolder.id === folder.id) {
                setSelectedFolder({ id: 'all', name: 'All prompts', color: null });
              }
              Alert.alert('Succès', 'Dossier supprimé.');
            } catch (err) {
              Alert.alert('Erreur', 'Impossible de supprimer le dossier.');
            }
          }
        }
      ]
    );
  };

  const closeFolderModal = () => {
    setFolderModalVisible(false);
    setIsEditing(false);
    setEditingFolderId(null);
    setNewFolderName('');
  };

  const handleCopy = async (item: any) => {
    const textToCopy = item.content || item.prompt?.content || '';
    if (!textToCopy) return;

    await Clipboard.setStringAsync(textToCopy);
    Alert.alert('Succès', 'Prompt copié !');

    const targetId = item.prompt?.id || item.id;
    if (targetId) {
      try { await ApiService.copyCommunityPrompt(targetId); } catch (e) {}
    }
  };

  const handleDeleteItem = (item: any) => {
    Alert.alert(
      'Supprimer',
      'Voulez-vous retirer ce prompt de votre bibliothèque ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              if (activeTab === 'saved') {
                await ApiService.removeSavedPrompt(item.id);
              } else {
                await ApiService.unpublishPrompt(item.id);
              }
              loadPromptsData();
              loadGlobalMetrics(); 
            } catch (err) {
              console.error(err);
              Alert.alert('Erreur', 'Échec de la suppression.');
            }
          },
        },
      ]
    );
  };

  const filteredPrompts = prompts.filter((item) => {
    const title = (item.title || item.prompt?.title || item.original_content || '').toLowerCase();
    const content = (item.content || item.prompt?.content || item.description || '').toLowerCase();
    return title.includes(searchQuery.toLowerCase()) || content.includes(searchQuery.toLowerCase());
  });

  return (
    <View style={[styles.mainContainer, { backgroundColor: theme.background, paddingTop: insets.top + 10 }]}>
      
      {/* En-tête de navigation */}
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>
        <Text style={[styles.mainTitle, { color: theme.text }]}>My Library</Text>
        <View style={{ width: 32 }} />
      </View>

      {/* Barre de métriques globales */}
      <View style={styles.metricsContainer}>
        <Text style={[styles.metricsSub, { color: theme.subtext }]}>
          {counts.created} created  ·  {counts.saved} saved  ·  {counts.followers} followers  ·  {counts.following} following
        </Text>
      </View>

      {/* Onglets principaux */}
      <View style={[styles.tabBarContainer, { borderBottomColor: theme.border }]}>
        {(['created', 'saved', 'followers', 'following'] as TabType[]).map((tab) => {
          const isSelected = activeTab === tab;
          return (
            <TouchableOpacity
              key={tab}
              onPress={() => setActiveTab(tab)}
              style={[styles.tabItem, isSelected && { borderBottomColor: theme.primary }]}
            >
              <Text style={[styles.tabText, { color: isSelected ? theme.primary : theme.subtext }]}>
                {tab.charAt(0).toUpperCase() + tab.slice(1)} ({counts[tab] ?? 0})
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Carrousel horizontal des Dossiers */}
      <View style={styles.folderContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.folderScroll}>
          <TouchableOpacity
            onPress={() => setSelectedFolder({ id: 'all', name: 'All prompts', color: null })}
            style={[
              styles.folderBadge,
              { backgroundColor: theme.card, borderColor: theme.border },
              selectedFolder.id === 'all' && { backgroundColor: theme.primary, borderColor: theme.primary }
            ]}
          >
            <Text style={[styles.folderText, { color: selectedFolder.id === 'all' ? '#FFF' : theme.text }]}>
              📁 All prompts
            </Text>
          </TouchableOpacity>

          {folders.map((folder) => {
            const isFolderSelected = selectedFolder.id === folder.id;
            return (
              <TouchableOpacity
                key={folder.id}
                onPress={() => setSelectedFolder(folder)}
                onLongPress={() => handleFolderLongPress(folder)}
                delayLongPress={400} 
                style={[
                  styles.folderBadge,
                  { backgroundColor: theme.card, borderColor: theme.border },
                  isFolderSelected && { backgroundColor: theme.primary, borderColor: theme.primary }
                ]}
              >
                <Text style={[styles.folderText, { color: isFolderSelected ? '#FFF' : theme.text }]}>
                  📁 {folder.name}
                </Text>
              </TouchableOpacity>
            );
          })}

          <TouchableOpacity
            onPress={() => {
              setIsEditing(false);
              setFolderModalVisible(true);
            }}
            style={[styles.folderBadge, { backgroundColor: theme.card, borderColor: theme.border, borderStyle: 'dashed' }]}
          >
            <Text style={[styles.folderText, { color: theme.primary }]}>
              ➕ New folder
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Barre de recherche */}
      <View style={[styles.searchBarWrapper, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Ionicons name="search-outline" size={18} color={theme.subtext} style={{ marginRight: 8 }} />
        <TextInput
          placeholder="Search prompts..."
          placeholderTextColor={theme.subtext}
          style={[styles.searchInput, { color: theme.text }]}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {/* Feed des prompts de l'onglet actif */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : filteredPrompts.length === 0 ? (
        <View style={styles.centerContainer}>
          <Ionicons name="folder-open-outline" size={48} color={theme.subtext} style={{ marginBottom: 10 }} />
          <Text style={[styles.emptyText, { color: theme.subtext, textAlign: 'center' }]}>
            No prompts found here.
          </Text>
        </View>
      ) : (
        <View style={styles.listContainer}>
          <FlatList
            data={filteredPrompts}
            keyExtractor={(item, index) => {
              const promptData = item.prompt || item;
              return promptData.id ? promptData.id.toString() : index.toString();
            }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
            renderItem={({ item }) => {
              const promptData = item.prompt || item; 
              const displayTitle = promptData.title || 'Untitled Prompt';
              const displayBody = promptData.content || '';
              const categoryTag = promptData.category || 'General';
              
              const authorName = promptData.author?.name || 'Anonymous';
              const averageRating = promptData.average_rating ?? '0.0';

              return (
                <TouchableOpacity 
                  activeOpacity={0.8}
                  onPress={() => handleViewDetails(item)} 
                  style={[styles.promptCard, { backgroundColor: theme.card, borderColor: theme.border }]}
                >
                  <View style={styles.cardMain}>
                    <View style={styles.titleRow}>
                      <View style={{ flex: 1, paddingRight: 10 }}>
                        <Text style={[styles.promptTitle, { color: theme.text }]} numberOfLines={1}>
                          {displayTitle}
                        </Text>
                        <Text style={{ fontSize: 11, color: theme.subtext, marginTop: 2 }}>
                          by {authorName}
                        </Text>
                      </View>
                      
                      <TouchableOpacity style={{ padding: 4 }} onPress={() => handlePromptOptions(item)}>
                        <Ionicons name="ellipsis-vertical" size={18} color={theme.subtext} />
                      </TouchableOpacity>
                    </View>

                    <Text style={[styles.promptDesc, { color: theme.subtext }]} numberOfLines={3}>
                      {displayBody}
                    </Text>

                    <View style={styles.tagRow}>
                      {promptData.tags && promptData.tags.length > 0 ? (
                        promptData.tags.slice(0, 3).map((tag: string, idx: number) => (
                          <View key={idx} style={[styles.tagBadge, { backgroundColor: isDarkMode ? '#1C1C1E' : '#E5E5EA' }]}>
                            <Text style={[styles.tagTextInner, { color: theme.text }]}>#{tag}</Text>
                          </View>
                        ))
                      ) : (
                        <View style={[styles.tagBadge, { backgroundColor: isDarkMode ? '#1C1C1E' : '#E5E5EA' }]}>
                          <Text style={[styles.tagTextInner, { color: theme.text }]}>#{categoryTag.toLowerCase()}</Text>
                        </View>
                      )}
                    </View>

                    <View style={[styles.cardFooter, { borderTopColor: theme.border }]}>
                      <Text style={{ fontSize: 11, color: theme.primary, fontWeight: '600' }}>View details</Text>
                      <View style={styles.ratingSection}>
                        <Ionicons name="star" size={12} color="#FFB800" />
                        <Text style={[styles.ratingText, { color: theme.text }]}> {averageRating}</Text>
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            }}
          />
        </View>
      )}

      {/* Modal unique (Création / Renommage de dossiers) */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={folderModalVisible}
        onRequestClose={closeFolderModal}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>
              {isEditing ? 'Rename Folder' : 'Create a New Folder'}
            </Text>
            <TextInput
              placeholder="Folder name (e.g., Coding)"
              placeholderTextColor={theme.subtext}
              style={[styles.modalInput, { color: theme.text, borderColor: theme.border, backgroundColor: isDarkMode ? 'rgba(0,0,0,0.2)' : '#FFF' }]}
              value={newFolderName}
              onChangeText={setNewFolderName}
              autoFocus
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={closeFolderModal}>
                <Text style={{ color: theme.subtext, fontWeight: '600' }}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.saveBtn, { backgroundColor: theme.primary }]} onPress={handleSaveFolder}>
                <Text style={{ color: '#FFF', fontWeight: '600' }}>
                  {isEditing ? 'Save' : 'Create'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  mainContainer: { flex: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 8 },
  backButton: { padding: 4 },
  mainTitle: { fontSize: 20, fontWeight: '700' },
  metricsContainer: { paddingHorizontal: 20, marginBottom: 16 },
  metricsSub: { fontSize: 13, fontWeight: '500' },
  tabBarContainer: { flexDirection: 'row', paddingHorizontal: 10, marginBottom: 14, borderBottomWidth: 1 },
  tabItem: { flex: 1, alignItems: 'center', paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabText: { fontSize: 12, fontWeight: '600' },
  folderContainer: { marginBottom: 12 },
  folderScroll: { paddingHorizontal: 20, gap: 8 },
  folderBadge: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1, marginRight: 6 },
  folderText: { fontSize: 12, fontWeight: '600' },
  searchBarWrapper: { flexDirection: 'row', alignItems: 'center', borderRadius: 10, borderWidth: 1, paddingHorizontal: 12, height: 40, marginHorizontal: 20, marginBottom: 16 },
  searchInput: { flex: 1, fontSize: 13, paddingVertical: 0 },
  listContainer: { flex: 1, paddingHorizontal: 20 },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 40 },
  emptyText: { fontSize: 13, marginTop: 10 },
  promptCard: { borderRadius: 12, borderWidth: 1, marginBottom: 12, overflow: 'hidden' },
  cardMain: { padding: 14 },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  promptTitle: { fontSize: 14, fontWeight: '700', flex: 1, paddingRight: 10 },
  promptDesc: { fontSize: 12, lineHeight: 17, marginBottom: 10 },
  tagRow: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  tagBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  tagTextInner: { fontSize: 10, fontWeight: '600' },
  cardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingTop: 10, borderTopWidth: 1, marginTop: 2 },
  ratingSection: { flexDirection: 'row', alignItems: 'center' },
  ratingText: { fontSize: 11, fontWeight: '600' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', paddingHorizontal: 24 },
  modalContent: { borderRadius: 14, borderWidth: 1, padding: 20, gap: 16 },
  modalTitle: { fontSize: 16, fontWeight: '700' },
  modalInput: { height: 44, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, fontSize: 14 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12 },
  cancelBtn: { paddingVertical: 10, paddingHorizontal: 14 },
  saveBtn: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8 },
});