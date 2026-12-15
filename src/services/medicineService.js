import { STORAGE_KEYS, getJSON, setJSON } from './storageService.js';
import { toDateKey, toLocalISOString } from '../utils/dateUtils.js';
import { getHistoryRecords } from '../utils/doseReconciler.js';

export const DAILY_WATER_GOAL = 8;

export const DEFAULT_SETTINGS = {
  theme: 'light',
  language: 'en',
  alarmTone: 'classic',
  notificationsEnabled: true,
  snoozeMinutes: 10,
  hasCompletedOnboarding: false,
  waterRemindersEnabled: true,
  waterGoalGlasses: 8,
  waterStartTime: '08:00',
  waterEndTime: '22:00',
};

function generateMedicineId() {
  const rand = Math.random().toString(36).slice(2, 6);
  return `med_${Date.now()}_${rand}`;
}

/**
 * Loads user settings merged with defaults.
 */
export async function loadSettings(adapter = null) {
  const stored = await getJSON(STORAGE_KEYS.SETTINGS, null, adapter);
  if (!stored || typeof stored !== 'object' || Array.isArray(stored)) {
    return { ...DEFAULT_SETTINGS };
  }
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
  };
}

/**
 * Persists user settings merged with defaults.
 */
export async function saveSettings(settings, adapter = null) {
  const merged = {
    ...DEFAULT_SETTINGS,
    ...(settings || {}),
  };
  await setJSON(STORAGE_KEYS.SETTINGS, merged, adapter);
  return merged;
}

/**
 * Builds a normalized Medicine record matching MediTrack's local schema.
 */
export function createMedicineRecord(payload) {
  const nowISO = toLocalISOString(new Date());
  return {
    id: payload.id || generateMedicineId(),
    name: String(payload.name || '').trim(),
    dosageAmount: String(payload.dosageAmount || '').trim(),
    dosageUnit: payload.dosageUnit || 'mg',
    dosage: payload.dosage || '',
    instructions: payload.instructions || 'none',
    dosesPerDay: Number(payload.dosesPerDay) || 1,
    firstDoseTime: payload.firstDoseTime || '08:00',
    times: Array.isArray(payload.times) && payload.times.length > 0
      ? payload.times
      : [payload.firstDoseTime || '08:00'],
    startDate: payload.startDate,
    endDate: payload.endDate,
    imageUri: payload.imageUri || null,
    notificationIds: Array.isArray(payload.notificationIds) ? payload.notificationIds : [],
    createdAt: payload.createdAt || nowISO,
    updatedAt: nowISO,
  };
}

/**
 * Loads all saved medicines from AsyncStorage.
 */
export async function loadMedicines(adapter = null) {
  const stored = await getJSON(STORAGE_KEYS.MEDICINES, [], adapter);
  if (!Array.isArray(stored)) {
    return [];
  }
  return stored.map((med) => ({
    ...med,
    imageUri: med.imageUri || null,
    times: Array.isArray(med.times) ? med.times : [med.firstDoseTime || '08:00'],
    notificationIds: Array.isArray(med.notificationIds) ? med.notificationIds : [],
  }));
}

/**
 * Persists the full medicines array to AsyncStorage.
 */
export async function saveMedicines(medicines, adapter = null) {
  const list = Array.isArray(medicines) ? medicines : [];
  await setJSON(STORAGE_KEYS.MEDICINES, list, adapter);
  return list;
}

/**
 * Loads dose records as a deterministic slotId -> record map.
 */
export async function loadDoseRecords(adapter = null) {
  const stored = await getJSON(STORAGE_KEYS.DOSE_RECORDS, {}, adapter);
  if (!stored) return {};

  if (Array.isArray(stored)) {
    const map = {};
    for (const item of stored) {
      if (item && item.id) {
        map[item.id] = item;
      }
    }
    return map;
  }

  if (typeof stored === 'object') {
    return stored;
  }

  return {};
}

/**
 * Persists the dose records map to AsyncStorage.
 */
export async function saveDoseRecords(doseRecordsMap, adapter = null) {
  const map = doseRecordsMap && typeof doseRecordsMap === 'object' ? doseRecordsMap : {};
  await setJSON(STORAGE_KEYS.DOSE_RECORDS, map, adapter);
  return map;
}

/**
 * Reconciles elapsed missed doses from active medicines and persists any newly
 * missed records into AsyncStorage so medication history remains accurate offline.
 */
