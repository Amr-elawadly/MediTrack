import React, { useCallback } from 'react';
import { Pressable } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { DURATION, PRESS_SCALE, SPRING } from '../tokens';

const AnimatedPressableBase = Animated.createAnimatedComponent(Pressable);

/**
 * Reusable UI-thread animated Pressable with subtle spring scale feedback.
 * Preserves layout styles (flex, width, margins) and accessibility props.
 */
export function AnimatedPressable({
  children,
  onPress,
  onLongPress,
  onPressIn,
  onPressOut,
  pressDelay,
  disabled = false,
  scaleTo = PRESS_SCALE.button,
  activeOpacity = 0.92,
  disabledOpacity = null,
  style,
  hitSlop,
  accessibilityRole,
  accessibilityLabel,
  accessibilityState,
  testID,
}) {
  const reduceMotion = useReducedMotion();
  const scale = useSharedValue(1);
  const pressOpacity = useSharedValue(1);

  const handlePressIn = useCallback(
    (event) => {
      if (!disabled) {
        if (!reduceMotion && scaleTo !== 1) {
          scale.set(withSpring(scaleTo, SPRING.press));
        }
        if (activeOpacity < 1) {
          pressOpacity.set(withTiming(activeOpacity, { duration: DURATION.instant }));
        }
      }
      onPressIn?.(event);
    },
    [disabled, reduceMotion, scaleTo, activeOpacity, scale, pressOpacity, onPressIn]
  );

  const handlePressOut = useCallback(
    (event) => {
      scale.set(withSpring(1, SPRING.press));
      pressOpacity.set(withTiming(1, { duration: DURATION.fast }));
      onPressOut?.(event);
    },
    [scale, pressOpacity, onPressOut]
  );

  const animatedStyle = useAnimatedStyle(() => {
    const resolvedOpacity =
      disabled && disabledOpacity !== null ? disabledOpacity : pressOpacity.value;
    return {
      transform: [{ scale: scale.value }],
      opacity: resolvedOpacity,
    };
  });

  return (
    <AnimatedPressableBase
      onPress={onPress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      unstable_pressDelay={pressDelay}
      disabled={disabled}
      hitSlop={hitSlop}
      accessibilityRole={accessibilityRole}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={accessibilityState}
      testID={testID}
      style={[style, animatedStyle]}
    >
      {children}
    </AnimatedPressableBase>
  );
}
