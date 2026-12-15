import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { DURATION, SPRING, useMotion } from '../../animations';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useTranslation } from '../../hooks/useTranslation';

/**
 * Colored semantic pill for dose and medicine states:
 * 'taken' | 'pending' | 'missed' | 'active' | 'warning'
 */
export function StatusBadge({ status = 'pending', label, showDot = true, style }) {
  const { colors, typography, radius } = useAppTheme();
  const { rowStyle, t } = useTranslation();
  const { reduceMotion } = useMotion();
  const prevStatusRef = useRef(status);
  const scale = useSharedValue(1);

  useEffect(() => {
    if (prevStatusRef.current !== status) {
      prevStatusRef.current = status;
      if (!reduceMotion) {
        scale.set(
          withSequence(
            withTiming(1.08, { duration: DURATION.instant }),
            withSpring(1, SPRING.snappy)
          )
        );
      }
    }
  }, [status, reduceMotion, scale]);

  const badgeAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const statusConfig = {
    taken: {
      fg: colors.statusTaken,
      bg: colors.statusTakenBg,
      text: t('status.taken'),
    },
    active: {
      fg: colors.statusTaken,
      bg: colors.statusTakenBg,
      text: t('status.active'),
    },
    pending: {
      fg: colors.statusPending,
      bg: colors.statusPendingBg,
      text: t('status.pending'),
    },
    missed: {
      fg: colors.statusMissed,
      bg: colors.statusMissedBg,
      text: t('status.missed'),
    },
    warning: {
      fg: colors.statusWarning,
      bg: colors.statusWarningBg,
      text: t('status.warning'),
    },
  };

  const cfg = statusConfig[status] || statusConfig.pending;

  return (
    <Animated.View
      style={[
        styles.badge,
        rowStyle,
        {
          backgroundColor: cfg.bg,
          borderRadius: radius.pill,
        },
        style,
        badgeAnimatedStyle,
      ]}
    >
      {showDot ? <View style={[styles.dot, { backgroundColor: cfg.fg }]} /> : null}
      <Text style={[typography.caption, { color: cfg.fg, fontWeight: '700' }]}>
        {label || cfg.text}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 6,
    alignSelf: 'flex-start',
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 99,
  },
});
