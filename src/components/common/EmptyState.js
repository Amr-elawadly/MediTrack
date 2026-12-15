import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';
import { DURATION, fadeSlideIn, popIn, useMotion } from '../../animations';
import { useAppTheme } from '../../hooks/useAppTheme';
import { AppButton } from './AppButton';

/**
 * Clean centered empty-state view with optional primary CTA button.
 */
export function EmptyState({
  icon = 'medkit-outline',
  title,
  subtitle,
  actionTitle,
  actionIcon = 'add-circle-outline',
  onActionPress,
  style,
}) {
  const { colors, typography, spacing, radius } = useAppTheme();
  const { reduceMotion } = useMotion();

  return (
    <Animated.View
      entering={reduceMotion ? undefined : fadeSlideIn(0)}
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.lg,
          padding: spacing.xl,
        },
        style,
      ]}
    >
      <Animated.View
        entering={reduceMotion ? undefined : popIn(60, DURATION.normal)}
        style={[styles.iconCircle, { backgroundColor: colors.secondarySoft }]}
      >
        <Ionicons name={icon} size={34} color={colors.secondary} />
      </Animated.View>
      <Text
        style={[
          typography.h3,
          styles.centeredText,
          { color: colors.textPrimary, marginTop: spacing.base },
        ]}
      >
        {title}
      </Text>
      {subtitle ? (
        <Text
          style={[
            typography.bodySmall,
            styles.centeredText,
            { color: colors.textSecondary, marginTop: spacing.sm },
          ]}
        >
          {subtitle}
        </Text>
      ) : null}
      {actionTitle && onActionPress ? (
        <AppButton
          title={actionTitle}
          icon={actionIcon}
          onPress={onActionPress}
          style={{ marginTop: spacing.lg, alignSelf: 'stretch' }}
        />
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centeredText: {
    textAlign: 'center',
  },
});
