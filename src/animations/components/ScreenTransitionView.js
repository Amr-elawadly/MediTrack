import React, { useEffect, useRef } from 'react';
import { useNavigationState, useRoute } from '@react-navigation/native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import { EASING } from '../presets';
import { DURATION } from '../tokens';

/**
 * Animates screen body content smoothly without causing 1-frame jumps or header flicker.
 * - Stack screens: animate once on initial mount (native Stack handles push/pop slides).
 * - Tab screens: pre-park at (opacity 0.88, translateY 7) while hidden behind another tab
 *   so frame 0 when selected starts cleanly and glides into place in 190ms.
 */
export function ScreenTransitionView({
  children,
  style,
  delay = 0,
  distance = 10,
  duration = DURATION.normal,
}) {
  const reduceMotion = useReducedMotion();
  const route = useRoute();
  const isTabScreen = useNavigationState((s) => s?.type === 'tab');
  const activeRouteKey = useNavigationState((s) =>
    s && Array.isArray(s.routes) ? s.routes[s.index]?.key : null
  );
  const isSelectedInParent = !isTabScreen || activeRouteKey === route.key;

  const mountedOnceRef = useRef(false);
  const opacity = useSharedValue(
    reduceMotion ? 1 : isTabScreen && !isSelectedInParent ? 0.88 : 0
  );
  const translateY = useSharedValue(
    reduceMotion ? 0 : isTabScreen && !isSelectedInParent ? 7 : distance
  );

  useEffect(() => {
    if (reduceMotion) {
      opacity.set(1);
      translateY.set(0);
      mountedOnceRef.current = true;
      return;
    }

    if (!isTabScreen) {
      if (!mountedOnceRef.current) {
        mountedOnceRef.current = true;
        const runTiming = (toVal) =>
          delay > 0
            ? withDelay(delay, withTiming(toVal, { duration, easing: EASING.enter }))
            : withTiming(toVal, { duration, easing: EASING.enter });
        opacity.set(runTiming(1));
        translateY.set(runTiming(0));
      }
      return;
    }

    if (!isSelectedInParent) {
      opacity.set(0.88);
      translateY.set(7);
      mountedOnceRef.current = true;
      return;
    }

    const dur = mountedOnceRef.current ? 190 : duration;
    mountedOnceRef.current = true;
    opacity.set(withTiming(1, { duration: dur, easing: EASING.enter }));
    translateY.set(withTiming(0, { duration: dur, easing: EASING.enter }));
  }, [isSelectedInParent, isTabScreen, reduceMotion, delay, duration, opacity, translateY]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View style={[{ flex: 1 }, style, animatedStyle]}>
      {children}
    </Animated.View>
  );
}
