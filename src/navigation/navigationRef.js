import { createNavigationContainerRef } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef();

let pendingRoute = null;

/**
 * Navigates to a root stack screen safely even if triggered during cold-start
 * before NavigationContainer finishes mounting.
 */
export function navigateRoot(name, params = {}) {
  if (navigationRef.isReady()) {
    navigationRef.navigate(name, params);
  } else {
    pendingRoute = { name, params };
  }
}

/**
 * Executes any queued navigation action once NavigationContainer reports ready.
 */
export function flushPendingNavigation() {
  if (pendingRoute && navigationRef.isReady()) {
    const { name, params } = pendingRoute;
    pendingRoute = null;
    navigationRef.navigate(name, params);
  }
}
