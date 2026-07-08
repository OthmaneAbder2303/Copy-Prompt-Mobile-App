import React from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../context/ThemeContext';
import { Button } from './Button';

interface AppModalProps {
  visible: boolean;
  title?: string;
  onClose: () => void;
  children: React.ReactNode;
  position?: 'center' | 'bottom';
}

export default function AppModal({ visible, title, onClose, children, position = 'bottom' }: AppModalProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <Modal animationType={position === 'bottom' ? 'slide' : 'fade'} transparent visible={visible} onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
        style={{
          flex: 1,
          backgroundColor: theme.overlay,
          justifyContent: position === 'bottom' ? 'flex-end' : 'center',
          padding: position === 'center' ? theme.spacing.xl : 0,
        }}
      >
        <Pressable
          style={[
            {
              backgroundColor: theme.surfaceElevated,
              borderColor: theme.border,
              borderWidth: 1,
              padding: theme.spacing.xl,
              gap: theme.spacing.lg,
            },
            position === 'bottom'
              ? {
                  borderTopLeftRadius: theme.radius.xl,
                  borderTopRightRadius: theme.radius.xl,
                  paddingBottom: insets.bottom + theme.spacing.xl,
                }
              : { borderRadius: theme.radius.xl },
            theme.elevation.high,
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing.md }}>
            {title ? <Text style={[theme.typography.title, { color: theme.text, flex: 1 }]}>{title}</Text> : <View style={{ flex: 1 }} />}
            <Button label="Close" variant="ghost" size="sm" iconLeft="close" onPress={onClose} />
          </View>
          {children}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
