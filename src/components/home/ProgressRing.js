import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedProps,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { AnimatedCounterText, DURATION, EASING, useMotion } from '../../animations';
import { useAppTheme } from '../../hooks/useAppTheme';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Circular SVG Progress Ring displaying daily adherence percentage with UI-thread arc
 * and animated percentage counter.
 */
export function ProgressRing({ percentage = 0, size = 114, strokeWidth = 11, label }) {
  const { colors, typography } = useAppTheme();
  const { reduceMotion } = useMotion();
  const clamped = Math.max(0, Math.min(100, Number(percentage) || 0));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  const progressSv = useSharedValue(clamped);

  useEffect(() => {
    progressSv.set(
      reduceMotion
        ? clamped
        : withTiming(clamped, { duration: DURATION.progress, easing: EASING.inOut })
    );
  }, [clamped, reduceMotion, progressSv]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference - (progressSv.value / 100) * circumference,
  }));

  return (
    <View style={[styles.wrapper, { width: size, height: size }]}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.surfaceSecondary}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.secondary}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circumference} ${circumference}`}
          animatedProps={animatedProps}
          strokeLinecap="round"
          fill="none"
          rotation="-90"
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>

      <View style={styles.centerLabel}>
        <AnimatedCounterText
          value={clamped}
          suffix="%"
          duration={DURATION.progress}
          pulseOnIncrease
          style={[typography.h2, { color: colors.textPrimary, fontWeight: '800' }]}
        />
        {label ? (
          <Text numberOfLines={1} style={[typography.caption, { color: colors.textSecondary }]}>
            {label}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerLabel: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
