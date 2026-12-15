import {
  addDays,
  combineDateAndTime,
  toDateKey,
  toLocalISOString,
} from './dateUtils.js';

export const MISSED_GRACE_MINUTES = 60;

/**
 * Builds a deterministic identifier for a specific medicine dose slot.
 */
export function buildDoseSlotId(medicineId, dateKey, time24) {
  return `dose_${medicineId}_${dateKey}_${time24}`;
}

/**
 * Computes exact treatment window bounds anchored to startDate + firstDoseTime
 * so midnight-wrapped times do not fire or turn missed before firstDoseTime on Day 1.
 */
export function getMedicineTreatmentBounds(med) {
  if (!med || !med.startDate) {
    return { startObj: null, exclusiveEndObj: null, lastCalendarDateKey: null };
  }
  const firstTime =
    med.firstDoseTime || (Array.isArray(med.times) && med.times[0]) || '00:00';
  const startObj = combineDateAndTime(med.startDate, firstTime);

  if (!med.endDate) {
    return { startObj, exclusiveEndObj: null, lastCalendarDateKey: null };
  }

  const dayAfterEndKey = addDays(med.endDate, 1);
  const exclusiveEndObj = combineDateAndTime(dayAfterEndKey, firstTime);
  const hasWrappedTimes =
    Array.isArray(med.times) && med.times.some((t) => String(t) < String(firstTime));
  const lastCalendarDateKey = hasWrappedTimes ? dayAfterEndKey : med.endDate;

  return { startObj, exclusiveEndObj, lastCalendarDateKey };
}

/**
 * Returns true if a (dateKey, time24) dose slot lies inside the medicine's exact treatment window.
 */
export function isDoseSlotInTreatmentWindow(med, dateKey, time24) {
  if (!med || !dateKey || !time24) return false;
  if (med.startDate && dateKey < med.startDate) return false;

  const { startObj, exclusiveEndObj, lastCalendarDateKey } = getMedicineTreatmentBounds(med);
  if (lastCalendarDateKey && dateKey > lastCalendarDateKey) return false;

  const slotObj = combineDateAndTime(dateKey, time24);
  if (startObj && slotObj.getTime() < startObj.getTime()) {
    return false;
  }
  if (exclusiveEndObj && slotObj.getTime() >= exclusiveEndObj.getTime()) {
    return false;
  }
  return true;
}

/**
 * Returns true once a dose's scheduled local date & time has arrived.
 * Prevents marking future doses as taken ahead of schedule.
 */
export function isDoseTimeReached(doseOrTarget, now = new Date()) {
  if (!doseOrTarget) return false;
  if (doseOrTarget.isTest) return true;

  let scheduledDate = null;
  if (doseOrTarget instanceof Date) {
    scheduledDate = doseOrTarget;
  } else if (doseOrTarget.scheduledDateObj instanceof Date) {
    scheduledDate = doseOrTarget.scheduledDateObj;
  } else if (doseOrTarget.dateKey && doseOrTarget.time24) {
    scheduledDate = combineDateAndTime(doseOrTarget.dateKey, doseOrTarget.time24);
  } else if (doseOrTarget.scheduledISO) {
    scheduledDate = new Date(doseOrTarget.scheduledISO);
  }

  if (!scheduledDate || Number.isNaN(scheduledDate.getTime())) {
    return false;
  }

  const jitterMs = doseOrTarget?.autoRing ? 1500 : 0;
  return now.getTime() + jitterMs >= scheduledDate.getTime();
}

/**
 * Resolves all scheduled doses for a given calendar date ('YYYY-MM-DD')
 * by combining active medicine schedules with persisted/in-memory doseRecords.
 */
export function getDosesForDate(medicines = [], doseRecordsMap = {}, dateKey, now = new Date()) {
  const targetDateKey = dateKey || toDateKey(now);
  const graceMs = MISSED_GRACE_MINUTES * 60 * 1000;
  const results = [];

  for (const med of medicines) {
    if (med.startDate && targetDateKey < med.startDate) {
      continue;
    }

    const times = Array.isArray(med.times) ? med.times : [];
    for (const time24 of times) {
      if (!isDoseSlotInTreatmentWindow(med, targetDateKey, time24)) {
        continue;
      }
      const slotId = buildDoseSlotId(med.id, targetDateKey, time24);
      const record = doseRecordsMap[slotId];
      const scheduledDateObj = combineDateAndTime(targetDateKey, time24);
      const scheduledISO = toLocalISOString(scheduledDateObj);

      let status = 'pending';
      if (record?.status === 'taken') {
        status = 'taken';
      } else if (record?.status === 'missed') {
        status = 'missed';
      } else {
        const effectiveDue = record?.snoozedUntil ? new Date(record.snoozedUntil) : scheduledDateObj;
        if (now.getTime() > effectiveDue.getTime() + graceMs) {
          status = 'missed';
        }
      }

      const isTimeReached = now.getTime() >= scheduledDateObj.getTime();
      const canInteract = status === 'pending' && isTimeReached;

      results.push({
        id: slotId,
        medicineId: med.id,
        medicineName: med.name,
        dosage: med.dosage,
        medicineImageUri: med.imageUri || null,
        instructions: med.instructions || 'none',
        dateKey: targetDateKey,
        time24,
        scheduledDateObj,
        scheduledISO,
        status,
        isTimeReached,
        canInteract,
        takenAt: record?.takenAt || null,
        snoozedUntil: record?.snoozedUntil || null,
      });
    }
  }

  results.sort((a, b) => a.time24.localeCompare(b.time24));
  return results;
}

