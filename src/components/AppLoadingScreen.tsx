import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../context/ThemeContext';
import Logo from './brand/Logo';

export default function AppLoadingScreen() {
  const { theme } = useTheme();
  const breath = useRef(new Animated.Value(0)).current;
  const fade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fade, {
      toValue: 1,
      duration: theme.motion.base,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breath, {
          toValue: 1,
          duration: theme.motion.breathing,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(breath, {
          toValue: 0,
          duration: theme.motion.breathing,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [breath, fade, theme.motion.base, theme.motion.breathing]);

  const scale = breath.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1.08] });
  const haloOpacity = breath.interpolate({ inputRange: [0, 1], outputRange: [0.18, 0.42] });

  return (
    <LinearGradient colors={theme.gradients.background} style={{ flex: 1 }}>
      <Animated.View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          padding: theme.spacing.xxl,
          opacity: fade,
        }}
      >
        <View style={{ width: 160, height: 160, alignItems: 'center', justifyContent: 'center' }}>
          <Animated.View
            style={{
              position: 'absolute',
              width: 150,
              height: 150,
              borderRadius: 75,
              backgroundColor: theme.primary,
              opacity: haloOpacity,
              transform: [{ scale }],
            }}
          />
          <Animated.View style={{ transform: [{ scale }] }}>
            <Logo size={92} />
          </Animated.View>
        </View>
        <Logo variant="wordmark" size={54} style={{ marginTop: theme.spacing.xl }} />
        <Text style={[theme.typography.body, { color: theme.subtext, marginTop: theme.spacing.xs, textAlign: 'center' }]}>
          Preparing your prompt space
        </Text>
      </Animated.View>
    </LinearGradient>
  );
}
