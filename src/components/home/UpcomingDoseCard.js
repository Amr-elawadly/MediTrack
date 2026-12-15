import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DURATION, fadeSlideIn, smoothLayout, useMotion } from '../../animations';
import { AppCard } from '../common/AppCard';
import { MedicineAvatar } from '../common/MedicineAvatar';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useTranslation } from '../../hooks/useTranslation';
import { formatDisplayDate, formatTime12h, formatTimeFromISO, toDateKey } from '../../utils/dateUtils';

/**
 * Displays the next upcoming pending medication reminder on the Home Screen.
 */
export function UpcomingDoseCard({ dose, onPress }) {
  const { colors, typography, radius } = useAppTheme();
  const { language, rowStyle, textStyle, chevronForward, t } = useTranslation();
  const { reduceMotion } = useMotion();

  if (!dose) return null;

  const displayTime = dose.snoozedUntil
    ? formatTimeFromISO(dose.snoozedUntil, language)
    : formatTime12h(dose.time24, language);
  const canInteract = dose.canInteract === true;
  const isFutureDate = Boolean(dose.dateKey && dose.dateKey > toDateKey(new Date()));
  const dateTimeLine = isFutureDate
    ? `${dose.dosage} • ${formatDisplayDate(dose.dateKey, language, { includeWeekday: true })} • ${displayTime}`
    : `${dose.dosage} • ${displayTime}`;

  return (
    <AppCard
      onPress={canInteract ? onPress : undefined}
      entering={reduceMotion ? undefined : fadeSlideIn(0)}
      layout={reduceMotion ? undefined : smoothLayout(DURATION.fast)}
    >
      <View style={[styles.row, rowStyle]}>
        <View style={[styles.leftGroup, rowStyle]}>
          <MedicineAvatar
            imageUri={dose.medicineImageUri}
            size={48}
            borderRadius={radius.md}
            iconSize={24}
          />

          <View style={styles.infoWrap}>
            <Text numberOfLines={1} style={[typography.h3, textStyle, { color: colors.textPrimary }]}>
              {dose.medicineName}
            </Text>
            <Text style={[typography.bodySmall, textStyle, { color: colors.textSecondary, marginTop: 2 }]}>
              {dateTimeLine}
            </Text>
            <Text style={[typography.caption, textStyle, { color: colors.secondary, marginTop: 3 }]}>
              {dose.snoozedUntil
                ? t('schedule.snoozedUntilTime', { time: displayTime })
                : t(`instructions.${dose.instructions}`)}
            </Text>
          </View>
        </View>

        {canInteract ? (
          <Ionicons name={chevronForward} size={20} color={colors.textMuted} />
        ) : (
          <View
            style={[
              styles.lockBadge,
              { backgroundColor: colors.surfaceSecondary, borderRadius: radius.sm },
            ]}
          >
            <Ionicons name="lock-closed-outline" size={16} color={colors.textMuted} />
          </View>
        )}
      </View>
    </AppCard>
  );
}

const styles = StyleSheet.create({
  row: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  leftGroup: {
    flex: 1,
    alignItems: 'center',
    gap: 12,
  },
  infoWrap: {
    flex: 1,
  },
  lockBadge: {
    width: 30,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
