import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, ImageStyle, StyleProp, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../../context/ThemeContext';

const appIcon = require('../../../assets/cp-logo-app-icon.png');
const markDark = require('../../../assets/cp-logo-mark-dark.png');
const wordmarkDark = require('../../../assets/cp-logo-wordmark-dark.png');

type LogoVariant = 'icon' | 'mark' | 'wordmark';

interface LogoProps {
  variant?: LogoVariant;
  size?: number;
  animated?: boolean;
  style?: StyleProp<ViewStyle>;
  imageStyle?: StyleProp<ImageStyle>;
}

export default function Logo({ variant = 'icon', size = 72, animated = false, style, imageStyle }: LogoProps) {
  const { theme } = useTheme();
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animated) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: theme.motion.breathing,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: theme.motion.breathing,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [animated, pulse, theme.motion.breathing]);

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.96, 1.06] });
  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] });

  if (variant === 'wordmark') {
    return (
      <Animated.View style={[{ opacity: animated ? opacity : 1, transform: [{ scale: animated ? scale : 1 }] }, style]}>
        <Image
          source={wordmarkDark}
          resizeMode="contain"
          style={[{ width: size * 2.55, height: size, tintColor: theme.text }, imageStyle]}
        />
      </Animated.View>
    );
  }

  if (variant === 'mark') {
    return (
      <Animated.View style={[{ opacity: animated ? opacity : 1, transform: [{ scale: animated ? scale : 1 }] }, style]}>
        <Image
          source={markDark}
          resizeMode="contain"
          style={[{ width: size * 0.72, height: size, tintColor: theme.text }, imageStyle]}
        />
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[{ opacity: animated ? opacity : 1, transform: [{ scale: animated ? scale : 1 }] }, style]}>
      <LinearGradient
        colors={theme.gradients.primarySoft}
        style={[
          {
            width: size,
            height: size,
            borderRadius: size * 0.28,
            alignItems: 'center',
            justifyContent: 'center',
          },
          theme.elevation.medium,
        ]}
      >
        <View
          style={{
            width: size * 0.82,
            height: size * 0.82,
            borderRadius: size * 0.22,
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
          }}
        >
          <Image source={appIcon} resizeMode="contain" style={[{ width: size * 0.82, height: size * 0.82 }, imageStyle]} />
        </View>
      </LinearGradient>
    </Animated.View>
  );
}
