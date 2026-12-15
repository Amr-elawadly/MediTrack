import React, { useEffect } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, {
  interpolateColor,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { BRAND_COLORS } from '../../constants/colors';
import { SPRING } from '../tokens';

const TRACK_WIDTH = 46;
const TRACK_HEIGHT = 26;
const THUMB_SIZE = 20;
const THUMB_OFFSET_OFF = 3;
const THUMB_OFFSET_ON = TRACK_WIDTH - THUMB_SIZE - 3;

/**
 * Pure Reanimated UI-thread toggle switch eliminating Android native CompoundButton
 * controlled-prop snap-back glitches during deferred theme transitions.
 */
export function AnimatedSwitch({
  value = false,
  progressSv = null,
  onValueChange,
  onPressIn,
  onPressOut,
  disabled = false,
  interactive = true,
  offColor = '#CBD5E1',
  onColor = BRAND_COLORS.tealDark,
  thumbColor = '#FFFFFF',
  accessibilityLabel,
}) {
  const reduceMotion = useReducedMotion();
  const internalProgress = useSharedValue(value ? 1 : 0);
  const activeProgress = progressSv || internalProgress;
  const pressed = useSharedValue(0);

  useEffect(() => {
    if (progressSv) {
      return;
    }
    const target = value ? 1 : 0;
    internalProgress.set(reduceMotion ? target : withSpring(target, SPRING.snappy));
  }, [value, progressSv, reduceMotion, internalProgress]);

  const trackAnimatedStyle = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(activeProgress.value, [0, 1], [offColor, onColor]),
  }));

  const thumbAnimatedStyle = useAnimatedStyle(() => {
    const stretch = pressed.value * 3.5;
    const baseTranslate =
      THUMB_OFFSET_OFF + activeProgress.value * (THUMB_OFFSET_ON - THUMB_OFFSET_OFF);
    return {
      width: THUMB_SIZE + stretch,
      transform: [
        {
          translateX: baseTranslate - stretch * activeProgress.value,
        },
        { scale: 1 + pressed.value * 0.04 },
      ],
    };
  });

  const trackContent = (
    <Animated.View
      pointerEvents={interactive ? 'auto' : 'none'}
      style={[
        styles.track,
        { opacity: disabled ? 0.5 : 1 },
        trackAnimatedStyle,
      ]}
    >
      <Animated.View
        style={[
          styles.thumb,
          { backgroundColor: thumbColor },
          thumbAnimatedStyle,
        ]}
      />
    </Animated.View>
  );

  if (!interactive) {
    return trackContent;
  }

  return (
    <Pressable
      onPressIn={(event) => {
        if (!disabled) {
          pressed.set(reduceMotion ? 0 : withSpring(1, SPRING.press));
        }
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        pressed.set(reduceMotion ? 0 : withSpring(0, SPRING.press));
        onPressOut?.(event);
      }}
      onPress={(event) => {
        if (!disabled) {
          onValueChange?.(!value, event);
        }
      }}
      disabled={disabled}
      unstable_pressDelay={0}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      accessibilityRole="switch"
      accessibilityState={{ checked: Boolean(value), disabled }}
      accessibilityLabel={accessibilityLabel}
    >
      {trackContent}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  track: {
    width: TRACK_WIDTH,
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    justifyContent: 'center',
    direction: 'ltr',
  },
  thumb: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    elevation: 2,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.22,
    shadowRadius: 2,
  },
});
