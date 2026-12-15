import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';
import { DURATION, popIn, smoothLayout, softFadeOut, useMotion } from '../../animations';
import { AppCard } from '../common/AppCard';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useTranslation } from '../../hooks/useTranslation';
import { formatTime12h } from '../../utils/dateUtils';

/**
 * Displays the auto-calculated equal-interval dose schedule and medical notice
 * inside Add / Edit Medicine Screen so users can review & confirm before saving.
 */
export function SchedulePreviewCard({ schedule }) {
  const { colors, typography, spacing, radius } = useAppTheme();
  const { language, rowStyle, textStyle, t } = useTranslation();
  const { reduceMotion } = useMotion();

  if (!schedule) return null;

  const intervalText =
    schedule.intervalRemainderMinutes > 0
      ? t('addMedicine.intervalHoursMinutes', {
          hours: schedule.intervalHours,
          minutes: schedule.intervalRemainderMinutes,
        })
      : t('addMedicine.intervalHours', { hours: schedule.intervalHours });

  return (
    <AppCard layout={reduceMotion ? undefined : smoothLayout()}>
      <View style={[styles.headerRow, rowStyle]}>
        <Ionicons name="time" size={20} color={colors.secondary} />
        <Text style={[typography.subtitle, textStyle, { color: colors.textPrimary, flex: 1 }]}>
          {t('addMedicine.generatedScheduleTitle')}
        </Text>
      </View>

      <Text style={[typography.caption, textStyle, { color: colors.secondary, marginTop: 4, fontWeight: '600' }]}>
        {intervalText}
      </Text>

      <Text style={[typography.bodySmall, textStyle, { color: colors.textSecondary, marginTop: 6 }]}>
        {t('addMedicine.reviewPrompt')}
      </Text>

      <Animated.View
        layout={reduceMotion ? undefined : smoothLayout(DURATION.fast)}
        style={[styles.chipsRow, rowStyle, { marginTop: spacing.md }]}
      >
        {schedule.slots.map((slot) => (
          <Animated.View
            key={`slot-${slot.index}-${slot.time24}`}
            entering={reduceMotion ? undefined : popIn(slot.index * 35, DURATION.fast)}
            exiting={reduceMotion ? undefined : softFadeOut(120)}
            layout={reduceMotion ? undefined : smoothLayout(DURATION.fast)}
            style={[
              styles.slotChip,
              rowStyle,
              {
                backgroundColor: colors.secondarySoft,
                borderColor: colors.secondary,
                borderRadius: radius.md,
              },
            ]}
          >
            <Ionicons name="alarm-outline" size={15} color={colors.primary} />
            <Text style={[typography.bodySmall, { color: colors.textPrimary, fontWeight: '700' }]}>
              {formatTime12h(slot.time24, language)}
            </Text>
            {slot.wrapsNextDay ? (
              <Text style={[typography.caption, { color: colors.secondary, fontWeight: '700' }]}>
                {`(${t('addMedicine.nextDayBadge')})`}
              </Text>
            ) : null}
          </Animated.View>
        ))}
      </Animated.View>

      {/* Non-medical Scheduling Convenience Notice */}
      <View
        style={[
          styles.disclaimerBox,
          rowStyle,
          {
            backgroundColor: colors.statusWarningBg,
            borderRadius: radius.md,
            marginTop: spacing.base,
            padding: spacing.md,
          },
        ]}
      >
        <Ionicons name="alert-circle-outline" size={19} color={colors.statusWarning} />
        <Text style={[typography.caption, textStyle, { color: colors.textPrimary, flex: 1, lineHeight: 18 }]}>
          {t('addMedicine.scheduleDisclaimer')}
        </Text>
      </View>
    </AppCard>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    alignItems: 'center',
    gap: 8,
  },
  chipsRow: {
    flexWrap: 'wrap',
    gap: 8,
  },
  slotChip: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
  },
  disclaimerBox: {
    alignItems: 'flex-start',
    gap: 8,
  },
});
