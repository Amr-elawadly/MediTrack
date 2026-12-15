/**
 * Local Calendar Date & Time Helpers for MediTrack
 * Uses local year/month/day getters everywhere to prevent UTC midnight shift bugs.
 */

function pad2(n) {
  return String(Math.floor(Math.abs(n))).padStart(2, '0');
}

/**
 * Formats a Date into local 'YYYY-MM-DD'.
 */
export function toDateKey(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/**
 * Parses a 'YYYY-MM-DD' string into a local Date at 00:00:00.
 */
export function parseDateKey(dateKey) {
  if (!dateKey || typeof dateKey !== 'string') {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  }
  const [y, m, d] = dateKey.split('-').map((v) => parseInt(v, 10));
  return new Date(y, (m || 1) - 1, d || 1, 0, 0, 0, 0);
}

/**
 * Adds a signed integer number of days to a 'YYYY-MM-DD' dateKey.
 */
export function addDays(dateKey, offsetDays) {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + Number(offsetDays || 0));
  return toDateKey(d);
}

/**
 * Inclusive calendar day count between startDateKey and endDateKey.
 */
export function daysBetween(startDateKey, endDateKey) {
  const start = parseDateKey(startDateKey);
  const end = parseDateKey(endDateKey);
  const diffMs = end.getTime() - start.getTime();
  return Math.round(diffMs / 86400000) + 1;
}

/**
 * Parses 'HH:mm' (24-hour) into { hours, minutes }.
 */
export function parseTime24(time24 = '08:00') {
  const [hStr, mStr] = String(time24).split(':');
  const hours = Math.max(0, Math.min(23, parseInt(hStr, 10) || 0));
  const minutes = Math.max(0, Math.min(59, parseInt(mStr, 10) || 0));
  return { hours, minutes };
}

/**
 * Formats integer hours (0-23) and minutes (0-59) into 'HH:mm'.
 */
export function toTime24(hours, minutes) {
  const h = ((hours % 24) + 24) % 24;
  const m = ((minutes % 60) + 60) % 60;
  return `${pad2(h)}:${pad2(m)}`;
}

/**
 * Formats 'HH:mm' into localized 12-hour display (e.g., '8:00 AM' or '8:00 ص').
 */
export function formatTime12h(time24, language = 'en') {
  const { hours, minutes } = parseTime24(time24);
  const isPM = hours >= 12;
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  const period =
    language === 'ar'
      ? isPM
        ? 'م'
        : 'ص'
      : isPM
      ? 'PM'
      : 'AM';
  return `${hour12}:${pad2(minutes)} ${period}`;
}

/**
 * Formats a local ISO datetime string ('YYYY-MM-DDTHH:mm:ss') into 12h time.
 */
export function formatTimeFromISO(isoString, language = 'en') {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return '';
  return formatTime12h(toTime24(d.getHours(), d.getMinutes()), language);
}

/**
 * Formats a Date or 'YYYY-MM-DD' into a localized human-readable date.
 */
export function formatDisplayDate(dateKeyOrDate, language = 'en', options = {}) {
  const d =
    typeof dateKeyOrDate === 'string'
      ? parseDateKey(dateKeyOrDate)
      : dateKeyOrDate instanceof Date
      ? dateKeyOrDate
      : new Date();
  const locale = language === 'ar' ? 'ar-EG' : 'en-US';
  return new Intl.DateTimeFormat(locale, {
    weekday: options.includeWeekday === false ? undefined : 'short',
    month: 'short',
    day: 'numeric',
    year: options.includeYear === false ? undefined : 'numeric',
  }).format(d);
}

/**
 * Combines 'YYYY-MM-DD' and 'HH:mm' into a local Date instance.
 */
export function combineDateAndTime(dateKey, time24) {
  const base = parseDateKey(dateKey);
  const { hours, minutes } = parseTime24(time24);
  base.setHours(hours, minutes, 0, 0);
  return base;
}

/**
 * Formats a Date into local ISO timestamp 'YYYY-MM-DDTHH:mm:ss'.
 */
export function toLocalISOString(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  return `${toDateKey(d)}T${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
}

/**
 * Checks whether dateKey falls inclusively within [startDateKey, endDateKey].
 */
export function isDateWithinRange(dateKey, startDateKey, endDateKey) {
  if (!dateKey || !startDateKey) return false;
  if (dateKey < startDateKey) return false;
  if (endDateKey && dateKey > endDateKey) return false;
  return true;
}

/**
 * Generates 7 selectable day objects centered around today (or selectedDateKey if outside).
 */
export function getDayStripDates(selectedDateKey, language = 'en') {
  const todayKey = toDateKey(new Date());
  const locale = language === 'ar' ? 'ar-EG' : 'en-US';
  const anchorKey = selectedDateKey || todayKey;
  const diffFromToday = daysBetween(todayKey, anchorKey) - 1;
  const windowCenter = Math.abs(diffFromToday) > 3 ? anchorKey : todayKey;

  const days = [];
  for (let offset = -2; offset <= 4; offset++) {
    const key = addDays(windowCenter, offset);
    const d = parseDateKey(key);
    days.push({
      dateKey: key,
      weekdayShort: new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(d),
      dayNumber: d.getDate(),
      monthShort: new Intl.DateTimeFormat(locale, { month: 'short' }).format(d),
      isToday: key === todayKey,
    });
  }
  return days;
}

/**
 * Returns the localized greeting key based on current local hour.
 */
export function getGreetingKey(date = new Date()) {
  const hour = date.getHours();
  if (hour < 12) return 'home.goodMorning';
  if (hour < 17) return 'home.goodAfternoon';
  return 'home.goodEvening';
}
