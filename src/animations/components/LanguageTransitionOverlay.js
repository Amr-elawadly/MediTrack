import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle } from 'react-native-svg';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { BRAND_COLORS } from '../../constants/colors';

const RING_SIZE = 104;
const RING_STROKE = 2.8;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

/**
 * Minimal, theme-aware branded loading overlay shown briefly while switching
 * English <-> Arabic so RTL/LTR layout changes occur cleanly behind the logo.
 */
export function LanguageTransitionOverlay({ visible, opacitySv, colors, isDark }) {
  const spinDeg = useSharedValue(0);

  useEffect(() => {
    if (visible) {
      spinDeg.set(0);
      spinDeg.set(
        withRepeat(
          withTiming(360, { duration: 900, easing: Easing.linear }),
          -1,
          false
        )
      );
    } else {
      cancelAnimation(spinDeg);
      spinDeg.set(0);
    }
    return () => {
      cancelAnimation(spinDeg);
    };
  }, [visible, spinDeg]);

  const overlayStyle = useAnimatedStyle(() => ({
    opacity: opacitySv.value,
  }));

  const emblemScaleStyle = useAnimatedStyle(() => ({
    transform: [{ scale: 0.94 + 0.06 * opacitySv.value }],
  }));

  const spinnerStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${spinDeg.value}deg` }],
  }));

  if (!visible) {
    return null;
  }

  const accentColor = isDark ? BRAND_COLORS.tealLight : BRAND_COLORS.teal;
  const wordmarkPrimary = isDark ? '#FFFFFF' : BRAND_COLORS.navy;

  return (
    <Animated.View
      pointerEvents="auto"
      accessibilityViewIsModal
      style={[
        StyleSheet.absoluteFill,
        styles.container,
        { backgroundColor: colors.background },
        overlayStyle,
      ]}
    >
      <Animated.View style={[styles.centerWrap, emblemScaleStyle]}>
        <View style={styles.ringWrap}>
          {/* Static subtle circular track */}
          <Svg width={RING_SIZE} height={RING_SIZE} style={StyleSheet.absoluteFill}>
            <Circle
              cx={RING_SIZE / 2}
              cy={RING_SIZE / 2}
              r={RING_RADIUS}
              stroke={colors.border}
              strokeWidth={RING_STROKE}
              strokeOpacity={0.65}
              fill="none"
            />
          </Svg>

          {/* Smooth UI-thread rotating arc */}
          <Animated.View style={[StyleSheet.absoluteFill, spinnerStyle]}>
            <Svg width={RING_SIZE} height={RING_SIZE}>
              <Circle
                cx={RING_SIZE / 2}
                cy={RING_SIZE / 2}
                r={RING_RADIUS}
                stroke={accentColor}
                strokeWidth={RING_STROKE}
                strokeDasharray={`${RING_CIRCUMFERENCE * 0.28} ${RING_CIRCUMFERENCE * 0.72}`}
                strokeLinecap="round"
                fill="none"
              />
            </Svg>
          </Animated.View>

          {/* Existing MediTrack logo emblem centered inside the ring */}
          <View style={styles.emblemCircle}>
            <MaterialCommunityIcons name="pill" size={32} color={BRAND_COLORS.teal} />
            <View style={styles.clockMiniBadge}>
              <Ionicons name="time" size={14} color={BRAND_COLORS.navy} />
            </View>
          </View>
        </View>

        <Text style={styles.wordmark}>
          <Text style={{ color: wordmarkPrimary }}>Medi</Text>
          <Text style={{ color: accentColor }}>Track</Text>
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    zIndex: 30,
    elevation: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringWrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emblemCircle: {
    width: 68,
    height: 68,
    borderRadius: 22,
    backgroundColor: BRAND_COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
    shadowColor: BRAND_COLORS.navy,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  clockMiniBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    width: 21,
    height: 21,
    borderRadius: 10.5,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmark: {
    marginTop: 18,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.35,
  },
});
