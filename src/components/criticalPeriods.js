export const criticalPeriods = [
  { key: 'year', label: 'Year', from: 'criticalYearFrom', to: 'criticalYearTo' },
  { key: 'month', label: 'Month', from: 'criticalMonthFrom', to: 'criticalMonthTo' },
  { key: 'week', label: 'Week', from: 'criticalWeekFrom', to: 'criticalWeekTo' },
  { key: 'day', label: 'Day', from: 'criticalDayFrom', to: 'criticalDayTo' },
];

export const maintenancePeriods = [
  { key: 'week', label: 'Day of week', from: 'maintenanceWeekFrom', to: 'maintenanceWeekTo' },
  { key: 'day', label: 'Time of day', from: 'maintenanceDayFrom', to: 'maintenanceDayTo' },
];

export const createYearFormat = (monthFirst, separator) => {
  const escapedSeparator = separator.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const months31 = '(?:0[13578]|1[02])';
  const months30 = '(?:0[469]|11)';
  const days31 = '(?:0[1-9]|[12][0-9]|3[01])';
  const days30 = '(?:0[1-9]|[12][0-9]|30)';
  const daysFebruary = '(?:0[1-9]|1[0-9]|2[0-9])';
  const pair = (month, day) => monthFirst
    ? `${month}${escapedSeparator}${day}`
    : `${day}${escapedSeparator}${month}`;

  return {
    monthFirst,
    separator,
    placeholder: monthFirst ? `MM${separator}DD` : `DD${separator}MM`,
    pattern: `(?:${pair(months31, days31)}|${pair(months30, days30)}|${pair('02', daysFebruary)})`,
  };
};

export const getCriticalYearFormat = (locale = globalThis.navigator?.language) => {
  const fallback = () => createYearFormat(false, '-');
  if (!locale || typeof Intl === 'undefined' || !Intl.DateTimeFormat?.prototype.formatToParts) return fallback();

  try {
    if (!Intl.DateTimeFormat.supportedLocalesOf(locale).length) return fallback();
    const parts = new Intl.DateTimeFormat(locale, {
      month: '2-digit',
      day: '2-digit',
      calendar: 'gregory',
      numberingSystem: 'latn',
      timeZone: 'UTC',
    }).formatToParts(new Date(Date.UTC(2000, 10, 15)));
    const monthIndex = parts.findIndex(part => part.type === 'month');
    const dayIndex = parts.findIndex(part => part.type === 'day');
    if (monthIndex < 0 || dayIndex < 0) return fallback();
    const separator = parts.slice(Math.min(monthIndex, dayIndex) + 1, Math.max(monthIndex, dayIndex))
      .map(part => part.value).join('').replace(/[\u061c\u200e\u200f]/g, '') || '-';
    return createYearFormat(monthIndex < dayIndex, separator);
  } catch (error) {
    if (error instanceof RangeError) return fallback();
    throw error;
  }
};

export const formatCriticalYear = (value, format = getCriticalYearFormat()) => {
  if (!value) return '';
  const match = /^(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const [, month, day] = match;
  return format.monthFirst ? `${month}${format.separator}${day}` : `${day}${format.separator}${month}`;
};

export const parseCriticalYear = (value, format) => {
  if (!value) return '';
  if (!new RegExp(`^${format.pattern}$`).test(value)) return null;
  const [first, second] = value.split(format.separator);
  return format.monthFirst ? `${first}-${second}` : `${second}-${first}`;
};

export const formatCriticalPeriod = (entry, period) => {
  const formatValue = period.key === 'year' ? formatCriticalYear : value => value;
  const from = formatValue(entry[period.from]);
  const to = formatValue(entry[period.to]);
  if (!from && !to) return 'Not specified';
  return `${from || 'Not specified'} – ${to || 'Not specified'}`;
};
