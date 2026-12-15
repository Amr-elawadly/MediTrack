/**
 * Centralized MediTrack motion design tokens: durations, stagger limits,
 * tactile press scales, spring physics presets, and radial geometry helpers.
 */

export const DURATION = {
  instant: 110,
  fast: 180,
  normal: 260,
  moderate: 360,
  slow: 480,
  progress: 650,
  themeReveal: 700,
};

export const STAGGER = {
  fastStep: 32,
  step: 45,
  sectionStep: 55,
  maxItems: 8,
};

export const PRESS_SCALE = {
  button: 0.965,
  card: 0.982,
  chip: 0.94,
  icon: 0.9,
  subtle: 0.99,
};

export const SPRING = {
  press: {
    damping: 20,
    stiffness: 340,
    mass: 0.7,
  },
  gentle: {
    damping: 22,
    stiffness: 210,
    mass: 0.85,
  },
  snappy: {
    damping: 19,
    stiffness: 300,
    mass: 0.75,
  },
  modal: {
    damping: 24,
    stiffness: 260,
    mass: 0.85,
  },
};

/**
 * Returns a capped stagger delay in ms so long lists never lag bottom items.
 */
export function getStaggerDelay(index = 0, step = STAGGER.step, maxItems = STAGGER.maxItems) {
  const numericIndex = Number(index);
  const safeIndex = Number.isFinite(numericIndex)
    ? Math.max(0, Math.min(numericIndex, maxItems))
    : 0;
  return safeIndex * step;
}

/**
 * Dynamically computes the minimum radius required for a circle centered at (x, y)
 * to cover every corner of a (width x height) viewport without edge gaps.
 */
export function computeMaxRevealRadius(x = 0, y = 0, width = 0, height = 0) {
  const safeW = Math.max(0, Number(width) || 0);
  const safeH = Math.max(0, Number(height) || 0);
  const clampedX = Math.max(0, Math.min(Number(x) || 0, safeW));
  const clampedY = Math.max(0, Math.min(Number(y) || 0, safeH));
  const dx = Math.max(clampedX, safeW - clampedX);
  const dy = Math.max(clampedY, safeH - clampedY);
  return Math.ceil(Math.hypot(dx, dy)) + 2;
}

export const DRAWER_WIDTH_DEFAULT = 300;
export const DRAWER_SWITCH_INSET_X = 43;
export const SWITCH_TRACK_WIDTH = 46;
export const SWITCH_TRACK_HEIGHT = 26;
export const SWITCH_KNOB_OFFSET_X = 10;

/**
 * Computes the expected root-relative horizontal center (cx) of the Dark/Light
 * Mode switch inside the open 300px drawer for both LTR and RTL layouts.
 */
export function getExpectedDrawerSwitchX(
  windowWidth = 0,
  isRTL = false,
  drawerWidth = DRAWER_WIDTH_DEFAULT
) {
  const safeWindowW = Math.max(0, Number(windowWidth) || 0);
  const effectiveDrawerW = Math.min(
    Math.max(0, Number(drawerWidth) || DRAWER_WIDTH_DEFAULT),
    safeWindowW > 0 ? safeWindowW : DRAWER_WIDTH_DEFAULT
  );
  if (isRTL) {
    return Math.max(0, safeWindowW - effectiveDrawerW + DRAWER_SWITCH_INSET_X);
  }
  return Math.max(0, effectiveDrawerW - DRAWER_SWITCH_INSET_X);
}

/**
 * Validates that a measured switch center X falls cleanly inside the open
 * drawer's trailing switch slot, rejecting off-screen closed/mid-slide values.
 */
export function isValidDrawerSwitchX(
  measuredCenterX,
  windowWidth = 0,
  isRTL = false,
  drawerWidth = DRAWER_WIDTH_DEFAULT,
  tolerance = 48
) {
  if (!Number.isFinite(measuredCenterX) || measuredCenterX <= 16) {
    return false;
  }
  const safeWindowW = Number(windowWidth) || 0;
  if (safeWindowW > 0 && measuredCenterX >= safeWindowW - 16) {
    return false;
  }
  const expectedX = getExpectedDrawerSwitchX(safeWindowW, isRTL, drawerWidth);
  return Math.abs(measuredCenterX - expectedX) <= tolerance;
}

