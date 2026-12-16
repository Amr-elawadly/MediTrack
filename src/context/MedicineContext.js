import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { toLocalISOString } from '../utils/dateUtils';
import { getHistoryRecords, isDoseTimeReached } from '../utils/doseReconciler';
import {
  buildClearedHistoryDoseRecords,
  createMedicineRecord,
  loadDoseRecords,
  loadMedicines,
  reconcileAndPersistMissedDoses,
  saveDoseRecords,
  saveMedicines,
} from '../services/medicineService';
import { deletePersistedMedicineImage } from '../services/imageService';
import {
  Notifications,
  cancelNotificationsByIds,
  configureNotificationHandler,
  consumePendingOverlayActions,
  dismissPresentedNotifications,
  ensureAndroidNotificationChannels,
  rescheduleAllMedicines,
  scheduleMedicineNotifications,
  scheduleWaterReminders,
  subscribeOverlayActions,
} from '../services/notificationService';
import { navigateRoot } from '../navigation/navigationRef';
import { stopAlarmRinging } from '../services/soundService';
import { useSettings } from '../hooks/useSettings';
import { useTranslation } from '../hooks/useTranslation';

export const MedicineContext = createContext(null);

/**
 * Provides persistent medicine CRUD, dose confirmation, snooze,
 * offline missed-dose reconciliation, and local notification scheduling.
 */
