/**
 * MediTrack Spacing, Radii, and Elevation Helpers
 */

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
};

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
};

/**
 * Returns subtle platform-appropriate card elevation styles.
 */
export function getCardShadow(isDark, shadowColor = '#0B2D5B') {
  if (isDark) {
    return {
      elevation: 2,
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.28,
      shadowRadius: 8,
    };
  }
  return {
    elevation: 2,
    shadowColor,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  };
}
