import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DrawerActions, useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { AnimatedPressable, PRESS_SCALE } from '../../animations';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useTranslation } from '../../hooks/useTranslation';

/**
 * Branded Navy top bar with safe-area padding, RTL-aware navigation controls,
 * and optional right-hand icon actions.
 */
export function AppHeader({
  title,
  showMenu = false,
  showBack = false,
  onBackPress,
  rightActions = [],
  centerTitle = true,
}) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { colors, typography, spacing } = useAppTheme();
  const { rowStyle, chevronBack, t } = useTranslation();

  const handleMenuPress = () => {
    navigation.dispatch(DrawerActions.openDrawer());
  };

  const handleBackPress = () => {
    if (onBackPress) {
      onBackPress();
    } else if (navigation.canGoBack()) {
      navigation.goBack();
    }
  };

  return (
    <View
      style={[
        styles.wrapper,
        {
          backgroundColor: colors.headerBackground,
          paddingTop: insets.top + spacing.sm,
          paddingBottom: spacing.md,
          paddingHorizontal: spacing.base,
        },
      ]}
    >
      <View style={[styles.row, rowStyle]}>
        {/* Leading Control (Menu or Back) */}
        <View style={[styles.sideSlot, rowStyle]}>
          {showMenu ? (
            <AnimatedPressable
              onPress={handleMenuPress}
              style={styles.iconButton}
              scaleTo={PRESS_SCALE.icon}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={t('common.menu')}
            >
              <Ionicons name="menu" size={24} color={colors.headerText} />
            </AnimatedPressable>
          ) : showBack ? (
            <AnimatedPressable
              onPress={handleBackPress}
              style={styles.iconButton}
              scaleTo={PRESS_SCALE.icon}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={t('common.back')}
            >
              <Ionicons name={chevronBack} size={23} color={colors.headerText} />
            </AnimatedPressable>
          ) : (
            <View style={styles.iconSpacer} />
          )}
        </View>

        {/* Title */}
        <View style={[styles.titleSlot, centerTitle ? styles.titleCenter : null]}>
          <Text
            numberOfLines={1}
            style={[
              typography.h3,
              {
                color: colors.headerText,
                textAlign: centerTitle ? 'center' : undefined,
              },
            ]}
          >
            {title}
          </Text>
        </View>

        {/* Trailing Actions */}
        <View style={[styles.sideSlot, styles.rightSlot, rowStyle]}>
          {rightActions.length > 0 ? (
            rightActions.map((action, index) => (
              <AnimatedPressable
                key={`${action.icon}-${index}`}
                onPress={action.onPress}
                style={styles.iconButton}
                scaleTo={PRESS_SCALE.icon}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={action.accessibilityLabel || action.icon}
              >
                <Ionicons name={action.icon} size={22} color={colors.headerText} />
              </AnimatedPressable>
            ))
          ) : (
            <View style={styles.iconSpacer} />
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
  },
  row: {
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 42,
  },
  sideSlot: {
    minWidth: 42,
    alignItems: 'center',
    gap: 6,
  },
  rightSlot: {
    justifyContent: 'flex-end',
  },
  titleSlot: {
    flex: 1,
    paddingHorizontal: 8,
  },
  titleCenter: {
    alignItems: 'center',
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconSpacer: {
    width: 38,
    height: 38,
  },
});
