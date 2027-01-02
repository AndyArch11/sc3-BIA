import { formatSlaDowntime } from './slaDowntime';

test.each([
  ['99.9%', 'Day', '1 minute 26.4 seconds'],
  ['99.9', 'Week', '10 minutes 4.8 seconds'],
  ['99.9%', 'Month', '43 minutes 48 seconds'],
  ['99.9%', 'Quarter', '2 hours 11 minutes 24 seconds'],
  ['99.95%', 'Year', '4 hours 22 minutes 48 seconds'],
  ['0%', 'Month', '30 days 10 hours'],
  ['100%', 'Year', '0 seconds'],
  ['99.99999999%', 'Day', '<0.001 seconds'],
  ['99.999999999999999%', 'Year', '<0.001 seconds'],
])('calculates downtime for %s per %s', (sla, period, expected) => {
  expect(formatSlaDowntime(sla, period)).toBe(expected);
});

test.each(['', 'abc', '99% extra', '-1', '100.1%', '100.000000000000001%', 'Infinity'])('rejects invalid SLA %s', (sla) => {
  expect(formatSlaDowntime(sla, 'Month')).toBe('Enter an availability target between 0% and 100%.');
});

test('rejects an unsupported period', () => {
  expect(formatSlaDowntime('99%', 'Fortnight')).toBe('Select a valid availability period.');
});

test('does not translate a request-based availability target into downtime', () => {
  expect(formatSlaDowntime('99.9%', 'Month', 'Request-based')).toBe('Not applicable for request-based availability.');
  expect(formatSlaDowntime('101%', 'Month', 'Request-based')).toBe('Enter an availability target between 0% and 100%.');
});
