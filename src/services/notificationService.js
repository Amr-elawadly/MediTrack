import { DeviceEventEmitter, Linking, NativeModules, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import {
  AndroidAudioContentType,
  AndroidAudioUsage,
  AndroidImportance,
  AndroidNotificationVisibility,
} from 'expo-notifications';
import { ALARM_SOUNDS, LEGACY_CHANNEL_IDS, getAlarmSoundById } from '../constants/sounds.js';
import {
  DEFAULT_ROLLING_HORIZON_DAYS,
  buildUpcomingMissedNotificationPlan,
  buildUpcomingNotificationPlan,
  buildUpcomingWaterNotificationPlan,
} from '../utils/notificationPlanner.js';
import { formatTime12h, toTime24 } from '../utils/dateUtils.js';
import { translate } from '../i18n/index.js';

export const WATER_CHANNEL_ID = 'meditrack_water_reminders_v3';
export const MISSED_DOSE_CHANNEL_ID = 'meditrack_missed_doses_v1';
export const WATER_ROLLING_HORIZON_DAYS = DEFAULT_ROLLING_HORIZON_DAYS;
const WATER_NOTIFICATION_IDS_KEY = '@meditrack_water_notification_ids_v1';

let handlerConfigured = false;
let waterScheduleQueue = Promise.resolve();

/**
 * Configures foreground notification presentation behavior.
 */
export function configureNotificationHandler() {
  if (Platform.OS === 'web' || handlerConfigured) return;

  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
    handlerConfigured = true;
  } catch (error) {
    console.warn('[MediTrack Notifications] Handler setup skipped:', error?.message || error);
  }
}

/**
 * Registers versioned Android alarm channels configured with ALARM audio usage,
 * bypassDnd, and enforceAudibility so custom tones play even on Silent/Vibrate.
 */
export async function ensureAndroidNotificationChannels() {
  if (Platform.OS !== 'android') return;

  for (const legacyId of LEGACY_CHANNEL_IDS) {
    try {
      await Notifications.deleteNotificationChannelAsync(legacyId);
    } catch (_err) {
      // Safe no-op
    }
  }

  for (const sound of ALARM_SOUNDS) {
    try {
      await Notifications.setNotificationChannelAsync(sound.channelId, {
        name: sound.channelName,
        importance: AndroidImportance?.MAX ?? 7,
        bypassDnd: true,
        sound: sound.soundFilename,
        vibrationPattern: [0, 400, 250, 400],
        enableVibrate: true,
        enableLights: true,
        lightColor: '#14B8A6',
        lockscreenVisibility: AndroidNotificationVisibility?.PUBLIC ?? 1,
        audioAttributes: {
          usage: AndroidAudioUsage?.ALARM ?? 4,
          contentType: AndroidAudioContentType?.SONIFICATION ?? 4,
          flags: {
            enforceAudibility: true,
            requestHardwareAudioVideoSynchronization: false,
          },
        },
      });
    } catch (error) {
      console.warn(
        `[MediTrack Notifications] Channel ${sound.channelId} setup failed:`,
        error?.message || error
      );
    }
  }

  try {
    await Notifications.setNotificationChannelAsync(WATER_CHANNEL_ID, {
      name: 'MediTrack Water Reminders',
      importance: AndroidImportance?.MAX ?? 7,
      sound: 'default',
      vibrationPattern: [0, 220, 120, 220],
      enableVibrate: true,
      enableLights: true,
      lightColor: '#3B82F6',
      lockscreenVisibility: AndroidNotificationVisibility?.PUBLIC ?? 1,
    });
  } catch (error) {
    console.warn(
      `[MediTrack Notifications] Water channel setup failed:`,
      error?.message || error
    );
  }

  try {
    await Notifications.setNotificationChannelAsync(MISSED_DOSE_CHANNEL_ID, {
      name: 'MediTrack Missed Dose Alerts',
      importance: AndroidImportance?.HIGH ?? 6,
      sound: 'gentle_reminder.wav',
      vibrationPattern: [0, 300, 150, 300],
      enableVibrate: true,
      enableLights: true,
      lightColor: '#EF4444',
      lockscreenVisibility: AndroidNotificationVisibility?.PUBLIC ?? 1,
    });
  } catch (error) {
    console.warn(
      '[MediTrack Notifications] Missed-dose channel setup failed:',
      error?.message || error
    );
  }
}

