import {
  addDays,
  combineDateAndTime,
  toDateKey,
  toLocalISOString,
} from './dateUtils.js';
import { MISSED_GRACE_MINUTES, buildDoseSlotId, isDoseSlotInTreatmentWindow } from './doseReconciler.js';
import { generateWaterReminderSchedule } from './waterScheduleCalculator.js';

export const DEFAULT_ROLLING_HORIZON_DAYS = 7;

/**
 * Computes upcoming local notification trigger dates for a single medicine over a
 * rolling horizon (default 7 days), clamped to [startDate, endDate] and skipping
 * already-taken or finalized missed doses. Respects active snoozes without duplicating.
 */
export function buildUpcomingNotificationPlan(
  medicine,
  doseRecordsMap = {},
  now = new Date(),
  horizonDays = DEFAULT_ROLLING_HORIZON_DAYS
) {
  if (!medicine || !medicine.id || !Array.isArray(medicine.times)) {
    return [];
  }

  const todayKey = toDateKey(now);
  const minTriggerMs = now.getTime() + 2000;
  const plan = [];

  for (let offset = 0; offset <= horizonDays; offset++) {
    const dateKey = addDays(todayKey, offset);
    if (medicine.startDate && dateKey < medicine.startDate) {
      continue;
    }

    for (const time24 of medicine.times) {
      if (!isDoseSlotInTreatmentWindow(medicine, dateKey, time24)) {
        continue;
      }
      const slotId = buildDoseSlotId(medicine.id, dateKey, time24);
      const record = doseRecordsMap[slotId];

      if (record?.status === 'taken' || record?.status === 'missed') {
        continue;
      }

      const scheduledDateObj = combineDateAndTime(dateKey, time24);
      const scheduledISO = toLocalISOString(scheduledDateObj);

      const snoozeDate = record?.snoozedUntil ? new Date(record.snoozedUntil) : null;
      const isSnooze = Boolean(
        snoozeDate && !Number.isNaN(snoozeDate.getTime()) && snoozeDate.getTime() > minTriggerMs
      );
      const triggerDate = isSnooze ? snoozeDate : scheduledDateObj;

      if (triggerDate.getTime() <= minTriggerMs) {
        continue;
      }

      plan.push({
        slotId,
        medicineId: medicine.id,
        medicineName: medicine.name,
        dosage: medicine.dosage,
        instructions: medicine.instructions || 'none',
        dateKey,
        time24,
        scheduledISO,
        triggerDate,
        isSnooze,
      });
    }
  }

  plan.sort((a, b) => a.triggerDate.getTime() - b.triggerDate.getTime());
  return plan;
}

/**
 * Computes upcoming missed-dose notification trigger dates (scheduled/snoozed time + 60 min grace)
 * for pending doses so users are notified automatically if a dose becomes missed.
 */
export function buildUpcomingMissedNotificationPlan(
  medicine,
  doseRecordsMap = {},
  now = new Date(),
  horizonDays = DEFAULT_ROLLING_HORIZON_DAYS
) {
  if (!medicine || !medicine.id || !Array.isArray(medicine.times)) {
    return [];
  }

  const todayKey = toDateKey(now);
  const minTriggerMs = now.getTime() + 2000;
  const graceMs = MISSED_GRACE_MINUTES * 60 * 1000;
  const plan = [];

  for (let offset = -1; offset <= horizonDays; offset++) {
    const dateKey = addDays(todayKey, offset);
    if (medicine.startDate && dateKey < medicine.startDate) {
      continue;
    }

    for (const time24 of medicine.times) {
      if (!isDoseSlotInTreatmentWindow(medicine, dateKey, time24)) {
        continue;
      }
      const slotId = buildDoseSlotId(medicine.id, dateKey, time24);
      const record = doseRecordsMap[slotId];

      if (record?.status === 'taken' || record?.status === 'missed') {
        continue;
      }

      const scheduledDateObj = combineDateAndTime(dateKey, time24);
      const scheduledISO = toLocalISOString(scheduledDateObj);

      const snoozeDate = record?.snoozedUntil ? new Date(record.snoozedUntil) : null;
      const hasValidSnooze = Boolean(snoozeDate && !Number.isNaN(snoozeDate.getTime()));
      const effectiveDue = hasValidSnooze ? snoozeDate : scheduledDateObj;
      const triggerDate = new Date(effectiveDue.getTime() + graceMs);

      if (triggerDate.getTime() <= minTriggerMs) {
        continue;
      }

      plan.push({
        slotId,
        medicineId: medicine.id,
        medicineName: medicine.name,
        dosage: medicine.dosage,
        instructions: medicine.instructions || 'none',
        dateKey,
        time24,
        scheduledISO,
        triggerDate,
        isSnoozed: hasValidSnooze,
      });
    }
  }

  plan.sort((a, b) => a.triggerDate.getTime() - b.triggerDate.getTime());
  return plan;
}

/**
 * Computes upcoming exact-date water reminder trigger dates over the same rolling
 * 7-day horizon used by medicine reminders, sorted chronologically.
 */
export function buildUpcomingWaterNotificationPlan(
  { startTime = '08:00', endTime = '22:00', count = 8 } = {},
  now = new Date(),
  horizonDays = DEFAULT_ROLLING_HORIZON_DAYS
) {
  const { times } = generateWaterReminderSchedule(startTime, endTime, count);
  if (!Array.isArray(times) || times.length === 0) {
    return [];
  }

  const todayKey = toDateKey(now);
  const minTriggerMs = now.getTime() + 2000;
  const plan = [];

  for (let offset = 0; offset <= horizonDays; offset++) {
    const dateKey = addDays(todayKey, offset);

    for (let idx = 0; idx < times.length; idx++) {
      const time24 = times[idx];
      const triggerDate = combineDateAndTime(dateKey, time24);
      if (triggerDate.getTime() <= minTriggerMs) {
        continue;
      }

      plan.push({
        slotId: `water_${dateKey}_${time24}`,
        dateKey,
        time24,
        glassIndex: idx + 1,
        totalCount: times.length,
        triggerDate,
      });
    }
  }

  plan.sort((a, b) => a.triggerDate.getTime() - b.triggerDate.getTime());
  return plan;
}
