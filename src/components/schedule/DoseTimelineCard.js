import React, { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import {
  AnimatedPressable,
  DURATION,
  PRESS_SCALE,
  SPRING,
  fadeSlideIn,
  smoothLayout,
  useMotion,
} from '../../animations';
import { AppCard } from '../common/AppCard';
import { MedicineAvatar } from '../common/MedicineAvatar';
import { StatusBadge } from '../common/StatusBadge';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useTranslation } from '../../hooks/useTranslation';
import { formatTime12h, formatTimeFromISO } from '../../utils/dateUtils';

/**
 * Chronological dose row card on Daily Schedule Screen.
 * Supports visual states: Taken (green), Pending (blue), Missed (red),
 * staggered entrance, smooth layout transitions, and celebratory taken pulse.
 */
export const DoseTimelineCard = React.memo(function DoseTimelineCard({
  dose,
  index = 0,
  onPress,
  onMarkTaken,
}) {
  const { colors, typography, radius } = useAppTheme();
  const { language, rowStyle, textStyle, t } = useTranslation();
  const { reduceMotion } = useMotion();

  const prevStatusRef = useRef(dose.status);
  const pulseSv = useSharedValue(1);

  useEffect(() => {
    if (prevStatusRef.current === 'pending' && dose.status === 'taken') {
      if (!reduceMotion) {
        pulseSv.set(
          withSequence(
            withTiming(1.03, { duration: 120 }),
            withSpring(1, SPRING.snappy)
          )
        );
      }
    }
    prevStatusRef.current = dose.status;
  }, [dose.status, reduceMotion, pulseSv]);

  const pulseStyle = useAnimatedStyle(() => ({
    transform: [{ scale: pulseSv.value }],
  }));

  const stateMeta = {
    taken: { color: colors.statusTaken, bg: colors.statusTakenBg, icon: 'checkmark-circle' },
    pending: { color: colors.statusPending, bg: colors.statusPendingBg, icon: 'time' },
    missed: { color: colors.statusMissed, bg: colors.statusMissedBg, icon: 'alert-circle' },
  }[dose.status] || { color: colors.statusPending, bg: colors.statusPendingBg, icon: 'time' };

  const scheduledLabel = formatTime12h(dose.time24, language);
  const takenLabel = dose.takenAt ? formatTimeFromISO(dose.takenAt, language) : '';
  const snoozeLabel = dose.snoozedUntil ? formatTimeFromISO(dose.snoozedUntil, language) : '';
  const isLockedFuture = dose.status === 'pending' && dose.isTimeReached === false;
  const isInteractive = dose.status === 'pending' && Boolean(dose.isTimeReached);

  return (
    <AppCard
      onPress={isInteractive ? onPress : undefined}
      entering={!reduceMotion && index < 10 ? fadeSlideIn(index) : undefined}
      layout={reduceMotion ? undefined : smoothLayout(DURATION.fast)}
      style={{ padding: 0, overflow: 'hidden' }}
    >
      <Animated.View style={[styles.container, rowStyle, pulseStyle]}>
        {/* Colored Left/Right Status Strip */}
        <View style={[styles.statusBar, { backgroundColor: stateMeta.color }]} />

        <View style={[styles.body, rowStyle]}>
          <MedicineAvatar
            imageUri={dose.medicineImageUri}
            size={42}
            borderRadius={radius.md}
            iconSize={22}
            fallbackIconFamily="Ionicons"
            fallbackIcon={stateMeta.icon}
            fallbackBg={stateMeta.bg}
            fallbackColor={stateMeta.color}
            badgeIcon={stateMeta.icon}
            badgeColor={stateMeta.color}
            badgeBg={colors.surface}
          />

          <View style={styles.infoCol}>
            <View style={[styles.topLine, rowStyle]}>
              <Text numberOfLines={1} style={[typography.h3, textStyle, { color: colors.textPrimary, flex: 1 }]}>
                {dose.medicineName}
              </Text>
              <Text style={[typography.bodyMedium, { color: colors.primary, fontWeight: '700' }]}>
                {scheduledLabel}
              </Text>
            </View>

            <Text style={[typography.bodySmall, textStyle, { color: colors.textSecondary, marginTop: 2 }]}>
              {`${dose.dosage} • ${t(`instructions.${dose.instructions || 'none'}`)}`}
            </Text>

            <View style={[styles.bottomLine, rowStyle, { marginTop: 8 }]}>
              <StatusBadge status={dose.status} />

              {dose.status === 'taken' && takenLabel ? (
                <Text style={[typography.caption, { color: colors.statusTaken, fontWeight: '600' }]}>
                  {t('schedule.takenAtTime', { time: takenLabel })}
                </Text>
              ) : null}

              {dose.status === 'pending' && snoozeLabel ? (
                <Text style={[typography.caption, { color: colors.statusWarning, fontWeight: '600' }]}>
                  {t('schedule.snoozedUntilTime', { time: snoozeLabel })}
                </Text>
              ) : null}

              {isInteractive && onMarkTaken ? (
                <AnimatedPressable
                  onPress={onMarkTaken}
                  scaleTo={PRESS_SCALE.chip}
                  activeOpacity={0.85}
                  style={[
                    styles.takeChip,
                    rowStyle,
                    { backgroundColor: colors.primaryButton, borderRadius: radius.pill },
                  ]}
                >
                  <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                  <Text style={[typography.caption, { color: '#FFFFFF', fontWeight: '700' }]}>
                    {t('schedule.markAsTaken')}
                  </Text>
                </AnimatedPressable>
              ) : isLockedFuture ? (
                <View
                  style={[
                    styles.lockedChip,
                    rowStyle,
                    { backgroundColor: colors.surfaceSecondary, borderRadius: radius.pill },
                  ]}
                >
                  <Ionicons name="lock-closed-outline" size={13} color={colors.textMuted} />
                  <Text style={[typography.caption, { color: colors.textMuted, fontWeight: '600' }]}>
                    {t('schedule.availableAtTime', { time: scheduledLabel })}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>
      </Animated.View>
    </AppCard>
  );
});

const styles = StyleSheet.create({
  container: {
    alignItems: 'stretch',
  },
  statusBar: {
    width: 5,
  },
  body: {
    flex: 1,
    padding: 14,
    alignItems: 'center',
    gap: 12,
  },
  infoCol: {
    flex: 1,
  },
  topLine: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  bottomLine: {
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  takeChip: {
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  lockedChip: {
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
});
