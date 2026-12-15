import React, { useMemo } from 'react';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useMotion } from '../animations';
import { useAppTheme } from '../hooks/useAppTheme';
import { useSettings } from '../hooks/useSettings';
import { useTranslation } from '../hooks/useTranslation';
import { DrawerNavigator } from './DrawerNavigator';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { AddMedicineScreen } from '../screens/AddMedicineScreen';
import { MedicineDetailsScreen } from '../screens/MedicineDetailsScreen';
import { AlarmToneScreen } from '../screens/AlarmToneScreen';
import { WaterTrackerScreen } from '../screens/WaterTrackerScreen';
import { HealthTipsScreen } from '../screens/HealthTipsScreen';
import { AboutScreen } from '../screens/AboutScreen';
import { flushPendingNavigation, navigationRef } from './navigationRef';

const Stack = createNativeStackNavigator();

/**
 * Root Application Navigator linking Onboarding, Drawer+Tabs, and secondary Stack screens.
 */
export function AppNavigator() {
  const { colors, isDark } = useAppTheme();
  const { settings } = useSettings();
  const { isRTL } = useTranslation();
  const { reduceMotion } = useMotion();

  // Preserve base React Navigation v7 fonts while overriding colors
  const navigationTheme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      dark: isDark,
      colors: {
        ...base.colors,
        primary: colors.primary,
        background: colors.background,
        card: colors.surface,
        text: colors.textPrimary,
        border: colors.border,
        notification: colors.secondary,
      },
    };
  }, [isDark, colors]);

  return (
    <NavigationContainer
      ref={navigationRef}
      onReady={flushPendingNavigation}
      theme={navigationTheme}
    >
      <Stack.Navigator
        initialRouteName={settings.hasCompletedOnboarding ? 'MainDrawer' : 'Onboarding'}
        screenOptions={{
          headerShown: false,
          animation: reduceMotion ? 'fade' : isRTL ? 'slide_from_left' : 'slide_from_right',
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="Onboarding" component={OnboardingScreen} options={{ animation: 'fade' }} />
        <Stack.Screen name="MainDrawer" component={DrawerNavigator} />
        <Stack.Screen name="AddMedicine" component={AddMedicineScreen} />
        <Stack.Screen name="MedicineDetails" component={MedicineDetailsScreen} />
        <Stack.Screen name="AlarmTone" component={AlarmToneScreen} />
        <Stack.Screen name="WaterTracker" component={WaterTrackerScreen} />
        <Stack.Screen name="HealthTips" component={HealthTipsScreen} />
        <Stack.Screen name="About" component={AboutScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
