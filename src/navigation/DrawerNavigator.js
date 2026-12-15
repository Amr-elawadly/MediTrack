import React from 'react';
import { createDrawerNavigator } from '@react-navigation/drawer';
import { CustomDrawerContent } from '../components/navigation/CustomDrawerContent';
import { MainTabNavigator } from './MainTabNavigator';
import { useAppTheme } from '../hooks/useAppTheme';
import { useTranslation } from '../hooks/useTranslation';

const Drawer = createDrawerNavigator();

/**
 * Sidebar Drawer wrapping the 4 main bottom tabs.
 */
export function DrawerNavigator() {
  const { colors } = useAppTheme();
  const { isRTL } = useTranslation();

  return (
    <Drawer.Navigator
      key={isRTL ? 'drawer-rtl' : 'drawer-ltr'}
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
