import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Dimensions, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDrawerProgress, useDrawerStatus } from '@react-navigation/drawer';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, {
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import {
  AnimatedPressable,
  AnimatedSwitch,
  DURATION,
  PRESS_SCALE,
  SPRING,
  fadeSlideIn,
  isValidDrawerSwitchX,
  resolveDrawerSwitchOrigin,
  softFadeOut,
  useMotion,
} from '../../animations';
import { BRAND_COLORS } from '../../constants/colors';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useTranslation } from '../../hooks/useTranslation';

/**
 * Custom Sidebar Drawer Menu featuring the MediTrack Navy/Teal wave header
 * and the 6 core secondary menu items.
 */
export function CustomDrawerContent(props) {
  const { navigation } = props;
  const insets = useSafeAreaInsets();
  const {
    colors,
    isDark,
    toggleTheme,
    getRootMetrics,
    isThemeTransitioning,
    revealState,
    themeSwitchProgress,
    prewarmThemeSnapshot,
    invalidateThemeSnapshot,
    typography,
    spacing,
    radius,
  } = useAppTheme();
  const { language, setLanguage, isRTL, rowStyle, textStyle, chevronForward, t } = useTranslation();
  const { reduceMotion } = useMotion();
  const drawerProgress = useDrawerProgress();
  const drawerStatus = useDrawerStatus();
  const [languageExpanded, setLanguageExpanded] = useState(false);
  const [displayLang, setDisplayLang] = useState(language);
  const [prevLanguage, setPrevLanguage] = useState(language);
  const [langGroupWidth, setLangGroupWidth] = useState(0);
  const themeSwitchRef = useRef(null);
  const switchCoordsRef = useRef(null);
  const wasDrawerOpenRef = useRef(false);
  const langSwitchTimerRef = useRef(null);
  const langSlideSv = useSharedValue(language === 'ar' ? 1 : 0);

  if (language !== prevLanguage) {
    setPrevLanguage(language);
    setDisplayLang(language);
  }

  useEffect(() => {
    const target = displayLang === 'ar' ? 1 : 0;
    langSlideSv.set(reduceMotion ? target : withSpring(target, SPRING.snappy));
  }, [displayLang, reduceMotion, langSlideSv]);

  useEffect(() => {
    return () => {
      if (langSwitchTimerRef.current) {
        clearTimeout(langSwitchTimerRef.current);
      }
    };
  }, []);

  const langPillWidth = langGroupWidth > 14 ? (langGroupWidth - 14) / 2 : 0;

  const langIndicatorStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateX: langSlideSv.value * (langPillWidth + 6),
      },
    ],
  }));

  const handleSelectLanguage = (nextLang) => {
    if (nextLang === displayLang) return;
    setDisplayLang(nextLang);
    if (langSwitchTimerRef.current) {
      clearTimeout(langSwitchTimerRef.current);
    }
    if (reduceMotion) {
      setLanguage(nextLang);
    } else {
      langSwitchTimerRef.current = setTimeout(() => {
        setLanguage(nextLang);
      }, 60);
    }
  };

  const refreshSwitchCoords = useCallback(() => {
    if (!themeSwitchRef.current?.measureInWindow) {
      return;
    }
    const win = Dimensions.get('window');
    const metrics = getRootMetrics?.() || { rx: 0, ry: 0 };
    themeSwitchRef.current.measureInWindow((wx, wy, ww, wh) => {
      if (
        Number.isFinite(wx) &&
        Number.isFinite(wy) &&
        ww > 0 &&
        wh > 0
      ) {
        const rootX = wx + ww / 2 - (metrics.rx || 0);
        const rootY = wy + wh / 2 - (metrics.ry || 0);
        if (isValidDrawerSwitchX(rootX, win.width, isRTL, 300)) {
          switchCoordsRef.current = {
            rootX,
            rootY,
            width: ww,
            height: wh,
            hasExactRect: true,
          };
        }
      }
    });
  }, [getRootMetrics, isRTL]);

  useEffect(() => {
    if (drawerStatus !== 'open') {
      wasDrawerOpenRef.current = false;
      switchCoordsRef.current = null;
      invalidateThemeSnapshot();
      return undefined;
    }

    if (isThemeTransitioning) {
      return undefined;
    }

    if (!wasDrawerOpenRef.current) {
      wasDrawerOpenRef.current = true;
      const t1 = setTimeout(refreshSwitchCoords, 140);
      const t2 = setTimeout(refreshSwitchCoords, 310);
      const t3 = setTimeout(() => {
        prewarmThemeSnapshot();
      }, 330);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
        clearTimeout(t3);
      };
    }

    const warmDelay = languageExpanded ? 180 : 70;
    const tWarm = setTimeout(() => {
      refreshSwitchCoords();
      prewarmThemeSnapshot();
    }, warmDelay);
    return () => clearTimeout(tWarm);
  }, [
    drawerStatus,
    isThemeTransitioning,
    languageExpanded,
    language,
    refreshSwitchCoords,
    prewarmThemeSnapshot,
    invalidateThemeSnapshot,
  ]);

  const handleThemeToggle = (event, fromSwitch = false) => {
    const touchCoords = {
      pageX: event?.nativeEvent?.pageX,
      pageY: event?.nativeEvent?.pageY,
      fromSwitch,
    };
    const win = Dimensions.get('window');
    const metrics = getRootMetrics?.() || { rx: 0, ry: 0 };

    if (switchCoordsRef.current?.hasExactRect) {
      const origin = resolveDrawerSwitchOrigin({
        cachedCoords: switchCoordsRef.current,
        touchCoords,
        rootOffset: metrics,
        windowWidth: win.width,
        windowHeight: win.height,
        isRTL,
        isDark,
        drawerWidth: 300,
      });
      toggleTheme(origin);
      return;
    }

    if (themeSwitchRef.current?.measureInWindow) {
      themeSwitchRef.current.measureInWindow((wx, wy, ww, wh) => {
        const measuredRect =
          Number.isFinite(wx) && Number.isFinite(wy) && ww > 0 && wh > 0
            ? { wx, wy, ww, wh }
            : null;
        const origin = resolveDrawerSwitchOrigin({
          measuredRect,
          cachedCoords: switchCoordsRef.current,
          touchCoords,
          rootOffset: metrics,
          windowWidth: win.width,
          windowHeight: win.height,
          isRTL,
          isDark,
          drawerWidth: 300,
        });
        if (measuredRect) {
          const rootX = wx + ww / 2 - (metrics.rx || 0);
          const rootY = wy + wh / 2 - (metrics.ry || 0);
          if (isValidDrawerSwitchX(rootX, win.width, isRTL, 300)) {
            switchCoordsRef.current = {
              rootX,
              rootY,
              width: ww,
              height: wh,
              hasExactRect: true,
            };
          }
        }
        toggleTheme(origin);
      });
      return;
    }

    const origin = resolveDrawerSwitchOrigin({
      cachedCoords: switchCoordsRef.current,
      touchCoords,
      rootOffset: metrics,
      windowWidth: win.width,
      windowHeight: win.height,
      isRTL,
      isDark,
      drawerWidth: 300,
    });
    toggleTheme(origin);
  };

  const brandAnimatedStyle = useAnimatedStyle(() => {
    if (reduceMotion) return {};
    const p = drawerProgress.value;
    return {
      opacity: interpolate(p, [0, 1], [0.65, 1]),
      transform: [{ scale: interpolate(p, [0, 1], [0.93, 1]) }],
    };
  });

  const menuAnimatedStyle = useAnimatedStyle(() => {
    if (reduceMotion) return {};
    const p = drawerProgress.value;
    const offset = isRTL ? 14 : -14;
    return {
      opacity: interpolate(p, [0, 1], [0.55, 1]),
      transform: [{ translateX: interpolate(p, [0, 1], [offset, 0]) }],
    };
  });

  const closeAndNavigate = (routeName, params) => {
    navigation.closeDrawer();
    navigation.navigate(routeName, params);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.surface }]}>
      {/* Navy Branded Header with Curved Teal/Surface Wave */}
      <View
        style={[
          styles.headerContainer,
          {
            backgroundColor: BRAND_COLORS.navy,
            paddingTop: insets.top + spacing.lg,
          },
        ]}
      >
        <Animated.View style={[styles.brandCenter, brandAnimatedStyle]}>
          <View style={styles.emblemCircle}>
            <MaterialCommunityIcons name="pill" size={30} color={BRAND_COLORS.teal} />
            <View style={styles.clockMiniBadge}>
              <Ionicons name="time" size={13} color={BRAND_COLORS.navy} />
            </View>
          </View>

          <Text style={[typography.h2, styles.brandTitle]}>
            <Text style={{ color: '#FFFFFF' }}>Medi</Text>
            <Text style={{ color: BRAND_COLORS.teal }}>Track</Text>
          </Text>
          <Text style={[typography.bodySmall, styles.brandSubtitle]}>
            {t('drawerTagline')}
          </Text>
        </Animated.View>

        <Svg
          width="100%"
          height={48}
          viewBox="0 0 300 48"
          preserveAspectRatio="none"
          style={styles.waveSvg}
        >
          <Path
            d="M0,10 C95,34 205,-2 300,18 L300,48 L0,48 Z"
            fill={BRAND_COLORS.teal}
            opacity={0.95}
          />
          <Path
            d="M0,24 C95,48 205,12 300,32 L300,48 L0,48 Z"
            fill={colors.surface}
          />
        </Svg>
      </View>

      {/* Menu Items */}
      <ScrollView
        showsVerticalScrollIndicator={false}
        onScrollBeginDrag={invalidateThemeSnapshot}
        onScrollEndDrag={() => {
          refreshSwitchCoords();
          prewarmThemeSnapshot();
        }}
        onMomentumScrollEnd={() => {
          refreshSwitchCoords();
          prewarmThemeSnapshot();
        }}
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: spacing.base, paddingTop: spacing.sm },
        ]}
      >
        <Animated.View style={menuAnimatedStyle}>
        {/* 1. History */}
        <DrawerItemRow
          icon="time-outline"
          label={t('drawer.history')}
          onPress={() => closeAndNavigate('MainTabs', { screen: 'History' })}
          colors={colors}
          typography={typography}
          rowStyle={rowStyle}
          textStyle={textStyle}
          trailing={<Ionicons name={chevronForward} size={18} color={colors.textMuted} />}
        />

        {/* 2. Dark / Light Mode */}
        <DrawerItemRow
          icon={isDark ? 'moon' : 'sunny-outline'}
          label={t('drawer.darkLightMode')}
          onPress={(e) => handleThemeToggle(e, false)}
          onPressIn={refreshSwitchCoords}
          pressDelay={0}
          colors={colors}
          typography={typography}
          rowStyle={rowStyle}
          textStyle={textStyle}
          trailing={
            <View
              ref={themeSwitchRef}
              collapsable={false}
              onLayout={refreshSwitchCoords}
              style={{ opacity: revealState?.switchRect ? 0 : 1 }}
            >
              <AnimatedSwitch
                value={isDark}
                progressSv={themeSwitchProgress}
                interactive={true}
                onPressIn={refreshSwitchCoords}
                onValueChange={(_next, event) => handleThemeToggle(event, true)}
                accessibilityLabel={t('drawer.darkLightMode')}
              />
            </View>
          }
        />

        {/* 3. Language (English / Arabic) */}
        <View>
          <DrawerItemRow
            icon="globe-outline"
            label={t('drawer.language')}
            onPress={() => setLanguageExpanded((prev) => !prev)}
            colors={colors}
            typography={typography}
            rowStyle={rowStyle}
            textStyle={textStyle}
            trailing={
              <View style={[styles.langValueWrap, rowStyle]}>
                <Text style={[typography.bodySmall, { color: colors.textSecondary }]}>
                  {language === 'ar' ? t('drawer.arabic') : t('drawer.english')}
                </Text>
                <Ionicons
                  name={languageExpanded ? 'chevron-down' : chevronForward}
                  size={17}
                  color={colors.textMuted}
                />
              </View>
            }
          />

          {languageExpanded ? (
            <Animated.View
              entering={reduceMotion ? undefined : fadeSlideIn(0, { distance: 6, duration: DURATION.fast })}
              exiting={reduceMotion ? undefined : softFadeOut(DURATION.instant)}
              onLayout={(e) => setLangGroupWidth(e.nativeEvent.layout.width)}
              style={[
                styles.langPillGroup,
                {
                  backgroundColor: colors.surfaceSecondary,
                  borderRadius: radius.md,
                  marginBottom: spacing.sm,
                },
              ]}
            >
              {langPillWidth > 0 ? (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.langActiveIndicator,
                    {
                      width: langPillWidth,
                      backgroundColor: colors.primaryButton,
                      borderRadius: radius.sm,
                    },
                    langIndicatorStyle,
                  ]}
                />
              ) : null}

              <AnimatedPressable
                onPress={() => handleSelectLanguage('en')}
                scaleTo={PRESS_SCALE.chip}
                activeOpacity={0.88}
                style={[styles.langPill, { borderRadius: radius.sm }]}
              >
                <Text
                  style={[
                    typography.bodySmall,
                    {
                      color: displayLang === 'en' ? '#FFFFFF' : colors.textSecondary,
                      fontWeight: displayLang === 'en' ? '700' : '500',
                    },
                  ]}
                >
                  {t('drawer.english')}
                </Text>
              </AnimatedPressable>

              <AnimatedPressable
                onPress={() => handleSelectLanguage('ar')}
                scaleTo={PRESS_SCALE.chip}
                activeOpacity={0.88}
                style={[styles.langPill, { borderRadius: radius.sm }]}
              >
                <Text
                  style={[
                    typography.bodySmall,
                    {
                      color: displayLang === 'ar' ? '#FFFFFF' : colors.textSecondary,
                      fontWeight: displayLang === 'ar' ? '700' : '500',
                    },
                  ]}
                >
                  {t('drawer.arabic')}
                </Text>
              </AnimatedPressable>
            </Animated.View>
          ) : null}
        </View>

        {/* 4. Alarm Tone */}
        <DrawerItemRow
          icon="notifications-outline"
          label={t('drawer.alarmTone')}
          onPress={() => closeAndNavigate('AlarmTone')}
          colors={colors}
          typography={typography}
          rowStyle={rowStyle}
          textStyle={textStyle}
          trailing={<Ionicons name={chevronForward} size={18} color={colors.textMuted} />}
        />

        {/* 5. Water Tracker */}
        <DrawerItemRow
          icon="water-outline"
          label={t('drawer.waterTracker')}
          onPress={() => closeAndNavigate('WaterTracker')}
          colors={colors}
          typography={typography}
          rowStyle={rowStyle}
          textStyle={textStyle}
          trailing={<Ionicons name={chevronForward} size={18} color={colors.textMuted} />}
        />

        {/* 6. Health Tips */}
        <DrawerItemRow
          icon="heart-outline"
          label={t('drawer.healthTips')}
          onPress={() => closeAndNavigate('HealthTips')}
          colors={colors}
          typography={typography}
          rowStyle={rowStyle}
          textStyle={textStyle}
          trailing={<Ionicons name={chevronForward} size={18} color={colors.textMuted} />}
        />

        {/* 7. About MediTrack */}
        <DrawerItemRow
          icon="information-circle-outline"
          label={t('drawer.about')}
          onPress={() => closeAndNavigate('About')}
          colors={colors}
          typography={typography}
          rowStyle={rowStyle}
          textStyle={textStyle}
          trailing={<Ionicons name={chevronForward} size={18} color={colors.textMuted} />}
        />
        </Animated.View>
      </ScrollView>

      {/* Footer Version */}
      <View
        style={[
          styles.footer,
          {
            borderTopColor: colors.border,
            paddingBottom: Math.max(insets.bottom, spacing.base),
          },
        ]}
      >
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          {t('versionLabel', { version: '1.0.0' })}
        </Text>
      </View>
    </View>
  );
}

