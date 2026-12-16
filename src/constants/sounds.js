/**
 * MediTrack Alarm Sound Definitions & Versioned Android Notification Channels.
 * Channels use _v2 IDs configured with ALARM stream usage, bypassDnd, and enforceAudibility
 * so custom app tones sound reliably even when the phone is in Silent or Vibrate mode.
 */

export const LEGACY_CHANNEL_IDS = [
  'meditrack_alarm_classic_v1',
  'meditrack_alarm_digital_v1',
  'meditrack_alarm_gentle_v1',
  'meditrack_water_reminders_v1',
  'meditrack_water_reminders_v2',
];

export const ALARM_SOUNDS = [
  {
    id: 'classic',
    labelKey: 'alarmTone.classicBell',
    descKey: 'alarmTone.classicBellDesc',
    channelId: 'meditrack_alarm_classic_v2',
    channelName: 'MediTrack - Classic Bell',
    soundFilename: 'classic_bell.wav',
    colorKey: 'statusPending',
  },
  {
    id: 'digital',
    labelKey: 'alarmTone.digitalAlarm',
    descKey: 'alarmTone.digitalAlarmDesc',
    channelId: 'meditrack_alarm_digital_v2',
    channelName: 'MediTrack - Digital Alarm',
    soundFilename: 'digital_alarm.wav',
    colorKey: 'secondary',
  },
  {
    id: 'gentle',
    labelKey: 'alarmTone.gentleReminder',
    descKey: 'alarmTone.gentleReminderDesc',
    channelId: 'meditrack_alarm_gentle_v2',
    channelName: 'MediTrack - Gentle Reminder',
    soundFilename: 'gentle_reminder.wav',
    colorKey: 'statusWarning',
  },
];

export function getAlarmSoundById(toneId = 'classic') {
  return ALARM_SOUNDS.find((tone) => tone.id === toneId) || ALARM_SOUNDS[0];
}
