import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';
import {
  AnimatedPressable,
  DURATION,
  PRESS_SCALE,
  smoothLayout,
  softFadeIn,
  useMotion,
} from '../animations';
import { BRAND_COLORS } from '../constants/colors';
import { AppButton } from '../components/common/AppButton';
import { useAppTheme } from '../hooks/useAppTheme';
import { useSettings } from '../hooks/useSettings';
import { useTranslation } from '../hooks/useTranslation';

const SLIDES = [
  {
    key: 'slide1',
    icon: 'medical-bag',
    badgeIcon: 'time',
    titleKey: 'onboarding.slide1Title',
    bodyKey: 'onboarding.slide1Body',
  },
  {
    key: 'slide2',
    icon: 'calendar-clock',
    badgeIcon: 'notifications',
    titleKey: 'onboarding.slide2Title',
    bodyKey: 'onboarding.slide2Body',
  },
  {
    key: 'slide3',
    icon: 'shield-check',
    badgeIcon: 'lock-closed',
    titleKey: 'onboarding.slide3Title',
    bodyKey: 'onboarding.slide3Body',
  },
];

/**
 * First-launch skippable Onboarding Screen matching MediTrack's clean healthcare aesthetic.
 */
export function OnboardingScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { colors, typography, spacing } = useAppTheme();
  const { completeOnboarding } = useSettings();
  const { rowStyle, t } = useTranslation();
  const { reduceMotion } = useMotion();
  const [activeIndex, setActiveIndex] = useState(0);

  const isLast = activeIndex === SLIDES.length - 1;
  const currentSlide = SLIDES[activeIndex];

  const handleFinish = () => {
    completeOnboarding();
    navigation.replace('MainDrawer');
  };

  const handleNext = () => {
    if (isLast) {
      handleFinish();
    } else {
      setActiveIndex((prev) => prev + 1);
    }
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top + spacing.base,
          paddingBottom: Math.max(insets.bottom, spacing.lg) + spacing.base,
          paddingHorizontal: spacing.xl,
        },
      ]}
    >
      {/* Top Bar: Brand pill & Skip */}
      <View style={[styles.topBar, rowStyle]}>
        <View style={[styles.brandPill, rowStyle, { backgroundColor: colors.secondarySoft }]}>
          <MaterialCommunityIcons name="pill" size={18} color={colors.secondary} />
          <Text style={[typography.caption, { color: colors.primary, fontWeight: '700' }]}>
            {t('appName')}
          </Text>
        </View>

        <AnimatedPressable onPress={handleFinish} scaleTo={PRESS_SCALE.button} activeOpacity={0.75}>
          <Text style={[typography.subtitle, { color: colors.textSecondary }]}>
            {t('common.skip')}
          </Text>
        </AnimatedPressable>
      </View>

      {/* Center Illustration & Copy */}
      <View style={styles.centerContent}>
        <Animated.View
          key={`illust-${currentSlide.key}`}
          entering={reduceMotion ? undefined : softFadeIn(0, DURATION.normal)}
          style={[styles.outerCircle, { backgroundColor: colors.secondarySoft }]}
        >
          <View style={[styles.innerCircle, { backgroundColor: BRAND_COLORS.navy }]}>
            <MaterialCommunityIcons
              name={currentSlide.icon}
              size={64}
              color={BRAND_COLORS.tealLight}
            />
          </View>
          <View
            style={[
              styles.floatingBadge,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            <Ionicons name={currentSlide.badgeIcon} size={22} color={BRAND_COLORS.teal} />
          </View>
        </Animated.View>

        {/* Pagination Dots */}
        <View style={[styles.dotsRow, rowStyle, { marginTop: spacing.xl }]}>
          {SLIDES.map((slide, idx) => {
            const active = idx === activeIndex;
            return (
              <AnimatedPressable
                key={slide.key}
                onPress={() => setActiveIndex(idx)}
                scaleTo={PRESS_SCALE.chip}
                activeOpacity={0.85}
              >
                <Animated.View
                  layout={reduceMotion ? undefined : smoothLayout(DURATION.fast)}
                  style={[
                    styles.dot,
                    {
                      width: active ? 24 : 8,
                      backgroundColor: active ? colors.secondary : colors.border,
                    },
                  ]}
                />
              </AnimatedPressable>
            );
          })}
        </View>

        <Animated.View
          key={`copy-${currentSlide.key}`}
          entering={reduceMotion ? undefined : softFadeIn(40, DURATION.normal)}
          style={styles.copyWrap}
        >
          <Text
            style={[
              typography.h1,
              styles.centeredText,
              { color: colors.textPrimary, marginTop: spacing.xl },
            ]}
          >
            {t(currentSlide.titleKey)}
          </Text>

          <Text
            style={[
              typography.body,
              styles.centeredText,
              { color: colors.textSecondary, marginTop: spacing.md },
            ]}
          >
            {t(currentSlide.bodyKey)}
          </Text>
        </Animated.View>
      </View>

      {/* Bottom CTA */}
      <View style={styles.footer}>
        <AppButton
          title={isLast ? t('common.getStarted') : t('common.next')}
          onPress={handleNext}
          icon={isLast ? 'checkmark-circle-outline' : undefined}
        />
        {!isLast ? (
          <AnimatedPressable
            onPress={handleFinish}
            scaleTo={PRESS_SCALE.button}
            style={styles.skipFooterBtn}
            activeOpacity={0.75}
          >
            <Text style={[typography.bodyMedium, { color: colors.textSecondary }]}>
              {t('common.skip')}
            </Text>
          </AnimatedPressable>
        ) : (
          <View style={styles.skipFooterPlaceholder} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'space-between',
  },
  topBar: {
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandPill: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 99,
  },
  centerContent: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  outerCircle: {
    width: 196,
    height: 196,
    borderRadius: 98,
    alignItems: 'center',
    justifyContent: 'center',
  },
  innerCircle: {
    width: 138,
    height: 138,
    borderRadius: 69,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatingBadge: {
    position: 'absolute',
    bottom: 14,
    right: 16,
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
    shadowColor: '#0B2D5B',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
  },
  dotsRow: {
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    height: 8,
    borderRadius: 99,
  },
  centeredText: {
    textAlign: 'center',
  },
  copyWrap: {
    alignItems: 'center',
  },
  footer: {
    gap: 10,
  },
  skipFooterBtn: {
    alignItems: 'center',
    paddingVertical: 8,
  },
  skipFooterPlaceholder: {
    height: 36,
  },
});
