import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../context/ThemeContext';
import { Button } from './Button';
import Logo from '../brand/Logo';

interface EmptyStateProps {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export default function EmptyState({ icon = 'sparkles-outline', title, description, actionLabel, onAction }: EmptyStateProps) {
  const { theme } = useTheme();

  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', padding: theme.spacing.xxl, gap: theme.spacing.md }}>
      {icon === 'sparkles-outline' ? (
        <Logo size={68} animated />
      ) : (
        <View
          style={{
            width: 68,
            height: 68,
            borderRadius: theme.radius.xl,
            borderCurve: 'continuous',
            backgroundColor: theme.primarySoft,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Ionicons name={icon} size={30} color={theme.primary} />
        </View>
      )}
      <View style={{ alignItems: 'center', gap: theme.spacing.xs }}>
        <Text style={[theme.typography.subtitle, { color: theme.text, textAlign: 'center' }]}>{title}</Text>
        {description ? (
          <Text style={[theme.typography.body, { color: theme.subtext, textAlign: 'center' }]}>{description}</Text>
        ) : null}
      </View>
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} variant="secondary" size="sm" /> : null}
    </View>
  );
}