function DrawerItemRow({
  icon,
  label,
  onPress,
  onPressIn,
  pressDelay,
  trailing,
  colors,
  typography,
  rowStyle,
  textStyle,
}) {
  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={onPressIn}
      pressDelay={pressDelay}
      scaleTo={PRESS_SCALE.card}
      activeOpacity={0.86}
      style={[styles.menuRow, rowStyle]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View style={[styles.menuLeft, rowStyle]}>
        <View style={[styles.menuIconWrap, { backgroundColor: colors.surfaceSecondary }]}>
          <Ionicons name={icon} size={20} color={colors.primary} />
        </View>
        <Text
          numberOfLines={1}
          style={[typography.bodyMedium, styles.menuLabel, textStyle, { color: colors.textPrimary }]}
        >
          {label}
        </Text>
      </View>
      {trailing}
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  headerContainer: {
    width: '100%',
    paddingBottom: 0,
  },
  brandCenter: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  emblemCircle: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  clockMiniBadge: {
    position: 'absolute',
    bottom: 6,
    right: 6,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  brandSubtitle: {
    color: 'rgba(255, 255, 255, 0.78)',
    marginTop: 2,
  },
  waveSvg: {
    width: '100%',
    marginBottom: -1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  menuRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 4,
    gap: 10,
  },
  menuLeft: {
    flex: 1,
    alignItems: 'center',
    gap: 12,
  },
  menuIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuLabel: {
    flex: 1,
  },
  langValueWrap: {
    alignItems: 'center',
    gap: 4,
  },
  langPillGroup: {
    position: 'relative',
    flexDirection: 'row',
    direction: 'ltr',
    padding: 4,
    gap: 6,
    marginHorizontal: 8,
  },
  langActiveIndicator: {
    position: 'absolute',
    top: 4,
    bottom: 4,
    left: 4,
  },
  langPill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  footer: {
    borderTopWidth: 1,
    paddingTop: 14,
    alignItems: 'center',
  },
});
