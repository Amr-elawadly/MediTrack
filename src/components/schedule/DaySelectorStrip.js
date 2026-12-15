import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { AnimatedPressable, PRESS_SCALE } from '../../animations';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useTranslation } from '../../hooks/useTranslation';

/**
 * Horizontal day selector strip for Daily Schedule Screen.
 */
export function DaySelectorStrip({ days = [], selectedDateKey, onSelectDate }) {
  const { colors, typography, spacing, radius, cardShadow } = useAppTheme();
  const { isRTL } = useTranslation();

  const orderedDays = isRTL ? [...days].reverse() : days;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{
        paddingHorizontal: spacing.base,
        paddingVertical: spacing.sm,
        gap: spacing.sm,
      }}
    >
      {orderedDays.map((day) => {
        const isSelected = day.dateKey === selectedDateKey;
        return (
          <AnimatedPressable
            key={day.dateKey}
            onPress={() => onSelectDate(day.dateKey)}
            scaleTo={PRESS_SCALE.chip}
            activeOpacity={0.85}
            style={[
              styles.dayCard,
              cardShadow,
              {
                backgroundColor: isSelected ? colors.primaryButton : colors.surface,
                borderColor: isSelected ? colors.primaryButton : colors.border,
                borderRadius: radius.md + 2,
              },
            ]}
          >
            <Text
              style={[
                typography.caption,
                {
                  color: isSelected ? 'rgba(255,255,255,0.85)' : colors.textSecondary,
                  fontWeight: '600',
                },
              ]}
            >
              {day.weekdayShort}
            </Text>
            <Text
              style={[
                typography.h3,
                {
                  color: isSelected ? '#FFFFFF' : colors.textPrimary,
                  marginTop: 2,
                },
              ]}
            >
              {day.dayNumber}
            </Text>
            <Text
              style={[
                typography.caption,
                {
                  color: isSelected ? 'rgba(255,255,255,0.85)' : colors.textMuted,
                  fontSize: 11,
                },
              ]}
            >
              {day.monthShort}
            </Text>
            {day.isToday ? (
              <View
                style={[
                  styles.todayDot,
                  { backgroundColor: isSelected ? '#FFFFFF' : colors.secondary },
                ]}
              />
            ) : null}
          </AnimatedPressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  dayCard: {
    width: 62,
    paddingVertical: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayDot: {
    width: 5,
    height: 5,
    borderRadius: 99,
    marginTop: 4,
  },
});
