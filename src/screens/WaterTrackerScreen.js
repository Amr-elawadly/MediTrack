import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AppState, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import {
  AnimatedPressable,
  AnimatedSwitch,
  DURATION,
  EASING,
  PRESS_SCALE,
  ScreenTransitionView,
  softFadeIn,
  useMotion,
} from '../animations';
import { AppHeader } from '../components/common/AppHeader';
import { AppButton } from '../components/common/AppButton';
import { AppCard } from '../components/common/AppCard';
import { DateTimeField } from '../components/common/DateTimeField';
import { useAppTheme } from '../hooks/useAppTheme';
import { useSettings } from '../hooks/useSettings';
import { useTranslation } from '../hooks/useTranslation';
import { loadTodayHydration, saveTodayHydration } from '../services/medicineService';
import {
  getNotificationPermissionStatus,
  requestNotificationPermissions,
  sendTestWaterNotification,
} from '../services/notificationService';
import { formatTime12h } from '../utils/dateUtils';
import { generateWaterReminderSchedule } from '../utils/waterScheduleCalculator';

/**
 * Water Tracker Screen:
 * 1. Daily hydration progress & one-tap check-off cups (persisted per day in AsyncStorage)
 * 2. Configurable equal-interval daily water reminder schedule + test notification deep-link
 */
