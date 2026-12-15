import { addDays, parseTime24, toTime24 } from './dateUtils.js';

/**
 * Calculates daily dose times using equal 24-hour intervals.
 * Formula: interval = 24 hours / dosesPerDay.
 * Handles midnight transitions cleanly using modulo 1440 minutes.
 */
export function generateEqualIntervalSchedule(firstDoseTime = '08:00', dosesPerDay = 1) {
  const count = Math.max(1, Math.min(8, Number(dosesPerDay) || 1));
  const intervalMinutes = Math.round((24 * 60) / count);
  const { hours, minutes } = parseTime24(firstDoseTime);
  const firstMinutes = hours * 60 + minutes;

  const slots = [];
  const times = [];

  for (let i = 0; i < count; i++) {
    const rawMinutes = firstMinutes + i * intervalMinutes;
    const slotMinutes = ((rawMinutes % 1440) + 1440) % 1440;
    const slotHours = Math.floor(slotMinutes / 60);
    const slotMins = slotMinutes % 60;
    const time24 = toTime24(slotHours, slotMins);
    const wrapsNextDay = rawMinutes >= 1440;

    times.push(time24);
    slots.push({
      index: i,
      time24,
      wrapsNextDay,
    });
  }

  const wholeHours = Math.floor(intervalMinutes / 60);
  const remMinutes = intervalMinutes % 60;

  return {
    times,
    slots,
    intervalMinutes,
    intervalHours: wholeHours,
    intervalRemainderMinutes: remMinutes,
  };
}

/**
 * Computes inclusive end date ('YYYY-MM-DD') given start date and duration in days.
 */
export function calculateEndDateFromDuration(startDateKey, durationDays) {
  const days = Math.max(1, Math.min(365, Number(durationDays) || 1));
  return addDays(startDateKey, days - 1);
}
