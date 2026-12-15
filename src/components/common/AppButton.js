import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable, PRESS_SCALE } from '../../animations';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useTranslation } from '../../hooks/useTranslation';

/**
 * Reusable MediTrack rounded action button.
 * Supports variants: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost'
 */
export function AppButton({
  title,
  onPress,
  variant = 'primary',
  icon,
  disabled = false,
  loading = false,
  style,
  textStyle: customTextStyle,
}) {
  const { colors, typography, radius } = useAppTheme();
  const { rowStyle } = useTranslation();

  const paletteMap = {
    primary: {
      bg: colors.primaryButton,
      border: colors.primaryButton,
      text: colors.primaryButtonText,
    },
    secondary: {
      bg: colors.secondary,
      border: colors.secondary,
      text: '#FFFFFF',
    },
    outline: {
      bg: 'transparent',
      border: colors.primary,
      text: colors.primary,
    },
    danger: {
      bg: colors.statusMissed,
      border: colors.statusMissed,
      text: '#FFFFFF',
    },
    ghost: {
      bg: 'transparent',
      border: 'transparent',
      text: colors.primary,
    },
  };

  const palette = paletteMap[variant] || paletteMap.primary;
  const isDisabled = disabled || loading;

  return (
    <AnimatedPressable
      onPress={onPress}
      disabled={isDisabled}
      scaleTo={PRESS_SCALE.button}
      activeOpacity={0.9}
      disabledOpacity={0.55}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={[
        styles.button,
        rowStyle,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          borderRadius: radius.md + 2,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={palette.text} />
      ) : (
        <View style={[styles.content, rowStyle]}>
          {icon ? <Ionicons name={icon} size={19} color={palette.text} /> : null}
          <Text style={[typography.button, { color: palette.text }, customTextStyle]}>
            {title}
          </Text>
        </View>
      )}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 48,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