export function MedicineProvider({ children }) {
  const { settings, isSettingsHydrated } = useSettings();
  const { language } = useTranslation();

  const [medicines, setMedicines] = useState([]);
  const [doseRecords, setDoseRecords] = useState({});
  const [activeReminderDose, setActiveReminderDose] = useState(null);
  const [isDataHydrated, setIsDataHydrated] = useState(false);

  const medicinesRef = useRef([]);
  const doseRecordsRef = useRef({});
  const hydratedRef = useRef(false);
  const handledColdNotifIdRef = useRef(null);
  const settingsRef = useRef(settings);
  const languageRef = useRef(language);

  useEffect(() => {
    settingsRef.current = settings;
    languageRef.current = language;
  }, [settings, language]);

  const openDoseFromNotificationData = useCallback((data) => {
    if (!data) return;

    if (data.type === 'MEDITRACK_TEST_ALARM') {
      setActiveReminderDose({
        id: 'test_alarm_dose',
        medicineId: 'test',
        medicineName: data.medicineName || 'Vitamin C (Test)',
        dosage: data.dosage || '500 mg',
        instructions: data.instructions || 'after_food',
        time24: data.time24 || '08:00',
        isTest: true,
        autoRing: true,
      });
      return;
    }

    if (data.type !== 'MEDITRACK_DOSE_REMINDER' || !data.slotId) return;
    if (doseRecordsRef.current[data.slotId]?.status === 'taken') return;

    const targetMed = medicinesRef.current.find((m) => m.id === data.medicineId);
    if (!targetMed) return;

    setActiveReminderDose({
      id: data.slotId,
      medicineId: data.medicineId,
      medicineName: data.medicineName,
      dosage: data.dosage,
      medicineImageUri: targetMed.imageUri || null,
      instructions: data.instructions || 'none',
      dateKey: data.dateKey,
      time24: data.time24,
      scheduledISO: data.scheduledISO,
      autoRing: true,
    });
  }, []);

  const reconcileMissedDosesNow = useCallback(async () => {
    if (!hydratedRef.current) return;
    const { doseRecords: nextRecords, changed } = await reconcileAndPersistMissedDoses(
      medicinesRef.current,
      doseRecordsRef.current,
      new Date()
    );
    if (changed) {
      doseRecordsRef.current = nextRecords;
      setDoseRecords(nextRecords);
    }
    setActiveReminderDose((prev) => {
      if (prev && !prev.isTest && nextRecords[prev.id]?.status === 'missed') {
        stopAlarmRinging();
        return null;
      }
      return prev;
    });
  }, []);

  const handleNotificationTapData = useCallback(
    (data) => {
      if (!data) return;

      if (data.type === 'MEDITRACK_DOSE_MISSED') {
        if (data.slotId) {
          dismissPresentedNotifications(data.slotId);
          setActiveReminderDose((prev) => {
            if (prev && prev.id === data.slotId) {
              stopAlarmRinging();
              return null;
            }
            return prev;
          });
        }
        reconcileMissedDosesNow();
        if (settingsRef.current?.hasCompletedOnboarding) {
          navigateRoot('MainDrawer', {
            screen: 'MainTabs',
            params: {
              screen: 'History',
              params: {
                initialFilter: 'missed',
                triggeredAt: Date.now(),
              },
            },
          });
        }
        return;
      }

      if (data.type === 'MEDITRACK_WATER_REMINDER') {
        if (settingsRef.current?.hasCompletedOnboarding) {
          navigateRoot('WaterTracker', {
            fromNotification: true,
            triggeredAt: Date.now(),
          });
        }
        return;
      }

      openDoseFromNotificationData(data);
    },
    [openDoseFromNotificationData, reconcileMissedDosesNow]
  );

  // Hydrate medicines & dose records on startup and configure notifications
  useEffect(() => {
    let mounted = true;
    configureNotificationHandler();
    ensureAndroidNotificationChannels();

    (async () => {
      const [loadedMedicines, loadedRecords] = await Promise.all([
        loadMedicines(),
        loadDoseRecords(),
      ]);

      const { doseRecords: reconciledRecords } = await reconcileAndPersistMissedDoses(
        loadedMedicines,
        loadedRecords,
        new Date()
      );

      if (mounted) {
        medicinesRef.current = loadedMedicines;
        doseRecordsRef.current = reconciledRecords;
        hydratedRef.current = true;
        setMedicines(loadedMedicines);
        setDoseRecords(reconciledRecords);
        setIsDataHydrated(true);
      }
    })();

    return () => {
      mounted = false;
    };
  }, []);

  // Handle cold-start notification tap only after both settings and medicine data hydrate
  useEffect(() => {
    if (!isDataHydrated || !isSettingsHydrated || Platform.OS === 'web') return;

    (async () => {
      try {
        const lastResp =
          typeof Notifications.getLastNotificationResponse === 'function'
            ? Notifications.getLastNotificationResponse()
            : await Notifications.getLastNotificationResponseAsync();
        const reqId = lastResp?.notification?.request?.identifier || null;
        const data = lastResp?.notification?.request?.content?.data;
        if (data && reqId !== handledColdNotifIdRef.current) {
          handledColdNotifIdRef.current = reqId;
          handleNotificationTapData(data);
          Notifications.clearLastNotificationResponse?.();
        }
      } catch (_err) {
        // Safe no-op
      }
    })();
  }, [isDataHydrated, isSettingsHydrated, handleNotificationTapData]);

  // Listen to incoming foreground notifications and notification taps
  useEffect(() => {
    if (Platform.OS === 'web') return undefined;

    let receiveSub;
    let responseSub;
    try {
      receiveSub = Notifications.addNotificationReceivedListener((notification) => {
        const data = notification?.request?.content?.data;
        if (!data) return;
        if (data.type === 'MEDITRACK_DOSE_MISSED') {
          if (data.slotId) {
            dismissPresentedNotifications(data.slotId);
            setActiveReminderDose((prev) => {
              if (prev && prev.id === data.slotId) {
                stopAlarmRinging();
                return null;
              }
              return prev;
            });
          }
          reconcileMissedDosesNow();
          return;
        }
        openDoseFromNotificationData(data);
      });

      responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response?.notification?.request?.content?.data;
        if (data) {
          handleNotificationTapData(data);
          Notifications.clearLastNotificationResponse?.();
        }
      });
    } catch (_err) {
      // Safe no-op on unsupported environments
    }

    return () => {
      receiveSub?.remove?.();
      responseSub?.remove?.();
    };
  }, [handleNotificationTapData, openDoseFromNotificationData, reconcileMissedDosesNow]);

  // Keep rolling 7-day notifications synced when hydrated or when tone/toggle/language changes
  useEffect(() => {
    if (!isDataHydrated || !isSettingsHydrated) return;

    let active = true;
    (async () => {
      const idsByMed = await rescheduleAllMedicines(medicinesRef.current, {
        alarmTone: settings.alarmTone,
        notificationsEnabled: settings.notificationsEnabled,
        doseRecords: doseRecordsRef.current,
        language,
      });

      if (!active || medicinesRef.current.length === 0) return;

      const updated = medicinesRef.current.map((med) =>
        Object.prototype.hasOwnProperty.call(idsByMed, med.id)
          ? { ...med, notificationIds: idsByMed[med.id] }
          : med
      );
      medicinesRef.current = updated;
      setMedicines(updated);
      saveMedicines(updated);
    })();

    return () => {
      active = false;
    };
  }, [
    isDataHydrated,
    isSettingsHydrated,
    settings.alarmTone,
    settings.notificationsEnabled,
    language,
  ]);

  // Keep daily equal-interval water reminders synced when settings or language change
  useEffect(() => {
    if (!isSettingsHydrated) return;

    scheduleWaterReminders({
      enabled: settings.waterRemindersEnabled !== false,
      startTime: settings.waterStartTime || '08:00',
      endTime: settings.waterEndTime || '22:00',
      count: settings.waterGoalGlasses || 8,
      language,
    });
  }, [
    isSettingsHydrated,
    settings.waterRemindersEnabled,
    settings.waterStartTime,
    settings.waterEndTime,
    settings.waterGoalGlasses,
    language,
  ]);

  // Reconcile elapsed missed doses and top up rolling water reminders whenever the app returns to foreground
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        reconcileMissedDosesNow();
        if (isSettingsHydrated) {
          const currentSettings = settingsRef.current;
          scheduleWaterReminders({
            enabled: currentSettings.waterRemindersEnabled !== false,
            startTime: currentSettings.waterStartTime || '08:00',
            endTime: currentSettings.waterEndTime || '22:00',
            count: currentSettings.waterGoalGlasses || 8,
            language: languageRef.current,
          });
        }
      }
    });

    return () => subscription.remove();
  }, [isSettingsHydrated, reconcileMissedDosesNow]);

  const setMedicineNotificationIds = useCallback((id, notificationIds = []) => {
    const nextMedicines = medicinesRef.current.map((med) =>
      med.id === id ? { ...med, notificationIds } : med
    );
    medicinesRef.current = nextMedicines;
    setMedicines(nextMedicines);
    saveMedicines(nextMedicines);
  }, []);

  const syncSingleMedicineNotifications = useCallback(
    async (medicine, nextRecordsMap) => {
      if (!medicine) return;
      const ids = await scheduleMedicineNotifications(medicine, {
        alarmTone: settingsRef.current.alarmTone,
        notificationsEnabled: settingsRef.current.notificationsEnabled,
        doseRecords: nextRecordsMap || doseRecordsRef.current,
        language: languageRef.current,
      });
      setMedicineNotificationIds(medicine.id, ids);
    },
    [setMedicineNotificationIds]
  );

  const addMedicine = useCallback(
    (payload) => {
      const newMed = createMedicineRecord(payload);
      const nextMedicines = [newMed, ...medicinesRef.current];
      medicinesRef.current = nextMedicines;
      setMedicines(nextMedicines);
      saveMedicines(nextMedicines);

      syncSingleMedicineNotifications(newMed, doseRecordsRef.current);
      return newMed;
    },
    [syncSingleMedicineNotifications]
  );

  const updateMedicine = useCallback(
    (id, payload) => {
      const nowISO = toLocalISOString(new Date());
      let updatedMed = null;
      let previousImageUri = null;
      const nextMedicines = medicinesRef.current.map((med) => {
        if (med.id !== id) return med;
        previousImageUri = med.imageUri || null;
        updatedMed = {
          ...med,
          ...payload,
          name: payload.name ? payload.name.trim() : med.name,
          updatedAt: nowISO,
        };
        return updatedMed;
      });
      medicinesRef.current = nextMedicines;
      setMedicines(nextMedicines);
      saveMedicines(nextMedicines);

      if (previousImageUri && previousImageUri !== (updatedMed?.imageUri || null)) {
        deletePersistedMedicineImage(previousImageUri);
      }

      if (updatedMed) {
        syncSingleMedicineNotifications(updatedMed, doseRecordsRef.current);
      }
    },
    [syncSingleMedicineNotifications]
  );

  const deleteMedicine = useCallback((id) => {
    const target = medicinesRef.current.find((m) => m.id === id);
    if (target) {
      cancelNotificationsByIds(target.notificationIds);
      if (target.imageUri) {
        deletePersistedMedicineImage(target.imageUri);
      }

      const pastRecords = getHistoryRecords([target], doseRecordsRef.current, {}, new Date());
      if (pastRecords.length > 0) {
        const nextRecords = { ...doseRecordsRef.current };
        let changed = false;
        for (const rec of pastRecords) {
          if (!nextRecords[rec.id]) {
            nextRecords[rec.id] = {
              id: rec.id,
              medicineId: rec.medicineId,
              medicineNameSnapshot: rec.medicineName,
              dosageSnapshot: rec.dosage,
              scheduledDate: rec.scheduledDate,
              scheduledTime: rec.scheduledTime,
              status: rec.status,
              takenAt: rec.takenAt || null,
              snoozedUntil: null,
            };
            changed = true;
          }
        }
        if (changed) {
          doseRecordsRef.current = nextRecords;
          setDoseRecords(nextRecords);
          saveDoseRecords(nextRecords);
        }
      }
    }

    const nextMedicines = medicinesRef.current.filter((med) => med.id !== id);
    medicinesRef.current = nextMedicines;
    setMedicines(nextMedicines);
    saveMedicines(nextMedicines);
    setActiveReminderDose((prev) => (prev && prev.medicineId === id ? null : prev));
  }, []);

  const getMedicineById = useCallback(
    (id) => medicines.find((med) => med.id === id) || null,
    [medicines]
  );

  const markDoseTaken = useCallback(
    (doseItem) => {
      if (!doseItem || !doseItem.id) return;
      stopAlarmRinging();
      dismissPresentedNotifications();

      if (doseItem.isTest) {
        setActiveReminderDose(null);
        return;
      }

      if (!isDoseTimeReached(doseItem, new Date())) {
        return;
      }

      const nowISO = toLocalISOString(new Date());

      const nextRecords = {
        ...doseRecordsRef.current,
        [doseItem.id]: {
          id: doseItem.id,
          medicineId: doseItem.medicineId,
          medicineNameSnapshot: doseItem.medicineName,
          dosageSnapshot: doseItem.dosage,
          scheduledDate: doseItem.dateKey,
          scheduledTime: doseItem.scheduledISO,
          status: 'taken',
          takenAt: nowISO,
          snoozedUntil: null,
        },
      };

      doseRecordsRef.current = nextRecords;
      setDoseRecords(nextRecords);
      saveDoseRecords(nextRecords);
      setActiveReminderDose((prev) => (prev && prev.id === doseItem.id ? null : prev));

      const targetMed = medicinesRef.current.find((m) => m.id === doseItem.medicineId);
      if (targetMed) {
        syncSingleMedicineNotifications(targetMed, nextRecords);
      }
    },
    [syncSingleMedicineNotifications]
  );

  const snoozeDose = useCallback(
    (doseItem, minutes = 10) => {
      if (!doseItem || !doseItem.id) return;
      stopAlarmRinging();
      dismissPresentedNotifications();

      if (doseItem.isTest) {
        setActiveReminderDose(null);
        return;
      }

      if (!isDoseTimeReached(doseItem, new Date())) {
        return;
      }

      const snoozeDate = new Date(Date.now() + minutes * 60 * 1000);
      const snoozeISO = toLocalISOString(snoozeDate);

      const nextRecords = {
        ...doseRecordsRef.current,
        [doseItem.id]: {
          id: doseItem.id,
          medicineId: doseItem.medicineId,
          medicineNameSnapshot: doseItem.medicineName,
          dosageSnapshot: doseItem.dosage,
          scheduledDate: doseItem.dateKey,
          scheduledTime: doseItem.scheduledISO,
          status: 'pending',
          takenAt: null,
          snoozedUntil: snoozeISO,
        },
      };

      doseRecordsRef.current = nextRecords;
      setDoseRecords(nextRecords);
      saveDoseRecords(nextRecords);
      setActiveReminderDose((prev) => (prev && prev.id === doseItem.id ? null : prev));

      const targetMed = medicinesRef.current.find((m) => m.id === doseItem.medicineId);
      if (targetMed) {
        syncSingleMedicineNotifications(targetMed, nextRecords);
      }
    },
    [syncSingleMedicineNotifications]
  );

  // Sync Mark-as-Taken / Snooze actions performed on the native Android floating overlay
  const applyOverlayAction = useCallback(
    (payload) => {
      if (!payload || !payload.slotId || payload.slotId === 'test_alarm_dose') {
        return;
      }
      const doseItem = {
        id: payload.slotId,
        medicineId: payload.medicineId,
        medicineName: payload.medicineName,
        dosage: payload.dosage,
        dateKey: payload.dateKey,
        time24: payload.time24,
        scheduledISO: payload.scheduledISO,
      };
      if (payload.action === 'taken') {
        markDoseTaken(doseItem);
      } else if (payload.action === 'snooze') {
        snoozeDose(doseItem, settingsRef.current?.snoozeMinutes || 10);
      }
    },
    [markDoseTaken, snoozeDose]
  );

  useEffect(() => {
    if (!isDataHydrated || Platform.OS !== 'android') return undefined;

    const flushPending = async () => {
      const actions = await consumePendingOverlayActions();
      for (const action of actions) {
        applyOverlayAction(action);
      }
    };

    flushPending();
    const unsubLive = subscribeOverlayActions(applyOverlayAction);
    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        flushPending();
      }
    });

    return () => {
      unsubLive();
      appStateSub.remove();
    };
  }, [isDataHydrated, applyOverlayAction]);

  const openReminderModal = useCallback((doseItem) => {
    if (!doseItem) {
      setActiveReminderDose(null);
      return;
    }
    if (!doseItem.isTest) {
      if (doseItem.status && doseItem.status !== 'pending') return;
      if (doseRecordsRef.current[doseItem.id]?.status === 'taken') return;
      if (!isDoseTimeReached(doseItem, new Date())) return;
    }
    setActiveReminderDose(doseItem);
  }, []);

  const closeReminderModal = useCallback(() => {
    stopAlarmRinging();
    dismissPresentedNotifications();
    setActiveReminderDose(null);
  }, []);

  const clearHistory = useCallback(() => {
    const nextRecords = buildClearedHistoryDoseRecords(
      medicinesRef.current,
      doseRecordsRef.current,
      new Date()
    );
    doseRecordsRef.current = nextRecords;
    setDoseRecords(nextRecords);
    saveDoseRecords(nextRecords);
  }, []);

  const value = useMemo(
    () => ({
      medicines,
      doseRecords,
      activeReminderDose,
      isDataHydrated,
      addMedicine,
      updateMedicine,
      setMedicineNotificationIds,
      deleteMedicine,
      getMedicineById,
      markDoseTaken,
      snoozeDose,
      openReminderModal,
      closeReminderModal,
      clearHistory,
    }),
    [
      medicines,
      doseRecords,
      activeReminderDose,
      isDataHydrated,
      addMedicine,
      updateMedicine,
      setMedicineNotificationIds,
      deleteMedicine,
      getMedicineById,
      markDoseTaken,
      snoozeDose,
      openReminderModal,
      closeReminderModal,
      clearHistory,
    ]
  );

  return <MedicineContext.Provider value={value}>{children}</MedicineContext.Provider>;
}