/**
 * Computes daily adherence summary and upcoming pending reminders.
 */
export function getDailyProgressStats(doses = [], now = new Date()) {
  const total = doses.length;
  let taken = 0;
  let pending = 0;
  let missed = 0;
  const pendingList = [];

  for (const dose of doses) {
    if (dose.status === 'taken') {
      taken += 1;
    } else if (dose.status === 'missed') {
      missed += 1;
    } else {
      pending += 1;
      pendingList.push(dose);
    }
  }

  pendingList.sort((a, b) => {
    const aDue = a.snoozedUntil ? new Date(a.snoozedUntil).getTime() : a.scheduledDateObj.getTime();
    const bDue = b.snoozedUntil ? new Date(b.snoozedUntil).getTime() : b.scheduledDateObj.getTime();
    return aDue - bDue;
  });

  const percentage = total === 0 ? 0 : Math.round((taken / total) * 100);

  return {
    total,
    taken,
    pending,
    missed,
    percentage,
    upcomingDoses: pendingList,
    nextDose: pendingList[0] || null,
  };
}

/**
 * Collects dose history records (taken + missed) from doseRecordsMap and elapsed slots,
 * sorted newest-first, with optional status and date filters.
 */
export function getHistoryRecords(
  medicines = [],
  doseRecordsMap = {},
  { statusFilter = 'all', dateFilter = null } = {},
  now = new Date()
) {
  const byId = new Map();
  const medById = new Map(medicines.map((m) => [m.id, m]));
  const todayKey = toDateKey(now);
  const earliestWindowKey = addDays(todayKey, -60);

  // 1. Include all explicit stored dose records (even if medicine was deleted)
  for (const record of Object.values(doseRecordsMap || {})) {
    if (!record || (record.status !== 'taken' && record.status !== 'missed')) continue;
    if (record.clearedFromHistory) continue;
    const med = medById.get(record.medicineId);
    const scheduledDate =
      record.scheduledDate || (record.scheduledTime ? record.scheduledTime.slice(0, 10) : todayKey);

    if (med && record.scheduledTime?.length >= 16) {
      const recTime24 = record.scheduledTime.slice(11, 16);
      if (!isDoseSlotInTreatmentWindow(med, scheduledDate, recTime24)) {
        continue;
      }
    }

    byId.set(record.id, {
      id: record.id,
      medicineId: record.medicineId,
      medicineName: record.medicineNameSnapshot || med?.name || '',
      dosage: record.dosageSnapshot || med?.dosage || '',
      medicineImageUri: med?.imageUri || null,
      scheduledDate,
      scheduledTime: record.scheduledTime,
      status: record.status,
      takenAt: record.takenAt || null,
    });
  }

  // 2. Reconcile elapsed missed/taken slots from active medicines up through today
  for (const med of medicines) {
    if (!med.startDate) continue;
    const { lastCalendarDateKey } = getMedicineTreatmentBounds(med);
    const effectiveStart =
      med.startDate > earliestWindowKey ? med.startDate : earliestWindowKey;
    const effectiveEnd =
      lastCalendarDateKey && lastCalendarDateKey < todayKey ? lastCalendarDateKey : todayKey;

    if (effectiveStart > effectiveEnd) continue;

    let cursor = effectiveStart;
    while (cursor <= effectiveEnd) {
      const dayDoses = getDosesForDate([med], doseRecordsMap, cursor, now);
      for (const d of dayDoses) {
        if (doseRecordsMap?.[d.id]?.clearedFromHistory) continue;
        if ((d.status === 'taken' || d.status === 'missed') && !byId.has(d.id)) {
          byId.set(d.id, {
            id: d.id,
            medicineId: d.medicineId,
            medicineName: d.medicineName,
            dosage: d.dosage,
            medicineImageUri: d.medicineImageUri || null,
            scheduledDate: d.dateKey,
            scheduledTime: d.scheduledISO,
            status: d.status,
            takenAt: d.takenAt,
          });
        }
      }
      cursor = addDays(cursor, 1);
    }
  }

  let items = Array.from(byId.values());

  if (statusFilter === 'taken' || statusFilter === 'missed') {
    items = items.filter((item) => item.status === statusFilter);
  }
  if (dateFilter) {
    items = items.filter((item) => item.scheduledDate === dateFilter);
  }

  items.sort((a, b) => String(b.scheduledTime).localeCompare(String(a.scheduledTime)));
  return items;
}

/**
 * Finds the next upcoming pending dose across today and the next horizonDays,
 * so medicines starting tomorrow still appear as the upcoming (locked) reminder on Home.
 */
export function getNextUpcomingDose(
  medicines = [],
  doseRecordsMap = {},
  now = new Date(),
  horizonDays = 7
) {
  const todayKey = toDateKey(now);
  for (let offset = 0; offset <= horizonDays; offset++) {
    const dateKey = addDays(todayKey, offset);
    const dayDoses = getDosesForDate(medicines, doseRecordsMap, dateKey, now);
    const stats = getDailyProgressStats(dayDoses, now);
    if (stats.nextDose) {
      return {
        ...stats.nextDose,
        dayOffset: offset,
      };
    }
  }
  return null;
}
