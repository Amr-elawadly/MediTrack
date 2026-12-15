import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import {
  AnimatedPressable,
  DURATION,
  PRESS_SCALE,
  ScreenTransitionView,
  softFadeIn,
  useMotion,
} from '../animations';
import { AppHeader } from '../components/common/AppHeader';
import { AppCard } from '../components/common/AppCard';
import { StatusBadge } from '../components/common/StatusBadge';
import { EmptyState } from '../components/common/EmptyState';
import { DaySelectorStrip } from '../components/schedule/DaySelectorStrip';
import { DoseTimelineCard } from '../components/schedule/DoseTimelineCard';
import { useAppTheme } from '../hooks/useAppTheme';
import { useMedicines } from '../hooks/useMedicines';
import { useNow } from '../hooks/useNow';
import { useTranslation } from '../hooks/useTranslation';
import { formatDisplayDate, getDayStripDates, toDateKey } from '../utils/dateUtils';
import { getDailyProgressStats, getDosesForDate } from '../utils/doseReconciler';

/**
 * Daily Schedule Screen: horizontal date strip and chronological dose timeline
 * with Taken (green), Pending (blue), and Missed (red) states.
 */
export function ScheduleScreen({ navigation }) {
  const { colors, typography, spacing } = useAppTheme();
  const { language, rowStyle, textStyle, t } = useTranslation();
  const { medicines, doseRecords, markDoseTaken, openReminderModal } = useMedicines();
  const { reduceMotion } = useMotion();

  const now = useNow();
  const todayKey = toDateKey(now);
  const [selectedDateKey, setSelectedDateKey] = useState(todayKey);

  const dayStrip = useMemo(
    () => getDayStripDates(selectedDateKey, language),
    [selectedDateKey, language]
  );

  const dayDoses = getDosesForDate(medicines, doseRecords, selectedDateKey, now);
  const stats = getDailyProgressStats(dayDoses, now);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader
        title={t('schedule.title')}
        showMenu
        rightActions={[
          {
            icon: 'today-outline',
            accessibilityLabel: t('common.today'),
            onPress: () => setSelectedDateKey(todayKey),
          },
        ]}
      />

      <ScreenTransitionView>
        <View style={{ paddingTop: spacing.xs }}>
        <DaySelectorStrip
          days={dayStrip}
          selectedDateKey={selectedDateKey}
          onSelectDate={setSelectedDateKey}
        />
      </View>

      <ScrollView
        contentContainerStyle={{
          padding: spacing.base,
          gap: spacing.md,
          paddingBottom: spacing.xxl,
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Selected Date & Summary Strip */}
        <AppCard>
          <View style={[styles.summaryTop, rowStyle]}>
            <Text style={[typography.subtitle, textStyle, { color: colors.textPrimary, flex: 1 }]}>
              {formatDisplayDate(selectedDateKey, language)}
            </Text>
            {selectedDateKey !== todayKey ? (
              <AnimatedPressable
                onPress={() => setSelectedDateKey(todayKey)}
                scaleTo={PRESS_SCALE.chip}
                activeOpacity={0.8}
              >
                <Text style={[typography.caption, { color: colors.secondary, fontWeight: '700' }]}>
                  {t('common.today')}
                </Text>
              </AnimatedPressable>
            ) : null}
          </View>

          <View style={[styles.legendRow, rowStyle, { marginTop: spacing.sm }]}>
            <StatusBadge status="taken" label={`${t('status.taken')} (${stats.taken})`} />
            <StatusBadge status="pending" label={`${t('status.pending')} (${stats.pending})`} />
            <StatusBadge status="missed" label={`${t('status.missed')} (${stats.missed})`} />
          </View>
        </AppCard>

        <Animated.View
          key={selectedDateKey}
          entering={reduceMotion ? undefined : softFadeIn(0, DURATION.fast)}
          style={{ gap: spacing.md }}
        >
          {dayDoses.length === 0 ? (
            <EmptyState
              icon="calendar-outline"
              title={t('schedule.emptyTitle')}
              subtitle={t('schedule.emptySubtitle')}
              actionTitle={t('common.addMedicine')}
              actionIcon="add-circle-outline"
              onActionPress={() => navigation.navigate('AddMedicine')}
            />
          ) : (
            dayDoses.map((dose, idx) => (
              <DoseTimelineCard
                key={dose.id}
                dose={dose}
                index={idx}
                onPress={dose.canInteract ? () => openReminderModal(dose) : undefined}
                onMarkTaken={dose.canInteract ? () => markDoseTaken(dose) : undefined}
              />
            ))
          )}
        </Animated.View>
        </ScrollView>
      </ScreenTransitionView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  summaryTop: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  legendRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
});
