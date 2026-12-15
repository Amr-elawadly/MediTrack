import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Svg, { Circle, Line } from 'react-native-svg';
import { AnimatedPressable, PRESS_SCALE } from '../../animations';
import { useAppTheme } from '../../hooks/useAppTheme';
import { useTranslation } from '../../hooks/useTranslation';

export const UNIT_KEYS = ['mg', 'ml', 'mcg', 'g', 'tablet', 'capsule', 'drops', 'iu'];

const UNIT_ICONS = {
  mg: 'scale-balance',
  ml: 'bottle-tonic-plus-outline',
  mcg: 'flask-outline',
  g: 'weight-gram',
  capsule: 'pill',
  drops: 'eyedropper-variant',
  iu: 'needle',
};

function renderUnitGlyph(unitKey, iconColor) {
  if (unitKey === 'tablet') {
    return (
      <Svg width={20} height={20} viewBox="0 0 24 24">
        <Circle cx="12" cy="12" r="8.5" stroke={iconColor} strokeWidth="2" fill="none" />
        <Line
          x1="6.5"
          y1="17.5"
          x2="17.5"
          y2="6.5"
          stroke={iconColor}
          strokeWidth="2"
          strokeLinecap="round"
        />
      </Svg>
    );
  }

  return (
    <MaterialCommunityIcons
      name={UNIT_ICONS[unitKey] || 'pill'}
      size={20}
      color={iconColor}
    />
  );
}

/**
 * 2x4 Medical Icon Tile Selector for Dosage Units.
 */
export function DosageUnitSelector({ value, onChange }) {
  const { colors, typography, radius } = useAppTheme();
  const { rowStyle, t } = useTranslation();

  return (
    <View style={[styles.grid, rowStyle]}>
      {UNIT_KEYS.map((unitKey) => {
        const active = value === unitKey;
        const iconColor = active ? '#FFFFFF' : colors.secondary;
        const badgeBg = active ? 'rgba(255, 255, 255, 0.2)' : colors.surface;

        return (
          <AnimatedPressable
            key={unitKey}
            onPress={() => onChange(unitKey)}
            scaleTo={PRESS_SCALE.chip}
            activeOpacity={0.9}
            accessibilityRole="button"
            accessibilityLabel={t(`units.${unitKey}`)}
            accessibilityState={{ selected: active }}
            style={[
              styles.tile,
              {
                backgroundColor: active ? colors.primaryButton : colors.surfaceSecondary,
                borderColor: active ? colors.primaryButton : colors.border,
                borderRadius: radius.md,
              },
            ]}
          >
            <View style={[styles.iconBadge, { backgroundColor: badgeBg }]}>
              {renderUnitGlyph(unitKey, iconColor)}
            </View>
            <Text
              numberOfLines={1}
              style={[
                typography.caption,
                styles.label,
                {
                  color: active ? '#FFFFFF' : colors.textPrimary,
                  fontWeight: active ? '700' : '600',
                },
              ]}
            >
              {t(`units.${unitKey}`)}
            </Text>
          </AnimatedPressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexWrap: 'wrap',
    gap: 8,
  },
  tile: {
    width: '23%',
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderWidth: 1.5,
    gap: 6,
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    textAlign: 'center',
  },
});
