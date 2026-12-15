import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { AnimatedPressable, DURATION, PRESS_SCALE, SPRING, useMotion } from '../../animations';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useTranslation } from '../../hooks/useTranslation';

const INDICATOR_WIDTH = 28;

const TAB_ICONS = {
  Home: { active: 'home', inactive: 'home-outline', labelKey: 'tabs.home' },
  MyMedicines: { active: 'medkit', inactive: 'medkit-outline', labelKey: 'tabs.medicines' },
  Schedule: { active: 'calendar', inactive: 'calendar-outline', labelKey: 'tabs.schedule' },
  History: { active: 'time', inactive: 'time-outline', labelKey: 'tabs.history' },
};

/**
 * Custom Bottom Tab Bar supporting Light/Dark themes, runtime RTL ordering,
 * sliding spring active indicator, and subtle icon focus animation.
 */
export function CustomBottomTabBar({ state, descriptors, navigation }) {
  const insets = useSafeAreaInsets();
  const { colors, typography, cardShadow } = useAppTheme();
  const { isRTL, rowStyle, t } = useTranslation();
  const { reduceMotion } = useMotion();

  const [rowWidth, setRowWidth] = useState(0);
  const tabCount = Math.max(1, state.routes.length);
  const tabWidth = rowWidth > 0 ? rowWidth / tabCount : 0;
  const visualIndex = isRTL ? tabCount - 1 - state.index : state.index;

  const indicatorPos = useSharedValue(visualIndex);

  useEffect(() => {
    indicatorPos.set(
      reduceMotion ? visualIndex : withSpring(visualIndex, SPRING.snappy)
    );
  }, [visualIndex, reduceMotion, indicatorPos]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX:
          indicatorPos.value * tabWidth + (tabWidth - INDICATOR_WIDTH) / 2,
      },
    ],
  }));

  return (
    <View
      style={[
        styles.container,
        cardShadow,
        {
          backgroundColor: colors.tabBarBg,
          borderTopColor: colors.border,
          paddingBottom: Math.max(insets.bottom, 8),
        },
      ]}
    >
      <View
        style={[styles.tabRow, rowStyle]}
        onLayout={(e) => setRowWidth(e.nativeEvent.layout.width)}
      >
        {tabWidth > 0 ? (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.activeIndicator,
              { backgroundColor: colors.secondary },
              indicatorStyle,
            ]}
          />
        ) : null}

        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;
          const meta = TAB_ICONS[route.name] || {
            active: 'ellipse',
            inactive: 'ellipse-outline',
            labelKey: route.name,
          };

          const label = t(meta.labelKey);

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name, route.params);
            }
          };

          const onLongPress = () => {
            navigation.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <TabBarButton
              key={route.key}
              isFocused={isFocused}
              meta={meta}
              label={label}
              accessibilityLabel={options.tabBarAccessibilityLabel || label}
              colors={colors}
              typography={typography}
              reduceMotion={reduceMotion}
              onPress={onPress}
              onLongPress={onLongPress}
            />
          );
        })}
      </View>
    </View>
  );
}

function TabBarButton({
  isFocused,
  meta,
  label,
  accessibilityLabel,
  colors,
  typography,
  reduceMotion,
  onPress,
  onLongPress,
}) {
  const color = isFocused ? colors.tabActive : colors.tabInactive;
  const focusVal = useSharedValue(isFocused ? 1 : 0);

  useEffect(() => {
    const target = isFocused ? 1 : 0;
    focusVal.set(
      reduceMotion
        ? target
        : isFocused
          ? withSpring(target, SPRING.snappy)
          : withTiming(target, { duration: DURATION.fast })
    );
  }, [isFocused, reduceMotion, focusVal]);

  const iconAnimatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateY: -1.5 * focusVal.value },
      { scale: 1 + 0.08 * focusVal.value },
    ],
  }));

  return (
    <AnimatedPressable
      accessibilityRole="tab"
      accessibilityState={isFocused ? { selected: true } : {}}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onLongPress={onLongPress}
      scaleTo={PRESS_SCALE.chip}
      activeOpacity={0.85}
      style={styles.tabItem}
    >
      <Animated.View style={iconAnimatedStyle}>
        <Ionicons
          name={isFocused ? meta.active : meta.inactive}
          size={22}
          color={color}
        />
      </Animated.View>
      <Text
        numberOfLines={1}
        style={[
          typography.caption,
          {
            color,
            fontWeight: isFocused ? '700' : '500',
            marginTop: 3,
          },
        ]}
      >
        {label}
      </Text>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  container: {
    borderTopWidth: 1,
    paddingTop: 6,
  },
  tabRow: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 8,
    paddingBottom: 4,
  },
  activeIndicator: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: INDICATOR_WIDTH,
    height: 3,
    borderRadius: 99,
  },
});
