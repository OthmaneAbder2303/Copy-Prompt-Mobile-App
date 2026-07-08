import React, { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import { useTheme } from '../../context/ThemeContext';

interface SkeletonLoaderProps {
  rows?: number;
  height?: number;
}

export default function SkeletonLoader({ rows = 4, height = 118 }: SkeletonLoaderProps) {
  const { theme } = useTheme();
  const shimmer = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, {
          toValue: 1,
          duration: theme.motion.breathing,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(shimmer, {
          toValue: 0,
          duration: theme.motion.breathing,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [shimmer, theme.motion.breathing]);

  const opacity = shimmer.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] });

  return (
    <View style={{ gap: theme.spacing.md }}>
      {Array.from({ length: rows }).map((_, index) => (
        <Animated.View
          key={index}
          style={{
            height,
            borderRadius: theme.radius.lg,
            borderCurve: 'continuous',
            borderWidth: 1,
            borderColor: theme.border,
            backgroundColor: theme.primarySofter,
            opacity,
            overflow: 'hidden',
            padding: theme.spacing.lg,
            gap: theme.spacing.md,
          }}
        >
          <View style={{ width: '44%', height: 14, borderRadius: theme.radius.pill, backgroundColor: theme.primarySoft }} />
          <View style={{ width: '88%', height: 10, borderRadius: theme.radius.pill, backgroundColor: theme.primarySoft }} />
          <View style={{ width: '68%', height: 10, borderRadius: theme.radius.pill, backgroundColor: theme.primarySoft }} />
        </Animated.View>
      ))}
    </View>
  );
}