/**
 * Checks current notification permission status without prompting.
 */
export async function getNotificationPermissionStatus() {
  if (Platform.OS === 'web') {
    return { granted: false, canAskAgain: false, status: 'unsupported' };
  }

  try {
    const res = await Notifications.getPermissionsAsync();
    return {
      granted: Boolean(res?.granted || res?.status === 'granted'),
      canAskAgain: res?.canAskAgain !== false,
      status: res?.status || 'undetermined',
    };
  } catch (_err) {
    return { granted: false, canAskAgain: false, status: 'unavailable' };
  }
}

/**
 * Requests OS permission to display local notifications.
 */
export async function requestNotificationPermissions() {
  if (Platform.OS === 'web') {
    return { granted: false, canAskAgain: false, status: 'unsupported' };
  }

  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing?.granted || existing?.status === 'granted') {
      return {
        granted: true,
        canAskAgain: existing?.canAskAgain !== false,
        status: existing?.status || 'granted',
      };
    }

    const requested = await Notifications.requestPermissionsAsync();
    return {
      granted: Boolean(requested?.granted || requested?.status === 'granted'),
      canAskAgain: requested?.canAskAgain !== false,
      status: requested?.status || 'denied',
    };
  } catch (_err) {
    return { granted: false, canAskAgain: false, status: 'unavailable' };
  }
}

/**
 * Dismisses active MediTrack dose reminder notifications from the shade
 * (scoped to a single slotId when provided) while keeping unread missed-dose and water alerts.
 */
export async function dismissPresentedNotifications(slotId = null) {
  if (Platform.OS === 'web') return;
  try {
    const presented = await Notifications.getPresentedNotificationsAsync();
    if (Array.isArray(presented)) {
      for (const notif of presented) {
        const id = notif?.request?.identifier;
        const data = notif?.request?.content?.data;
        const type = data?.type;
        if (!id) continue;
        if (slotId) {
          if (type === 'MEDITRACK_DOSE_REMINDER' && data?.slotId === slotId) {
            await Notifications.dismissNotificationAsync(id);
          }
        } else if (
          !type ||
          type === 'MEDITRACK_DOSE_REMINDER' ||
          type === 'MEDITRACK_TEST_ALARM'
        ) {
          await Notifications.dismissNotificationAsync(id);
        }
      }
      return;
    }
  } catch (_err) {
    // Fall back below when getPresentedNotificationsAsync is unavailable
  }

  if (!slotId) {
    try {
      await Notifications.dismissAllNotificationsAsync();
    } catch (_err) {
      // Safe no-op
    }
  }
}

/**
 * Checks Android's "Display over other apps" permission using Settings.canDrawOverlays(context).
 */
export async function getOverlayPermissionStatus() {
  if (Platform.OS !== 'android') {
    return { granted: false, supported: false };
  }
  const overlayModule = NativeModules?.MediTrackOverlay;
  if (!overlayModule?.canDrawOverlays) {
    return { granted: false, supported: false };
  }
  try {
    const allowed = await overlayModule.canDrawOverlays();
    return { granted: Boolean(allowed), supported: true };
  } catch (_err) {
    return { granted: false, supported: false };
  }
}

/**
 * Opens Android's "Appear on top / Display over other apps" settings screen
 * with MediTrack's package URI so background reminders can auto-launch the popup.
 */
export async function openOverlayPermissionSettings() {
  if (Platform.OS !== 'android') return;
  const overlayModule = NativeModules?.MediTrackOverlay;
  if (overlayModule?.openOverlaySettings) {
    try {
      await overlayModule.openOverlaySettings();
      return;
    } catch (_err) {
      // Fall back below if native intent fails
    }
  }
  try {
    await Linking.sendIntent('android.settings.action.MANAGE_OVERLAY_PERMISSION', [
      { key: 'package', value: 'com.meditrack.app' },
    ]);
  } catch (_err) {
    try {
      await Linking.openSettings();
    } catch (_innerErr) {
      // Safe no-op
    }
  }
}

/**
 * Consumes any pending Mark-as-Taken or Snooze actions triggered from the
 * Android native floating overlay window while the app was closed.
 */
