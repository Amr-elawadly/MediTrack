import React, { useEffect, useState } from 'react';
import { AppState, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';
import {
  AnimatedPressable,
  AnimatedSwitch,
  DURATION,
  PRESS_SCALE,
  ScreenTransitionView,
  fadeSlideIn,
  softFadeIn,
  useMotion,
} from '../animations';
import { ALARM_SOUNDS } from '../constants/sounds';
import { AppHeader } from '../components/common/AppHeader';
import { AppButton } from '../components/common/AppButton';
import { AppCard } from '../components/common/AppCard';
import { useAppTheme } from '../hooks/useAppTheme';
import { useSettings } from '../hooks/useSettings';
import { useTranslation } from '../hooks/useTranslation';
import { previewAlarmTone, stopSoundPreview } from '../services/soundService';
import {
  getNotificationPermissionStatus,
  getOverlayPermissionStatus,
  openOverlayPermissionSettings,
  requestNotificationPermissions,
  sendTestNotification,
} from '../services/notificationService';

const SNOOZE_OPTIONS = [5, 10, 15];

/**
 * Alarm Tone & Notification Settings Screen with live WAV preview,
 * Android notification permission control, snooze duration, and test alert.
 */
export function AlarmToneScreen() {
  const { colors, typography, spacing, radius } = useAppTheme();
  const { settings, setAlarmTone, setNotificationsEnabled, setSnoozeMinutes } = useSettings();
  const { language, isRTL, rowStyle, textStyle, t } = useTranslation();
  const { reduceMotion } = useMotion();

  const [playingToneId, setPlayingToneId] = useState(null);
  const [permissionGranted, setPermissionGranted] = useState(true);
  const [overlayStatus, setOverlayStatus] = useState({ granted: false, supported: false });
  const [feedbackMessage, setFeedbackMessage] = useState('');

  useEffect(() => {
    let mounted = true;
    const refreshPermissions = async () => {
      const [perm, overlay] = await Promise.all([
        getNotificationPermissionStatus(),
        getOverlayPermissionStatus(),
      ]);
      if (mounted) {
        setPermissionGranted(perm.granted || perm.status === 'unsupported');
        setOverlayStatus(overlay);
      }
    };

    refreshPermissions();

    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        refreshPermissions();
      }
    });

    return () => {
      mounted = false;
      sub.remove();
      stopSoundPreview();
    };
  }, []);

  const handlePreviewToggle = (toneId) => {
    if (playingToneId === toneId) {
      stopSoundPreview();
      setPlayingToneId(null);
      return;
    }

    setPlayingToneId(toneId);
    previewAlarmTone(toneId, () => {
      setPlayingToneId((prev) => (prev === toneId ? null : prev));
    });
  };

  const handleRequestPermission = async () => {
    const res = await requestNotificationPermissions();
    setPermissionGranted(res.granted);
  };

  const handleSendTestNotification = async () => {
    setFeedbackMessage('');
    const result = await sendTestNotification({
      alarmTone: settings.alarmTone,
      language,
    });
    if (result.ok) {
      setPermissionGranted(true);
      setFeedbackMessage(t('alarmTone.testNotificationSent'));
    } else if (result.reason === 'permission_denied') {
      setPermissionGranted(false);
    } else if (result.reason === 'unsupported') {
      setFeedbackMessage(t('alarmTone.testNotificationUnsupported'));
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader title={t('alarmTone.title')} showBack />

      <ScreenTransitionView>
        <ScrollView
          contentContainerStyle={{
            padding: spacing.base,
            gap: spacing.md,
            paddingBottom: spacing.xxl,
          }}
          showsVerticalScrollIndicator={false}
        >
        {/* Alarm Tone Cards */}
        {ALARM_SOUNDS.map((tone, idx) => {
          const isSelected = settings.alarmTone === tone.id;
          const isPlaying = playingToneId === tone.id;
          const accentColor = colors[tone.colorKey] || colors.secondary;

          return (
            <AppCard
              key={tone.id}
              onPress={() => setAlarmTone(tone.id)}
              entering={reduceMotion ? undefined : fadeSlideIn(idx)}
              style={{
                borderColor: isSelected ? colors.secondary : colors.border,
                borderWidth: isSelected ? 1.8 : 1,
              }}
            >
              <View style={[styles.toneRow, rowStyle]}>
                <View style={[styles.toneLeft, rowStyle]}>
                  <View
                    style={[
                      styles.bellCircle,
                      { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md },
                    ]}
                  >
                    <Ionicons name="notifications" size={22} color={accentColor} />
                  </View>

                  <View style={styles.toneTextWrap}>
                    <Text style={[typography.subtitle, textStyle, { color: colors.textPrimary }]}>
                      {t(tone.labelKey)}
                    </Text>
                    <Text
                      style={[
                        typography.caption,
                        textStyle,
                        { color: colors.textSecondary, marginTop: 2 },
                      ]}
                    >
                      {t(tone.descKey)}
                    </Text>

                    <AnimatedPressable
                      onPress={() => handlePreviewToggle(tone.id)}
                      scaleTo={PRESS_SCALE.chip}
                      activeOpacity={0.85}
                      style={[
                        styles.previewChip,
                        rowStyle,
                        {
                          alignSelf: isRTL ? 'flex-end' : 'flex-start',
                          backgroundColor: isPlaying
                            ? colors.primaryButton
                            : colors.secondarySoft,
                          borderRadius: radius.pill,
                          marginTop: 8,
                        },
                      ]}
                    >
                      <Ionicons
                        name={isPlaying ? 'stop' : 'play'}
                        size={13}
                        color={isPlaying ? '#FFFFFF' : colors.primary}
                      />
                      <Text
                        style={[
                          typography.caption,
                          {
                            color: isPlaying ? '#FFFFFF' : colors.primary,
                            fontWeight: '700',
                          },
                        ]}
                      >
                        {isPlaying ? t('alarmTone.playing') : t('common.preview')}
                      </Text>
                    </AnimatedPressable>
                  </View>
                </View>

                <AnimatedPressable
                  onPress={() => setAlarmTone(tone.id)}
                  scaleTo={PRESS_SCALE.icon}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons
                    name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                    size={24}
                    color={isSelected ? colors.secondary : colors.textMuted}
                  />
                </AnimatedPressable>
              </View>
            </AppCard>
          );
        })}

        {/* Primary Test Sound & Test Notification Buttons */}
        <View style={{ gap: spacing.sm }}>
          <AppButton
            title={t('alarmTone.testSoundBtn')}
            icon={playingToneId === settings.alarmTone ? 'stop-circle-outline' : 'play-circle-outline'}
            onPress={() => handlePreviewToggle(settings.alarmTone)}
          />
          <AppButton
            title={t('alarmTone.testNotificationBtn')}
            variant="outline"
            icon="notifications-outline"
            onPress={handleSendTestNotification}
          />
        </View>

        {feedbackMessage ? (
          <Animated.View
            entering={reduceMotion ? undefined : softFadeIn(0, DURATION.fast)}
            style={[
              styles.feedbackBox,
              rowStyle,
              { backgroundColor: colors.statusTakenBg, borderRadius: radius.md },
            ]}
          >
            <Ionicons name="checkmark-circle" size={18} color={colors.statusTaken} />
            <Text
              style={[
                typography.bodySmall,
                textStyle,
                { color: colors.textPrimary, flex: 1, fontWeight: '600' },
              ]}
            >
              {feedbackMessage}
            </Text>
          </Animated.View>
        ) : null}

        {/* Notification Permission Status Card */}
        <AppCard>
          <View style={[styles.prefRow, rowStyle]}>
            <View
              style={[
                styles.permIcon,
                {
                  backgroundColor: permissionGranted
                    ? colors.statusTakenBg
                    : colors.statusWarningBg,
                  borderRadius: radius.md,
                },
              ]}
            >
              <Ionicons
                name={permissionGranted ? 'shield-checkmark' : 'alert-circle'}
                size={21}
                color={permissionGranted ? colors.statusTaken : colors.statusWarning}
              />
            </View>
            <View style={styles.prefText}>
              <Text style={[typography.subtitle, textStyle, { color: colors.textPrimary }]}>
                {t('alarmTone.permissionTitle')}
              </Text>
              <Text
                style={[
                  typography.caption,
                  textStyle,
                  { color: colors.textSecondary, marginTop: 2 },
                ]}
              >
                {permissionGranted
                  ? t('alarmTone.permissionGranted')
                  : t('alarmTone.permissionDenied')}
              </Text>
            </View>
          </View>

          {!permissionGranted ? (
            <AppButton
              title={t('alarmTone.grantPermissionBtn')}
              variant="secondary"
              onPress={handleRequestPermission}
              style={{ marginTop: spacing.md }}
            />
          ) : null}
        </AppCard>

        {/* Floating Popup Outside App (Appear on Top Permission) */}
        {Platform.OS === 'android' ? (
          <AppCard>
            <View style={[styles.prefRow, rowStyle]}>
              <View
                style={[
                  styles.permIcon,
                  {
                    backgroundColor: overlayStatus.supported
                      ? overlayStatus.granted
                        ? colors.statusTakenBg
                        : colors.statusWarningBg
                      : colors.secondarySoft,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <Ionicons
                  name={
                    overlayStatus.supported && overlayStatus.granted
                      ? 'shield-checkmark'
                      : 'browsers-outline'
                  }
                  size={20}
                  color={
                    overlayStatus.supported
                      ? overlayStatus.granted
                        ? colors.statusTaken
                        : colors.statusWarning
                      : colors.secondary
                  }
                />
              </View>
              <View style={styles.prefText}>
                <Text style={[typography.subtitle, textStyle, { color: colors.textPrimary }]}>
                  {t('alarmTone.overlayTitle')}
                </Text>
                <Text
                  style={[
                    typography.caption,
                    textStyle,
                    { color: colors.textSecondary, marginTop: 3, lineHeight: 18 },
                  ]}
                >
                  {overlayStatus.supported
                    ? overlayStatus.granted
                      ? t('alarmTone.overlayGranted')
                      : `${t('alarmTone.overlayDenied')}\n${t('alarmTone.overlayBody')}`
                    : t('alarmTone.overlayBody')}
                </Text>
              </View>
            </View>
            <AppButton
              title={t('alarmTone.overlayBtn')}
              variant="outline"
              icon="open-outline"
              onPress={openOverlayPermissionSettings}
              style={{ marginTop: spacing.md }}
            />
          </AppCard>
        ) : null}

        {/* Persisted Notification Preferences Card */}
        <AppCard style={{ gap: spacing.base }}>
          <Text style={[typography.subtitle, textStyle, { color: colors.textPrimary }]}>
            {t('alarmTone.notificationPrefsTitle')}
          </Text>

          <View style={[styles.prefRow, rowStyle]}>
            <View style={styles.prefText}>
              <Text style={[typography.bodyMedium, textStyle, { color: colors.textPrimary }]}>
                {t('alarmTone.enableNotifications')}
              </Text>
              <Text
                style={[
                  typography.caption,
                  textStyle,
                  { color: colors.textSecondary, marginTop: 2 },
                ]}
              >
                {t('alarmTone.enableNotificationsSub')}
              </Text>
            </View>
            <AnimatedSwitch
              value={settings.notificationsEnabled}
              onValueChange={setNotificationsEnabled}
              accessibilityLabel={t('alarmTone.enableNotifications')}
            />
          </View>

          <View style={[styles.snoozeWrap, { borderTopColor: colors.border }]}>
            <Text
              style={[
                typography.bodySmall,
                textStyle,
                { color: colors.textSecondary, fontWeight: '600' },
              ]}
            >
              {t('alarmTone.snoozeDuration')}
            </Text>
            <View style={[styles.snoozePills, rowStyle]}>
              {SNOOZE_OPTIONS.map((mins) => {
                const active = settings.snoozeMinutes === mins;
                return (
                  <AnimatedPressable
                    key={mins}
                    onPress={() => setSnoozeMinutes(mins)}
                    scaleTo={PRESS_SCALE.chip}
                    activeOpacity={0.85}
                    style={[
                      styles.snoozePill,
                      {
                        backgroundColor: active ? colors.primaryButton : colors.surfaceSecondary,
                        borderColor: active ? colors.primaryButton : colors.border,
                        borderRadius: radius.pill,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        typography.bodySmall,
                        {
                          color: active ? '#FFFFFF' : colors.textPrimary,
                          fontWeight: active ? '700' : '500',
                        },
                      ]}
                    >
                      {t('alarmTone.minutesOption', { minutes: mins })}
                    </Text>
                  </AnimatedPressable>
                );
              })}
            </View>
          </View>
        </AppCard>

        {/* Honest Android Notification Channel & DND/Battery Behavior Notice */}
        <AppCard style={{ backgroundColor: colors.surfaceSecondary }}>
          <View style={[styles.noteHeader, rowStyle]}>
            <Ionicons name="information-circle-outline" size={20} color={colors.secondary} />
            <Text style={[typography.subtitle, textStyle, { color: colors.textPrimary, flex: 1 }]}>
              {t('alarmTone.androidBehaviorTitle')}
            </Text>
          </View>
          <Text
            style={[
              typography.bodySmall,
              textStyle,
              { color: colors.textSecondary, marginTop: 8, lineHeight: 20 },
            ]}
          >
            {t('alarmTone.androidBehaviorBody')}
          </Text>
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
  toneRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  toneLeft: {
    flex: 1,
    alignItems: 'flex-start',
    gap: 12,
  },
  bellCircle: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toneTextWrap: {
    flex: 1,
  },
  previewChip: {
    alignSelf: 'flex-start',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  feedbackBox: {
    alignItems: 'center',
    gap: 8,
    padding: 12,
  },
  permIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  prefRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  prefText: {
    flex: 1,
  },
  snoozeWrap: {
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 10,
  },
  snoozePills: {
    gap: 8,
  },
  snoozePill: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteHeader: {
    alignItems: 'center',
    gap: 8,
  },
});
