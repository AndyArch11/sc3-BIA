import { getCriticalYearFormat, formatCriticalYear, parseCriticalYear } from './criticalPeriods';

test.each([
  ['en-US', 'MM/DD', '11/15', '02/29', '02/30'],
  ['en-GB', 'DD/MM', '15/11', '29/02', '30/02'],
  ['de-DE', 'DD.MM', '15.11', '29.02', '30.02'],
  ['ja-JP', 'MM/DD', '11/15', '02/29', '02/30'],
  ['ko-KR', 'MM. DD', '11. 15', '02. 29', '02. 30'],
  ['ar-EG', 'DD/MM', '15/11', '29/02', '30/02'],
  ['', 'DD-MM', '15-11', '29-02', '30-02'],
  ['zz-ZZ', 'DD-MM', '15-11', '29-02', '30-02'],
  ['invalid_locale', 'DD-MM', '15-11', '29-02', '30-02'],
])('uses the correct annual date format for %s', (locale, placeholder, date, leapDay, invalidDate) => {
  const format = getCriticalYearFormat(locale);
  expect(format.placeholder).toBe(placeholder);
  expect(formatCriticalYear('11-15', format)).toBe(date);
  expect(parseCriticalYear(date, format)).toBe('11-15');
  expect(parseCriticalYear(leapDay, format)).toBe('02-29');
  expect(parseCriticalYear(invalidDate, format)).toBeNull();
  expect(parseCriticalYear('', format)).toBe('');
});
