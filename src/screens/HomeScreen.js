import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';
import {
  AnimatedCounterText,
  AnimatedPressable,
  PRESS_SCALE,
  ScreenTransitionView,
  popIn,
  screenSectionIn,
  useMotion,
} from '../animations';
import { AppHeader } from '../components/common/AppHeader';
import { AppButton } from '../components/common/AppButton';
import { AppCard } from '../components/common/AppCard';
import { StatusBadge } from '../components/common/StatusBadge';
import { EmptyState } from '../components/common/EmptyState';
import { ProgressRing } from '../components/home/ProgressRing';
import { UpcomingDoseCard } from '../components/home/UpcomingDoseCard';
import { useAppTheme } from '../hooks/useAppTheme';
import { useMedicines } from '../hooks/useMedicines';
import { useNow } from '../hooks/useNow';
import { useTranslation } from '../hooks/useTranslation';
import { formatDisplayDate, getGreetingKey, toDateKey } from '../utils/dateUtils';
import {
  getDailyProgressStats,
  getDosesForDate,
  getNextUpcomingDose,
} from '../utils/doseReconciler';

/**
 * Home Screen: displays welcome greeting, current date, daily progress ring,
 * scheduled/taken/missed counts, upcoming reminder card, and Add Medicine CTA.
 */