/**
 * Resolves the exact root-relative (cx, cy) knob origin and switch bounding rect
 * of the Dark/Light Mode switch, rejecting closed-drawer or mid-transition
 * coordinates and defaulting to deterministic drawer switch geometry when needed.
 */
export function resolveDrawerSwitchOrigin({
  measuredRect = null,
  cachedCoords = null,
  touchCoords = null,
  rootOffset = { rx: 0, ry: 0 },
  windowWidth = 0,
  windowHeight = 0,
  isRTL = false,
  isDark,
  drawerWidth = DRAWER_WIDTH_DEFAULT,
} = {}) {
  const rx = Number(rootOffset?.rx) || 0;
  const ry = Number(rootOffset?.ry) || 0;
  const safeWinW = Number(windowWidth) || 0;
  const safeWinH = Number(windowHeight) || 0;
  const expectedRootX = getExpectedDrawerSwitchX(safeWinW, isRTL, drawerWidth);

  let switchCenterX = null;
  if (
    measuredRect &&
    Number.isFinite(measuredRect.wx) &&
    Number.isFinite(measuredRect.ww) &&
    measuredRect.ww > 0
  ) {
    const measuredRootX = measuredRect.wx + measuredRect.ww / 2 - rx;
    if (isValidDrawerSwitchX(measuredRootX, safeWinW, isRTL, drawerWidth)) {
      switchCenterX = measuredRootX;
    }
  }
  if (
    switchCenterX === null &&
    cachedCoords &&
    isValidDrawerSwitchX(cachedCoords.rootX, safeWinW, isRTL, drawerWidth)
  ) {
    switchCenterX = cachedCoords.rootX;
  }
  if (
    switchCenterX === null &&
    touchCoords?.fromSwitch === true &&
    Number.isFinite(touchCoords.pageX) &&
    isValidDrawerSwitchX(touchCoords.pageX - rx, safeWinW, isRTL, drawerWidth)
  ) {
    switchCenterX = touchCoords.pageX - rx;
  }
  if (switchCenterX === null) {
    switchCenterX = expectedRootX;
  }

  const maxValidY = (safeWinH > 0 ? safeWinH : 2000) - 24;
  let switchCenterY = null;
  if (
    measuredRect &&
    Number.isFinite(measuredRect.wy) &&
    Number.isFinite(measuredRect.wh) &&
    measuredRect.wh > 0
  ) {
    const measuredRootY = measuredRect.wy + measuredRect.wh / 2 - ry;
    if (measuredRootY >= 24 && measuredRootY <= maxValidY) {
      switchCenterY = measuredRootY;
    }
  }
  if (
    switchCenterY === null &&
    cachedCoords &&
    Number.isFinite(cachedCoords.rootY) &&
    cachedCoords.rootY >= 24 &&
    cachedCoords.rootY <= maxValidY
  ) {
    switchCenterY = cachedCoords.rootY;
  }
  if (switchCenterY === null && touchCoords && Number.isFinite(touchCoords.pageY)) {
    const touchRootY = touchCoords.pageY - ry;
    if (touchRootY >= 24 && touchRootY <= maxValidY) {
      switchCenterY = touchRootY;
    }
  }
  if (switchCenterY === null) {
    switchCenterY = (safeWinH > 0 ? safeWinH : 600) * 0.42;
  }

  const switchWidth =
    measuredRect?.ww > 0
      ? measuredRect.ww
      : cachedCoords?.width > 0
        ? cachedCoords.width
        : SWITCH_TRACK_WIDTH;
  const switchHeight =
    measuredRect?.wh > 0
      ? measuredRect.wh
      : cachedCoords?.height > 0
        ? cachedCoords.height
        : SWITCH_TRACK_HEIGHT;

  const switchRect = {
    x: switchCenterX - switchWidth / 2,
    y: switchCenterY - switchHeight / 2,
    width: switchWidth,
    height: switchHeight,
  };

  const hasExactRect = Boolean(
    (measuredRect && Number.isFinite(measuredRect.wy) && measuredRect.wh > 0) ||
      cachedCoords?.hasExactRect
  );

  const cx =
    typeof isDark === 'boolean'
      ? switchCenterX + (isDark ? SWITCH_KNOB_OFFSET_X : -SWITCH_KNOB_OFFSET_X)
      : switchCenterX;
  const cy = switchCenterY;

  return {
    cx,
    cy,
    switchCenterX,
    switchCenterY,
    switchRect,
    hasExactRect,
    space: 'root',
  };
}
