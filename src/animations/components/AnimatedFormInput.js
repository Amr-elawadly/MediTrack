import React, { useCallback } from 'react';
import { TextInput } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { DURATION } from '../tokens';
import { useMotion } from '../useMotion';

/**
 * TextInput wrapped in an Animated.View with smooth focus border and subtle scale feedback.
 */
export function AnimatedFormInput({
  borderColor,
  activeBorderColor,
  backgroundColor,
  borderRadius = 12,
  style,
  inputStyle,
  onFocus,
  onBlur,
  ...rest
}) {
  const { reduceMotion } = useMotion();
  const focusSv = useSharedValue(0);

  const handleFocus = useCallback(
    (e) => {
      focusSv.set(reduceMotion ? 1 : withTiming(1, { duration: DURATION.fast }));
      onFocus?.(e);
    },
    [focusSv, reduceMotion, onFocus]
  );

  const handleBlur = useCallback(
    (e) => {
      focusSv.set(reduceMotion ? 0 : withTiming(0, { duration: DURATION.fast }));
      onBlur?.(e);
    },
    [focusSv, reduceMotion, onBlur]
  );

  const animatedContainerStyle = useAnimatedStyle(() => ({
    borderColor: interpolateColor(focusSv.value, [0, 1], [borderColor, activeBorderColor]),
    transform: [{ scale: reduceMotion ? 1 : 1 + 0.005 * focusSv.value }],
  }));

  return (
    <Animated.View
      style={[
        {
          backgroundColor,
          borderRadius,
          borderWidth: 1.25,
        },
        style,
        animatedContainerStyle,
      ]}
    >
      <TextInput
        {...rest}
        onFocus={handleFocus}
        onBlur={handleBlur}
        style={[{ borderWidth: 0 }, inputStyle]}
      />
    </Animated.View>
  );
}
