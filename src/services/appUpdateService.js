import { Platform } from 'react-native';
import appConfig from '../../app.json';

const VERSION_CHECK_URL =
  'https://raw.githubusercontent.com/Amr-elawadly/MediTrack/main/version.json';

export const CURRENT_VERSION_CODE = Number(appConfig?.expo?.android?.versionCode) || 1;
export const CURRENT_VERSION_NAME = String(appConfig?.expo?.version || '1.0.0');

/**
 * Checks GitHub raw version.json for a newer native Android APK release.
 * Fails silently when offline or unreachable so MediTrack remains offline-first.
 */
export async function checkForApkUpdate(language = 'en') {
  if (Platform.OS !== 'android') {
    return null;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 5000) : null;

  try {
    const response = await fetch(VERSION_CHECK_URL, {
      method: 'GET',
      headers: { 'Cache-Control': 'no-cache' },
      signal: controller ? controller.signal : undefined,
    });
    if (!response.ok) {
      return null;
    }
    const data = await response.json();
    const latestCode = Number(data?.latestVersionCode) || 0;
    const apkUrl = typeof data?.apkUrl === 'string' ? data.apkUrl.trim() : '';

    if (latestCode <= CURRENT_VERSION_CODE || !apkUrl.startsWith('https://')) {
      return null;
    }

    const langKey = language === 'ar' ? 'ar' : 'en';
    const noteText =
      (data?.notes && (data.notes[langKey] || data.notes.en)) || '';

    return {
      latestVersionCode: latestCode,
      latestVersion: String(data?.latestVersion || ''),
      apkUrl,
      notes: noteText,
    };
  } catch (_err) {
    return null;
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}
