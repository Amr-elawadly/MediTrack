import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { CustomBottomTabBar } from '../components/navigation/CustomBottomTabBar';
import { useAppTheme } from '../hooks/useAppTheme';
import { HomeScreen } from '../screens/HomeScreen';
import { MyMedicinesScreen } from '../screens/MyMedicinesScreen';
import { ScheduleScreen } from '../screens/ScheduleScreen';
import { HistoryScreen } from '../screens/HistoryScreen';

const Tab = createBottomTabNavigator();

/**
 * Four primary bottom tabs: Home, My Medicines, Schedule, and History.
 */
export function MainTabNavigator() {
  const { colors } = useAppTheme();

  return (
    <Tab.Navigator
      initialRouteName="Home"
      detachInactiveScreens={false}
      screenOptions={{
        headerShown: false,
        lazy: false,
        freezeOnBlur: true,
        animation: 'none',
        sceneStyle: { backgroundColor: colors.background },
      }}
      tabBar={(props) => <CustomBottomTabBar {...props} />}
    >
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="MyMedicines" component={MyMedicinesScreen} />
      <Tab.Screen name="Schedule" component={ScheduleScreen} />
      <Tab.Screen name="History" component={HistoryScreen} />
    </Tab.Navigator>
  );
}
