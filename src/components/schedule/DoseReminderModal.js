import React, { useEffect } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable, DURATION, PRESS_SCALE, SPRING, useMotion } from '../../animations';
import { AppButton } from '../common/AppButton';
import { MedicineAvatar } from '../common/MedicineAvatar';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useMedicines } from '../../hooks/useMedicines';
import { useSettings } from '../../hooks/useSettings';
import { useTranslation } from '../../hooks/useTranslation';
import { dismissPresentedNotifications } from '../../services/notificationService';
import { startAlarmRinging, stopAlarmRinging } from '../../services/soundService';
import { formatTime12h } from '../../utils/dateUtils';

/**
 * In-app Dose Confirmation Modal matching Panel 7 of the UI Reference Sheet.
 * Loops the selected custom alarm sound and vibration when triggered by a reminder,
 * and silences immediately on Mark as Taken, Remind Later, or dismissal.
 */
export function DoseReminderModal() {
  const { colors, typography, spacing, radius } = useAppTheme();
  const { settings } = useSettings();
  const { language, isRTL, t } = useTranslation();
  const { activeReminderDose, markDoseTaken, snoozeDose, closeReminderModal } = useMedicines();
  const { reduceMotion } = useMotion();

  const cardScale = useSharedValue(0.92);
  const cardOpacity = useSharedValue(0);
  const bellRotate = useSharedValue(0);

  useEffect(() => {
    if (activeReminderDose) {
      cardOpacity.set(reduceMotion ? 1 : withTiming(1, { duration: DURATION.fast }));
      cardScale.set(reduceMotion ? 1 : withSpring(1, SPRING.modal));
      if (!reduceMotion) {
        bellRotate.set(
          withSequence(
            withTiming(-12, { duration: 90 }),
            withTiming(12, { duration: 110 }),
            withTiming(-8, { duration: 100 }),
            withTiming(5, { duration: 90 }),
            withTiming(0, { duration: 90 })
          )
        );
      }
    } else {
      cardOpacity.set(0);
      cardScale.set(0.92);
      bellRotate.set(0);
    }
  }, [activeReminderDose, reduceMotion, cardOpacity, cardScale, bellRotate]);

  const cardAnimatedStyle = useAnimatedStyle(() => ({
    opacity: cardOpacity.value,
    transform: [{ scale: cardScale.value }],
  }));

  const bellAnimatedStyle = useAnimatedStyle(() => ({
    transform: [{ rotateZ: `${bellRotate.value}deg` }],
  }));

  useEffect(() => {
    if (activeReminderDose?.autoRing) {
      dismissPresentedNotifications();
      startAlarmRinging(settings.alarmTone);
    }
    return () => {
      stopAlarmRinging();
    };
  }, [activeReminderDose, settings.alarmTone]);

  if (!activeReminderDose) return null;

  const scheduledLabel = formatTime12h(activeReminderDose.time24, language);
  const snoozeMins = settings.snoozeMinutes || 10;

  return (
    <Modal
      transparent
      animationType="fade"
      visible={Boolean(activeReminderDose)}
      onRequestClose={closeReminderModal}
    >
      <View style={styles.backdrop}>
        <Animated.View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.border,
              borderRadius: radius.xl,
              padding: spacing.xl,
            },
            cardAnimatedStyle,
          ]}
        >
          <AnimatedPressable
            onPress={closeReminderModal}
            scaleTo={PRESS_SCALE.icon}
            style={[styles.closeBtn, isRTL ? { left: 14 } : { right: 14 }]}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            accessibilityLabel={t('common.cancel')}
          >
            <Ionicons name="close" size={22} color={colors.textMuted} />
          </AnimatedPressable>

          <Animated.View style={bellAnimatedStyle}>
            {activeReminderDose.medicineImageUri ? (
              <MedicineAvatar
                imageUri={activeReminderDose.medicineImageUri}
                size={80}
                borderRadius={radius.xl}
                badgeIcon="notifications"
                badgeColor={colors.statusWarning}
                badgeBg={colors.statusWarningBg}
              />
            ) : (
              <View style={[styles.bellCircle, { backgroundColor: colors.statusWarningBg }]}>
                <Ionicons name="notifications" size={34} color={colors.statusWarning} />
              </View>
            )}
          </Animated.View>

          <Text style={[typography.subtitle, styles.centeredText, { color: colors.textSecondary, marginTop: spacing.base }]}>
            {t('reminderModal.title')}
          </Text>

          <Text style={[typography.h2, styles.centeredText, { color: colors.textPrimary, marginTop: spacing.sm }]}>
            {activeReminderDose.medicineName}
          </Text>

          <Text style={[typography.bodyMedium, styles.centeredText, { color: colors.secondary, marginTop: 4, fontWeight: '700' }]}>
            {activeReminderDose.dosage}
          </Text>

          <Text style={[typography.caption, styles.centeredText, { color: colors.textMuted, marginTop: 4 }]}>
            {t('reminderModal.scheduledFor', { time: scheduledLabel })}
          </Text>

          {activeReminderDose.instructions ? (
            <View
              style={[
                styles.instructionPill,
                { backgroundColor: colors.secondarySoft, borderRadius: radius.pill, marginTop: 10 },
              ]}
            >
              <Text style={[typography.caption, { color: colors.primary, fontWeight: '600' }]}>
                {t(`instructions.${activeReminderDose.instructions}`)}
              </Text>
            </View>
          ) : null}

          <View style={[styles.actions, { marginTop: spacing.xl }]}>
            <AppButton
              title={t('reminderModal.markAsTaken')}
              icon="checkmark-circle-outline"
              onPress={() => markDoseTaken(activeReminderDose)}
            />
            <AppButton
              title={t('reminderModal.remindLaterMinutes', { minutes: snoozeMins })}
              variant="outline"
              icon="time-outline"
              onPress={() => snoozeDose(activeReminderDose, snoozeMins)}
            />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 45, 91, 0.56)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    borderWidth: 1,
    alignItems: 'center',
  },
  closeBtn: {
    position: 'absolute',
    top: 14,
  },
  instructionPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  bellCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centeredText: {
    textAlign: 'center',
  },
  actions: {
    width: '100%',
    gap: 10,
  },
});
