import { useCallback } from 'react';
import { useReducedMotion } from 'react-native-reanimated';

/**
 * Exposes OS reduced-motion preference and a duration helper that collapses
 * non-essential motion durations when reduced motion is enabled.
 */
export function useMotion() {
  const reduceMotion = Boolean(useReducedMotion());

  const resolveDuration = useCallback(
    (ms) => (reduceMotion ? 0 : ms),
    [reduceMotion]
  );

  return {
    reduceMotion,
    resolveDuration,
  };
}