export function WaterTrackerScreen({ route }) {
  const { colors, typography, spacing, radius } = useAppTheme();
  const { settings, updateSettings } = useSettings();
  const { language, rowStyle, textStyle, t } = useTranslation();
  const { reduceMotion } = useMotion();

  const goal = Math.max(4, Math.min(12, Number(settings.waterGoalGlasses) || 8));
  const startTime = settings.waterStartTime || '08:00';
  const endTime = settings.waterEndTime || '22:00';
  const remindersEnabled = settings.waterRemindersEnabled !== false;
  const fromNotification = Boolean(route?.params?.fromNotification);

  const [glasses, setGlasses] = useState(0);
  const [feedbackMsg, setFeedbackMsg] = useState('');
  const [permGranted, setPermGranted] = useState(true);

  const refreshHydration = useCallback(async () => {
    const hydration = await loadTodayHydration(new Date(), null, goal);
    setGlasses(hydration.glasses);
  }, [goal]);

  const checkPermission = useCallback(async () => {
    const status = await getNotificationPermissionStatus();
    setPermGranted(status.granted);
  }, []);

  useFocusEffect(
    useCallback(() => {
      refreshHydration();
      checkPermission();
    }, [refreshHydration, checkPermission])
  );

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        refreshHydration();
        checkPermission();
      }
    });
    return () => sub.remove();
  }, [refreshHydration, checkPermission]);

  const updateGlasses = useCallback(
    (nextValue) => {
      const clamped = Math.max(0, Math.min(goal, nextValue));
      setGlasses(clamped);
      saveTodayHydration(clamped, new Date(), null, goal);
    },
    [goal]
  );

  const handleGoalStep = (delta) => {
    const nextGoal = Math.max(4, Math.min(12, goal + delta));
    updateSettings({ waterGoalGlasses: nextGoal });
    if (glasses > nextGoal) {
      setGlasses(nextGoal);
      saveTodayHydration(nextGoal, new Date(), null, nextGoal);
    }
  };

  const handleToggleReminders = async (enabled) => {
    if (enabled) {
      const res = await requestNotificationPermissions();
      setPermGranted(res.granted);
    }
    updateSettings({ waterRemindersEnabled: enabled });
  };

  const schedule = useMemo(
    () => generateWaterReminderSchedule(startTime, endTime, goal),
    [startTime, endTime, goal]
  );

  const intervalLabel = useMemo(() => {
    if (schedule.intervalHours === 0) {
      return t('waterTracker.everyMinutes', { minutes: schedule.intervalRemainderMinutes });
    }
    if (schedule.intervalRemainderMinutes === 0) {
      return t('waterTracker.everyHours', { hours: schedule.intervalHours });
    }
    return t('waterTracker.everyHoursMinutes', {
      hours: schedule.intervalHours,
      minutes: schedule.intervalRemainderMinutes,
    });
  }, [schedule, t]);

  const handleTestWaterNotification = async () => {
    setFeedbackMsg('');
    const res = await sendTestWaterNotification({ language, goal });
    setPermGranted(res.ok || permGranted);
    if (res.ok) {
      setFeedbackMsg(t('waterTracker.testReminderSent'));
    } else if (res.reason === 'unsupported') {
      setFeedbackMsg(t('alarmTone.testNotificationUnsupported'));
    } else {
      setFeedbackMsg(t('alarmTone.permissionDenied'));
    }
  };

  const cupNumbers = useMemo(
    () => Array.from({ length: goal }, (_, index) => index + 1),
    [goal]
  );
  const litersFormatted = (glasses * 0.25).toFixed(2).replace(/\.?0+$/, '') || '0';
  const waterPercent = Math.round((glasses / goal) * 100);
  const goalReached = glasses >= goal;

  const fillSv = useSharedValue(waterPercent);

  useEffect(() => {
    fillSv.set(
      reduceMotion
        ? waterPercent
        : withTiming(waterPercent, { duration: DURATION.moderate, easing: EASING.inOut })
    );
  }, [waterPercent, reduceMotion, fillSv]);

  const progressFillStyle = useAnimatedStyle(() => ({
    width: `${fillSv.value}%`,
  }));

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader title={t('waterTracker.title')} showBack />

      <ScreenTransitionView>
        <ScrollView
          contentContainerStyle={{
            padding: spacing.base,
            gap: spacing.base,
            paddingBottom: spacing.xxl,
          }}
          showsVerticalScrollIndicator={false}
        >
        {fromNotification ? (
          <View
            style={[
              styles.promptBanner,
              rowStyle,
              {
                backgroundColor: colors.statusPendingBg,
                borderColor: colors.statusPending,
                borderRadius: radius.lg,
              },
            ]}
          >
            <Ionicons name="water" size={22} color={colors.statusPending} />
            <Text
              style={[
                typography.bodySmall,
                textStyle,
                { color: colors.textPrimary, fontWeight: '700', flex: 1 },
              ]}
            >
              {t('waterTracker.promptBanner')}
            </Text>
          </View>
        ) : null}

        {/* 1. Today's Hydration Check-In Card */}
        <AppCard style={{ gap: spacing.md }}>
          <View style={[styles.headerRow, rowStyle]}>
            <View
              style={[
                styles.iconCircle,
                { backgroundColor: colors.statusPendingBg, borderRadius: radius.md },
              ]}
            >
              <Ionicons name="water" size={24} color={colors.statusPending} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[typography.h3, textStyle, { color: colors.textPrimary }]}>
                {t('waterTracker.todayHydration')}
              </Text>
              <Text
                style={[typography.caption, textStyle, { color: colors.textSecondary, marginTop: 2 }]}
              >
                {t('waterTracker.subtitle')}
              </Text>
            </View>
          </View>

          <View style={[styles.statusRow, rowStyle]}>
            <Text style={[typography.bodyMedium, textStyle, { color: colors.primary, fontWeight: '700' }]}>
              {t('waterTracker.glassesProgress', {
                count: glasses,
                goal,
                liters: litersFormatted,
              })}
            </Text>
            {goalReached ? (
              <Animated.View
                entering={reduceMotion ? undefined : softFadeIn(0, DURATION.fast)}
                style={[
                  styles.goalBadge,
                  rowStyle,
                  { backgroundColor: colors.statusTakenBg, borderRadius: radius.pill },
                ]}
              >
                <Ionicons name="checkmark-circle" size={14} color={colors.statusTaken} />
                <Text style={[typography.caption, { color: colors.statusTaken, fontWeight: '700' }]}>
                  {t('waterTracker.goalReached')}
                </Text>
              </Animated.View>
            ) : null}
          </View>

          <View style={[styles.progressTrack, { backgroundColor: colors.surfaceSecondary }]}>
            <Animated.View
              style={[
                styles.progressFill,
                {
                  backgroundColor: goalReached ? colors.statusTaken : colors.secondary,
                },
                progressFillStyle,
              ]}
            />
          </View>

          <View style={[styles.cupsGrid, rowStyle]}>
            {cupNumbers.map((cupNum) => {
              const filled = cupNum <= glasses;
              return (
                <AnimatedPressable
                  key={`water-cup-${cupNum}`}
                  onPress={() => updateGlasses(cupNum === 1 && glasses === 1 ? 0 : cupNum)}
                  scaleTo={PRESS_SCALE.chip}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel={`${cupNum}`}
                  style={[
                    styles.cupTile,
                    {
                      backgroundColor: filled ? colors.secondarySoft : colors.surfaceSecondary,
                      borderColor: filled ? colors.secondary : colors.border,
                      borderRadius: radius.md,
                    },
                  ]}
                >
                  <MaterialCommunityIcons
                    name={filled ? 'cup-water' : 'cup-outline'}
                    size={24}
                    color={filled ? colors.secondary : colors.textMuted}
                  />
                  <Text
                    style={[
                      typography.caption,
                      {
                        color: filled ? colors.primary : colors.textMuted,
                        fontWeight: filled ? '700' : '500',
                      },
                    ]}
                  >
                    {cupNum}
                  </Text>
                </AnimatedPressable>
              );
            })}
          </View>

          <View style={[styles.actionsRow, rowStyle]}>
            <AnimatedPressable
              onPress={() => updateGlasses(glasses - 1)}
              disabled={glasses <= 0}
              scaleTo={PRESS_SCALE.chip}
              activeOpacity={0.85}
              disabledOpacity={0.45}
              style={[
                styles.minusBtn,
                {
                  backgroundColor: colors.surfaceSecondary,
                  borderColor: colors.border,
                  borderRadius: radius.md + 2,
                },
              ]}
              accessibilityLabel="Decrease water glass"
            >
              <Ionicons name="remove" size={20} color={colors.textPrimary} />
            </AnimatedPressable>

            <AppButton
              title={t('waterTracker.checkInBtn')}
              icon="checkmark-circle-outline"
              onPress={() => updateGlasses(glasses + 1)}
              disabled={goalReached}
              style={{ flex: 1 }}
            />
          </View>

          {glasses > 0 ? (
            <AnimatedPressable
              onPress={() => updateGlasses(0)}
              scaleTo={PRESS_SCALE.chip}
              activeOpacity={0.8}
              style={styles.resetLink}
            >
              <Text style={[typography.caption, { color: colors.textMuted, fontWeight: '600' }]}>
                {t('waterTracker.resetToday')}
              </Text>
            </AnimatedPressable>
          ) : null}
        </AppCard>

        {/* 2. Equal-Interval Daily Reminders Card */}
        <AppCard style={{ gap: spacing.base }}>
          <View style={[styles.toggleHeader, rowStyle]}>
            <View style={{ flex: 1 }}>
              <Text style={[typography.h3, textStyle, { color: colors.textPrimary }]}>
                {t('waterTracker.remindersCardTitle')}
              </Text>
              <Text
                style={[typography.caption, textStyle, { color: colors.textSecondary, marginTop: 2 }]}
              >
                {t('waterTracker.remindersCardSubtitle')}
              </Text>
            </View>
            <AnimatedSwitch
              value={remindersEnabled}
              onValueChange={handleToggleReminders}
              accessibilityLabel={t('waterTracker.enableReminders')}
            />
          </View>

          {!permGranted && remindersEnabled ? (
            <View
              style={[
                styles.permWarn,
                rowStyle,
                { backgroundColor: colors.statusWarningBg, borderRadius: radius.md },
              ]}
            >
              <Ionicons name="warning-outline" size={18} color={colors.statusWarning} />
              <Text
                style={[
                  typography.caption,
                  textStyle,
                  { color: colors.textPrimary, flex: 1, fontWeight: '600' },
                ]}
              >
                {t('alarmTone.permissionDenied')}
              </Text>
              <AnimatedPressable
                onPress={() => handleToggleReminders(true)}
                scaleTo={PRESS_SCALE.chip}
              >
                <Text style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}>
                  {t('alarmTone.grantPermissionBtn')}
                </Text>
              </AnimatedPressable>
            </View>
          ) : null}

          {/* Goal & Notification Count Stepper */}
          <View>
            <Text style={[typography.bodySmall, textStyle, styles.fieldLabel, { color: colors.textSecondary }]}>
              {t('waterTracker.dailyGoalLabel')}
            </Text>
            <View
              style={[
                styles.stepperRow,
                rowStyle,
                {
                  backgroundColor: colors.surfaceSecondary,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                },
              ]}
            >
              <AnimatedPressable
                onPress={() => handleGoalStep(-1)}
                scaleTo={PRESS_SCALE.chip}
                style={[styles.stepBtn, { backgroundColor: colors.surface, borderRadius: radius.sm }]}
                accessibilityLabel="Decrease daily water goal"
              >
                <Ionicons name="remove" size={20} color={colors.primary} />
              </AnimatedPressable>

              <Text style={[typography.h3, { color: colors.textPrimary }]}>
                {`${goal} ${t('waterTracker.glassesUnit')}`}
              </Text>

              <AnimatedPressable
                onPress={() => handleGoalStep(1)}
                scaleTo={PRESS_SCALE.chip}
                style={[styles.stepBtn, { backgroundColor: colors.surface, borderRadius: radius.sm }]}
                accessibilityLabel="Increase daily water goal"
              >
                <Ionicons name="add" size={20} color={colors.primary} />
              </AnimatedPressable>
            </View>
          </View>

          {/* Start & End Times */}
          <View style={[styles.twoColRow, rowStyle]}>
            <DateTimeField
              label={t('waterTracker.startTimeLabel')}
              mode="time"
              value={startTime}
              onChange={(picked) => updateSettings({ waterStartTime: picked })}
              style={styles.flexOne}
            />
            <DateTimeField
              label={t('waterTracker.endTimeLabel')}
              mode="time"
              value={endTime}
              onChange={(picked) => updateSettings({ waterEndTime: picked })}
              style={styles.flexOne}
            />
          </View>

          {/* Equal-Interval Reminder Schedule Preview */}
          <View
            style={[
              styles.scheduleBox,
              {
                backgroundColor: colors.surfaceSecondary,
                borderColor: colors.border,
                borderRadius: radius.md,
              },
            ]}
          >
            <View style={[styles.scheduleTopRow, rowStyle]}>
              <Text style={[typography.caption, textStyle, { color: colors.textPrimary, fontWeight: '700' }]}>
                {t('waterTracker.schedulePreviewTitle')}
              </Text>
              <View
                style={[
                  styles.intervalPill,
                  { backgroundColor: colors.secondarySoft, borderRadius: radius.pill },
                ]}
              >
                <Text style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}>
                  {intervalLabel}
                </Text>
              </View>
            </View>

            <View style={[styles.chipsGrid, rowStyle]}>
              {schedule.times.map((time24, idx) => (
                <View
                  key={`water-time-${time24}-${idx}`}
                  style={[
                    styles.timeChip,
                    rowStyle,
                    { backgroundColor: colors.surface, borderColor: colors.border, borderRadius: radius.sm },
                  ]}
                >
                  <Ionicons name="water-outline" size={13} color={colors.secondary} />
                  <Text style={[typography.caption, { color: colors.textPrimary, fontWeight: '600' }]}>
                    {formatTime12h(time24, language)}
                  </Text>
                </View>
              ))}
            </View>
          </View>

          <AppButton
            title={t('waterTracker.testReminderBtn')}
            variant="outline"
            icon="notifications-outline"
            onPress={handleTestWaterNotification}
          />

          {feedbackMsg ? (
            <Animated.View
              entering={reduceMotion ? undefined : softFadeIn(0, DURATION.fast)}
              style={[
                styles.feedbackRow,
                rowStyle,
                { backgroundColor: colors.secondarySoft, borderRadius: radius.md },
              ]}
            >
              <Ionicons name="information-circle" size={18} color={colors.secondary} />
              <Text
                style={[typography.caption, textStyle, { color: colors.textPrimary, flex: 1, fontWeight: '600' }]}
              >
                {feedbackMsg}
              </Text>
            </Animated.View>
          ) : null}
        </AppCard>
      </ScrollView>
      </ScreenTransitionView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  promptBanner: {
    borderWidth: 1,
    alignItems: 'center',
    gap: 10,
    padding: 12,
  },
  headerRow: {
    alignItems: 'center',
    gap: 12,
  },
  iconCircle: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  goalBadge: {
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  progressTrack: {
    height: 8,
    borderRadius: 99,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 99,
  },
  cupsGrid: {
    flexWrap: 'wrap',
    gap: 8,
  },
  cupTile: {
    width: '23%',
    flexGrow: 1,
    paddingVertical: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  actionsRow: {
    alignItems: 'center',
    gap: 10,
  },
  minusBtn: {
    width: 48,
    height: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetLink: {
    alignSelf: 'center',
    paddingVertical: 4,
    paddingHorizontal: 10,
  },
  toggleHeader: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  permWarn: {
    alignItems: 'center',
    gap: 8,
    padding: 10,
  },
  fieldLabel: {
    fontWeight: '600',
    marginBottom: 6,
  },
  stepperRow: {
    minHeight: 50,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepBtn: {
    width: 38,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  twoColRow: {
    gap: 12,
  },
  flexOne: {
    flex: 1,
  },
  scheduleBox: {
    borderWidth: 1,
    padding: 12,
    gap: 10,
  },
  scheduleTopRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  intervalPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  chipsGrid: {
    flexWrap: 'wrap',
    gap: 8,
  },
  timeChip: {
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  feedbackRow: {
    alignItems: 'center',
    gap: 8,
    padding: 10,
  },
});
