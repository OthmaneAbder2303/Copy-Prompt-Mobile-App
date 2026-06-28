import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';

export type FilterTab = 'CONTRIBUTORS' | 'PROMPTS' | 'CONTENT';
export type SortOption = 'NEW' | 'MOST_COPIED';

export interface DiscoverFilters {
  tab: FilterTab;
  tags: string[];
  sort: SortOption;
}

interface FilterBottomSheetProps {
  visible: boolean;
  onClose: () => void;
  onApply: (filters: DiscoverFilters) => void;
  initialFilters: DiscoverFilters;
  theme: any;
}

export default function FilterBottomSheet({
  visible,
  onClose,
  onApply,
  initialFilters,
  theme,
}: FilterBottomSheetProps) {
  const { t } = useTranslation();

  const [activeTab, setActiveTab] = useState<FilterTab>(initialFilters.tab);
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>(initialFilters.tags);
  const [sort, setSort] = useState<SortOption>(initialFilters.sort);

  const tabs: { id: FilterTab; labelKey: string }[] = [
    { id: 'PROMPTS',      labelKey: 'discover.filters.prompts' },
    { id: 'CONTENT',      labelKey: 'discover.filters.content' },
    { id: 'CONTRIBUTORS', labelKey: 'discover.filters.contributors' },
  ];

  const addTag = () => {
    const cleaned = tagInput.trim().replace(/^#/, '');
    if (cleaned && !tags.includes(cleaned)) setTags(prev => [...prev, cleaned]);
    setTagInput('');
  };

  const removeTag = (tag: string) => setTags(prev => prev.filter(tg => tg !== tag));

  const handleApply = () => {
    onApply({ tab: activeTab, tags, sort });
    onClose();
  };

  const handleReset = () => {
    setActiveTab('PROMPTS');
    setTags([]);
    setSort('NEW');
    setTagInput('');
  };

  return (
    <Modal animationType="slide" transparent visible={visible} onRequestClose={onClose}>
      <Pressable
        style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }}
        onPress={onClose}
      >
        <Pressable
          onPress={e => e.stopPropagation()}
          style={{
            backgroundColor: theme.card,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            paddingTop: 14,
            paddingHorizontal: 20,
            paddingBottom: 32,
            maxHeight: '65%',
            borderWidth: 1,
            borderColor: theme.border,
          }}
        >
          {/* Handle */}
          <View style={{ alignItems: 'center', marginBottom: 12 }}>
            <View style={{ width: 36, height: 4, borderRadius: 2, backgroundColor: theme.border }} />
          </View>

          {/* Header */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <Text style={{ color: theme.text, fontWeight: '700', fontSize: 16 }}>
              {t('discover.filters.title')}
            </Text>
            <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
              <TouchableOpacity onPress={handleReset} style={{ paddingHorizontal: 10, paddingVertical: 4 }}>
                <Text style={{ color: theme.primary, fontSize: 13, fontWeight: '600' }}>
                  {t('discover.filters.reset')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={onClose} style={{ padding: 4 }}>
                <Ionicons name="close" size={22} color={theme.text} />
              </TouchableOpacity>
            </View>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Tab selector */}
            <View
              style={{
                borderRadius: 12, padding: 4, flexDirection: 'row', marginBottom: 20,
                backgroundColor: theme.background, borderWidth: 1, borderColor: theme.border,
              }}
            >
              {tabs.map(tabItem => {
                const isActive = activeTab === tabItem.id;
                return (
                  <TouchableOpacity
                    key={tabItem.id}
                    onPress={() => setActiveTab(tabItem.id)}
                    style={{
                      flex: 1, paddingVertical: 9, borderRadius: 9,
                      backgroundColor: isActive ? theme.primary : 'transparent',
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '700', color: isActive ? '#FFF' : theme.text }}>
                      {t(tabItem.labelKey)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Tags — only shown for PROMPTS and CONTENT tabs */}
            {activeTab !== 'CONTRIBUTORS' && (
              <>
                <Text style={{ fontWeight: '700', color: theme.text, marginBottom: 8, fontSize: 13 }}>
                  {t('discover.filters.tags')}
                </Text>
                <View
                  style={{
                    flexDirection: 'row', alignItems: 'center',
                    borderRadius: 10, paddingHorizontal: 12, height: 44, marginBottom: 10,
                    backgroundColor: theme.background, borderWidth: 1, borderColor: theme.border,
                  }}
                >
                  <TextInput
                    placeholder={t('discover.filters.tagsPlaceholder')}
                    placeholderTextColor={theme.subtext}
                    value={tagInput}
                    onChangeText={setTagInput}
                    onSubmitEditing={addTag}
                    returnKeyType="done"
                    style={{ flex: 1, fontSize: 14, color: theme.text }}
                  />
                  {tagInput.trim().length > 0 && (
                    <TouchableOpacity onPress={addTag}>
                      <Ionicons name="add-circle" size={20} color={theme.primary} />
                    </TouchableOpacity>
                  )}
                </View>

                {tags.length > 0 && (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
                    {tags.map(tag => (
                      <View
                        key={tag}
                        style={{
                          flexDirection: 'row', alignItems: 'center',
                          borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6,
                          backgroundColor: theme.primary + '15',
                        }}
                      >
                        <Text style={{ color: theme.primary, fontSize: 12, fontWeight: '600', marginRight: 6 }}>
                          #{tag}
                        </Text>
                        <TouchableOpacity onPress={() => removeTag(tag)}>
                          <Ionicons name="close" size={13} color={theme.primary} />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}
              </>
            )}

            {/* Sort */}
            <Text style={{ fontWeight: '700', color: theme.text, marginBottom: 10, fontSize: 13 }}>
              {t('discover.filters.sortBy')}
            </Text>
            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 8 }}>
              {(['NEW', 'MOST_COPIED'] as SortOption[]).map(option => (
                <TouchableOpacity
                  key={option}
                  onPress={() => setSort(option)}
                  style={{
                    flex: 1, height: 42, borderRadius: 21,
                    justifyContent: 'center', alignItems: 'center',
                    borderWidth: 1.5,
                    borderColor: sort === option ? theme.primary : theme.border,
                    backgroundColor: sort === option ? theme.primary + '15' : 'transparent',
                  }}
                >
                  <Text style={{ color: sort === option ? theme.primary : theme.text, fontSize: 13, fontWeight: '700' }}>
                    {t(`discover.filters.${option === 'NEW' ? 'new' : 'mostCopied'}`)}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          {/* Apply */}
          <TouchableOpacity
            onPress={handleApply}
            style={{
              height: 50, borderRadius: 25,
              justifyContent: 'center', alignItems: 'center',
              marginTop: 16, backgroundColor: theme.primary,
            }}
          >
            <Text style={{ color: '#FFF', fontSize: 15, fontWeight: '700' }}>
              {t('discover.filters.apply')}
            </Text>
          </TouchableOpacity>
        </Pressable>
      </Pressable>
    </Modal>
  );
}