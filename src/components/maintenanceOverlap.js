import { criticalPeriods } from './criticalPeriods';

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const dayMinutes = 24 * 60;
const weekMinutes = 7 * dayMinutes;
export const maintenanceOverlapAssumptions = 'The weekly maintenance window is continuous. All specified critical ranges must apply. Dates and weekdays include both endpoints; times include the start but exclude the end. Comparisons use recurring local times without daylight-saving transitions, holidays or one-off exceptions. The measurement time zone is not applied.';
const results = {
  inactive: { status: 'inactive', message: 'Not applicable' },
  maintenance: { status: 'incomplete', message: 'Not assessed: complete the maintenance window; its start and end must differ.' },
  critical: { status: 'incomplete', message: 'Not assessed: complete at least one valid critical period; time endpoints must differ.' },
  overlap: { status: 'overlap', message: 'Warning: maintenance overlaps a critical period (local-time comparison; daylight-saving transitions not assessed).' },
  clear: { status: 'clear', message: 'No overlap found (local-time comparison; daylight-saving transitions not assessed).' },
};

const timeMinutes = value => {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value || '')) return null;
  return Number(value.slice(0, 2)) * 60 + Number(value.slice(3));
};

const calendarDate = (year, month, day) => {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCMonth() === month - 1 && date.getUTCDate() === day ? date.getTime() : null;
};

const parseAnnualDate = value => {
  const match = /^(\d{2})-(\d{2})$/.exec(value || '');
  if (!match) return null;
  const month = Number(match[1]);
  const day = Number(match[2]);
  return calendarDate(2000, month, day) === null ? null : { month, day, ordinal: month * 100 + day };
};

const monthDay = (year, month, value) => {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return value === 'End of month' ? last : Number(value);
};

const annualContains = (date, from, to) => {
  const year = date.getUTCFullYear();
  const wraps = from.ordinal > to.ordinal;
  return [year - 1, year].some(startYear => {
    const start = calendarDate(startYear, from.month, from.day);
    const end = calendarDate(startYear + Number(wraps), to.month, to.day);
    return start !== null && end !== null && start <= date.getTime() && date.getTime() <= end;
  });
};

const monthlyContains = (date, from, to) => {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + 1;
  return [month - 1, month].some(startMonth => {
    const anchor = new Date(Date.UTC(year, startMonth - 1, 1));
    const startYear = anchor.getUTCFullYear();
    const normalisedMonth = anchor.getUTCMonth() + 1;
    const startDay = monthDay(startYear, normalisedMonth, from);
    const start = calendarDate(startYear, normalisedMonth, startDay);
    if (start === null) return false;
    const endDayInStartMonth = monthDay(startYear, normalisedMonth, to);
    const endAnchor = new Date(Date.UTC(startYear, normalisedMonth - 1 + Number(endDayInStartMonth < startDay), 1));
    const endYear = endAnchor.getUTCFullYear();
    const endMonth = endAnchor.getUTCMonth() + 1;
    const end = calendarDate(endYear, endMonth, monthDay(endYear, endMonth, to));
    return end !== null && start <= date.getTime() && date.getTime() <= end;
  });
};

const inDayRange = (day, from, to) => from <= to
  ? day >= from && day <= to
  : day >= from || day <= to;

const intersects = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && bStart < aEnd;

export const assessMaintenanceOverlap = entry => {
  if (!entry.slaIncludesPlanned) return results.inactive;

  const maintenanceFromDay = weekdays.indexOf(entry.maintenanceWeekFrom);
  const maintenanceToDay = weekdays.indexOf(entry.maintenanceWeekTo);
  const maintenanceFromTime = timeMinutes(entry.maintenanceDayFrom);
  const maintenanceToTime = timeMinutes(entry.maintenanceDayTo);
  if (maintenanceFromDay < 0 || maintenanceToDay < 0 || maintenanceFromTime === null || maintenanceToTime === null) return results.maintenance;
  const start = maintenanceFromDay * dayMinutes + maintenanceFromTime;
  let end = maintenanceToDay * dayMinutes + maintenanceToTime;
  if (start === end) return results.maintenance;
  if (end < start) end += weekMinutes;

  const specified = criticalPeriods.filter(period => entry[period.from] || entry[period.to]);
  if (!specified.length || specified.some(period => !entry[period.from] || !entry[period.to])) return results.critical;
  const annualFrom = entry.criticalYearFrom && parseAnnualDate(entry.criticalYearFrom);
  const annualTo = entry.criticalYearTo && parseAnnualDate(entry.criticalYearTo);
  if ((entry.criticalYearFrom || entry.criticalYearTo) && (!annualFrom || !annualTo)) return results.critical;
  const validMonthDay = value => value === 'End of month' || /^(?:[1-9]|[12]\d|3[01])$/.test(value || '');
  if ((entry.criticalMonthFrom || entry.criticalMonthTo) && (!validMonthDay(entry.criticalMonthFrom) || !validMonthDay(entry.criticalMonthTo))) return results.critical;
  const weekFrom = weekdays.indexOf(entry.criticalWeekFrom);
  const weekTo = weekdays.indexOf(entry.criticalWeekTo);
  if ((entry.criticalWeekFrom || entry.criticalWeekTo) && (weekFrom < 0 || weekTo < 0)) return results.critical;
  const timeFrom = entry.criticalDayFrom ? timeMinutes(entry.criticalDayFrom) : null;
  const timeTo = entry.criticalDayTo ? timeMinutes(entry.criticalDayTo) : null;
  if ((entry.criticalDayFrom || entry.criticalDayTo) && (timeFrom === null || timeTo === null || timeFrom === timeTo)) return results.critical;

  const criticalTimes = timeFrom === null ? [[0, dayMinutes]]
    : timeFrom < timeTo ? [[timeFrom, timeTo]]
      : [[timeFrom, dayMinutes], [0, timeTo]];
  const eligibleWeekdays = weekdays.map((_, day) => {
    if (weekFrom >= 0 && !inDayRange(day, weekFrom, weekTo)) return false;
    return [0, weekMinutes].some(shift => {
      const dayStart = day * dayMinutes + shift;
      return criticalTimes.some(([from, to]) => intersects(start, end, dayStart + from, dayStart + to));
    });
  });
  if (!eligibleWeekdays.some(Boolean)) return results.clear;
  if (!annualFrom && !entry.criticalMonthFrom) return results.overlap;

  // These 28 years contain every weekday arrangement for leap and non-leap years.
  const limit = Date.UTC(2028, 0, 1);
  for (let timestamp = Date.UTC(2000, 0, 1); timestamp < limit; timestamp += 86400000) {
    const date = new Date(timestamp);
    const weekday = (date.getUTCDay() + 6) % 7;
    if (!eligibleWeekdays[weekday]) continue;
    if (annualFrom && !annualContains(date, annualFrom, annualTo)) continue;
    if (entry.criticalMonthFrom && !monthlyContains(date, entry.criticalMonthFrom, entry.criticalMonthTo)) continue;
    return results.overlap;
  }
  return results.clear;
};
