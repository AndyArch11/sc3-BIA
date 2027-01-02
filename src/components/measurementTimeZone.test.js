import { getMeasurementTimeZoneInfo, formatMeasurementTimeZone } from './measurementTimeZone';

test.each([
  ['', 'Not specified'],
  ['Australia/Sydney', 'IANA time zone'],
  ['Europe/London', 'IANA time zone'],
  ['Etc/GMT+10', 'IANA time zone'],
  ['UTC+05:45', 'fixed offset'],
  ['UTC-12:00', 'fixed offset'],
  ['UTC+14:00', 'fixed offset'],
  ['AEST', 'UTC+10:00'],
  ['AEDT', 'UTC+11:00'],
  ['ACST', 'UTC+09:30'],
  ['ACDT', 'UTC+10:30'],
  ['NZDT', 'UTC+13:00'],
])('accepts measurement time zone %s', (value, description) => {
  const result = getMeasurementTimeZoneInfo(value);
  expect(result.valid).toBe(true);
  expect(result.description).toContain(description);
});

test.each(['CST', 'EST', 'AET', 'Unknown/City', 'UTC+14:01', 'UTC-15:00', 'UTC+10:60', 'UTC+10', 'PST8PDT'])(
  'rejects ambiguous or invalid measurement time zone %s',
  value => {
    expect(getMeasurementTimeZoneInfo(value).valid).toBe(false);
    expect(formatMeasurementTimeZone(value)).toBe(`${value} (unverified)`);
  },
);

test('describes fixed codes and IANA zones without claiming DST is calculated', () => {
  expect(getMeasurementTimeZoneInfo('AEDT').description).toMatch(/fixed.*does not switch/i);
  expect(getMeasurementTimeZoneInfo('Australia/Sydney').description).toMatch(/daylight-saving.*not calculated/i);
  expect(getMeasurementTimeZoneInfo('Etc/GMT+10').description).toMatch(/reversed.*UTC-10:00/);
  expect(getMeasurementTimeZoneInfo('Etc/GMT-3').description).toMatch(/reversed.*UTC\+03:00/);
  expect(getMeasurementTimeZoneInfo('Etc/GMT+0').description).toContain('UTC+00:00');
});
