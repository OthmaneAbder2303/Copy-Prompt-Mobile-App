import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';

export type ActionIcon =
  | 'add'
  | 'arrow-forward'
  | 'back'
  | 'close'
  | 'copy'
  | 'delete'
  | 'download'
  | 'edit'
  | 'filter'
  | 'history'
  | 'like'
  | 'logout'
  | 'more'
  | 'publish'
  | 'save'
  | 'search'
  | 'share'
  | 'send'
  | 'settings'
  | 'sparkles-outline';

export const actionIcons: Record<ActionIcon, keyof typeof Ionicons.glyphMap> = {
  add: 'add-outline',
  'arrow-forward': 'arrow-forward-outline',
  back: 'arrow-back',
  close: 'close',
  copy: 'copy-outline',
  delete: 'trash-outline',
  download: 'download-outline',
  edit: 'create-outline',
  filter: 'options-outline',
  history: 'menu-outline',
  like: 'heart-outline',
  logout: 'log-out-outline',
  more: 'ellipsis-vertical',
  publish: 'earth-outline',
  save: 'bookmark-outline',
  search: 'search-outline',
  share: 'share-social-outline',
  send: 'send-outline',
  settings: 'settings-outline',
  'sparkles-outline': 'sparkles-outline',
};

interface IconSetProps {
  action: ActionIcon;
  size?: number;
  color?: string;
}

export function IconSet({ action, size = 18, color }: IconSetProps) {
  const { theme } = useTheme();
  return <Ionicons name={actionIcons[action]} size={size} color={color ?? theme.text} />;
}

export function ActionLabel({
  action,
  label,
  color,
  size = 16,
}: {
  action: ActionIcon;
  label: string;
  color?: string;
  size?: number;
}) {
  const { theme } = useTheme();
  const tint = color ?? theme.text;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: theme.spacing.xs }}>
      <IconSet action={action} size={size} color={tint} />
      <Text style={[theme.typography.caption, { color: tint, fontWeight: '700' }]}>{label}</Text>
    </View>
  );
}