export async function reconcileAndPersistMissedDoses(
  medicines = [],
  doseRecordsMap = {},
  now = new Date(),
  adapter = null
) {
  const missedRecords = getHistoryRecords(
    medicines,
    doseRecordsMap,
    { statusFilter: 'missed' },
    now
  );

  let changed = false;
  const nextMap = { ...(doseRecordsMap || {}) };

  for (const rec of missedRecords) {
    const existing = nextMap[rec.id];
    if (!existing || existing.status === 'pending') {
      nextMap[rec.id] = {
        id: rec.id,
        medicineId: rec.medicineId,
        medicineNameSnapshot: rec.medicineName,
        dosageSnapshot: rec.dosage,
        scheduledDate: rec.scheduledDate,
        scheduledTime: rec.scheduledTime,
        status: 'missed',
        takenAt: null,
        snoozedUntil: null,
      };
      changed = true;
    }
  }

  if (changed) {
    await saveDoseRecords(nextMap, adapter);
  }

  return {
    doseRecords: nextMap,
    changed,
  };
}

/**
 * Loads today's water glass count, automatically resetting to 0 on each new calendar day.
 */
export async function loadTodayHydration(
  now = new Date(),
  adapter = null,
  goalOverride = null
) {
  const effectiveGoal = Math.max(1, Math.min(16, Number(goalOverride) || DAILY_WATER_GOAL));
  const todayKey = toDateKey(now);
  const stored = await getJSON(STORAGE_KEYS.HYDRATION, null, adapter);
  if (!stored || stored.dateKey !== todayKey) {
    return { dateKey: todayKey, glasses: 0, goal: effectiveGoal };
  }
  const glasses = Math.max(0, Math.min(effectiveGoal, Number(stored.glasses) || 0));
  return { dateKey: todayKey, glasses, goal: effectiveGoal };
}

/**
 * Persists today's water glass count locally.
 */
export async function saveTodayHydration(
  glasses,
  now = new Date(),
  adapter = null,
  goalOverride = null
) {
  const effectiveGoal = Math.max(1, Math.min(16, Number(goalOverride) || DAILY_WATER_GOAL));
  const todayKey = toDateKey(now);
  const clamped = Math.max(0, Math.min(effectiveGoal, Number(glasses) || 0));
  const payload = { dateKey: todayKey, glasses: clamped, goal: effectiveGoal };
  await setJSON(STORAGE_KEYS.HYDRATION, payload, adapter);
  return payload;
}

/**
 * Computes the next doseRecords map after the user confirms deleting all medication history.
 * Active medicines keep a clearedFromHistory tombstone on already-elapsed taken/missed slots so
 * Today's schedule progress stays accurate and deleted history never resurrects on cold restart.
 */
export function buildClearedHistoryDoseRecords(
  medicines = [],
  doseRecordsMap = {},
  now = new Date()
) {
  const visibleHistory = getHistoryRecords(
    medicines,
    doseRecordsMap,
    { statusFilter: 'all', dateFilter: null },
    now
  );
  const activeMedIds = new Set((medicines || []).map((m) => m.id));
  const nextMap = {};

  for (const [slotId, rec] of Object.entries(doseRecordsMap || {})) {
    if (!rec) continue;
    if (rec.status === 'pending') {
      nextMap[slotId] = rec;
    } else if (activeMedIds.has(rec.medicineId)) {
      nextMap[slotId] = {
        ...rec,
        clearedFromHistory: true,
      };
    }
  }

  for (const item of visibleHistory) {
    if (!nextMap[item.id] && activeMedIds.has(item.medicineId)) {
      nextMap[item.id] = {
        id: item.id,
        medicineId: item.medicineId,
        medicineNameSnapshot: item.medicineName,
        dosageSnapshot: item.dosage,
        scheduledDate: item.scheduledDate,
        scheduledTime: item.scheduledTime,
        status: item.status,
        takenAt: item.takenAt || null,
        snoozedUntil: null,
        clearedFromHistory: true,
      };
    }
  }

  return nextMap;
}

/**
 * Clears all recorded medication history and persists the updated map to AsyncStorage.
 */
export async function clearDoseHistory(
  medicines = [],
  doseRecordsMap = {},
  now = new Date(),
  adapter = null
) {
  const nextMap = buildClearedHistoryDoseRecords(medicines, doseRecordsMap, now);
  await saveDoseRecords(nextMap, adapter);
  return nextMap;
}
