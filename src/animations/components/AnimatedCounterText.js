import React, { useEffect, useRef, useState } from 'react';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { DURATION, SPRING } from '../tokens';

/**
 * Animates numeric text values smoothly from previous value to next value,
 * updating React state only when the rounded displayed number changes.
 */
export function AnimatedCounterText({
  value = 0,
  prefix = '',
  suffix = '',
  decimals = 0,
  duration = DURATION.progress,
  pulseOnIncrease = true,
  style,
  numberOfLines,
}) {
  const target = Number.isFinite(Number(value)) ? Number(value) : 0;
  const reduceMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState(target);
  const currentRef = useRef(target);
  const scale = useSharedValue(1);

  useEffect(() => {
    const startVal = currentRef.current;
    if (startVal === target) {
      return undefined;
    }

    if (reduceMotion || duration <= 0) {
      currentRef.current = target;
      const rafImmediate = requestAnimationFrame(() => {
        setDisplayValue(target);
      });
      return () => cancelAnimationFrame(rafImmediate);
    }

    if (pulseOnIncrease && target > startVal) {
      scale.value = withSequence(
        withTiming(1.08, { duration: DURATION.instant }),
        withSpring(1, SPRING.snappy)
      );
    }

    const factor = 10 ** decimals;
    let lastRounded = Math.round(startVal * factor) / factor;
    const startTime = Date.now();
    let rafId = null;

    const step = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - (1 - progress) ** 3;
      const interpolated = startVal + (target - startVal) * eased;
      const rounded = Math.round(interpolated * factor) / factor;
      currentRef.current = interpolated;

      if (rounded !== lastRounded || progress >= 1) {
        lastRounded = progress >= 1 ? Math.round(target * factor) / factor : rounded;
        setDisplayValue(lastRounded);
      }

      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      } else {
        currentRef.current = target;
      }
    };

    rafId = requestAnimationFrame(step);
    return () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [target, decimals, duration, pulseOnIncrease, reduceMotion, scale]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const formatted = decimals > 0 ? Number(displayValue).toFixed(decimals) : String(Math.round(displayValue));

  return (
    <Animated.Text numberOfLines={numberOfLines} style={[style, animatedStyle]}>
      {`${prefix}${formatted}${suffix}`}
    </Animated.Text>
  );
}
