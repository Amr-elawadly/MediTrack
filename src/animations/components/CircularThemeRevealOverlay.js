import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { Canvas, Circle, Group, Image, Mask, Rect } from '@shopify/react-native-skia';
import { AnimatedSwitch } from './AnimatedSwitch';

/**
 * Single persistent warm Skia Canvas overlay handling both:
 * 1. Expanding circular Dark/Light Mode reveal from exact toggle coordinates.
 * 2. Smooth cross-dissolve + directional glide when toggling EN <-> AR language.
 * Keeping the Canvas mounted (with 0 children when idle) avoids Android's ~120ms
 * TextureView/GL surface cold-start delay on toggle.
 */
export function CircularThemeRevealOverlay({
  revealState,
  radiusSv,
  switchProgressSv,
  langRevealState,
  langProgressSv,
}) {
  const hasThemeReveal = Boolean(revealState && revealState.snapshot);
  const hasLangReveal = Boolean(!hasThemeReveal && langRevealState && langRevealState.snapshot);
  const isActive = hasThemeReveal || hasLangReveal;

  const containerAnimatedStyle = useAnimatedStyle(() => {
    // Always applied (never removed) so Reanimated never leaves a stale
    // opacity: 0 on the native view after a language cross-dissolve ends.
    const dirSign = langRevealState?.targetDir === 'rtl' ? 1 : -1;
    const p = langProgressSv ? langProgressSv.value : 0;
    return {
      opacity: 1 - p,
      transform: [
        { translateX: dirSign * 14 * p },
        { scale: 1 + 0.012 * p },
      ],
    };
  });

  if (Platform.OS === 'web') {
    return null;
  }

  return (
    <View
      pointerEvents="none"
      collapsable={false}
      style={[StyleSheet.absoluteFill, { opacity: isActive ? 1 : 0 }]}
    >
    <Animated.View
      pointerEvents="none"
      collapsable={false}
      style={[StyleSheet.absoluteFill, containerAnimatedStyle]}
    >
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        {hasThemeReveal ? (
          <Mask
            mode="luminance"
            mask={
              <Group>
                <Rect
                  x={0}
                  y={0}
                  width={revealState.width}
                  height={revealState.height}
                  color="white"
                />
                <Circle
                  cx={revealState.cx}
                  cy={revealState.cy}
                  r={radiusSv}
                  color="black"
                />
              </Group>
            }
          >
            <Image
              image={revealState.snapshot}
              x={0}
              y={0}
              width={revealState.width}
              height={revealState.height}
              fit="fill"
            />
          </Mask>
        ) : hasLangReveal ? (
          <Image
            image={langRevealState.snapshot}
            x={0}
            y={0}
            width={langRevealState.width}
            height={langRevealState.height}
            fit="fill"
          />
        ) : null}
      </Canvas>
      {hasThemeReveal && revealState.switchRect ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: revealState.switchRect.x,
            top: revealState.switchRect.y,
          }}
        >
          <AnimatedSwitch
            value={revealState.targetMode === 'dark'}
            progressSv={switchProgressSv}
            interactive={false}
          />
        </View>
      ) : null}
    </Animated.View>
    </View>
  );
}
