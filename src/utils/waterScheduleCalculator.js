import { parseTime24, toTime24 } from './dateUtils.js';

/**
 * Generates evenly spaced daily water reminder clock times between startTime and endTime
 * ('HH:mm' 24h strings). Handles overnight windows and single/24h schedules cleanly.
 */
export function generateWaterReminderSchedule(
  startTime = '08:00',
  endTime = '22:00',
  count = 8
) {
  const reminderCount = Math.max(1, Math.min(12, Number(count) || 8));
  const start = parseTime24(startTime);
  const end = parseTime24(endTime);
  const startMinutes = start.hours * 60 + start.minutes;
  const endMinutes = end.hours * 60 + end.minutes;

  if (reminderCount === 1) {
    return {
      times: [toTime24(start.hours, start.minutes)],
      intervalMinutes: 1440,
      intervalHours: 24,
      intervalRemainderMinutes: 0,
    };
  }

  const isFull24h = startMinutes === endMinutes;
  const spanMinutes = isFull24h
    ? 1440
    : endMinutes > startMinutes
    ? endMinutes - startMinutes
    : 1440 - startMinutes + endMinutes;

  const step = isFull24h ? spanMinutes / reminderCount : spanMinutes / (reminderCount - 1);

  const times = [];
  const seen = new Set();

  for (let i = 0; i < reminderCount; i++) {
    const raw = Math.round(startMinutes + i * step);
    const slotMinutes = ((raw % 1440) + 1440) % 1440;
    const h = Math.floor(slotMinutes / 60);
    const m = slotMinutes % 60;
    const time24 = toTime24(h, m);
    if (!seen.has(time24)) {
      seen.add(time24);
      times.push(time24);
    }
  }

  const roundedInterval = Math.max(1, Math.round(step));
  return {
    times,
    intervalMinutes: roundedInterval,
    intervalHours: Math.floor(roundedInterval / 60),
    intervalRemainderMinutes: roundedInterval % 60,
  };
}