export async function consumePendingOverlayActions() {
  if (Platform.OS !== 'android') {
    return [];
  }
  const overlayModule = NativeModules?.MediTrackOverlay;
  if (!overlayModule?.consumePendingOverlayActions) {
    return [];
  }
  try {
    const raw = await overlayModule.consumePendingOverlayActions();
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch (_err) {
    return [];
  }
}

/**
 * Subscribes to live Mark-as-Taken / Snooze actions from the Android native
 * floating overlay window when React Native is active in memory.
 */
export function subscribeOverlayActions(onAction) {
  if (Platform.OS !== 'android' || typeof onAction !== 'function') {
    return () => {};
  }
  const sub = DeviceEventEmitter.addListener('MediTrackOverlayAction', (raw) => {
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (parsed && typeof parsed === 'object') {
        onAction(parsed);
      }
    } catch (_err) {
      // Safe no-op
    }
  });
  return () => sub.remove();
}

/**
 * Cancels previously scheduled notification IDs safely.
 */
export async function cancelNotificationsByIds(notificationIds = []) {
  if (Platform.OS === 'web' || !Array.isArray(notificationIds) || notificationIds.length === 0) {
    return;
  }

  for (const id of notificationIds) {
    if (!id) continue;
    try {
      await Notifications.cancelScheduledNotificationAsync(id);
    } catch (_err) {
      // Safe no-op if already fired or canceled
    }
  }
}

/**
 * Cancels old notifications for a medicine and schedules upcoming reminders
 * across a rolling 7-day window using AlarmManager.setAlarmClock on Android.
 */
export async function scheduleMedicineNotifications(
  medicine,
  {
    alarmTone = 'classic',
    notificationsEnabled = true,
    doseRecords = {},
    language = 'en',
  } = {}
) {
  await cancelNotificationsByIds(medicine?.notificationIds);

  if (Platform.OS === 'web' || !notificationsEnabled || !medicine) {
    return [];
  }

  const perm = await requestNotificationPermissions();
  if (!perm.granted) {
    return [];
  }

  await ensureAndroidNotificationChannels();
  const tone = getAlarmSoundById(alarmTone);
  const now = new Date();
  const plan = buildUpcomingNotificationPlan(medicine, doseRecords, now);
  const missedPlan = buildUpcomingMissedNotificationPlan(medicine, doseRecords, now);
  const scheduledIds = [];

  for (const item of plan) {
    const title = translate(language, 'notifications.reminderTitle', {
      name: item.medicineName,
    });
    const body = translate(language, 'notifications.reminderBody', {
      dosage: item.dosage,
      time: formatTime12h(item.time24, language),
      instruction: translate(language, `instructions.${item.instructions}`),
    });

    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: tone.soundFilename,
          color: '#0B2D5B',
          priority: Notifications.AndroidNotificationPriority.MAX,
          sticky: true,
          autoDismiss: false,
          data: {
            type: 'MEDITRACK_DOSE_REMINDER',
            slotId: item.slotId,
            medicineId: item.medicineId,
            medicineName: item.medicineName,
            dosage: item.dosage,
            instructions: item.instructions,
            dateKey: item.dateKey,
            time24: item.time24,
            scheduledISO: item.scheduledISO,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: item.triggerDate,
          ...(Platform.OS === 'android'
            ? { channelId: tone.channelId, delivery: 'alarmClock' }
            : {}),
        },
      });
      if (id) {
        scheduledIds.push(id);
      }
    } catch (error) {
      console.warn('[MediTrack Notifications] Failed to schedule dose:', error?.message || error);
    }
  }

  for (const item of missedPlan) {
    const title = translate(language, 'notifications.missedTitle', {
      name: item.medicineName,
    });
    const body = translate(language, 'notifications.missedBody', {
      dosage: item.dosage,
      time: formatTime12h(item.time24, language),
    });

    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title,
          body,
          sound: 'gentle_reminder.wav',
          color: '#EF4444',
          priority: Notifications.AndroidNotificationPriority.HIGH,
          sticky: false,
          autoDismiss: true,
          data: {
            type: 'MEDITRACK_DOSE_MISSED',
            slotId: item.slotId,
            medicineId: item.medicineId,
            medicineName: item.medicineName,
            dosage: item.dosage,
            instructions: item.instructions,
            dateKey: item.dateKey,
            time24: item.time24,
            scheduledISO: item.scheduledISO,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: item.triggerDate,
          ...(Platform.OS === 'android' ? { channelId: MISSED_DOSE_CHANNEL_ID } : {}),
        },
      });
      if (id) {
        scheduledIds.push(id);
      }
    } catch (error) {
      console.warn(
        '[MediTrack Notifications] Failed to schedule missed alert:',
        error?.message || error
      );
    }
  }

  return scheduledIds;
}