export function HomeScreen({ navigation }) {
  const { colors, typography, spacing, radius } = useAppTheme();
  const { language, isRTL, rowStyle, textStyle, alignStart, t } = useTranslation();
  const { medicines, doseRecords, openReminderModal } = useMedicines();
  const { reduceMotion } = useMotion();

  const now = useNow();
  const todayKey = toDateKey(now);
  const todayFormatted = formatDisplayDate(now, language);
  const greetingText = t(getGreetingKey(now));

  const todayDoses = getDosesForDate(medicines, doseRecords, todayKey, now);
  const stats = getDailyProgressStats(todayDoses, now);
  const upcomingDose = stats.nextDose || getNextUpcomingDose(medicines, doseRecords, now);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader
        title={t('appName')}
        showMenu
        rightActions={[
          {
            icon: 'notifications-outline',
            accessibilityLabel: t('tabs.schedule'),
            onPress: () => navigation.navigate('Schedule'),
          },
        ]}
      />

      <ScreenTransitionView>
        <ScrollView
          contentContainerStyle={{
            padding: spacing.base,
            gap: spacing.base,
            paddingBottom: spacing.xxl + 56,
          }}
          showsVerticalScrollIndicator={false}
        >
        {/* Welcome & Date Chip */}
        <Animated.View
          entering={reduceMotion ? undefined : screenSectionIn(0)}
          style={alignStart}
        >
          <Text style={[typography.h2, textStyle, { color: colors.textPrimary }]}>
            {greetingText}
          </Text>
          <Text style={[typography.bodySmall, textStyle, { color: colors.textSecondary, marginTop: 2 }]}>
            {t('home.greetingSub')}
          </Text>

          <View
            style={[
              styles.dateChip,
              rowStyle,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: radius.pill,
                marginTop: spacing.md,
              },
            ]}
          >
            <Ionicons name="calendar-outline" size={16} color={colors.secondary} />
            <Text style={[typography.caption, { color: colors.textPrimary, fontWeight: '600' }]}>
              {todayFormatted}
            </Text>
          </View>
        </Animated.View>

        {medicines.length === 0 ? (
          <EmptyState
            icon="medkit-outline"
            title={t('home.emptyTitle')}
            subtitle={t('home.emptySubtitle')}
            actionTitle={t('common.addMedicine')}
            actionIcon="add-circle-outline"
            onActionPress={() => navigation.navigate('AddMedicine')}
          />
        ) : (
          <>
            {/* Daily Progress Card */}
            <AppCard entering={reduceMotion ? undefined : screenSectionIn(1)}>
              <Text
                style={[
                  typography.subtitle,
                  textStyle,
                  { color: colors.textPrimary, marginBottom: spacing.md },
                ]}
              >
                {t('home.todaysProgress')}
              </Text>

              <View style={[styles.progressRow, rowStyle]}>
                <ProgressRing
                  percentage={stats.percentage}
                  label={t('home.completedLabel')}
                />

                <View style={styles.metricsCol}>
                  <MetricTile
                    icon="calendar-outline"
                    iconColor={colors.statusPending}
                    iconBg={colors.statusPendingBg}
                    value={stats.total}
                    label={t('home.scheduled')}
                    colors={colors}
                    typography={typography}
                    rowStyle={rowStyle}
                    textStyle={textStyle}
                  />
                  <MetricTile
                    icon="checkmark-circle-outline"
                    iconColor={colors.statusTaken}
                    iconBg={colors.statusTakenBg}
                    value={stats.taken}
                    label={t('home.takenCount')}
                    colors={colors}
                    typography={typography}
                    rowStyle={rowStyle}
                    textStyle={textStyle}
                  />
                  <MetricTile
                    icon="alert-circle-outline"
                    iconColor={colors.statusMissed}
                    iconBg={colors.statusMissedBg}
                    value={stats.missed}
                    label={t('home.missedCount')}
                    colors={colors}
                    typography={typography}
                    rowStyle={rowStyle}
                    textStyle={textStyle}
                  />
                </View>
              </View>
            </AppCard>

            {/* Upcoming Reminder Section */}
            <Animated.View
              entering={reduceMotion ? undefined : screenSectionIn(2)}
              style={{ gap: spacing.sm }}
            >
              <View style={[styles.sectionHeader, rowStyle]}>
                <Ionicons name="notifications" size={18} color={colors.primary} />
                <Text style={[typography.subtitle, textStyle, { color: colors.textPrimary, flex: 1 }]}>
                  {t('home.upcomingReminder')}
                </Text>
                {upcomingDose ? (
                  <Text style={[typography.caption, { color: colors.textMuted }]}>
                    {upcomingDose.canInteract === true
                      ? t('home.tapToConfirm')
                      : t('home.unlocksAtTime')}
                  </Text>
                ) : null}
              </View>

              {upcomingDose ? (
                <UpcomingDoseCard
                  dose={upcomingDose}
                  onPress={
                    upcomingDose.canInteract === true
                      ? () => openReminderModal(upcomingDose)
                      : undefined
                  }
                />
              ) : (
                <AppCard>
                  <View style={[styles.allDoneRow, rowStyle]}>
                    <View style={[styles.allDoneIcon, { backgroundColor: colors.statusTakenBg }]}>
                      <Ionicons
                        name={stats.total > 0 && stats.missed === 0 ? 'checkmark-done' : 'time-outline'}
                        size={24}
                        color={stats.total > 0 && stats.missed === 0 ? colors.statusTaken : colors.secondary}
                      />
                    </View>
                    <View style={styles.allDoneText}>
                      <Text style={[typography.subtitle, textStyle, { color: colors.textPrimary }]}>
                        {stats.total > 0 && stats.taken === stats.total
                          ? t('home.allDoneTitle')
                          : t('home.noPendingLeft')}
                      </Text>
                      <Text style={[typography.bodySmall, textStyle, { color: colors.textSecondary, marginTop: 2 }]}>
                        {stats.total > 0 && stats.taken === stats.total
                          ? t('home.allDoneSubtitle')
                          : t('schedule.emptySubtitle')}
                      </Text>
                    </View>
                  </View>
                </AppCard>
              )}
            </Animated.View>

            {/* Dose Status Indicator Legend */}
            <AppCard entering={reduceMotion ? undefined : screenSectionIn(3)}>
              <View style={[styles.legendRow, rowStyle]}>
                <StatusBadge status="taken" />
                <StatusBadge status="pending" />
                <StatusBadge status="missed" />
              </View>
            </AppCard>

            {/* Prominent Add Medicine CTA */}
            <AppButton
              title={t('common.addMedicine')}
              icon="add-circle-outline"
              onPress={() => navigation.navigate('AddMedicine')}
            />
          </>
        )}
      </ScrollView>

      {medicines.length > 0 ? (
        <Animated.View
          entering={reduceMotion ? undefined : popIn(180)}
          style={[
            styles.fabWrap,
            isRTL ? { left: spacing.base } : { right: spacing.base },
            { bottom: spacing.base },
          ]}
        >
          <AnimatedPressable
            onPress={() => navigation.navigate('AddMedicine')}
            scaleTo={PRESS_SCALE.chip}
            activeOpacity={0.9}
            accessibilityRole="button"
            accessibilityLabel={t('common.addMedicine')}
            style={[
              styles.fab,
              {
                backgroundColor: colors.secondary,
                shadowColor: colors.shadow,
              },
            ]}
          >
            <Ionicons name="add" size={26} color="#FFFFFF" />
          </AnimatedPressable>
        </Animated.View>
      ) : null}
      </ScreenTransitionView>
    </View>
  );
}

function MetricTile({ icon, iconColor, iconBg, value, label, colors, typography, rowStyle, textStyle }) {
  return (
    <View style={[styles.metricRow, rowStyle]}>
      <View style={[styles.metricIcon, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={17} color={iconColor} />
      </View>
      <View style={styles.metricTextWrap}>
        <AnimatedCounterText
          value={value}
          duration={480}
          pulseOnIncrease
          style={[typography.h3, textStyle, { color: colors.textPrimary }]}
        />
        <Text numberOfLines={1} style={[typography.caption, textStyle, { color: colors.textSecondary }]}>
          {label}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  dateChip: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
  },
  progressRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 18,
  },
  metricsCol: {
    flex: 1,
    gap: 10,
  },
  metricRow: {
    alignItems: 'center',
    gap: 10,
  },
  metricIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricTextWrap: {
    flex: 1,
  },
  sectionHeader: {
    alignItems: 'center',
    gap: 6,
  },
  allDoneRow: {
    alignItems: 'center',
    gap: 12,
  },
  allDoneIcon: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  allDoneText: {
    flex: 1,
  },
  legendRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  fabWrap: {
    position: 'absolute',
  },
  fab: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 5,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
  },
});
