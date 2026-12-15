import React, {
  createContext,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Dimensions, Platform } from 'react-native';
import * as SystemUI from 'expo-system-ui';
import { makeImageFromView } from '@shopify/react-native-skia';
import {
  cancelAnimation,
  runOnJS,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { DURATION, EASING, SPRING, computeMaxRevealRadius } from '../animations';
import { darkColors, lightColors } from '../constants/colors';
import { RADIUS, SPACING, getCardShadow } from '../constants/spacing';
import { TYPOGRAPHY } from '../constants/typography';
import { useSettings } from '../hooks/useSettings';

export const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const { settings, updateSettings } = useSettings();
  const reduceMotion = useReducedMotion();
  const themeMode = settings.theme === 'dark' ? 'dark' : 'light';
  const currentColors = themeMode === 'dark' ? darkColors : lightColors;

  const rootViewRef = useRef(null);
  const rootMetricsRef = useRef({ rx: 0, ry: 0, width: 0, height: 0 });
  const isTransitioningRef = useRef(false);
  const transitionStartedAtRef = useRef(0);
  const hasStartedExpansionRef = useRef(false);
  const cleanupTimerRef = useRef(null);
  const activeSnapshotRef = useRef(null);
  const prewarmedRef = useRef(null);
  const prewarmPromiseRef = useRef(null);
  const langCleanupTimerRef = useRef(null);
  const activeLangSnapshotRef = useRef(null);
  const themeModeRef = useRef(themeMode);

  const [revealState, setRevealState] = useState(null);
  const revealRadius = useSharedValue(0);
  const themeSwitchProgress = useSharedValue(themeMode === 'dark' ? 1 : 0);

  const [langRevealState, setLangRevealState] = useState(null);
  const langRevealProgress = useSharedValue(0);
  const langContentProgress = useSharedValue(1);
  const langTargetDirSv = useSharedValue(1);

  useEffect(() => {
    themeModeRef.current = themeMode;
    if (!isTransitioningRef.current) {
      const target = themeMode === 'dark' ? 1 : 0;
      themeSwitchProgress.set(reduceMotion ? target : withSpring(target, SPRING.snappy));
    }
  }, [themeMode, reduceMotion, themeSwitchProgress]);

  useEffect(() => {
    if (Platform.OS !== 'web' && !revealState) {
      SystemUI.setBackgroundColorAsync(currentColors.background).catch(() => {});
    }
  }, [currentColors.background, revealState]);

  const disposeSnapshotLater = useCallback((snap) => {
    if (!snap) return;
    requestAnimationFrame(() => {
      try {
        snap.dispose?.();
      } catch (_err) {
        // Safe no-op
      }
    });
  }, []);

  useEffect(() => {
    return () => {
      if (cleanupTimerRef.current) {
        clearTimeout(cleanupTimerRef.current);
      }
      if (langCleanupTimerRef.current) {
        clearTimeout(langCleanupTimerRef.current);
      }
      cancelAnimation(revealRadius);
      cancelAnimation(themeSwitchProgress);
      cancelAnimation(langRevealProgress);
      cancelAnimation(langContentProgress);
      try {
        activeSnapshotRef.current?.dispose?.();
      } catch (_err) {
        // Safe no-op
      }
      try {
        prewarmedRef.current?.snapshot?.dispose?.();
      } catch (_err) {
        // Safe no-op
      }
      try {
        activeLangSnapshotRef.current?.dispose?.();
      } catch (_err) {
        // Safe no-op
      }
      activeSnapshotRef.current = null;
      prewarmedRef.current = null;
      activeLangSnapshotRef.current = null;
    };
  }, [revealRadius, themeSwitchProgress, langRevealProgress, langContentProgress]);

  const onRootLayout = useCallback((event) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0) {
      rootMetricsRef.current = {
        ...rootMetricsRef.current,
        width,
        height,
      };
    }
    if (rootViewRef.current?.measureInWindow) {
      rootViewRef.current.measureInWindow((rx, ry, rw, rh) => {
        if (rw > 0 && rh > 0) {
          rootMetricsRef.current = {
            rx: rx || 0,
            ry: ry || 0,
            width: rw,
            height: rh,
          };
        }
      });
    }
  }, []);

  const invalidateThemeSnapshot = useCallback(() => {
    const stale = prewarmedRef.current?.snapshot;
    prewarmedRef.current = null;
    disposeSnapshotLater(stale);
  }, [disposeSnapshotLater]);

  const prewarmThemeSnapshot = useCallback(async () => {
    if (
      reduceMotion ||
      Platform.OS === 'web' ||
      !rootViewRef.current ||
      isTransitioningRef.current ||
      revealState ||
      langRevealState
    ) {
      return null;
    }
    const existing = prewarmedRef.current;
    if (
      existing &&
      existing.themeMode === themeModeRef.current &&
      Date.now() - existing.capturedAt < 15000
    ) {
      return existing.snapshot;
    }
    if (prewarmPromiseRef.current) {
      return prewarmPromiseRef.current;
    }
    const captureMode = themeModeRef.current;
    const promise = (async () => {
      try {
        const snapshot = await makeImageFromView(rootViewRef);
        if (!snapshot) return null;
        if (isTransitioningRef.current || themeModeRef.current !== captureMode) {
          disposeSnapshotLater(snapshot);
          return null;
        }
        const prev = prewarmedRef.current?.snapshot;
        prewarmedRef.current = {
          snapshot,
          themeMode: captureMode,
          capturedAt: Date.now(),
        };
        if (prev && prev !== snapshot) {
          disposeSnapshotLater(prev);
        }
        return snapshot;
      } catch (_err) {
        return null;
      } finally {
        prewarmPromiseRef.current = null;
      }
    })();
    prewarmPromiseRef.current = promise;
    return promise;
  }, [reduceMotion, revealState, langRevealState, disposeSnapshotLater]);

  const finishReveal = useCallback(() => {
    if (cleanupTimerRef.current) {
      clearTimeout(cleanupTimerRef.current);
      cleanupTimerRef.current = null;
    }
    const snap = activeSnapshotRef.current;
    activeSnapshotRef.current = null;
    hasStartedExpansionRef.current = false;
    setRevealState(null);
    isTransitioningRef.current = false;
    disposeSnapshotLater(snap);
  }, [disposeSnapshotLater]);

  const finishLangReveal = useCallback(() => {
    if (langCleanupTimerRef.current) {
      clearTimeout(langCleanupTimerRef.current);
      langCleanupTimerRef.current = null;
    }
    const snap = activeLangSnapshotRef.current;
    activeLangSnapshotRef.current = null;
    setLangRevealState(null);
    langContentProgress.set(1);
    cancelAnimation(langRevealProgress);
    langRevealProgress.set(0);
    isTransitioningRef.current = false;
    if (snap) {
      requestAnimationFrame(() => {
        try {
          snap.dispose?.();
        } catch (_err) {
          // Safe no-op
        }
      });
    }
  }, [langContentProgress, langRevealProgress]);

  const runLanguageTransition = useCallback(
    async (commitFn, targetDir = 'ltr') => {
      if (isTransitioningRef.current) {
        return;
      }

      if (reduceMotion || Platform.OS === 'web' || !rootViewRef.current) {
        commitFn?.();
        return;
      }

      isTransitioningRef.current = true;

      try {
        const win = Dimensions.get('window');
        const metrics = rootMetricsRef.current;
        const width = metrics.width > 0 ? metrics.width : win.width;
        const height = metrics.height > 0 ? metrics.height : win.height;

        // Reuse the pre-warmed drawer snapshot when fresh to skip the
        // ~200ms makeImageFromView capture on tap.
        let snapshot = null;
        const warm = prewarmedRef.current;
        if (
          warm &&
          warm.themeMode === themeModeRef.current &&
          Date.now() - warm.capturedAt < 20000
        ) {
          snapshot = warm.snapshot;
          prewarmedRef.current = null;
        } else {
          invalidateThemeSnapshot();
          snapshot = await makeImageFromView(rootViewRef);
        }
        if (!snapshot) {
          commitFn?.();
          isTransitioningRef.current = false;
          return;
        }

        activeLangSnapshotRef.current = snapshot;
        langRevealProgress.set(0);
        langTargetDirSv.set(targetDir === 'rtl' ? -1 : 1);
        setLangRevealState({ snapshot, width, height, targetDir });

        requestAnimationFrame(() => {
          langContentProgress.set(0);
          commitFn?.();
          requestAnimationFrame(() => {
            langRevealProgress.set(
              withTiming(
                1,
                { duration: DURATION.moderate, easing: EASING.inOut },
                (finished) => {
                  if (finished) {
                    runOnJS(finishLangReveal)();
                  }
                }
              )
            );
            langContentProgress.set(
              withTiming(1, { duration: DURATION.moderate, easing: EASING.enter })
            );
          });
        });

        langCleanupTimerRef.current = setTimeout(
          finishLangReveal,
          DURATION.moderate + 350
        );
      } catch (_err) {
        commitFn?.();
        finishLangReveal();
      }
    },
    [
      reduceMotion,
      invalidateThemeSnapshot,
      langRevealProgress,
      langContentProgress,
      langTargetDirSv,
      finishLangReveal,
    ]
  );

  const getRootMetrics = useCallback(() => rootMetricsRef.current, []);

  useEffect(() => {
    if (!revealState || themeMode === revealState.targetMode) {
      return undefined;
    }
    const frameId = requestAnimationFrame(() => {
      updateSettings({ theme: revealState.targetMode }, { deferSaveMs: 220 });
    });
    return () => cancelAnimationFrame(frameId);
  }, [revealState, themeMode, updateSettings]);

  useLayoutEffect(() => {
    if (
      !revealState ||
      themeMode !== revealState.targetMode ||
      hasStartedExpansionRef.current
    ) {
      return;
    }
    hasStartedExpansionRef.current = true;
    revealRadius.set(
      withTiming(revealState.maxRadius, {
        duration: DURATION.themeReveal,
        easing: EASING.themeReveal,
      })
    );
  }, [revealState, themeMode, revealRadius]);

  const setThemeMode = useCallback(
    (nextMode) => {
      invalidateThemeSnapshot();
      updateSettings({ theme: nextMode === 'dark' ? 'dark' : 'light' });
    },
    [invalidateThemeSnapshot, updateSettings]
  );

  const toggleTheme = useCallback(
    async (originCoords = null) => {
      const now = Date.now();
      const wasInterrupt = isTransitioningRef.current;
      if (wasInterrupt) {
        if (now - transitionStartedAtRef.current < 140) {
          return;
        }
        if (cleanupTimerRef.current) {
          clearTimeout(cleanupTimerRef.current);
          cleanupTimerRef.current = null;
        }
        cancelAnimation(revealRadius);
        hasStartedExpansionRef.current = false;
      }

      const nextMode = themeMode === 'dark' ? 'light' : 'dark';
      const nextTarget = nextMode === 'dark' ? 1 : 0;

      themeSwitchProgress.set(
        reduceMotion ? nextTarget : withSpring(nextTarget, SPRING.snappy)
      );

      if (reduceMotion || Platform.OS === 'web' || !rootViewRef.current) {
        invalidateThemeSnapshot();
        updateSettings({ theme: nextMode });
        isTransitioningRef.current = false;
        return;
      }

      isTransitioningRef.current = true;
      transitionStartedAtRef.current = now;

      try {
        const win = Dimensions.get('window');
        const metrics = rootMetricsRef.current;
        const width = metrics.width > 0 ? metrics.width : win.width;
        const height = metrics.height > 0 ? metrics.height : win.height;

        const hasRootCoords =
          originCoords &&
          originCoords.space === 'root' &&
          Number.isFinite(originCoords.cx) &&
          Number.isFinite(originCoords.cy);
        const hasWindowCoords =
          originCoords &&
          Number.isFinite(originCoords.x) &&
          Number.isFinite(originCoords.y);
        const rawCx = hasRootCoords
          ? originCoords.cx
          : hasWindowCoords
            ? originCoords.x - metrics.rx
            : width / 2;
        const rawCy = hasRootCoords
          ? originCoords.cy
          : hasWindowCoords
            ? originCoords.y - metrics.ry
            : height / 2;
        const cx = Math.max(0, Math.min(rawCx, width));
        const cy = Math.max(0, Math.min(rawCy, height));
        const maxRadius = computeMaxRevealRadius(cx, cy, width, height);
        const switchRect = originCoords?.hasExactRect ? originCoords.switchRect : null;

        let snapshot = null;
        const warm = prewarmedRef.current;
        if (
          !wasInterrupt &&
          warm &&
          warm.themeMode === themeMode &&
          now - warm.capturedAt < 20000
        ) {
          snapshot = warm.snapshot;
          prewarmedRef.current = null;
        } else {
          invalidateThemeSnapshot();
          snapshot = await makeImageFromView(rootViewRef);
        }

        if (!snapshot) {
          updateSettings({ theme: nextMode });
          isTransitioningRef.current = false;
          return;
        }

        const prevActive = activeSnapshotRef.current;
        activeSnapshotRef.current = snapshot;
        if (prevActive && prevActive !== snapshot) {
          disposeSnapshotLater(prevActive);
        }

        hasStartedExpansionRef.current = false;
        revealRadius.set(2);
        setRevealState({
          snapshot,
          cx,
          cy,
          width,
          height,
          maxRadius,
          targetMode: nextMode,
          switchRect,
        });

        cleanupTimerRef.current = setTimeout(finishReveal, DURATION.themeReveal + 24);
      } catch (_err) {
        updateSettings({ theme: nextMode });
        finishReveal();
      }
    },
    [
      themeMode,
      reduceMotion,
      updateSettings,
      revealRadius,
      themeSwitchProgress,
      invalidateThemeSnapshot,
      disposeSnapshotLater,
      finishReveal,
    ]
  );

  const value = useMemo(() => {
    const isDark = themeMode === 'dark';
    const colors = isDark ? darkColors : lightColors;
    return {
      themeMode,
      isDark,
      colors,
      spacing: SPACING,
      radius: RADIUS,
      typography: TYPOGRAPHY,
      cardShadow: getCardShadow(isDark, colors.shadow),
      toggleTheme,
      setThemeMode,
      rootViewRef,
      onRootLayout,
      getRootMetrics,
      revealState,
      revealRadius,
      themeSwitchProgress,
      isThemeTransitioning: Boolean(revealState),
      prewarmThemeSnapshot,
      invalidateThemeSnapshot,
      runLanguageTransition,
      langRevealState,
      langRevealProgress,
      langContentProgress,
      langTargetDirSv,
    };
  }, [
    themeMode,
    toggleTheme,
    setThemeMode,
    onRootLayout,
    getRootMetrics,
    revealState,
    revealRadius,
    themeSwitchProgress,
    prewarmThemeSnapshot,
    invalidateThemeSnapshot,
    runLanguageTransition,
    langRevealState,
    langRevealProgress,
    langContentProgress,
    langTargetDirSv,
  ]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