/**
 * Cancels only scheduled notifications matching one of the given data.type strings,
 * preserving other notification types (e.g., medicine alarms vs water reminders).
 */
export async function cancelScheduledNotificationsByTypes(types = []) {
  if (Platform.OS === 'web' || !Array.isArray(types) || types.length === 0) {
    return;
  }

  try {
    const typeSet = new Set(types);
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const req of scheduled || []) {
      const notifType = req?.content?.data?.type;
      if (notifType && typeSet.has(notifType) && req?.identifier) {
        try {
          await Notifications.cancelScheduledNotificationAsync(req.identifier);
        } catch (_err) {
          // Safe no-op
        }
      }
    }
  } catch (_err) {
    // Safe no-op
  }
}

/**
 * Rebuilds all scheduled notifications across every medicine.
 */
export async function rescheduleAllMedicines(
  medicines = [],
  {
    alarmTone = 'classic',
    notificationsEnabled = true,
    doseRecords = {},
    language = 'en',
  } = {}
) {
  if (Platform.OS === 'web') {
    return {};
  }

  await cancelScheduledNotificationsByTypes(['MEDITRACK_DOSE_REMINDER', 'MEDITRACK_DOSE_MISSED']);
  for (const med of medicines) {
    await cancelNotificationsByIds(med?.notificationIds);
  }

  const idsByMedicine = {};
  if (!notificationsEnabled) {
    for (const med of medicines) {
      idsByMedicine[med.id] = [];
    }
    return idsByMedicine;
  }

  const perm = await requestNotificationPermissions();
  if (!perm.granted) {
    for (const med of medicines) {
      idsByMedicine[med.id] = [];
    }
    return idsByMedicine;
  }

  await ensureAndroidNotificationChannels();

  for (const med of medicines) {
    const ids = await scheduleMedicineNotifications(
      { ...med, notificationIds: [] },
      { alarmTone, notificationsEnabled, doseRecords, language }
    );
    idsByMedicine[med.id] = ids;
  }

  return idsByMedicine;
}

/**
 * Schedules a 5-second AlarmClock test reminder so the user can test
 * background / locked-screen / Silent mode alarm delivery.
 */
export async function sendTestNotification({ alarmTone = 'classic', language = 'en' } = {}) {
  if (Platform.OS === 'web') {
    return { ok: false, reason: 'unsupported' };
  }

  const perm = await requestNotificationPermissions();
  if (!perm.granted) {
    return { ok: false, reason: 'permission_denied' };
  }

  await ensureAndroidNotificationChannels();
  const tone = getAlarmSoundById(alarmTone);
  const targetDate = new Date(Date.now() + 5000);
  const time24 = toTime24(targetDate.getHours(), targetDate.getMinutes());

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: translate(language, 'notifications.testTitle'),
        body: translate(language, 'notifications.testBody', {
          tone: translate(language, tone.labelKey),
        }),
        sound: tone.soundFilename,
        color: '#0B2D5B',
        priority: Notifications.AndroidNotificationPriority.MAX,
        data: {
          type: 'MEDITRACK_TEST_ALARM',
          medicineName: 'Vitamin C (Test)',
          dosage: '500 mg',
          instructions: 'after_food',
          time24,
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: targetDate,
        ...(Platform.OS === 'android'
          ? { channelId: tone.channelId, delivery: 'alarmClock' }
          : {}),
      },
    });
    return { ok: true };
  } catch (error) {
    console.warn('[MediTrack Notifications] Test notification failed:', error?.message || error);
    return { ok: false, reason: 'error' };
  }
}

/**
 * Cancels all previously scheduled water reminders using both persisted IDs
 * (matching medicine cancellation) and live OS inspection (type or channelId)
 * so legacy DAILY or orphaned water alarms can never fire twice.
 */
