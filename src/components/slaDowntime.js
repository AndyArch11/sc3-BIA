const secondsPerDay = 24 * 60 * 60;
const periodSeconds = {
  Day: secondsPerDay,
  Week: 7 * secondsPerDay,
  Month: 365 * secondsPerDay / 12,
  Quarter: 365 * secondsPerDay / 4,
  Year: 365 * secondsPerDay,
};

export const slaDowntimeAssumptions = 'Time-based estimate assumes continuous 24-hour measurement, a 365-day year, and average month and quarter lengths. It does not adjust for time zones or daylight-saving transitions. It is not achieved availability or a contractual entitlement; actual periods and exclusions can change the allowance.';

export const isValidAvailabilityTarget = sla => {
  const text = typeof sla === 'string' ? sla.trim() : '';
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)\s*%?$/.test(text)) return false;
  const numericText = text.replace(/\s*%$/, '');
  const [integer, fraction = ''] = numericText.split('.');
  const whole = integer.replace(/^0+/, '') || '0';
  return whole.length <= 3 && Number(whole) <= 100 && !(whole === '100' && /[1-9]/.test(fraction));
};

export const formatSlaDowntime = (sla, period, measurement = 'Time-based') => {
  const text = typeof sla === 'string' ? sla.trim() : '';
  if (text && !isValidAvailabilityTarget(text)) return 'Enter an availability target between 0% and 100%.';
  if (measurement === 'Request-based') return 'Not applicable for request-based availability.';
  if (measurement !== 'Time-based') return 'Select an availability measurement.';
  if (!isValidAvailabilityTarget(text)) return 'Enter an availability target between 0% and 100%.';
  if (!Object.hasOwn(periodSeconds, period)) {
    return 'Select a valid availability period.';
  }

  const numericText = text.replace(/\s*%$/, '');
  const [integer] = numericText.split('.');
  const whole = integer.replace(/^0+/, '') || '0';
  const percentage = Number(numericText);
  if (percentage === 100 && whole !== '100') return '<0.001 seconds';
  const seconds = periodSeconds[period] * (100 - percentage) / 100;
  if (seconds > 0 && seconds < 0.001) return '<0.001 seconds';

  let remaining = Math.round(seconds * 1000);
  if (remaining === 0) return '0 seconds';
  const parts = [];
  for (const [unit, milliseconds] of [['day', 86400000], ['hour', 3600000], ['minute', 60000]]) {
    const count = Math.floor(remaining / milliseconds);
    if (count) parts.push(`${count} ${unit}${count === 1 ? '' : 's'}`);
    remaining %= milliseconds;
  }
  if (remaining) {
    const count = remaining / 1000;
    parts.push(`${count} second${count === 1 ? '' : 's'}`);
  }
  return parts.join(' ');
};
