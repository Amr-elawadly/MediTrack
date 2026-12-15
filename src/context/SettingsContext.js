import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '../services/medicineService';

export const SettingsContext = createContext(null);

/**
 * Provides persistent application settings backed by AsyncStorage.
 */
export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [isSettingsHydrated, setIsSettingsHydrated] = useState(false);
  const settingsRef = useRef(DEFAULT_SETTINGS);
  const saveTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) {
        clearTimeout(saveTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const loaded = await loadSettings();
      if (mounted) {
        settingsRef.current = loaded;
        setSettings(loaded);
        setIsSettingsHydrated(true);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const updateSettings = useCallback((partial, options = {}) => {
    const next = {
      ...settingsRef.current,
      ...(typeof partial === 'function' ? partial(settingsRef.current) : partial),
    };
    settingsRef.current = next;
    setSettings(next);
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const deferMs = Number(options?.deferSaveMs) || 0;
    if (deferMs > 0) {
      saveTimerRef.current = setTimeout(() => {
        saveTimerRef.current = null;
        saveSettings(settingsRef.current);
      }, deferMs);
    } else {
      saveSettings(next);
    }
    return next;
  }, []);

  const setAlarmTone = useCallback(
    (alarmTone) => updateSettings({ alarmTone }),
    [updateSettings]
  );

  const setNotificationsEnabled = useCallback(
    (notificationsEnabled) => updateSettings({ notificationsEnabled: Boolean(notificationsEnabled) }),
    [updateSettings]
  );

  const setSnoozeMinutes = useCallback(
    (snoozeMinutes) => updateSettings({ snoozeMinutes: Number(snoozeMinutes) || 10 }),
    [updateSettings]
  );

  const completeOnboarding = useCallback(
    () => updateSettings({ hasCompletedOnboarding: true }),
    [updateSettings]
  );

  const value = useMemo(
    () => ({
      settings,
      isSettingsHydrated,
      updateSettings,
      setAlarmTone,
      setNotificationsEnabled,
      setSnoozeMinutes,
      completeOnboarding,
    }),
    [
      settings,
      isSettingsHydrated,
      updateSettings,
      setAlarmTone,
      setNotificationsEnabled,
      setSnoozeMinutes,
      completeOnboarding,
    ]
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}
