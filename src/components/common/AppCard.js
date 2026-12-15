import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { AnimatedPressable, PRESS_SCALE } from '../../animations';
import { useAppTheme } from '../../hooks/useAppTheme';

/**
 * Elevated surface card matching MediTrack rounded card styling.
 * Supports UI-thread press scale when onPress is provided and optional Reanimated
 * entering / exiting / layout props for staggered card choreography.
 */
export function AppCard({
  children,
  onPress,
  style,
  padded = true,
  entering,
  exiting,
  layout,
}) {
  const { colors, radius, spacing, cardShadow } = useAppTheme();

  const baseStyle = [
    styles.card,
    cardShadow,
    {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.lg,
      padding: padded ? spacing.base : 0,
    },
    style,
  ];

  const hasMotionProps = Boolean(entering || exiting || layout);

  if (onPress) {
    const pressable = (
      <AnimatedPressable
        onPress={onPress}
        scaleTo={PRESS_SCALE.card}
        activeOpacity={0.96}
        style={baseStyle}
      >
        {children}
      </AnimatedPressable>
    );

    if (hasMotionProps) {
      return (
        <Animated.View entering={entering} exiting={exiting} layout={layout}>
          {pressable}
        </Animated.View>
      );
    }
    return pressable;
  }

  if (hasMotionProps) {
    return (
      <Animated.View entering={entering} exiting={exiting} layout={layout} style={baseStyle}>
        {children}
      </Animated.View>
    );
  }

  return <View style={baseStyle}>{children}</View>;
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
  },
});
