import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated from 'react-native-reanimated';
import {
  AnimatedPressable,
  DURATION,
  PRESS_SCALE,
  ScreenTransitionView,
  fadeSlideIn,
  smoothLayout,
  useMotion,
} from '../animations';
import {
  HEALTH_TIPS,
  MEDICATION_DOS_AND_DONTS,
} from '../constants/healthTipsData';
import { AppHeader } from '../components/common/AppHeader';
import { AppCard } from '../components/common/AppCard';
import { useAppTheme } from '../hooks/useAppTheme';
import { useTranslation } from '../hooks/useTranslation';

const TIP_IMAGES = {
  tip_hydration: require('../../assets/images/tips/tip_hydration.jpg'),
  tip_adherence: require('../../assets/images/tips/tip_adherence.jpg'),
  tip_sleep: require('../../assets/images/tips/tip_sleep.jpg'),
  tip_nutrition: require('../../assets/images/tips/tip_nutrition.jpg'),
  tip_no_self_med: require('../../assets/images/tips/tip_no_self_med.jpg'),
  tip_exercise: require('../../assets/images/tips/tip_exercise.jpg'),
  tip_habits: require('../../assets/images/tips/tip_habits.jpg'),
  tip_storage: require('../../assets/images/tips/tip_storage.jpg'),
};

/**
 * Health Tips Screen:
 * 1. Horizontally swipeable Daily Health Tip photo carousel
 * 2. Medication Safety Do's & Don'ts quick guide
 */
