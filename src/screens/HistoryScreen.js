import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';
import {
  AnimatedPressable,
  DURATION,
  PRESS_SCALE,
  ScreenTransitionView,
  fadeSlideIn,
  smoothLayout,
  softFadeOut,
  useMotion,
} from '../animations';
import { AppHeader } from '../components/common/AppHeader';
import { AppCard } from '../components/common/AppCard';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { DateTimeField } from '../components/common/DateTimeField';
import { EmptyState } from '../components/common/EmptyState';
import { MedicineAvatar } from '../components/common/MedicineAvatar';
import { StatusBadge } from '../components/common/StatusBadge';
import { useAppTheme } from '../hooks/useAppTheme';
import { useMedicines } from '../hooks/useMedicines';
import { useTranslation } from '../hooks/useTranslation';
import {
  addDays,
  formatDisplayDate,
  formatTimeFromISO,
  toDateKey,
} from '../utils/dateUtils';
import { getHistoryRecords } from '../utils/doseReconciler';

const FILTERS = ['all', 'taken', 'missed'];

/**
 * History Screen: lists completed and missed dose records with status counts,
 * quick date chips (All / Today / Yesterday / Pick Date), and calendar date filter.
 */
export function HistoryScreen({ route }) {
  const { colors, typography, spacing, radius } = useAppTheme();
  const { language, rowStyle, textStyle, t } = useTranslation();
  const { medicines, doseRecords, clearHistory } = useMedicines();
  const { reduceMotion } = useMotion();

  const [selectedFilter, setSelectedFilter] = useState(
    route?.params?.initialFilter === 'missed' ? 'missed' : 'all'
  );
  const [dateFilterOpen, setDateFilterOpen] = useState(false);
  const [dateFilter, setDateFilter] = useState(null);
  const [confirmClearVisible, setConfirmClearVisible] = useState(false);
  const [lastTriggeredAt, setLastTriggeredAt] = useState(route?.params?.triggeredAt ?? null);

  if (route?.params?.triggeredAt && route.params.triggeredAt !== lastTriggeredAt) {
    setLastTriggeredAt(route.params.triggeredAt);
    if (route?.params?.initialFilter === 'missed') {
      setSelectedFilter('missed');
      setDateFilter(null);
      setDateFilterOpen(false);
    }
  }

  const todayKey = toDateKey(new Date());
  const yesterdayKey = addDays(todayKey, -1);

  // All history records regardless of filter (used to distinguish empty history vs empty filter match)
  const allHistoryEver = useMemo(
    () => getHistoryRecords(medicines, doseRecords, { statusFilter: 'all', dateFilter: null }, new Date()),
    [medicines, doseRecords]
  );

  // Date-scoped records before applying status tab so pill counts stay accurate
  const dateScopedRecords = useMemo(() => {
    if (!dateFilter) return allHistoryEver;
    return allHistoryEver.filter((item) => item.scheduledDate === dateFilter);
  }, [allHistoryEver, dateFilter]);

  const counts = useMemo(() => {
    let taken = 0;
    let missed = 0;
    for (const item of dateScopedRecords) {
      if (item.status === 'taken') taken += 1;
      else if (item.status === 'missed') missed += 1;
    }
    return { all: dateScopedRecords.length, taken, missed };
  }, [dateScopedRecords]);

  const historyItems = useMemo(() => {
    if (selectedFilter === 'all') return dateScopedRecords;
    return dateScopedRecords.filter((item) => item.status === selectedFilter);
  }, [dateScopedRecords, selectedFilter]);

  const labelForFilter = (filterKey) => {
    if (filterKey === 'all') return `${t('common.all')} (${counts.all})`;
    if (filterKey === 'taken') return `${t('status.taken')} (${counts.taken})`;
    return `${t('status.missed')} (${counts.missed})`;
  };

  const handleToggleDateFilter = () => {
    setDateFilterOpen((prev) => {
      if (!prev && !dateFilter) {
        setDateFilter(todayKey);
      }
      return !prev;
    });
  };

  const handleResetFilters = () => {
    setSelectedFilter('all');
    setDateFilter(null);
    setDateFilterOpen(false);
  };

  const quickDateMode =
    dateFilter === null
      ? 'all'
      : dateFilter === todayKey && !dateFilterOpen
      ? 'today'
      : dateFilter === yesterdayKey && !dateFilterOpen
      ? 'yesterday'
      : 'custom';

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader
        title={t('history.title')}
        showMenu
        rightActions={[
          ...(allHistoryEver.length > 0
            ? [
                {
                  icon: 'trash-outline',
                  accessibilityLabel: t('history.clearButton'),
                  onPress: () => setConfirmClearVisible(true),
                },
              ]
            : []),
          {
            icon: dateFilterOpen ? 'close' : 'calendar-outline',
            accessibilityLabel: t('history.filterByDate'),
            onPress: handleToggleDateFilter,
          },
        ]}
      />

      <ScreenTransitionView>
        <View style={{ paddingHorizontal: spacing.base, paddingTop: spacing.base, gap: spacing.sm }}>
        {/* Segmented Filter Pills with Counts */}
        <View
          style={[
            styles.segmentWrap,
            rowStyle,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.pill,
            },
          ]}
        >
          {FILTERS.map((key) => {
            const active = selectedFilter === key;
            return (
              <AnimatedPressable
                key={key}
                onPress={() => setSelectedFilter(key)}
                scaleTo={PRESS_SCALE.chip}
                activeOpacity={0.85}
                style={[
                  styles.segmentItem,
                  {
                    backgroundColor: active ? colors.primaryButton : 'transparent',
                    borderRadius: radius.pill,
                  },
                ]}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    typography.caption,
                    {
                      color: active ? '#FFFFFF' : colors.textSecondary,
                      fontWeight: active ? '700' : '600',
                    },
                  ]}
                >
                  {labelForFilter(key)}
                </Text>
              </AnimatedPressable>
            );
          })}
        </View>

        {/* Quick Date Filter Chips */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[rowStyle, { gap: spacing.xs + 2, paddingVertical: 2 }]}
        >
          <QuickDateChip
            label={t('history.allDates')}
            active={quickDateMode === 'all'}
            onPress={() => {
              setDateFilter(null);
              setDateFilterOpen(false);
            }}
            colors={colors}
            typography={typography}
            radius={radius}
          />
          <QuickDateChip
            label={t('common.today')}
            active={quickDateMode === 'today'}
            onPress={() => {
              setDateFilter(todayKey);
              setDateFilterOpen(false);
            }}
            colors={colors}
            typography={typography}
            radius={radius}
          />
          <QuickDateChip
            label={t('history.yesterday')}
            active={quickDateMode === 'yesterday'}
            onPress={() => {
              setDateFilter(yesterdayKey);
              setDateFilterOpen(false);
            }}
            colors={colors}
            typography={typography}
            radius={radius}
          />
          <QuickDateChip
            label={t('history.pickDate')}
            active={quickDateMode === 'custom' || dateFilterOpen}
            onPress={() => {
              if (!dateFilter) setDateFilter(todayKey);
              setDateFilterOpen((prev) => !prev);
            }}
            colors={colors}
            typography={typography}
            radius={radius}
          />
        </ScrollView>

        {/* Custom Calendar Date Picker Row */}
        {dateFilterOpen ? (
          <Animated.View
            entering={reduceMotion ? undefined : fadeSlideIn(0, { distance: 8, duration: DURATION.fast })}
            exiting={reduceMotion ? undefined : softFadeOut(DURATION.instant)}
            style={[styles.dateFilterRow, rowStyle]}
          >
            <DateTimeField
              mode="date"
              value={dateFilter || todayKey}
              onChange={(picked) => setDateFilter(picked)}
              style={styles.flexOne}
            />
            <AnimatedPressable
              onPress={() => {
                setDateFilter(null);
                setDateFilterOpen(false);
              }}
              scaleTo={PRESS_SCALE.chip}
              style={[
                styles.clearBtn,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                },
              ]}
            >
              <Text style={[typography.bodySmall, { color: colors.textSecondary, fontWeight: '600' }]}>
                {t('common.clear')}
              </Text>
            </AnimatedPressable>
          </Animated.View>
        ) : null}

        {allHistoryEver.length > 0 ? (
          <View style={[styles.clearBar, rowStyle]}>
            <AnimatedPressable
              onPress={() => setConfirmClearVisible(true)}
              scaleTo={PRESS_SCALE.chip}
              activeOpacity={0.85}
              style={[
                styles.clearHistoryBtn,
                rowStyle,
                {
                  backgroundColor: colors.statusMissedBg,
                  borderColor: colors.statusMissed,
                  borderRadius: radius.pill,
                },
              ]}
            >
              <Ionicons name="trash-outline" size={15} color={colors.statusMissed} />
              <Text style={[typography.caption, { color: colors.statusMissed, fontWeight: '700' }]}>
                {t('history.clearButton')}
              </Text>
            </AnimatedPressable>
          </View>
        ) : null}
      </View>

      {allHistoryEver.length === 0 ? (
        <View style={[styles.emptyWrap, { padding: spacing.base }]}>
          <EmptyState
            icon="time-outline"
            title={t('history.emptyTitle')}
            subtitle={t('history.emptySubtitle')}
          />
        </View>
      ) : historyItems.length === 0 ? (
        <View style={[styles.emptyWrap, { padding: spacing.base }]}>
          <EmptyState
            icon="filter-outline"
            title={t('history.noFilterMatchesTitle')}
            subtitle={t('history.noFilterMatchesSubtitle')}
            actionTitle={t('history.resetFilters')}
            actionIcon="refresh-outline"
            onActionPress={handleResetFilters}
          />
        </View>
      ) : (
        <Animated.FlatList
          data={historyItems}
          keyExtractor={(item) => item.id}
          itemLayoutAnimation={reduceMotion ? undefined : smoothLayout(DURATION.fast)}
          initialNumToRender={8}
          maxToRenderPerBatch={8}
          windowSize={7}
          contentContainerStyle={{
            padding: spacing.base,
            gap: spacing.md,
            paddingBottom: spacing.xxl,
          }}
          showsVerticalScrollIndicator={false}
          renderItem={({ item, index }) => {
            const isTaken = item.status === 'taken';
            const scheduledClock = formatTimeFromISO(item.scheduledTime, language);
            const takenClock = item.takenAt ? formatTimeFromISO(item.takenAt, language) : null;

            return (
              <AppCard
                entering={!reduceMotion && index < 10 ? fadeSlideIn(index) : undefined}
              >
                <View style={[styles.itemRow, rowStyle]}>
                  <MedicineAvatar
                    imageUri={item.medicineImageUri}
                    size={44}
                    borderRadius={radius.md}
                    iconSize={22}
                    fallbackIconFamily="Ionicons"
                    fallbackIcon={isTaken ? 'checkmark-circle' : 'alert-circle'}
                    fallbackBg={isTaken ? colors.statusTakenBg : colors.statusMissedBg}
                    fallbackColor={isTaken ? colors.statusTaken : colors.statusMissed}
                    badgeIcon={isTaken ? 'checkmark-circle' : 'alert-circle'}
                    badgeColor={isTaken ? colors.statusTaken : colors.statusMissed}
                    badgeBg={colors.surface}
                  />

                  <View style={styles.itemBody}>
                    <View style={[styles.itemTop, rowStyle]}>
                      <Text numberOfLines={1} style={[typography.h3, textStyle, { color: colors.textPrimary, flex: 1 }]}>
                        {item.medicineName}
                      </Text>
                      <StatusBadge status={item.status} />
                    </View>

                    {item.dosage ? (
                      <Text style={[typography.caption, textStyle, { color: colors.secondary, fontWeight: '600', marginTop: 2 }]}>
                        {item.dosage}
                      </Text>
                    ) : null}

                    <Text style={[typography.bodySmall, textStyle, { color: colors.textSecondary, marginTop: 4 }]}>
                      {`${formatDisplayDate(item.scheduledDate, language, { includeWeekday: false })} • ${t('history.scheduledAt', { time: scheduledClock })}`}
                    </Text>

                    {isTaken && takenClock ? (
                      <Text style={[typography.caption, textStyle, { color: colors.statusTaken, fontWeight: '600', marginTop: 2 }]}>
                        {t('history.takenAt', { time: takenClock })}
                      </Text>
                    ) : null}
                  </View>
                </View>
              </AppCard>
            );
          }}
        />
        )}
      </ScreenTransitionView>

      <ConfirmDialog
        visible={confirmClearVisible}
        title={t('history.clearTitle')}
        message={t('history.clearMessage')}
        confirmLabel={t('history.clearConfirm')}
        destructive
        onCancel={() => setConfirmClearVisible(false)}
        onConfirm={() => {
          setConfirmClearVisible(false);
          clearHistory();
          handleResetFilters();
        }}
      />
    </View>
  );
}

function QuickDateChip({ label, active, onPress, colors, typography, radius }) {
  return (
    <AnimatedPressable
      onPress={onPress}
      scaleTo={PRESS_SCALE.chip}
      activeOpacity={0.85}
      style={[
        styles.quickChip,
        {
          backgroundColor: active ? colors.secondarySoft : colors.surface,
          borderColor: active ? colors.secondary : colors.border,
          borderRadius: radius.pill,
        },
      ]}
    >
      <Text
        style={[
          typography.caption,
          {
            color: active ? colors.primary : colors.textSecondary,
            fontWeight: active ? '700' : '600',
          },
        ]}
      >
        {label}
      </Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  segmentWrap: {
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 9,
  },
  quickChip: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  dateFilterRow: {
    alignItems: 'center',
    gap: 8,
  },
  flexOne: {
    flex: 1,
  },
  clearBtn: {
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  itemRow: {
    alignItems: 'center',
    gap: 12,
  },
  clearBar: {
    justifyContent: 'flex-end',
  },
  clearHistoryBtn: {
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  itemBody: {
    flex: 1,
  },
  itemTop: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
});
