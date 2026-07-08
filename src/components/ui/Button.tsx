import React from 'react';
import {
  ActivityIndicator,
  GestureResponderEvent,
  StyleProp,
  Text,
  TextStyle,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../context/ThemeContext';
import { ActionIcon, actionIcons } from '../icons/IconSet';

type ButtonVariant = 'primary' | 'secondary' | 'destructive' | 'danger' | 'success' | 'ghost';
type ButtonSize = 'sm' | 'md' | 'lg' | 'small' | 'medium' | 'large';

interface ButtonProps {
  label: string;
  onPress: (event: GestureResponderEvent) => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  iconLeft?: keyof typeof Ionicons.glyphMap;
  iconRight?: keyof typeof Ionicons.glyphMap;
  actionLeft?: ActionIcon;
  actionRight?: ActionIcon;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

const normalizeSize = (size: ButtonSize) => {
  if (size === 'small') return 'sm';
  if (size === 'large') return 'lg';
  return size === 'medium' ? 'md' : size;
};

export const Button: React.FC<ButtonProps> = ({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  fullWidth = false,
  iconLeft,
  iconRight,
  actionLeft,
  actionRight,
  style,
  textStyle,
}) => {
  const { theme } = useTheme();
  const normalizedSize = normalizeSize(size);
  const isDisabled = disabled || loading;
  const destructive = variant === 'destructive' || variant === 'danger';

  const sizeStyle = {
    sm: { minHeight: 36, paddingHorizontal: theme.spacing.md, fontSize: 13, icon: 16 },
    md: { minHeight: 44, paddingHorizontal: theme.spacing.lg, fontSize: 14, icon: 18 },
    lg: { minHeight: 52, paddingHorizontal: theme.spacing.xl, fontSize: 16, icon: 20 },
  }[normalizedSize];

  const backgroundColor =
    variant === 'primary'
      ? 'transparent'
      : destructive
        ? theme.status.danger
        : variant === 'success'
          ? theme.status.success
          : variant === 'secondary'
            ? theme.primarySoft
            : 'transparent';

  const foregroundColor =
    variant === 'primary' || destructive || variant === 'success'
      ? theme.onPrimary
      : variant === 'secondary'
        ? theme.primary
      : theme.text;
  const resolvedIconLeft = actionLeft ? actionIcons[actionLeft] : iconLeft;
  const resolvedIconRight = actionRight ? actionIcons[actionRight] : iconRight;

  return (
    <TouchableOpacity
      style={[
        {
          minHeight: sizeStyle.minHeight,
          paddingHorizontal: sizeStyle.paddingHorizontal,
          borderRadius: theme.radius.pill,
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'row',
          gap: theme.spacing.sm,
          backgroundColor,
          borderWidth: variant === 'ghost' ? 1 : 0,
          borderColor: variant === 'ghost' ? theme.border : 'transparent',
          opacity: isDisabled ? 0.55 : 1,
          width: fullWidth ? '100%' : undefined,
          overflow: 'hidden',
        },
        variant === 'primary' ? theme.elevation.low : null,
        style,
      ]}
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.78}
    >
      {variant === 'primary' ? (
        <LinearGradient
          colors={theme.gradients.primarySoft}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
        />
      ) : null}
      {loading ? (
        <ActivityIndicator color={foregroundColor} size="small" />
      ) : (
        <>
          {resolvedIconLeft ? <Ionicons name={resolvedIconLeft} size={sizeStyle.icon} color={foregroundColor} /> : null}
          <Text
            style={[
              {
                color: foregroundColor,
                fontSize: sizeStyle.fontSize,
                fontWeight: '700',
                lineHeight: sizeStyle.fontSize + 5,
              },
              textStyle,
            ]}
          >
            {label}
          </Text>
          {resolvedIconRight ? <Ionicons name={resolvedIconRight} size={sizeStyle.icon} color={foregroundColor} /> : null}
        </>
      )}
    </TouchableOpacity>
  );
};

interface CardProps {
  children: React.ReactNode;
  padding?: number;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

export const Card: React.FC<CardProps> = ({ children, padding, onPress, style, contentStyle }) => {
  const { theme } = useTheme();
  const content = (
    <View style={[{ padding: padding ?? theme.spacing.lg }, contentStyle]}>
      {children}
    </View>
  );

  const cardStyle = [
    {
      backgroundColor: theme.card,
      borderRadius: theme.radius.lg,
      borderCurve: 'continuous' as const,
      borderWidth: 1,
      borderColor: theme.border,
      overflow: 'hidden' as const,
    },
    theme.elevation.low,
    style,
  ];

  if (onPress) {
    return (
      <TouchableOpacity style={cardStyle} onPress={onPress} activeOpacity={0.86}>
        {content}
      </TouchableOpacity>
    );
  }

  return <View style={cardStyle}>{content}</View>;
};

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  action?: () => void;
  actionLabel?: string;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({ title, subtitle, action, actionLabel }) => {
  const { theme } = useTheme();

  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: theme.spacing.md }}>
      <View style={{ flex: 1 }}>
        <Text style={[theme.typography.subtitle, { color: theme.text }]}>{title}</Text>
        {subtitle ? <Text style={[theme.typography.caption, { color: theme.subtext, marginTop: 2 }]}>{subtitle}</Text> : null}
      </View>
      {action && actionLabel ? (
        <TouchableOpacity onPress={action} activeOpacity={0.75}>
          <Text style={[theme.typography.caption, { color: theme.primary, fontWeight: '700' }]}>{actionLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
};

export const LoadingSpinner: React.FC<{ size?: 'small' | 'large' }> = ({ size = 'large' }) => {
  const { theme } = useTheme();
  return (
    <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: theme.spacing.xl }}>
      <ActivityIndicator size={size} color={theme.primary} />
    </View>
  );
};

export const ErrorAlert: React.FC<{ message: string; onDismiss?: () => void }> = ({ message, onDismiss }) => {
  const { theme } = useTheme();
  return (
    <View
      style={{
        backgroundColor: `${theme.status.danger}18`,
        borderColor: `${theme.status.danger}30`,
        borderWidth: 1,
        borderRadius: theme.radius.md,
        padding: theme.spacing.md,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: theme.spacing.sm,
      }}
    >
      <Text style={[theme.typography.body, { color: theme.status.danger, flex: 1 }]}>{message}</Text>
      {onDismiss ? (
        <TouchableOpacity onPress={onDismiss} activeOpacity={0.7}>
          <Ionicons name="close" size={18} color={theme.status.danger} />
        </TouchableOpacity>
      ) : null}
    </View>
  );
};
