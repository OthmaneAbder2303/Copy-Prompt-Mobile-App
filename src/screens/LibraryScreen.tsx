import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Alert,
  ScrollView,
  Modal,
  Animated,
  LayoutAnimation,
  Platform,
} from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import ApiService from '../services/ApiService';
import { useTranslation } from 'react-i18next';
import '../../global.css';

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

  // animated opacity/translate for prompts list entrance
  const listAnim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    Animated.timing(listAnim, { toValue: prompts.length > 0 ? 1 : 0, duration: 360, useNativeDriver: true }).start();
  }, [prompts]);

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
      // reset entrance animation
      listAnim.setValue(0);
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

  const selectFolder = (folder: any) => {
    // animate layout for a nice iOS-like feel
    if (Platform.OS === 'ios') LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    else LayoutAnimation.configureNext(LayoutAnimation.Presets.linear);
    setSelectedFolder(folder);
  };

  return (
    <View className="flex-1" style={{ backgroundColor: theme.background, paddingTop: insets.top + 10 }}>
      
      {/* Top Header */}
      <View className="flex-row justify-between items-center px-5 mb-2">
        <TouchableOpacity onPress={() => navigation.goBack()} className="p-2">
          <Ionicons name="arrow-back" size={24} color={theme.text} />
        </TouchableOpacity>
        <Text className="text-lg font-bold" style={{ color: theme.text }}>{t('library.title')}</Text>
        <View className="w-8" />
      </View>

      {/* Global metrics bar
      <View style={styles.metricsContainer}>
        <Text style={[styles.metricsSub, { color: theme.subtext }]}>
          {t('library.metrics', counts)}
        </Text>
      </View> */}

      {/* Primary Navigation Tabs */}
      <View className="flex-row px-3 mb-3" style={{ borderBottomWidth: 1, borderBottomColor: theme.border }}>
        {(['created', 'saved', 'followers', 'following'] as TabType[]).map((tab) => {
          const isSelected = activeTab === tab;
          return (
            <TouchableOpacity
              key={tab}
              onPress={() => setActiveTab(tab)}
              className="flex-1 items-center py-2"
              style={isSelected ? { borderBottomWidth: 2, borderBottomColor: theme.primary } : { borderBottomWidth: 2, borderBottomColor: 'transparent' }}
            >
              <Text className="text-sm font-semibold" style={{ color: isSelected ? theme.primary : theme.subtext }}>
                {t(`library.tabs.${tab}`)} ({counts[tab] ?? 0})
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Horizontal Folders Carousel */}
      <View className="mb-3">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20 }}>
           {/* Default "All Prompts" Object Trigger */}
          <Animated.View style={{ transform: [{ scale: selectedFolder.id === 'all' ? 1.04 : 1 }], marginRight: 8 }}>
            <TouchableOpacity onPress={() => selectFolder({ id: 'all', name: 'All prompts', color: null })} className="flex-row items-center px-4 py-2 rounded-full" style={{ backgroundColor: selectedFolder.id === 'all' ? theme.primary : theme.card, borderWidth: 1, borderColor: selectedFolder.id === 'all' ? theme.primary : theme.border }}>
              <Ionicons name="layers-outline" size={14} color={selectedFolder.id === 'all' ? '#FFF' : theme.primary} style={{ marginRight: 6 }} />
              <Text className="text-xs font-semibold" style={{ color: selectedFolder.id === 'all' ? '#FFF' : theme.text }}>{t('library.allPrompts')}</Text>
            </TouchableOpacity>
          </Animated.View>
 
           {/* Pastilles de couleurs dynamiques mappées par objets uniques */}
           {folders.map((folder) => {
             const isFolderSelected = selectedFolder.id === folder.id;
             const folderColor = folder.color || theme.primary;

             return (
              <Animated.View key={folder.id.toString()} style={{ transform: [{ scale: isFolderSelected ? 1.04 : 1 }], marginRight: 8 }}>
                <TouchableOpacity onPress={() => selectFolder(folder)} onLongPress={() => handleFolderLongPress(folder)} delayLongPress={500} className="flex-row items-center px-4 py-2 rounded-full" style={{ backgroundColor: isFolderSelected ? theme.primary : theme.card, borderWidth: 1, borderColor: isFolderSelected ? theme.primary : theme.border }}>
                  <View className="w-2.5 h-2.5 rounded-full mr-2" style={{ backgroundColor: isFolderSelected ? '#FFF' : folderColor }} />
                  <Text className="text-xs font-semibold" style={{ color: isFolderSelected ? '#FFF' : theme.text }}>{folder.name}</Text>
                </TouchableOpacity>
              </Animated.View>
             );
           })}

          <Animated.View style={{ marginRight: 8 }}>
            <TouchableOpacity onPress={() => { setIsEditing(false); setFolderModalVisible(true); }} className="px-4 py-2 rounded-full" style={{ borderWidth: 1, borderStyle: 'dashed', borderColor: theme.border, backgroundColor: theme.card }}>
              <Text className="text-xs font-semibold" style={{ color: theme.primary }}>+ {t('library.newFolder')}</Text>
            </TouchableOpacity>
          </Animated.View>
         </ScrollView>
       </View>
 
       {/* Search Input */}
      <View className="flex-row items-center rounded-lg px-3 h-10 mx-5 mb-4" style={{ backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border }}>
        <Ionicons name="search-outline" size={18} color={theme.subtext} style={{ marginRight: 8 }} />
        <TextInput placeholder={t('library.search')} placeholderTextColor={theme.subtext} className="flex-1 text-sm" style={{ color: theme.text }} value={searchQuery} onChangeText={setSearchQuery} />
      </View>

      {/* Prompts Feed */}
      {loading ? (
        <View className="flex-1 justify-center items-center px-10">
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      ) : filteredPrompts.length === 0 ? (
        <View className="flex-1 justify-center items-center px-10">
          <Ionicons name="folder-open-outline" size={48} color={theme.subtext} style={{ marginBottom: 10 }} />
          <Text className="text-sm mt-2 text-center" style={{ color: theme.subtext }}>{t('library.empty')}</Text>
        </View>
      ) : (
        <View className="flex-1 px-5">
          <Animated.View style={{ opacity: listAnim, transform: [{ translateY: listAnim.interpolate({ inputRange: [0,1], outputRange: [8,0] }) }] }}>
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
                  <TouchableOpacity activeOpacity={0.85} onPress={() => handleViewDetails(item)} className="rounded-xl border mb-3 overflow-hidden" style={{ backgroundColor: theme.card, borderColor: theme.border }}>
                    <Animated.View className="p-4" style={{ transform: [{ translateY: listAnim.interpolate({ inputRange: [0,1], outputRange: [6,0] }) }] }}>
                     <View className="flex-row justify-between items-center mb-1">
                       <View className="flex-1 pr-2">
                         <Text className="text-base font-bold" numberOfLines={1} style={{ color: theme.text }}>{displayTitle}</Text>
                         <Text className="text-xs mt-1" style={{ color: theme.subtext }}>{t('library.byAuthor', { author: authorName })}</Text>
                       </View>
                       <TouchableOpacity className="p-1" onPress={() => handlePromptOptions(item)}>
                         <Ionicons name="ellipsis-vertical" size={18} color={theme.subtext} />
                       </TouchableOpacity>
                     </View>

                     <Text className="text-sm leading-5 mb-2" numberOfLines={3} style={{ color: theme.subtext }}>{displayBody}</Text>

                     <View className="flex-row flex-wrap mb-3">
                       {promptData.tags && promptData.tags.length > 0 ? (
                         promptData.tags.slice(0, 3).map((tag: string, idx: number) => (
                           <View key={idx} className="px-2 py-1 rounded mr-2 mb-2" style={{ backgroundColor: isDarkMode ? '#1C1C1E' : '#E5E5EA' }}>
                             <Text className="text-xs font-semibold" style={{ color: theme.text }}>#{tag}</Text>
                           </View>
                         ))
                       ) : (
                         <View className="px-2 py-1 rounded" style={{ backgroundColor: isDarkMode ? '#1C1C1E' : '#E5E5EA' }}>
                           <Text className="text-xs font-semibold" style={{ color: theme.text }}>#{categoryTag.toLowerCase()}</Text>
                         </View>
                       )}
                     </View>

                     <View className="flex-row justify-between items-center pt-2 mt-1" style={{ borderTopWidth: 1, borderTopColor: theme.border }}>
                       <Text className="text-xs font-semibold" style={{ color: theme.primary }}>{t('library.viewDetails')}</Text>
                       <View className="flex-row items-center">
                         <Ionicons name="star" size={12} color="#FFB800" />
                         <Text className="text-xs font-semibold ml-1" style={{ color: theme.text }}>{averageRating}</Text>
                       </View>
                     </View>
                   </Animated.View>
                </TouchableOpacity>
               );
              }}
            />
          </Animated.View>
        </View>
       )}

      {/* Add / Rename Managed Modal Box */}
      <Modal animationType="fade" transparent visible={folderModalVisible} onRequestClose={closeFolderModal}>
        <View className="flex-1 justify-center px-6" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <View className="rounded-xl p-5" style={{ backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border }}>
            <Text className="text-base font-bold" style={{ color: theme.text }}>{isEditing ? t('library.renameFolderTitle') : t('library.createFolderTitle')}</Text>

            <TextInput placeholder={t('library.folderNamePlaceholder')} placeholderTextColor={theme.subtext} className="h-11 px-3 rounded-md border mt-4" style={{ color: theme.text, borderColor: theme.border, backgroundColor: isDarkMode ? 'rgba(0,0,0,0.08)' : '#FFF' }} value={newFolderName} onChangeText={setNewFolderName} autoFocus />

            <Text className="text-sm mt-3 mb-2" style={{ color: theme.subtext }}>{t('library.color')}</Text>
            <View className="flex-row flex-wrap mb-3">
              {colorOptions.map(c => (
                <TouchableOpacity key={c} onPress={() => setNewFolderColor(c)} className="w-8 h-8 rounded-full mr-3 mb-3" style={{ backgroundColor: c, borderWidth: newFolderColor === c ? 2 : 1, borderColor: newFolderColor === c ? theme.primary : theme.border }} />
              ))}
            </View>

            <View className="flex-row justify-end space-x-3 mt-2">
              <TouchableOpacity className="px-4 py-2" onPress={closeFolderModal}>
                <Text className="font-semibold" style={{ color: theme.subtext }}>{t('common.cancel')}</Text>
              </TouchableOpacity>
              <TouchableOpacity className="px-4 py-2 rounded" style={{ backgroundColor: theme.primary }} onPress={handleSaveFolderAction}>
                <Text className="font-semibold text-white">{isEditing ? t('common.save') : t('common.create')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

    </View>
   );
 }
