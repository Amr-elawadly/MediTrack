import React, { useState } from 'react';
import { Modal, Platform, StyleSheet, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';
import { AnimatedPressable, DURATION, PRESS_SCALE, popIn, useMotion } from '../../animations';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useTranslation } from '../../hooks/useTranslation';
import {
  addDays,
  formatDisplayDate,
  formatTime12h,
  parseDateKey,
  parseTime24,
  toDateKey,
  toTime24,
} from '../../utils/dateUtils';
import { AppButton } from './AppButton';

/**
 * Cross-platform Date/Time field wrapper using native @react-native-community/datetimepicker
 * on Android/iOS and a clean interactive stepper modal fallback on Web.
 */
export function DateTimeField({
  label,
  mode = 'date',
  value,
  onChange,
  minimumDate,
  icon,
  style,
}) {
  const { colors, typography, spacing, radius } = useAppTheme();
  const { language, rowStyle, textStyle, t } = useTranslation();
  const { reduceMotion } = useMotion();
  const [showPicker, setShowPicker] = useState(false);
  const [draftDate, setDraftDate] = useState(new Date());

  const getCurrentDateObj = () => {
    if (mode === 'time') {
      const { hours, minutes } = parseTime24(value || '08:00');
      const d = new Date();
      d.setHours(hours, minutes, 0, 0);
      return d;
    }
    return parseDateKey(value || toDateKey(new Date()));
  };

  const openPicker = () => {
    setDraftDate(getCurrentDateObj());
    setShowPicker(true);
  };

  const commitDateObj = (selectedDate) => {
    if (mode === 'time') {
      onChange(toTime24(selectedDate.getHours(), selectedDate.getMinutes()));
    } else {
      onChange(toDateKey(selectedDate));
    }
  };

  const handleNativeChange = (event, selectedDate) => {
    if (Platform.OS === 'android') {
      setShowPicker(false);
      if (event?.type === 'set' && selectedDate) {
        commitDateObj(selectedDate);
      }
      return;
    }
    if (selectedDate) {
      setDraftDate(selectedDate);
    }
  };

  const displayText =
    mode === 'time'
      ? formatTime12h(value || '08:00', language)
      : formatDisplayDate(value || toDateKey(new Date()), language, { includeWeekday: false });

  const resolvedIcon = icon || (mode === 'time' ? 'time-outline' : 'calendar-outline');

  const adjustWebTime = (deltaHours, deltaMinutes) => {
    const next = new Date(draftDate);
    next.setHours(next.getHours() + deltaHours);
    next.setMinutes(next.getMinutes() + deltaMinutes);
    setDraftDate(next);
  };

  const adjustWebDate = (deltaDays) => {
    const nextKey = addDays(toDateKey(draftDate), deltaDays);
    const next = parseDateKey(nextKey);
    if (minimumDate && next < minimumDate) return;
    setDraftDate(next);
  };

  return (
    <View style={style}>
      {label ? (
        <Text
          style={[
            typography.bodySmall,
            textStyle,
            { color: colors.textSecondary, fontWeight: '600', marginBottom: 6 },
          ]}
        >
          {label}
        </Text>
      ) : null}

      <AnimatedPressable
        onPress={openPicker}
        scaleTo={PRESS_SCALE.card}
        activeOpacity={0.85}
        style={[
          styles.fieldButton,
          rowStyle,
          {
            backgroundColor: colors.surfaceSecondary,
            borderColor: colors.border,
            borderRadius: radius.md,
            paddingHorizontal: spacing.md,
          },
        ]}
      >
        <Ionicons name={resolvedIcon} size={19} color={colors.secondary} />
        <Text
          numberOfLines={1}
          style={[typography.bodyMedium, textStyle, { color: colors.textPrimary, flex: 1 }]}
        >
          {displayText}
        </Text>
      </AnimatedPressable>

      {/* Android Native Dialog */}
      {showPicker && Platform.OS === 'android' ? (
        <DateTimePicker
          value={draftDate}
          mode={mode}
          is24Hour={false}
          display="default"
          minimumDate={mode === 'date' ? minimumDate : undefined}
          onChange={handleNativeChange}
        />
      ) : null}

      {/* iOS Native Spinner Modal */}
      {showPicker && Platform.OS === 'ios' ? (
        <Modal transparent animationType="fade" visible={showPicker} onRequestClose={() => setShowPicker(false)}>
          <View style={styles.modalBackdrop}>
            <Animated.View
              entering={reduceMotion ? undefined : popIn(0, DURATION.fast)}
              style={[
                styles.modalCard,
                { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.lg },
              ]}
            >
              <DateTimePicker
                value={draftDate}
                mode={mode}
                display="spinner"
                minimumDate={mode === 'date' ? minimumDate : undefined}
                onChange={handleNativeChange}
              />
              <View style={[styles.modalActions, rowStyle, { marginTop: spacing.base }]}>
                <AppButton
                  title={t('common.cancel')}
                  variant="outline"
                  onPress={() => setShowPicker(false)}
                  style={{ flex: 1 }}
                />
                <AppButton
                  title={t('common.done')}
                  onPress={() => {
                    commitDateObj(draftDate);
                    setShowPicker(false);
                  }}
                  style={{ flex: 1 }}
                />
              </View>
            </Animated.View>
          </View>
        </Modal>
      ) : null}

      {/* Web Interactive Stepper Fallback */}
      {showPicker && Platform.OS === 'web' ? (
        <Modal transparent animationType="fade" visible={showPicker} onRequestClose={() => setShowPicker(false)}>
          <View style={styles.modalBackdrop}>
            <Animated.View
              entering={reduceMotion ? undefined : popIn(0, DURATION.fast)}
              style={[
                styles.modalCard,
                { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.lg },
              ]}
            >
              <Text style={[typography.h3, { color: colors.textPrimary, textAlign: 'center' }]}>
                {label || (mode === 'time' ? t('addMedicine.firstDoseTime') : t('addMedicine.startDate'))}
              </Text>

              <View style={[styles.webValueBox, { backgroundColor: colors.surfaceSecondary, borderRadius: radius.md }]}>
                <Text style={[typography.h2, { color: colors.primary }]}>
                  {mode === 'time'
                    ? formatTime12h(toTime24(draftDate.getHours(), draftDate.getMinutes()), language)
                    : formatDisplayDate(draftDate, language)}
                </Text>
              </View>

              {mode === 'time' ? (
                <View style={[styles.stepperGrid, rowStyle]}>
                  <AnimatedPressable
                    onPress={() => adjustWebTime(-1, 0)}
                    scaleTo={PRESS_SCALE.chip}
                    style={[styles.stepBtn, { borderColor: colors.border, borderRadius: radius.sm }]}
                  >
                    <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>-1h</Text>
                  </AnimatedPressable>
                  <AnimatedPressable
                    onPress={() => adjustWebTime(0, -15)}
                    scaleTo={PRESS_SCALE.chip}
                    style={[styles.stepBtn, { borderColor: colors.border, borderRadius: radius.sm }]}
                  >
                    <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>-15m</Text>
                  </AnimatedPressable>
                  <AnimatedPressable
                    onPress={() => adjustWebTime(0, 15)}
                    scaleTo={PRESS_SCALE.chip}
                    style={[styles.stepBtn, { borderColor: colors.border, borderRadius: radius.sm }]}
                  >
                    <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>+15m</Text>
                  </AnimatedPressable>
                  <AnimatedPressable
                    onPress={() => adjustWebTime(1, 0)}
                    scaleTo={PRESS_SCALE.chip}
                    style={[styles.stepBtn, { borderColor: colors.border, borderRadius: radius.sm }]}
                  >
                    <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>+1h</Text>
                  </AnimatedPressable>
                </View>
              ) : (
                <View style={[styles.stepperGrid, rowStyle]}>
                  <AnimatedPressable
                    onPress={() => adjustWebDate(-7)}
                    scaleTo={PRESS_SCALE.chip}
                    style={[styles.stepBtn, { borderColor: colors.border, borderRadius: radius.sm }]}
                  >
                    <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>-7d</Text>
                  </AnimatedPressable>
                  <AnimatedPressable
                    onPress={() => adjustWebDate(-1)}
                    scaleTo={PRESS_SCALE.chip}
                    style={[styles.stepBtn, { borderColor: colors.border, borderRadius: radius.sm }]}
                  >
                    <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>-1d</Text>
                  </AnimatedPressable>
                  <AnimatedPressable
                    onPress={() => adjustWebDate(1)}
                    scaleTo={PRESS_SCALE.chip}
                    style={[styles.stepBtn, { borderColor: colors.border, borderRadius: radius.sm }]}
                  >
                    <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>+1d</Text>
                  </AnimatedPressable>
                  <AnimatedPressable
                    onPress={() => adjustWebDate(7)}
                    scaleTo={PRESS_SCALE.chip}
                    style={[styles.stepBtn, { borderColor: colors.border, borderRadius: radius.sm }]}
                  >
                    <Text style={[typography.bodyMedium, { color: colors.textPrimary }]}>+7d</Text>
                  </AnimatedPressable>
                </View>
              )}

              <View style={[styles.modalActions, rowStyle, { marginTop: spacing.lg }]}>
                <AppButton
                  title={t('common.cancel')}
                  variant="outline"
                  onPress={() => setShowPicker(false)}
                  style={{ flex: 1 }}
                />
                <AppButton
                  title={t('common.done')}
                  onPress={() => {
                    commitDateObj(draftDate);
                    setShowPicker(false);
                  }}
                  style={{ flex: 1 }}
                />
              </View>
            </Animated.View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fieldButton: {
    minHeight: 48,
    borderWidth: 1,
    alignItems: 'center',
    gap: 10,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(11, 45, 91, 0.5)',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    alignSelf: 'center',
  },
  modalActions: {
    gap: 10,
  },
  webValueBox: {
    marginVertical: 16,
    paddingVertical: 14,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  stepperGrid: {
    gap: 8,
    justifyContent: 'space-between',
  },
  stepBtn: {
    flex: 1,
    borderWidth: 1,
    paddingVertical: 10,
    alignItems: 'center',
  },
});