async function cancelAllWaterReminders() {
  try {
    const rawIds = await AsyncStorage.getItem(WATER_NOTIFICATION_IDS_KEY);
    if (rawIds) {
      const parsed = JSON.parse(rawIds);
      if (Array.isArray(parsed) && parsed.length > 0) {
        await cancelNotificationsByIds(parsed);
      }
    }
  } catch (_err) {
    // Safe no-op
  }

  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const req of scheduled || []) {
      const notifType = req?.content?.data?.type;
      const triggerChannelId = req?.trigger?.channelId;
      const isWaterNotif =
        notifType === 'MEDITRACK_WATER_REMINDER' ||
        (typeof triggerChannelId === 'string' &&
          triggerChannelId.startsWith('meditrack_water_reminders'));
      if (isWaterNotif && req?.identifier) {
        try {
          await Notifications.cancelScheduledNotificationAsync(req.identifier);
        } catch (_err) {
          // Safe no-op
        }
      }
    }
  } catch (_err) {
    // Safe no-op
  }

  try {
    await AsyncStorage.setItem(WATER_NOTIFICATION_IDS_KEY, JSON.stringify([]));
  } catch (_err) {
    // Safe no-op
  }
}

/**
 * Schedules exact equal-interval water reminders using the same 7-day rolling
 * DATE + alarmClock pipeline and persisted ID tracking as medicine reminders.
 */
async function runScheduleWaterReminders({
  enabled = true,
  startTime = '08:00',
  endTime = '22:00',
  count = 8,
  language = 'en',
} = {}) {
  if (Platform.OS === 'web') {
    return [];
  }

  await cancelAllWaterReminders();

  if (!enabled) {
    return [];
  }

  const perm = await requestNotificationPermissions();
  if (!perm.granted) {
    return [];
  }

  await ensureAndroidNotificationChannels();
  const plan = buildUpcomingWaterNotificationPlan(
    { startTime, endTime, count },
    new Date(),
    WATER_ROLLING_HORIZON_DAYS
  );
  const scheduledIds = [];

  for (const item of plan) {
    try {
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: translate(language, 'waterTracker.notificationTitle'),
          body: translate(language, 'waterTracker.notificationBody', {
            index: item.glassIndex,
            goal: item.totalCount,
          }),
          sound: 'default',
          color: '#14B8A6',
          priority: Notifications.AndroidNotificationPriority.MAX,
          autoDismiss: true,
          sticky: false,
          data: {
            type: 'MEDITRACK_WATER_REMINDER',
            slotId: item.slotId,
            dateKey: item.dateKey,
            time24: item.time24,
            glassIndex: item.glassIndex,
          },
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: item.triggerDate,
          ...(Platform.OS === 'android'
            ? { channelId: WATER_CHANNEL_ID, delivery: 'alarmClock' }
            : {}),
        },
      });
      if (id) {
        scheduledIds.push(id);
      }
    } catch (error) {
      console.warn('[MediTrack Water] Failed to schedule reminder:', error?.message || error);
    }
  }

  try {
    await AsyncStorage.setItem(WATER_NOTIFICATION_IDS_KEY, JSON.stringify(scheduledIds));
  } catch (_err) {
    // Safe no-op
  }

  return scheduledIds;
}

/**
 * Serialized entry point for scheduling exact-time water reminders.
 */
export function scheduleWaterReminders(options = {}) {
  const nextTask = waterScheduleQueue
    .catch(() => [])
    .then(() => runScheduleWaterReminders(options));
  waterScheduleQueue = nextTask;
  return nextTask;
}

/**
 * Sends a 5-second test water notification so the user can test clicking it to open Water Tracker.
 */
export async function sendTestWaterNotification({ language = 'en', goal = 8 } = {}) {
  if (Platform.OS === 'web') {
    return { ok: false, reason: 'unsupported' };
  }

  const perm = await requestNotificationPermissions();
  if (!perm.granted) {
    return { ok: false, reason: 'permission_denied' };
  }

  await ensureAndroidNotificationChannels();
  const targetDate = new Date(Date.now() + 5000);

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title: translate(language, 'waterTracker.notificationTitle'),
        body: translate(language, 'waterTracker.notificationBody', {
          index: 1,
          goal,
        }),
        sound: 'default',
        color: '#14B8A6',
        priority: Notifications.AndroidNotificationPriority.MAX,
        autoDismiss: true,
        sticky: false,
        data: {
          type: 'MEDITRACK_WATER_REMINDER',
          isTest: true,
        },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: targetDate,
        ...(Platform.OS === 'android'
          ? { channelId: WATER_CHANNEL_ID, delivery: 'alarmClock' }
          : {}),
      },
    });
    return { ok: true };
  } catch (error) {
    console.warn('[MediTrack Water] Test notification failed:', error?.message || error);
    return { ok: false, reason: 'error' };
  }
}

export { Notifications };
