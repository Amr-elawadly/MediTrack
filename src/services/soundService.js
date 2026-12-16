import { NativeModules, Platform, Vibration } from 'react-native';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';

const SOUND_ASSETS = {
  classic: require('../../assets/sounds/classic_bell.wav'),
  digital: require('../../assets/sounds/digital_alarm.wav'),
  gentle: require('../../assets/sounds/gentle_reminder.wav'),
};

export const ALARM_RING_DURATION_MS = 15000;

let activePlayer = null;
let stopTimer = null;
let audioConfigured = false;
let isVibrating = false;

async function ensureAudioConfigured() {
  if (audioConfigured) return;
  try {
    await setAudioModeAsync({ playsInSilentMode: true });
    audioConfigured = true;
  } catch (_err) {
    // Continue even if audio mode configuration is unsupported on current runtime
  }
}

/**
 * Stops and releases any currently playing preview or alarm audio.
 */
export function stopSoundPreview() {
  if (stopTimer) {
    clearTimeout(stopTimer);
    stopTimer = null;
  }

  if (activePlayer) {
    try {
      activePlayer.pause();
    } catch (_err) {
      // Safe no-op
    }
    try {
      activePlayer.remove();
    } catch (_err) {
      // Safe no-op
    }
    activePlayer = null;
  }
}

/**
 * Plays a single short local WAV alarm tone preview using expo-audio.
 */
export async function previewAlarmTone(toneId = 'classic', onEnded) {
  stopAlarmRinging();
  await ensureAudioConfigured();

  try {
    const source = SOUND_ASSETS[toneId] || SOUND_ASSETS.classic;
    const player = createAudioPlayer(source);
    player.volume = 1.0;
    activePlayer = player;
    player.play();

    stopTimer = setTimeout(() => {
      stopSoundPreview();
      if (typeof onEnded === 'function') {
        onEnded();
      }
    }, 2500);
  } catch (error) {
    console.warn('[MediTrack Audio] Failed to preview alarm tone:', error?.message || error);
    stopSoundPreview();
    if (typeof onEnded === 'function') {
      onEnded();
    }
  }
}

/**
 * Starts looping alarm sound + vibration while DoseReminderModal is active,
 * automatically stopping after 15 seconds (ALARM_RING_DURATION_MS) or sooner when dismissed.
 * Plays even when the device ringer is in Silent/Vibrate mode (requires media/alarm volume).
 */
export async function startAlarmRinging(toneId = 'classic') {
  stopAlarmRinging();
  await ensureAudioConfigured();

  try {
    const source = SOUND_ASSETS[toneId] || SOUND_ASSETS.classic;
    const player = createAudioPlayer(source);
    player.loop = true;
    player.volume = 1.0;
    activePlayer = player;
    player.play();
  } catch (error) {
    console.warn('[MediTrack Audio] Failed to ring alarm:', error?.message || error);
  }

  if (Platform.OS !== 'web') {
    try {
      Vibration.vibrate([0, 500, 400, 500], true);
      isVibrating = true;
    } catch (_err) {
      // Safe no-op
    }
  }

  stopTimer = setTimeout(() => {
    stopAlarmRinging();
  }, ALARM_RING_DURATION_MS);
}

/**
 * Immediately silences looping alarm sound and vibration.
 */
export function stopAlarmRinging() {
  stopSoundPreview();
  if (Platform.OS === 'android') {
    try {
      NativeModules?.MediTrackOverlay?.stopNativeAlarm?.();
    } catch (_err) {
      // Safe no-op
    }
  }
  if (isVibrating && Platform.OS !== 'web') {
    try {
      Vibration.cancel();
    } catch (_err) {
      // Safe no-op
    }
    isVibrating = false;
  }
}
