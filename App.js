import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import * as Updates from 'expo-updates';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Animated, {
  FadeIn,
  ReduceMotion,
  ReducedMotionConfig,
} from 'react-native-reanimated';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import {
  CircularThemeRevealOverlay,
  LanguageTransitionOverlay,
} from './src/animations';
import { BRAND_COLORS } from './src/constants/colors';
import { SettingsProvider } from './src/context/SettingsContext';
import { ThemeProvider } from './src/context/ThemeContext';
import { LanguageProvider } from './src/context/LanguageContext';
import { MedicineProvider } from './src/context/MedicineContext';
import { AppNavigator } from './src/navigation/AppNavigator';
import { ConfirmDialog } from './src/components/common/ConfirmDialog';
import { DoseReminderModal } from './src/components/schedule/DoseReminderModal';
import { checkForApkUpdate } from './src/services/appUpdateService';
import { useAppTheme } from './src/hooks/useAppTheme';
import { useSettings } from './src/hooks/useSettings';
import { useMedicines } from './src/hooks/useMedicines';
import { useTranslation } from './src/hooks/useTranslation';

function MediTrackRoot() {
  const {
    colors,
    isDark,
    rootViewRef,
    onRootLayout,
    revealState,
    revealRadius,
    themeSwitchProgress,
    isLangTransitioning,
    langOverlayOpacity,
  } = useAppTheme();
  const { settings, isSettingsHydrated } = useSettings();
  const { isDataHydrated } = useMedicines();
  const { language, t } = useTranslation();
  const [fontsLoaded, fontError] = useFonts({
    ...Ionicons.font,
    ...MaterialCommunityIcons.font,
  });
  const [apkUpdate, setApkUpdate] = useState(null);
  const [otaUpdateReady, setOtaUpdateReady] = useState(false);
  const checkedUpdateRef = useRef(false);

  useEffect(() => {
    if (
      !isSettingsHydrated ||
      !isDataHydrated ||
      !settings.hasCompletedOnboarding ||
      checkedUpdateRef.current
    ) {
      return;
    }
    checkedUpdateRef.current = true;
    let active = true;
    checkForApkUpdate(language).then((info) => {
      if (active && info) {
        setApkUpdate(info);
      }
    });

    if (Platform.OS !== 'web' && !__DEV__ && Updates?.isEnabled) {
      (async () => {
        try {
          const check = await Updates.checkForUpdateAsync();
          if (check?.isAvailable) {
            const fetched = await Updates.fetchUpdateAsync();
            if (active && fetched?.isNew) {
              setOtaUpdateReady(true);
            }
          }
        } catch (_err) {
          // Offline or update server unavailable; fail silently
        }
      })();
    }

    return () => {
      active = false;
    };
  }, [isSettingsHydrated, isDataHydrated, settings.hasCompletedOnboarding, language]);

  if (!isSettingsHydrated || !isDataHydrated || (!fontsLoaded && !fontError)) {
    return (
      <View style={styles.splashContainer}>
        <StatusBar style="light" backgroundColor={BRAND_COLORS.navy} />
        <Animated.View entering={FadeIn.duration(260)} style={styles.splashEmblem}>
          <MaterialCommunityIcons name="pill" size={40} color={BRAND_COLORS.tealLight} />
        </Animated.View>
        <Text style={styles.splashTitle}>
          <Text style={{ color: '#FFFFFF' }}>Medi</Text>
          <Text style={{ color: BRAND_COLORS.teal }}>Track</Text>
        </Text>
        <Text style={styles.splashSubtitle}>Smart Medicine Reminder</Text>
        <ActivityIndicator
          size="small"
          color={BRAND_COLORS.tealLight}
          style={{ marginTop: 28 }}
        />
      </View>
    );
  }

  return (
    <View
      ref={rootViewRef}
      collapsable={false}
      onLayout={onRootLayout}
      style={[styles.rootFlex, { backgroundColor: colors.background }]}
    >
      <View style={styles.rootFlex}>
        <StatusBar style="light" backgroundColor={colors.headerBackground} />
        <AppNavigator />
        <DoseReminderModal />
        <ConfirmDialog
          visible={Boolean(apkUpdate)}
          title={t('appUpdate.title')}
          message={
            apkUpdate
              ? `${t('appUpdate.message', { version: apkUpdate.latestVersion })}${apkUpdate.notes ? `\n\n${apkUpdate.notes}` : ''}`
              : ''
          }
          confirmLabel={t('appUpdate.downloadBtn')}
          cancelLabel={t('appUpdate.laterBtn')}
          onConfirm={() => {
            if (apkUpdate?.apkUrl) {
              Linking.openURL(apkUpdate.apkUrl).catch(() => {});
            }
            setApkUpdate(null);
          }}
          onCancel={() => setApkUpdate(null)}
        />
        <ConfirmDialog
          visible={otaUpdateReady && !apkUpdate}
          title={t('appUpdate.otaTitle')}
          message={t('appUpdate.otaMessage')}
          confirmLabel={t('appUpdate.restartBtn')}
          cancelLabel={t('appUpdate.laterBtn')}
          onConfirm={() => {
            setOtaUpdateReady(false);
            Updates.reloadAsync().catch(() => {});
          }}
          onCancel={() => setOtaUpdateReady(false)}
        />
      </View>
      <CircularThemeRevealOverlay
        revealState={revealState}
        radiusSv={revealRadius}
        switchProgressSv={themeSwitchProgress}
      />
      <LanguageTransitionOverlay
        visible={isLangTransitioning}
        opacitySv={langOverlayOpacity}
        colors={colors}
        isDark={isDark}
      />
    </View>
  );
}

/**
 * MediTrack Root Application Entry
 */
export default function App() {
  return (
    <SafeAreaProvider>
      <ReducedMotionConfig mode={ReduceMotion.System} />
      <SettingsProvider>
        <ThemeProvider>
          <LanguageProvider>
            <MedicineProvider>
              <MediTrackRoot />
            </MedicineProvider>
          </LanguageProvider>
        </ThemeProvider>
      </SettingsProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  rootFlex: {
    flex: 1,
  },
  splashContainer: {
    flex: 1,
    backgroundColor: BRAND_COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  splashEmblem: {
    width: 78,
    height: 78,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  splashTitle: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  splashSubtitle: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.78)',
    marginTop: 4,
    fontWeight: '500',
  },
});
