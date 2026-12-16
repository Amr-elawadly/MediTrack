import React, { useEffect } from 'react';
import { DrawerActions } from '@react-navigation/native';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { CustomDrawerContent } from '../components/navigation/CustomDrawerContent';
import { MainTabNavigator } from './MainTabNavigator';
import { navigationRef } from './navigationRef';
import { useAppTheme } from '../hooks/useAppTheme';
import { useTranslation } from '../hooks/useTranslation';

const Drawer = createDrawerNavigator();

/**
 * Sidebar Drawer wrapping the 4 main bottom tabs.
 */
export function DrawerNavigator() {
  const { colors } = useAppTheme();
  const { isRTL, consumeReopenDrawerAfterFlip } = useTranslation();

  useEffect(() => {
    if (!consumeReopenDrawerAfterFlip?.()) {
      return undefined;
    }
    const frameId = requestAnimationFrame(() => {
      if (navigationRef.isReady()) {
        navigationRef.dispatch(DrawerActions.openDrawer());
      }
    });
    return () => cancelAnimationFrame(frameId);
  }, [isRTL, consumeReopenDrawerAfterFlip]);

  return (
    <Drawer.Navigator
      key={isRTL ? 'drawer-rtl' : 'drawer-ltr'}
      defaultStatus="closed"
      screenOptions={{
        headerShown: false,
        drawerType: 'front',
        drawerPosition: isRTL ? 'right' : 'left',
        swipeEdgeWidth: 44,
        sceneStyle: { backgroundColor: colors.background },
        drawerStyle: {
          width: 300,
          backgroundColor: colors.surface,
        },
        overlayColor: 'rgba(11, 45, 91, 0.42)',
      }}
      drawerContent={(props) => <CustomDrawerContent {...props} />}
    >
      <Drawer.Screen name="MainTabs" component={MainTabNavigator} />
    </Drawer.Navigator>
  );
}
