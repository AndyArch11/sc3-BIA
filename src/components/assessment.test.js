import { meetsTarget } from './assessment';

test.each([
  ['<', 4, true], ['<', 5, false],
  ['≤', 5, true], ['≤', 6, false],
  ['=', 5, true], ['=', 4, false],
  ['>', 6, true], ['>', 5, false],
  ['≥', 5, true], ['≥', 4, false],
])('compares an actual with a target using %s', (symbol, actual, expected) => {
  expect(meetsTarget(String(actual), '5', symbol)).toBe(expected);
});

test('does not assess missing values or unknown comparisons', () => {
  expect(meetsTarget('', '5', '≤')).toBeNull();
  expect(meetsTarget('0', '', '≤')).toBeNull();
  expect(meetsTarget('0', '5', '?')).toBeNull();
});
