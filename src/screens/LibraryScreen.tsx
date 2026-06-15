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
import { useTranslation } from 'react-i18next';

type TabType = 'created' | 'saved' | 'followers' | 'following';

interface UIComponentFolder {
  id: string;
  name: string;
  color: string | null;
}

export default function LibraryScreen({ navigation }: { navigation: any }) {
  const { theme, isDarkMode } = useTheme();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();

  // États applicatifs principaux
  const [activeTab, setActiveTab] = useState<TabType>('created');
  const [selectedFolder, setSelectedFolder] = useState<any>({ id: 'all', name: 'All prompts', color: null });
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [prompts, setPrompts] = useState<any[]>([]);

  // Gestion des dossiers structurés par objets (évite les bugs de clés et de suppression)
  const [folders, setFolders] = useState<UIComponentFolder[]>([]);
  const [folderModalVisible, setFolderModalVisible] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState<string>(theme.primary);

  // Palette de couleurs pour la création/édition
  const colorOptions = ['#FF7A00', '#007AFF', '#28C76F', '#A259FF', '#FF49B8', '#FFC857', '#00C7B7', '#FF5A5F', '#6B7280'];

  // États pour la modification de dossier
  const [isEditing, setIsEditing] = useState(false);
  const [editingFolderId, setEditingFolderId] = useState<string | null>(null);

  // Compteurs des onglets
  const [counts, setCounts] = useState({
    created: 0,
    saved: 0,
    followers: 0,
    following: 0,
  });

  // 1. Chargement des dossiers depuis le backend
  const loadFolders = async () => {
    try {
      const backendFolders = await ApiService.getFolders();
      setFolders(backendFolders || []);
    } catch (err) {
      console.error('Error fetching folders:', err);
    }
  };

  // 2. Chargement des métriques globales (sécurisé contre les crashs)
  const loadGlobalMetrics = async () => {
    try {
      const [createdData, savedData] = await Promise.all([
        ApiService.getCreatedPrompts().catch(() => []),
        ApiService.getSavedPrompts().catch(() => [])
      ]);

      setCounts({
        created: createdData?.length || 0,
        saved: savedData?.length || 0,
        followers: 0, 
        following: 0, 
      });
    } catch (err) {
      console.error('Error loading global metrics:', err);
    }
  };

  // 3. Chargement de la liste des prompts selon l'onglet actif et le dossier sélectionné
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
        // Évite les erreurs 404/405 sur les fonctionnalités d'abonnements non implémentées
        setPrompts([]);
      }
    } catch (err) {
      console.error('Library Feed Sync Error:', err);
      setPrompts([]);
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

  const handleViewDetails = (item: any) => {
    navigation.navigate('PromptDetail', { promptItem: item, activeTab });
  };

  const handlePromptOptions = (item: any) => {
    Alert.alert(
      t('library.promptOptions'),
      t('library.promptOptionsMessage'),
      [
        { text: `📂 ${t('library.moveToFolder')}`, onPress: () => handleMovePromptModal(item) },
        { text: `📋 ${t('library.copyPrompt')}`, onPress: () => handleCopy(item) },
        { text: `🔍 ${t('library.viewDetails')}`, onPress: () => handleViewDetails(item) },
        { text: `🗑️ ${t('library.deletePrompt')}`, style: 'destructive', onPress: () => handleDeleteItem(item) },
        { text: t('common.cancel'), style: 'cancel' }
      ]
    );
  };

  const handleMovePromptModal = (item: any) => {
    const isSavedTab = activeTab === 'saved';
    
    // Extraction précise selon la structure réelle de votre backend
    const targetId = isSavedTab ? item.saved_prompt_id : (item.id || item.prompt?.id);
    
    if (!targetId) {
      console.log("[Move Folder Error] Structure de l'item reçue :", item);
      Alert.alert(t('common.error'), 'Unable to locate unique ID for this action.');
      return;
    }

    const folderButtons = folders.map(f => ({
      text: `📁 ${f.name}`,
      onPress: async () => {
        try {
          if (isSavedTab) {
            // Appelle /library/saved/${saved_prompt_id}/move
            await ApiService.moveSavedPrompt(targetId, f.id);
          } else {
            await ApiService.assignFolderToPrompt(targetId, f.id);
          }
          Alert.alert(t('common.success'), t('library.moved', { folder: f.name }));
          await loadPromptsData(); 
        } catch (err) {
          console.error('Error moving prompt:', err);
          Alert.alert(t('common.error'), t('library.moveError'));
        }
      }
    }));

    Alert.alert(
      t('library.moveTitle'),
      t('library.moveMessage'),
      [
        ...folderButtons, 
        { 
          text: `❌ ${t('library.removeFromFolder')}`,
          onPress: async () => {
            try {
              if (isSavedTab) {
                await ApiService.moveSavedPrompt(targetId, null);
              } else {
                await ApiService.assignFolderToPrompt(targetId, null);
              }
              Alert.alert(t('common.success'), t('library.removed'));
              await loadPromptsData();
            } catch (e) {
              Alert.alert(t('common.error'), t('library.removeError'));
            }
          }
        }, 
        { text: t('common.cancel'), style: 'cancel' }
      ]
    );
  };

  const handleFolderLongPress = (folder: UIComponentFolder) => {
    if (folder.id === 'all') return;

    Alert.alert(
      t('library.manageFolder', { folder: folder.name }),
      t('library.manageFolderMessage'),
      [
        {
          text: `✏️ ${t('library.renameFolder')}`,
          onPress: () => {
            setIsEditing(true);
            setEditingFolderId(folder.id);
            setNewFolderName(folder.name);
            setNewFolderColor(folder.color || theme.primary);
            setFolderModalVisible(true);
          }
        },
        {
          text: `🗑️ ${t('library.deleteFolder')}`,
          style: 'destructive',
          onPress: () => handleConfirmDeleteFolder(folder)
        },
        { text: t('common.cancel'), style: 'cancel' }
      ]
    );
  };

  // Gestion unifiée de la création et de la modification (Fix du bug de doublon undefined)
  const handleSaveFolderAction = async () => {
    if (!newFolderName.trim()) {
      Alert.alert(t('common.error'), t('library.folderNameRequired'));
      return;
    }

    try {
      if (isEditing && editingFolderId) {
        // Flux d'édition/renommage
        const updated = await ApiService.updateFolder(editingFolderId, newFolderName.trim(), newFolderColor);
        
        setFolders(prev => prev.map(f => f.id === editingFolderId ? { ...f, name: updated.name, color: updated.color } : f));
        
        if (selectedFolder.id === editingFolderId) {
          setSelectedFolder({ ...selectedFolder, name: updated.name, color: updated.color });
        }
        Alert.alert(t('common.success'), t('library.folderRenamed'));
      } else {
        // Flux de création pure
        const newFolder = await ApiService.createFolder(newFolderName.trim(), newFolderColor);
        setFolders(prev => [...prev, newFolder]);
        setSelectedFolder(newFolder);
      }
      closeFolderModal();
    } catch (err) {
      console.error(err);
      Alert.alert(t('common.error'), t('library.operationFailed'));
    }
  };

  // Suppression définitive d'un dossier (Fix du bug où l'action ne faisait rien)
  const handleConfirmDeleteFolder = (folder: UIComponentFolder) => {
    Alert.alert(
      t('library.deleteFolderTitle'),
      t('library.deleteFolderMessage', { folder: folder.name }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
          style: 'destructive',
          onPress: async () => {
            try {
              await ApiService.deleteFolder(folder.id);
              setFolders(prev => prev.filter(f => f.id !== folder.id));
              
              if (selectedFolder.id === folder.id) {
              setSelectedFolder({ id: 'all', name: 'All prompts', color: null });
            }
              Alert.alert(t('common.success'), t('library.folderDeleted'));
            } catch (err) {
              Alert.alert(t('common.error'), t('library.folderDeleteError'));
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
    setNewFolderColor(theme.primary);
  };

  const handleCopy = async (item: any) => {
    const textToCopy = item.content || item.prompt?.content || '';
    if (!textToCopy) return;

    await Clipboard.setStringAsync(textToCopy);
    Alert.alert(t('common.success'), t('library.promptCopied'));

    const targetId = item.prompt?.id || item.id;
    if (targetId) {
      try { await ApiService.copyCommunityPrompt(targetId); } catch (e) {}
    }
  };

  const handleDeleteItem = (item: any) => {
    Alert.alert(
      t('library.deletePromptTitle'),
      t('library.deletePromptMessage'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('common.delete'),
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
              Alert.alert(t('common.error'), t('library.deleteError'));
            }
          },
        },
      ]
    );
  };

  const filteredPrompts = prompts.filter((item) => {
    const title = (item.title || item.prompt?.title || '').toLowerCase();
    const content = (item.content || item.prompt?.content || '').toLowerCase();
    return title.includes(searchQuery.toLowerCase()) || content.includes(searchQuery.toLowerCase());
  });

  return (
    <View style={[styles.mainContainer, { backgroundColor: theme.background, paddingTop: insets.top + 10 }]}>
      
      {/* Top Header */}
      <View style={styles.headerRow}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>
        <Text style={[styles.mainTitle, { color: theme.text }]}>{t('library.title')}</Text>
        <View style={{ width: 32 }} />
      </View>

      {/* Global metrics bar */}
      <View style={styles.metricsContainer}>
        <Text style={[styles.metricsSub, { color: theme.subtext }]}>
          {t('library.metrics', counts)}
        </Text>
      </View>

      {/* Primary Navigation Tabs */}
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
                {t(`library.tabs.${tab}`)} ({counts[tab] ?? 0})
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Horizontal Folders Carousel */}
      <View style={styles.folderContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.folderScroll}>
          
          {/* Default "All Prompts" Object Trigger */}
          <TouchableOpacity
            onPress={() => setSelectedFolder({ id: 'all', name: 'All prompts', color: null })}
            style={[
              styles.folderBadge,
              { backgroundColor: theme.card, borderColor: theme.border },
              selectedFolder.id === 'all' && { backgroundColor: theme.primary, borderColor: theme.primary }
            ]}
          >
            <Ionicons 
              name="layers-outline" 
              size={14} 
              color={selectedFolder.id === 'all' ? '#FFF' : theme.primary} 
              style={{ marginRight: 6 }} 
            />
            <Text style={[styles.folderText, { color: selectedFolder.id === 'all' ? '#FFF' : theme.text }]}>
              {t('library.allPrompts')}
            </Text>
          </TouchableOpacity>

          {/* Pastilles de couleurs dynamiques mappées par objets uniques */}
          {folders.map((folder) => {
            const isFolderSelected = selectedFolder.id === folder.id;
            const folderColor = folder.color || theme.primary;

            return (
              <TouchableOpacity
                key={folder.id.toString()}
                onPress={() => setSelectedFolder(folder)}
                onLongPress={() => handleFolderLongPress(folder)}
                delayLongPress={500} 
                style={[
                  styles.folderBadge,
                  { backgroundColor: theme.card, borderColor: theme.border },
                  isFolderSelected && { backgroundColor: theme.primary, borderColor: theme.primary }
                ]}
              >
                <View 
                  style={[
                    styles.colorIndicator, 
                    { backgroundColor: isFolderSelected ? '#FFF' : folderColor }
                  ]} 
                />
                <Text style={[styles.folderText, { color: isFolderSelected ? '#FFF' : theme.text }]}>
                  {folder.name}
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
              + {t('library.newFolder')}
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Search Input */}
      <View style={[styles.searchBarWrapper, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Ionicons name="search-outline" size={18} color={theme.subtext} style={{ marginRight: 8 }} />
        <TextInput
          placeholder={t('library.search')}
          placeholderTextColor={theme.subtext}
          style={[styles.searchInput, { color: theme.text }]}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      {/* Prompts Feed */}
      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : filteredPrompts.length === 0 ? (
        <View style={styles.centerContainer}>
          <Ionicons name="folder-open-outline" size={48} color={theme.subtext} style={{ marginBottom: 10 }} />
          <Text style={[styles.emptyText, { color: theme.subtext, textAlign: 'center' }]}>
            {t('library.empty')}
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
              const displayTitle = promptData.title || t('library.untitled');
              const displayBody = promptData.content || '';
              const categoryTag = promptData.category || t('library.general');
              const authorName = promptData.author?.name || t('common.anonymous');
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
                          {t('library.byAuthor', { author: authorName })}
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
                      <Text style={{ fontSize: 11, color: theme.primary, fontWeight: '600' }}>{t('library.viewDetails')}</Text>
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

      {/* Add / Rename Managed Modal Box */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={folderModalVisible}
        onRequestClose={closeFolderModal}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.card, borderColor: theme.border }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>
              {isEditing ? t('library.renameFolderTitle') : t('library.createFolderTitle')}
            </Text>
            
            <TextInput
              placeholder={t('library.folderNamePlaceholder')}
              placeholderTextColor={theme.subtext}
              style={[styles.modalInput, { color: theme.text, borderColor: theme.border, backgroundColor: isDarkMode ? 'rgba(0,0,0,0.2)' : '#FFF' }]}
              value={newFolderName}
              onChangeText={setNewFolderName}
              autoFocus
            />
            
            <Text style={[{ color: theme.subtext, marginTop: 10, marginBottom: 8 }]}>{t('library.color')}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 8 }}>
              {colorOptions.map(c => (
                <TouchableOpacity
                  key={c}
                  onPress={() => setNewFolderColor(c)}
                  style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: c, borderWidth: newFolderColor === c ? 2 : 1, borderColor: newFolderColor === c ? theme.primary : theme.border }}
                />
              ))}
            </View>
            
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={closeFolderModal}>
                <Text style={{ color: theme.subtext, fontWeight: '600' }}>{t('common.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.saveBtn, { backgroundColor: theme.primary }]} onPress={handleSaveFolderAction}>
                <Text style={{ color: '#FFF', fontWeight: '600' }}>
                  {isEditing ? t('common.save') : t('common.create')}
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
  folderBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20, borderWidth: 1, marginRight: 6 },
  colorIndicator: { width: 10, height: 10, borderRadius: 5, marginRight: 8 },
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
