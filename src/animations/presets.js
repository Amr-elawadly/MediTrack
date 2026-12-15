import {
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  FadeOutUp,
  LinearTransition,
  ZoomIn,
} from 'react-native-reanimated';
import { DURATION, STAGGER, getStaggerDelay } from './tokens';

export const EASING = {
  standard: Easing.bezier(0.2, 0.0, 0.0, 1.0),
  enter: Easing.out(Easing.cubic),
  exit: Easing.in(Easing.cubic),
  inOut: Easing.inOut(Easing.cubic),
  themeReveal: Easing.bezier(0.2, 0.24, 0.16, 1.0),
};

/**
 * Subtle fade + upward slide for staggered cards and list rows.
 */
export function fadeSlideIn(
  index = 0,
  { distance = 12, duration = DURATION.normal, step = STAGGER.step } = {}
) {
  return FadeInDown.delay(getStaggerDelay(index, step))
    .duration(duration)
    .easing(EASING.enter)
    .withInitialValues({
      opacity: 0,
      transform: [{ translateY: distance }],
    });
}

/**
 * Staggered entrance preset for top-level screen sections.
 */
export function screenSectionIn(sectionIndex = 0) {
  return FadeInDown.delay(getStaggerDelay(sectionIndex, STAGGER.sectionStep, 6))
    .duration(DURATION.moderate)
    .easing(EASING.enter)
    .withInitialValues({
      opacity: 0,
      transform: [{ translateY: 14 }],
    });
}

export function softFadeIn(delayMs = 0, duration = DURATION.normal) {
  return FadeIn.delay(delayMs).duration(duration).easing(EASING.enter);
}

export function softFadeOut(duration = DURATION.fast) {
  return FadeOut.duration(duration).easing(EASING.exit);
}

export function cardExitAnimation(duration = DURATION.normal) {
  return FadeOutUp.duration(duration).easing(EASING.exit);
}

export function popIn(delayMs = 0, duration = DURATION.normal) {
  return ZoomIn.delay(delayMs).duration(duration).easing(EASING.enter);
}

export function smoothLayout(duration = DURATION.normal) {
  return LinearTransition.duration(duration).easing(EASING.standard);
}