export function HealthTipsScreen() {
  const { width: windowWidth } = useWindowDimensions();
  const { colors, typography, spacing, radius } = useAppTheme();
  const { language, isRTL, rowStyle, textStyle, t } = useTranslation();
  const { reduceMotion } = useMotion();

  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [slideWidth, setSlideWidth] = useState(
    Math.max(240, windowWidth - spacing.base * 4 - 2)
  );

  const carouselRef = useRef(null);
  const featuredIndexRef = useRef(featuredIndex);

  useEffect(() => {
    featuredIndexRef.current = featuredIndex;
  }, [featuredIndex]);

  const orderedTips = useMemo(
    () => (isRTL ? [...HEALTH_TIPS].reverse() : HEALTH_TIPS),
    [isRTL]
  );

  const scrollToTip = useCallback(
    (targetIndex, animated = true) => {
      if (!carouselRef.current || slideWidth <= 0) return;
      const page = isRTL ? HEALTH_TIPS.length - 1 - targetIndex : targetIndex;
      carouselRef.current.scrollTo({ x: page * slideWidth, y: 0, animated });
      setFeaturedIndex(targetIndex);
    },
    [isRTL, slideWidth]
  );

  useEffect(() => {
    if (!carouselRef.current || slideWidth <= 0) return;
    const page = isRTL
      ? HEALTH_TIPS.length - 1 - featuredIndexRef.current
      : featuredIndexRef.current;
    const timer = setTimeout(() => {
      carouselRef.current?.scrollTo({ x: page * slideWidth, y: 0, animated: false });
    }, 0);
    return () => clearTimeout(timer);
  }, [slideWidth, isRTL]);

  const handleViewportLayout = (event) => {
    const measured = Math.floor(event.nativeEvent.layout.width);
    if (measured > 0 && Math.abs(measured - slideWidth) > 1) {
      setSlideWidth(measured);
    }
  };

  const handleMomentumScrollEnd = (event) => {
    if (slideWidth <= 0) return;
    const offsetX = event.nativeEvent.contentOffset.x;
    const page = Math.max(0, Math.min(HEALTH_TIPS.length - 1, Math.round(offsetX / slideWidth)));
    const actualIndex = isRTL ? HEALTH_TIPS.length - 1 - page : page;
    setFeaturedIndex(actualIndex);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppHeader title={t('healthTips.title')} showBack />

      <ScreenTransitionView>
        <ScrollView
          contentContainerStyle={{
            padding: spacing.base,
            gap: spacing.base,
            paddingBottom: spacing.xxl,
          }}
          showsVerticalScrollIndicator={false}
        >
        {/* 1. Featured Swipeable Daily Health Tip Hero Card */}
        <AppCard style={{ gap: spacing.md }}>
          <View style={[styles.heroTopRow, rowStyle]}>
            <View
              style={[
                styles.dailyBadge,
                rowStyle,
                { backgroundColor: colors.statusTakenBg, borderRadius: radius.pill },
              ]}
            >
              <Ionicons name="checkmark-circle" size={16} color={colors.statusTaken} />
              <Text style={[typography.caption, { color: colors.statusTaken, fontWeight: '700' }]}>
                {t('healthTips.wellnessTip')}
              </Text>
            </View>

            <View style={[styles.heroRightMeta, rowStyle]}>
              <View
                style={[
                  styles.counterPill,
                  { backgroundColor: colors.surfaceSecondary, borderRadius: radius.pill },
                ]}
              >
                <Text style={[typography.caption, { color: colors.textSecondary, fontWeight: '700' }]}>
                  {`${featuredIndex + 1} / ${HEALTH_TIPS.length}`}
                </Text>
              </View>
            </View>
          </View>

          <View onLayout={handleViewportLayout} style={styles.carouselViewport}>
            <ScrollView
              ref={carouselRef}
              horizontal
              pagingEnabled
              nestedScrollEnabled
              directionalLockEnabled
              showsHorizontalScrollIndicator={false}
              decelerationRate="fast"
              onMomentumScrollEnd={handleMomentumScrollEnd}
            >
              {orderedTips.map((tip) => {
                const content = tip[language] || tip.en;
                const heroImage = TIP_IMAGES[tip.id];
                return (
                  <View key={tip.id} style={[styles.slidePage, { width: slideWidth, gap: spacing.md }]}>
                    <View
                      style={[
                        styles.illustrationBanner,
                        {
                          backgroundColor: colors.surfaceSecondary,
                          borderRadius: radius.lg,
                        },
                      ]}
                    >
                      <Image source={heroImage} style={styles.heroImage} resizeMode="cover" />
                    </View>

                    <View style={{ gap: 6 }}>
                      <Text
                        style={[
                          typography.caption,
                          textStyle,
                          { color: colors.secondary, fontWeight: '700' },
                        ]}
                      >
                        {content.categoryLabel}
                      </Text>
                      <Text style={[typography.h2, textStyle, { color: colors.textPrimary }]}>
                        {content.title}
                      </Text>
                      <Text
                        style={[
                          typography.bodySmall,
                          textStyle,
                          { color: colors.textSecondary, lineHeight: 21 },
                        ]}
                      >
                        {content.summary}
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.takeawaysBox,
                        {
                          backgroundColor: colors.surfaceSecondary,
                          borderRadius: radius.md,
                          padding: spacing.md,
                          gap: spacing.sm,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          typography.caption,
                          textStyle,
                          { color: colors.textPrimary, fontWeight: '700' },
                        ]}
                      >
                        {t('healthTips.keyTakeaways')}
                      </Text>
                      {content.takeaways.map((point, idx) => (
                        <View key={`${tip.id}-hero-${idx}`} style={[styles.takeawayRow, rowStyle]}>
                          <Ionicons name="checkmark-circle" size={16} color={colors.statusTaken} />
                          <Text
                            style={[
                              typography.bodySmall,
                              textStyle,
                              { color: colors.textSecondary, flex: 1, lineHeight: 19 },
                            ]}
                          >
                            {point}
                          </Text>
                        </View>
                      ))}
                    </View>
                  </View>
                );
              })}
            </ScrollView>
          </View>

          <View style={[styles.dotsRow, rowStyle]}>
            {HEALTH_TIPS.map((item, idx) => {
              const active = idx === featuredIndex;
              return (
                <AnimatedPressable
                  key={item.id}
                  onPress={() => scrollToTip(idx, true)}
                  scaleTo={PRESS_SCALE.chip}
                  hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                >
                  <Animated.View
                    layout={reduceMotion ? undefined : smoothLayout(DURATION.fast)}
                    style={[
                      styles.dot,
                      {
                        width: active ? 22 : 7,
                        backgroundColor: active ? colors.secondary : colors.border,
                      },
                    ]}
                  />
                </AnimatedPressable>
              );
            })}
          </View>
        </AppCard>

        {/* 2. Medication Safety: Do's & Don'ts */}
        <View style={{ gap: spacing.md }}>
          <View>
            <Text style={[typography.h3, textStyle, { color: colors.textPrimary }]}>
              {t('healthTips.dosDontsTitle')}
            </Text>
            <Text style={[typography.caption, textStyle, { color: colors.textSecondary, marginTop: 2 }]}>
              {t('healthTips.dosDontsSubtitle')}
            </Text>
          </View>

          {MEDICATION_DOS_AND_DONTS.map((item, idx) => {
            const content = item[language] || item.en;
            return (
              <AppCard
                key={item.id}
                entering={reduceMotion ? undefined : fadeSlideIn(idx)}
                style={{ gap: spacing.sm }}
              >
                <View style={[styles.safetyHeader, rowStyle]}>
                  <View
                    style={[
                      styles.safetyIconWrap,
                      { backgroundColor: colors.secondarySoft, borderRadius: radius.sm + 2 },
                    ]}
                  >
                    <Ionicons name={item.icon} size={18} color={colors.secondary} />
                  </View>
                  <Text style={[typography.subtitle, textStyle, { color: colors.textPrimary, flex: 1 }]}>
                    {content.title}
                  </Text>
                </View>

                {/* DO */}
                <View
                  style={[
                    styles.ruleBox,
                    rowStyle,
                    { backgroundColor: colors.statusTakenBg, borderRadius: radius.md },
                  ]}
                >
                  <Ionicons name="checkmark-circle" size={18} color={colors.statusTaken} />
                  <View style={{ flex: 1 }}>
                    <Text style={[typography.caption, textStyle, { color: colors.statusTaken, fontWeight: '800' }]}>
                      {t('healthTips.doLabel')}
                    </Text>
                    <Text style={[typography.bodySmall, textStyle, { color: colors.textPrimary, marginTop: 1, lineHeight: 19 }]}>
                      {content.doText}
                    </Text>
                  </View>
                </View>

                {/* DON'T */}
                <View
                  style={[
                    styles.ruleBox,
                    rowStyle,
                    { backgroundColor: colors.statusMissedBg, borderRadius: radius.md },
                  ]}
                >
                  <Ionicons name="close-circle" size={18} color={colors.statusMissed} />
                  <View style={{ flex: 1 }}>
                    <Text style={[typography.caption, textStyle, { color: colors.statusMissed, fontWeight: '800' }]}>
                      {t('healthTips.dontLabel')}
                    </Text>
                    <Text style={[typography.bodySmall, textStyle, { color: colors.textPrimary, marginTop: 1, lineHeight: 19 }]}>
                      {content.dontText}
                    </Text>
                  </View>
                </View>
              </AppCard>
            );
          })}
        </View>

        {/* General Educational Disclaimer */}
        <AppCard style={{ backgroundColor: colors.secondarySoft }}>
          <View style={[styles.noticeRow, rowStyle]}>
            <Ionicons name="information-circle" size={20} color={colors.secondary} />
            <Text
              style={[
                typography.caption,
                textStyle,
                { color: colors.textPrimary, flex: 1, lineHeight: 18 },
              ]}
            >
              {t('healthTips.disclaimer')}
            </Text>
          </View>
        </AppCard>
      </ScrollView>
      </ScreenTransitionView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  heroTopRow: {
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  dailyBadge: {
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  heroRightMeta: {
    alignItems: 'center',
    gap: 8,
  },
  counterPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  carouselViewport: {
    width: '100%',
    overflow: 'hidden',
  },
  slidePage: {
    justifyContent: 'flex-start',
  },
  illustrationBanner: {
    height: 158,
    overflow: 'hidden',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  takeawaysBox: {},
  takeawayRow: {
    alignItems: 'flex-start',
    gap: 8,
  },
  dotsRow: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 4,
  },
  dot: {
    height: 7,
    borderRadius: 99,
  },
  safetyHeader: {
    alignItems: 'center',
    gap: 10,
    marginBottom: 2,
  },
  safetyIconWrap: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ruleBox: {
    alignItems: 'flex-start',
    gap: 10,
    padding: 11,
  },
  noticeRow: {
    alignItems: 'flex-start',
    gap: 10,
  },
});
