/**
 * Organized Local Storage Wrapper around AsyncStorage.
 * Accepts an optional storage adapter for deterministic unit testing in Node.
 */

export const STORAGE_KEYS = {
  MEDICINES: '@meditrack/medicines_v1',
  DOSE_RECORDS: '@meditrack/dose_records_v1',
  SETTINGS: '@meditrack/settings_v1',
  HYDRATION: '@meditrack/hydration_v1',
};

function getDefaultAdapter() {
  if (typeof require === 'function') {
    const mod = require('@react-native-async-storage/async-storage');
    return mod?.default || mod;
  }
  return null;
}

/**
 * Safely reads and parses JSON from local storage.
 */
export async function getJSON(key, fallbackValue = null, adapter = null) {
  const store = adapter || getDefaultAdapter();
  if (!store) return fallbackValue;

  try {
    const raw = await store.getItem(key);
    if (raw === null || raw === undefined || raw === '') {
      return fallbackValue;
    }
    const parsed = JSON.parse(raw);
    return parsed === null || parsed === undefined ? fallbackValue : parsed;
  } catch (error) {
    console.warn(`[MediTrack Storage] Failed to read ${key}:`, error?.message || error);
    return fallbackValue;
  }
}

/**
 * Safely serializes and writes JSON to local storage.
 */
export async function setJSON(key, value, adapter = null) {
  const store = adapter || getDefaultAdapter();
  if (!store) return false;

  try {
    const serialized = JSON.stringify(value);
    await store.setItem(key, serialized);
    return true;
  } catch (error) {
    console.warn(`[MediTrack Storage] Failed to write ${key}:`, error?.message || error);
    return false;
  }
}

/**
 * Removes a single key from local storage.
 */
export async function removeKey(key, adapter = null) {
  const store = adapter || getDefaultAdapter();
  if (!store) return false;

  try {
    await store.removeItem(key);
    return true;
  } catch (error) {
    console.warn(`[MediTrack Storage] Failed to remove ${key}:`, error?.message || error);
    return false;
  }
}
