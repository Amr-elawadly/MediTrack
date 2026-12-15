import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import {
  AnimatedPressable,
  DURATION,
  PRESS_SCALE,
  cardExitAnimation,
  fadeSlideIn,
  smoothLayout,
  softFadeIn,
  useMotion,
} from '../../animations';
import { AppCard } from '../common/AppCard';
import { MedicineAvatar } from '../common/MedicineAvatar';
import { StatusBadge } from '../common/StatusBadge';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useTranslation } from '../../hooks/useTranslation';
import { formatDisplayDate, formatTime12h, toDateKey } from '../../utils/dateUtils';

/**
 * Reusable Medication Summary Card for My Medicines Screen.
 * Supports staggered entrance, press feedback, smooth detail expansion,
 * deletion exit animation, and layout reordering.
 */
export const MedicineCard = React.memo(function MedicineCard({
  medicine,
  index = 0,
  onPress,
  onEdit,
  onDelete,
}) {
  const { colors, typography, spacing, radius } = useAppTheme();
  const { language, isRTL, rowStyle, textStyle, chevronForward, t } = useTranslation();
  const { reduceMotion } = useMotion();
  const [expanded, setExpanded] = useState(false);

  const todayKey = toDateKey(new Date());
  const isCompleted = Boolean(medicine.endDate && medicine.endDate < todayKey);
  const frequencyText =
    medicine.dosesPerDay === 1
      ? t('medicines.onceDaily')
      : t('medicines.timesDaily', { count: medicine.dosesPerDay });

  return (
    <AppCard
      onPress={onPress}
      entering={!reduceMotion && index < 10 ? fadeSlideIn(index) : undefined}
      exiting={reduceMotion ? undefined : cardExitAnimation()}
      layout={reduceMotion ? undefined : smoothLayout()}
    >
      <View style={[styles.topRow, rowStyle]}>
        <View style={[styles.titleGroup, rowStyle]}>
          <MedicineAvatar
            imageUri={medicine.imageUri}
            size={44}
            borderRadius={radius.md}
            iconSize={22}
          />

          <View style={styles.textBlock}>
            <Text numberOfLines={1} style={[typography.h3, textStyle, { color: colors.textPrimary }]}>
              {medicine.name}
            </Text>
            <Text style={[typography.bodySmall, textStyle, { color: colors.textSecondary, marginTop: 2 }]}>
              {`${medicine.dosage} • ${frequencyText}`}
            </Text>
          </View>
        </View>

        <StatusBadge
          status={isCompleted ? 'pending' : 'active'}
          label={isCompleted ? t('status.completed') : t('status.active')}
        />
      </View>

      {/* Scheduled Times Chips */}
      <View style={[styles.timesWrap, rowStyle, { marginTop: spacing.md }]}>
        {(medicine.times || []).map((time24, idx) => (
          <View
            key={`${medicine.id}-${time24}-${idx}`}
            style={[
              styles.timeChip,
              rowStyle,
              {
                backgroundColor: colors.surfaceSecondary,
                borderRadius: radius.sm,
              },
            ]}
          >
            <Ionicons name="time-outline" size={13} color={colors.primary} />
            <Text style={[typography.caption, { color: colors.textPrimary, fontWeight: '600' }]}>
              {formatTime12h(time24, language)}
            </Text>
          </View>
        ))}
      </View>

      {expanded ? (
        <Animated.View
          entering={reduceMotion ? undefined : softFadeIn(0, DURATION.fast)}
          style={[
            styles.expandedBox,
            rowStyle,
            {
              backgroundColor: colors.surfaceSecondary,
              borderRadius: radius.md,
              marginTop: spacing.sm,
            },
          ]}
        >
          <Ionicons name="calendar-outline" size={15} color={colors.secondary} />
          <Text style={[typography.caption, textStyle, { color: colors.textSecondary, flex: 1 }]}>
            {`${t('medicineDetails.treatmentPeriod')}: ${formatDisplayDate(medicine.startDate, language, { includeWeekday: false })} ${isRTL ? '←' : '→'} ${formatDisplayDate(medicine.endDate, language, { includeWeekday: false })}`}
          </Text>
        </Animated.View>
      ) : null}

      {/* Bottom Footer: Instructions & Quick Actions */}
      <View
        style={[
          styles.footerRow,
          rowStyle,
          { borderTopColor: colors.border, marginTop: spacing.md, paddingTop: spacing.sm },
        ]}
      >
        <Text
          numberOfLines={1}
          style={[typography.caption, textStyle, { color: colors.textMuted, flex: 1 }]}
        >
          {t(`instructions.${medicine.instructions || 'none'}`)}
        </Text>

        <View style={[styles.actionsGroup, rowStyle]}>
          <AnimatedPressable
            onPress={() => setExpanded((prev) => !prev)}
            scaleTo={PRESS_SCALE.icon}
            activeOpacity={0.8}
            style={[styles.actionIconBtn, { backgroundColor: colors.surfaceSecondary }]}
            accessibilityLabel={t('medicineDetails.treatmentPeriod')}
          >
            <Ionicons
              name={expanded ? 'chevron-up' : 'information-circle-outline'}
              size={17}
              color={colors.secondary}
            />
          </AnimatedPressable>
          {onEdit ? (
            <AnimatedPressable
              onPress={onEdit}
              scaleTo={PRESS_SCALE.icon}
              activeOpacity={0.8}
              style={[styles.actionIconBtn, { backgroundColor: colors.surfaceSecondary }]}
              accessibilityLabel={t('common.edit')}
            >
              <Ionicons name="create-outline" size={17} color={colors.primary} />
            </AnimatedPressable>
          ) : null}
          {onDelete ? (
            <AnimatedPressable
              onPress={onDelete}
              scaleTo={PRESS_SCALE.icon}
              activeOpacity={0.8}
              style={[styles.actionIconBtn, { backgroundColor: colors.statusMissedBg }]}
              accessibilityLabel={t('common.delete')}
            >
              <Ionicons name="trash-outline" size={17} color={colors.statusMissed} />
            </AnimatedPressable>
          ) : null}
          <Ionicons name={chevronForward} size={18} color={colors.textMuted} />
        </View>
      </View>
    </AppCard>
  );
});

const styles = StyleSheet.create({
  topRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  titleGroup: {
    flex: 1,
    alignItems: 'center',
    gap: 12,
  },
  textBlock: {
    flex: 1,
  },
  timesWrap: {
    flexWrap: 'wrap',
    gap: 8,
  },
  timeChip: {
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  expandedBox: {
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  footerRow: {
    borderTopWidth: 1,
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  actionsGroup: {
    alignItems: 'center',
    gap: 8,
  },
  actionIconBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
