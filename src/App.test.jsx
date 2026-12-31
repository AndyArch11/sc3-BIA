import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import App from './App';

beforeEach(() => {
  vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('en-US');
});

afterEach(() => vi.restoreAllMocks());

test('renders Business Impact Assessment app without crashing', () => {
  expect(() => {
    render(<App />);
  }).not.toThrow();

  expect(screen.getAllByText(/Business Impact Assessment/i).length).toBeGreaterThan(0);
});

test('shows the back-to-top button for the initial scroll position and later scrolls', () => {
  const originalScrollY = window.scrollY;
  window.scrollY = 250;
  const { unmount } = render(<App />);
  try {
    expect(screen.getByRole('button', { name: 'Back to top' })).toBeInTheDocument();
    window.scrollY = 0;
    fireEvent.scroll(window);
    expect(screen.queryByRole('button', { name: 'Back to top' })).not.toBeInTheDocument();
    window.scrollY = 250;
    fireEvent.scroll(window);
    expect(screen.getByRole('button', { name: 'Back to top' })).toBeInTheDocument();
  } finally {
    unmount();
    window.scrollY = originalScrollY;
  }
});

test('keeps rows attached to their entries when IDs repeat, change, or rows move', () => {
  const { container } = render(<App />);
  const addDetails = (id, name) => {
    fireEvent.change(container.querySelector('[name="processId"]'), { target: { value: id } });
    fireEvent.change(container.querySelector('[name="processName"]'), { target: { value: name } });
    fireEvent.click(screen.getByRole('button', { name: 'Submit Process Details' }));
  };
  addDetails('P-1', 'First');
  fireEvent.click(screen.getByRole('button', { name: '+ Add New Process' }));
  addDetails('P-1', 'Second');

  const table = within(container.querySelector('.bia-table'));
  const firstRow = table.getByText('First').closest('tr');
  const secondRow = table.getByText('Second').closest('tr');
  fireEvent.click(within(firstRow).getByTitle('Move Down'));
  expect(table.getByText('First').closest('tr')).toBe(firstRow);
  expect(table.getByText('Second').closest('tr')).toBe(secondRow);
  expect(secondRow.nextElementSibling).toBe(firstRow);

  fireEvent.click(firstRow);
  fireEvent.change(container.querySelector('[name="processId"]'), { target: { value: 'P-2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Update Entry' }));
  expect(table.getByText('First').closest('tr')).toBe(firstRow);
  expect(firstRow).toHaveTextContent('P-2');
});

test('preserves chart tooltip state on unrelated updates and resets it when its data changes', () => {
  const { container } = render(<App />);
  fireEvent.change(container.querySelector('[name="processId"]'), { target: { value: 'P-1' } });
  fireEvent.change(container.querySelector('[name="processName"]'), { target: { value: 'Payroll' } });
  fireEvent.change(container.querySelector('[name="criticality"]'), { target: { value: '1' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit Process Details' }));
  const chart = container.querySelector('.bia-donut-chart');
  fireEvent.mouseEnter(chart.querySelector('.bia-donut-segment'));
  expect(within(chart).getByText('1 (Negligible): 1 processes (100%)')).toBeInTheDocument();

  fireEvent.click(screen.getByText('P-1').closest('tr'));
  expect(within(chart).getByText('1 (Negligible): 1 processes (100%)')).toBeInTheDocument();
  fireEvent.change(container.querySelector('[name="criticality"]'), { target: { value: '5' } });
  fireEvent.click(screen.getByRole('button', { name: 'Update Entry' }));
  expect(container.querySelector('.bia-donut-tooltip')).not.toBeInTheDocument();
});

test('captures maintenance windows only when planned downtime and extended view are selected', () => {
  const { container } = render(<App />);
  fireEvent.change(container.querySelector('[name="processId"]'), { target: { value: 'M-1' } });
  fireEvent.change(container.querySelector('[name="processName"]'), { target: { value: 'Payments' } });
  const planned = screen.getByLabelText('Availability includes planned downtime:');
  const basic = screen.getByRole('radio', { name: 'Basic (Essential fields only)' });
  const extended = screen.getByRole('radio', { name: 'Extended (All fields)' });
  const fields = [
    ['day of week from', 'Saturday'], ['day of week to', 'Sunday'],
    ['time of day from', '23:00'], ['time of day to', '02:00'],
  ];
  const field = label => screen.getByLabelText(`Acceptable maintenance window ${label}`);
  const expectHidden = () => fields.forEach(([label]) => {
    expect(screen.queryByLabelText(`Acceptable maintenance window ${label}`)).not.toBeInTheDocument();
  });

  expectHidden();
  fireEvent.change(planned, { target: { value: 'Included' } });
  expect(planned).toHaveValue('Included');
  expectHidden();
  fireEvent.click(extended);
  fields.forEach(([label, value]) => fireEvent.change(field(label), { target: { value } }));
  fireEvent.change(planned, { target: { value: 'Excluded' } });
  expect(planned).toHaveValue('Excluded');
  expectHidden();
  fireEvent.change(planned, { target: { value: 'Included' } });
  fields.forEach(([label, value]) => expect(field(label)).toHaveValue(value));
  fireEvent.click(basic);
  expectHidden();
  fireEvent.click(screen.getByRole('button', { name: 'Submit Process Details' }));

  const row = screen.getByText('M-1').closest('tr');
  expect(row).toHaveTextContent('Saturday – Sunday');
  expect(row).toHaveTextContent('23:00 – 02:00');
  const report = container.querySelector('.bia-report-container');
  expect(within(report).getByText('Maintenance window day of week: Saturday – Sunday')).toBeInTheDocument();

  fireEvent.click(row);
  fireEvent.click(screen.getByRole('radio', { name: 'Extended (All fields)' }));
  fields.forEach(([label, value]) => expect(field(label)).toHaveValue(value));
  fireEvent.change(screen.getByLabelText('Availability includes planned downtime:'), { target: { value: 'Excluded' } });
  fireEvent.click(screen.getByRole('button', { name: 'Update Entry' }));
  expect(row).not.toHaveTextContent('Saturday – Sunday');
  expect(row).toHaveTextContent('Not applicable');
  expect(within(report).queryByText(/Maintenance window day of week/)).not.toBeInTheDocument();
  fireEvent.click(row);
  fireEvent.change(screen.getByLabelText('Availability includes planned downtime:'), { target: { value: 'Included' } });
  fields.forEach(([label, value]) => expect(field(label)).toHaveValue(value));
});

test('captures, displays, edits and resets recurring critical periods', () => {
  const { container } = render(<App />);
  fireEvent.change(container.querySelector('[name="processId"]'), { target: { value: 'P-1' } });
  fireEvent.change(container.querySelector('[name="processName"]'), { target: { value: 'Payroll' } });

  expect(screen.queryByLabelText('Most critical time of year from')).not.toBeInTheDocument();
  expect(screen.queryByText(/Periods recur and may cross/)).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('radio', { name: 'Extended (All fields)' }));
  const yearFrom = screen.getByLabelText('Most critical time of year from');
  expect(yearFrom).toHaveAttribute('placeholder', 'MM/DD');
  fireEvent.change(yearFrom, { target: { value: '02/30' } });
  expect(yearFrom.checkValidity()).toBe(false);
  fireEvent.click(screen.getByRole('radio', { name: 'Basic (Essential fields only)' }));
  expect(screen.getByRole('radio', { name: 'Extended (All fields)' })).toBeChecked();
  expect(yearFrom).toBeInTheDocument();
  fireEvent.change(yearFrom, { target: { value: '02/29' } });
  expect(yearFrom.checkValidity()).toBe(true);

  const periods = [
    ['year from', '11/15'], ['year to', '01/10'],
    ['month from', '25'], ['month to', 'End of month'],
    ['week from', 'Friday'], ['week to', 'Monday'],
    ['day from', '22:00'], ['day to', '02:00'],
  ];
  periods.forEach(([label, value]) => {
    fireEvent.change(screen.getByLabelText(`Most critical time of ${label}`), { target: { value } });
  });
  fireEvent.click(screen.getByRole('radio', { name: 'Basic (Essential fields only)' }));
  periods.forEach(([label]) => {
    expect(screen.queryByLabelText(`Most critical time of ${label}`)).not.toBeInTheDocument();
  });
  fireEvent.click(screen.getByRole('button', { name: 'Submit Process Details' }));

  const row = screen.getByText('P-1').closest('tr');
  expect(row).toHaveTextContent('11/15 – 01/10');
  expect(row).toHaveTextContent('25 – End of month');
  expect(row).toHaveTextContent('Friday – Monday');
  expect(row).toHaveTextContent('22:00 – 02:00');
  const report = container.querySelector('.bia-report-container');
  expect(within(report).getByText('Year: 11/15 – 01/10')).toBeInTheDocument();

  fireEvent.click(row);
  expect(screen.queryByLabelText('Most critical time of year from')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('radio', { name: 'Extended (All fields)' }));
  periods.forEach(([label, value]) => {
    expect(screen.getByLabelText(`Most critical time of ${label}`)).toHaveValue(value);
  });
  fireEvent.change(screen.getByLabelText('Most critical time of year from'), { target: { value: '02/30' } });
  fireEvent.click(screen.getByText('P-1').closest('tr'));
  expect(screen.getByLabelText('Most critical time of year from')).toHaveValue('02/30');
  fireEvent.change(screen.getByLabelText('Most critical time of year from'), { target: { value: '11/15' } });
  fireEvent.change(screen.getByLabelText('Most critical time of week to'), { target: { value: 'Tuesday' } });
  fireEvent.click(screen.getByRole('button', { name: 'Update Entry' }));
  expect(screen.getByText('P-1').closest('tr')).toHaveTextContent('Friday – Tuesday');

  fireEvent.click(screen.getByRole('button', { name: '+ Add New Process' }));
  periods.forEach(([label]) => {
    expect(screen.getByLabelText(`Most critical time of ${label}`)).toHaveValue('');
  });
});

test('uses the browser day-month format when entering and displaying annual periods', () => {
  vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('en-GB');
  const { container } = render(<App />);
  fireEvent.change(container.querySelector('[name="processId"]'), { target: { value: 'P-2' } });
  fireEvent.change(container.querySelector('[name="processName"]'), { target: { value: 'Reporting' } });
  fireEvent.click(screen.getByRole('radio', { name: 'Extended (All fields)' }));
  const from = screen.getByLabelText('Most critical time of year from');
  expect(from).toHaveAttribute('placeholder', 'DD/MM');
  fireEvent.change(from, { target: { value: '30/02' } });
  expect(from.checkValidity()).toBe(false);
  fireEvent.change(from, { target: { value: '29/02' } });
  expect(from.checkValidity()).toBe(true);
  fireEvent.change(from, { target: { value: '15/' } });
  expect(from).toHaveValue('15/');
  fireEvent.change(from, { target: { value: '15/11' } });
  fireEvent.change(screen.getByLabelText('Most critical time of year to'), { target: { value: '10/01' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit Process Details' }));
  const row = screen.getByText('P-2').closest('tr');
  expect(row).toHaveTextContent('15/11 – 10/01');
  fireEvent.click(row);
  expect(screen.getByLabelText('Most critical time of year from')).toHaveValue('15/11');
  expect(screen.getByLabelText('Most critical time of year to')).toHaveValue('10/01');
});

test('switching entries replaces an unfinished annual date with the selected entry', () => {
  vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('en-GB');
  const { container } = render(<App />);
  fireEvent.change(container.querySelector('[name="processId"]'), { target: { value: 'P-1' } });
  fireEvent.change(container.querySelector('[name="processName"]'), { target: { value: 'First' } });
  fireEvent.click(screen.getByRole('radio', { name: 'Extended (All fields)' }));
  fireEvent.change(screen.getByLabelText('Most critical time of year from'), { target: { value: '15/11' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit Process Details' }));
  fireEvent.click(screen.getByRole('button', { name: '+ Add New Process' }));
  fireEvent.change(container.querySelector('[name="processId"]'), { target: { value: 'P-2' } });
  fireEvent.change(container.querySelector('[name="processName"]'), { target: { value: 'Second' } });
  fireEvent.change(screen.getByLabelText('Most critical time of year from'), { target: { value: '18/12' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit Process Details' }));

  fireEvent.click(screen.getByText('P-1').closest('tr'));
  fireEvent.change(screen.getByLabelText('Most critical time of year from'), { target: { value: '31/02' } });
  fireEvent.click(screen.getByText('P-2').closest('tr'));
  expect(screen.getByLabelText('Most critical time of year from')).toHaveValue('18/12');
});

test('starts unassessed and preserves scores and manually edited targets across recalculation and editing', () => {
  const { container } = render(<App />);
  const field = name => container.querySelector(`[name="${name}"]`);
  expect(field('impactScore')).toHaveValue('');
  expect(field('financialImpactScore')).toHaveValue('');
  expect(field('criticality')).toHaveValue('');
  expect(field('recoveryTimeObjective')).toHaveValue(null);

  fireEvent.change(field('processId'), { target: { value: 'A-1' } });
  fireEvent.change(field('processName'), { target: { value: 'Accounts' } });
  fireEvent.change(field('financialImpactScore'), { target: { value: '4' } });
  expect(field('criticality')).toHaveValue('4');
  expect(field('recoveryTimeObjective')).toHaveValue(12);
  fireEvent.change(field('recoveryTimeObjective'), { target: { value: '9' } });
  fireEvent.change(field('impactScore'), { target: { value: '2' } });
  expect(field('financialImpactScore')).toHaveValue('4');
  fireEvent.change(field('environmentalImpactScore'), { target: { value: '5' } });
  expect(field('criticality')).toHaveValue('5');
  expect(field('recoveryTimeObjective')).toHaveValue(9);
  expect(field('recoveryPointObjective')).toHaveValue(1);
  fireEvent.click(screen.getByRole('button', { name: 'Submit Process Details' }));
  fireEvent.click(screen.getByText('A-1').closest('tr'));
  fireEvent.change(field('environmentalImpactScore'), { target: { value: '' } });
  expect(field('criticality')).toHaveValue('4');
  expect(field('recoveryTimeObjective')).toHaveValue(9);
  expect(field('recoveryPointObjective')).toHaveValue(6);
  fireEvent.click(screen.getByRole('button', { name: 'Reset targets to criticality defaults' }));
  expect(field('recoveryTimeObjective')).toHaveValue(12);
  fireEvent.change(field('environmentalImpactScore'), { target: { value: '5' } });
  expect(field('recoveryTimeObjective')).toHaveValue(4);
});

test('reports only recorded recovery actuals and identifies per-process gaps', () => {
  const { container } = render(<App />);
  const field = name => container.querySelector(`[name="${name}"]`);
  const add = (id, name) => {
    fireEvent.change(field('processId'), { target: { value: id } });
    fireEvent.change(field('processName'), { target: { value: name } });
  };
  add('R-1', 'Payments');
  fireEvent.change(field('recoveryTimeObjective'), { target: { value: '1' } });
  fireEvent.change(field('recoveryTimeActual'), { target: { value: '2' } });
  fireEvent.change(field('recoveryPointObjective'), { target: { value: '1' } });
  fireEvent.change(field('recoveryPointActual'), { target: { value: '3' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit Process Details' }));
  fireEvent.click(screen.getByRole('button', { name: '+ Add New Process' }));
  add('R-2', 'Reporting');
  fireEvent.change(field('recoveryTimeObjective'), { target: { value: '100' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit Process Details' }));

  const report = within(container.querySelector('.bia-report-container'));
  expect(report.getByText('Average RTA:').parentElement).toHaveTextContent('2 hours (1 assessed)');
  expect(report.getByText('Average RPA:').parentElement).toHaveTextContent('3 hours (1 assessed)');
  expect(report.getByText(/Payments: RTA 2h does not meet RTO ≤ 1h/)).toBeInTheDocument();
  expect(report.getByText(/Payments: RPA 3h does not meet RPO ≤ 1h/)).toBeInTheDocument();
  expect(report.getAllByText(/Not assessed/).length).toBeGreaterThan(0);
});

test('distinguishes unassessed recovery actuals from a recorded zero', () => {
  const { container } = render(<App />);
  fireEvent.change(container.querySelector('[name="processId"]'), { target: { value: 'R-0' } });
  fireEvent.change(container.querySelector('[name="processName"]'), { target: { value: 'Dispatch' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit Process Details' }));
  const report = within(container.querySelector('.bia-report-container'));
  expect(report.getByText('Average RTA:').parentElement).toHaveTextContent('Not assessed (0 assessed)');
  expect(report.getByText('Average RPA:').parentElement).toHaveTextContent('Not assessed (0 assessed)');
  fireEvent.click(screen.getByText('R-0').closest('tr'));
  fireEvent.change(container.querySelector('[name="recoveryTimeActual"]'), { target: { value: '0' } });
  fireEvent.click(screen.getByRole('button', { name: 'Update Entry' }));
  expect(report.getByText('Average RTA:').parentElement).toHaveTextContent('0 hours (1 assessed)');
  expect(report.getByText('Average RPA:').parentElement).toHaveTextContent('Not assessed (0 assessed)');
});

test('retains structured availability details and does not estimate downtime for request-based targets', () => {
  const { container } = render(<App />);
  fireEvent.change(container.querySelector('[name="processId"]'), { target: { value: 'S-1' } });
  fireEvent.change(container.querySelector('[name="processName"]'), { target: { value: 'Checkout' } });
  fireEvent.change(container.querySelector('[name="sla"]'), { target: { value: '99.9%' } });
  fireEvent.change(screen.getByLabelText('Availability measurement:'), { target: { value: 'Request-based' } });
  fireEvent.change(screen.getByLabelText('Measurement window:'), { target: { value: 'Rolling' } });
  fireEvent.change(screen.getByLabelText('Measurement time zone:'), { target: { value: 'Europe/London' } });
  fireEvent.change(screen.getByLabelText('Indicator and data source:'), { target: { value: 'Successful requests' } });
  fireEvent.change(screen.getByLabelText('Measurement scope and exclusions:'), { target: { value: 'Exclude test traffic' } });
  expect(screen.getByLabelText('Estimated downtime at target')).toHaveTextContent('Not applicable for request-based availability.');
  fireEvent.click(screen.getByRole('button', { name: 'Submit Process Details' }));
  const row = screen.getByText('S-1').closest('tr');
  expect(row).toHaveTextContent('Request-based');
  expect(row).toHaveTextContent('Europe/London');
  expect(row).toHaveTextContent('Exclude test traffic');
  fireEvent.click(row);
  expect(screen.getByLabelText('Measurement window:')).toHaveValue('Rolling');
  expect(screen.getByLabelText('Indicator and data source:')).toHaveValue('Successful requests');
});

test('describes time zone formats and rejects ambiguous measurement codes when saving', () => {
  const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
  const { container } = render(<App />);
  fireEvent.change(container.querySelector('[name="processId"]'), { target: { value: 'TZ-1' } });
  fireEvent.change(container.querySelector('[name="processName"]'), { target: { value: 'Scheduling' } });
  const input = screen.getByLabelText('Measurement time zone:');
  fireEvent.change(input, { target: { value: 'AEST' } });
  expect(screen.getByText(/AEST is fixed at UTC\+10:00/)).toBeInTheDocument();
  fireEvent.change(input, { target: { value: 'AEDT' } });
  expect(screen.getByText(/AEDT is fixed at UTC\+11:00/)).toBeInTheDocument();
  fireEvent.change(input, { target: { value: 'CST' } });
  expect(input).toHaveAttribute('aria-invalid', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Submit Process Details' }));
  expect(alert).toHaveBeenCalledWith(expect.stringMatching(/unknown or ambiguous/i));
  expect(container.querySelector('.bia-table')).not.toBeInTheDocument();
  fireEvent.change(input, { target: { value: 'UTC+09:30' } });
  expect(input).toHaveAttribute('aria-invalid', 'false');
  fireEvent.click(screen.getByRole('button', { name: 'Submit Process Details' }));
  expect(screen.getByText('TZ-1').closest('tr')).toHaveTextContent('UTC+09:30');
  const report = within(container.querySelector('.bia-report-container'));
  expect(report.getByText(/UTC\+09:30 is a fixed offset/)).toBeInTheDocument();
  expect(report.getByText(/measurement time zone is recorded only/i)).toBeInTheDocument();
});

test('provides mouseover explanations for availability measurement fields', () => {
  render(<App />);
  const tooltips = [
    ['Availability measurement:', /usable time.*requests/i],
    ['Measurement window:', /calendar.*rolling/i],
    ['Measurement time zone:', /time zone.*reporting/i],
    ['Indicator and data source:', /measured.*source/i],
    ['Measurement scope and exclusions:', /eligible.*exclusions/i],
    ['Estimated downtime at target', /time-based estimate.*continuous/i],
  ];
  for (const [label, explanation] of tooltips) {
    expect(screen.getByLabelText(label).closest('tr')).toHaveAttribute('title', expect.stringMatching(explanation));
  }
});

test('applies comparison operators and resets acceptance when a target changes', () => {
  const { container } = render(<App />);
  const field = name => container.querySelector(`[name="${name}"]`);
  fireEvent.change(field('processId'), { target: { value: 'O-1' } });
  fireEvent.change(field('processName'), { target: { value: 'Orders' } });
  fireEvent.change(container.querySelector('#bia-intro-rto-symbol-4'), { target: { value: '<' } });
  fireEvent.change(field('impactScore'), { target: { value: '4' } });
  expect(screen.getByLabelText('RTO comparison')).toHaveValue('<');
  fireEvent.change(field('recoveryTimeActual'), { target: { value: '12' } });
  expect(screen.getByText(/RTA does not meet RTO/)).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('RTO acceptance status'), { target: { value: 'Accepted' } });
  fireEvent.change(screen.getByLabelText('RTO comparison'), { target: { value: '≤' } });
  expect(screen.getByLabelText('RTO acceptance status')).toHaveValue('Provisional');
  expect(screen.queryByText(/RTA does not meet RTO/)).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('RTO acceptance status'), { target: { value: 'Accepted' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit Process Details' }));
  expect(screen.getByText('O-1').closest('tr')).toHaveTextContent('≤ 12 (Accepted; manual)');
});

test('reports highest severity, assessment completeness and missing units accurately', () => {
  const { container } = render(<App />);
  const field = name => container.querySelector(`[name="${name}"]`);
  fireEvent.click(screen.getByRole('radio', { name: 'Extended (All fields)' }));
  for (let index = 1; index <= 4; index++) {
    fireEvent.change(field('processId'), { target: { value: `P-${index}` } });
    fireEvent.change(field('processName'), { target: { value: `Process ${index}` } });
    fireEvent.change(field('businessUnit'), { target: { value: 'Finance' } });
    if (index === 1) {
      fireEvent.change(field('impactScore'), { target: { value: '5' } });
      fireEvent.change(field('financialImpactScore'), { target: { value: '1' } });
    }
    fireEvent.click(screen.getByRole('button', { name: 'Submit Process Details' }));
    if (index < 4) fireEvent.click(screen.getByRole('button', { name: '+ Add New Process' }));
  }
  const report = within(container.querySelector('.bia-report-container'));
  expect(report.getByText('Processes with an impact score:').parentElement).toHaveTextContent('1');
  expect(report.getByText('Processes without an impact score:').parentElement).toHaveTextContent('3');
  const distribution = within(report.getByText('Highest Impact Score Distribution').closest('.bia-report-section'));
  expect(distribution.getByText('5 (Critical):').parentElement).toHaveTextContent('1');
  const categories = within(distribution.getByRole('table', { name: 'Highest score by category' }));
  expect(categories.getAllByRole('columnheader')).toHaveLength(7);
  const financialRow = categories.getByRole('rowheader', { name: 'Financial', exact: true }).closest('tr');
  expect(within(financialRow).getAllByRole('cell').map(cell => cell.textContent)).toEqual(['1', '0', '0', '0', '0', '3']);
  const financialCells = within(financialRow).getAllByRole('cell');
  expect(financialCells[0]).toHaveClass('bia-impact-colour-1');
  for (const cell of financialCells.slice(1, 5)) expect(cell).not.toHaveAttribute('class');
  expect(financialCells[5]).toHaveClass('bia-report-category-unassessed');
  const overallRow = categories.getByRole('rowheader', { name: 'Overall', exact: true }).closest('tr');
  expect(within(overallRow).getAllByRole('cell')[4]).toHaveClass('bia-impact-colour-5');
  expect(report.queryByText('Documentation Gap:')).not.toBeInTheDocument();
  expect(report.getAllByText('Planned downtime: Not assessed')).toHaveLength(4);
});

test('captures multiple duration assessments without recalculating a manual criticality for note edits', () => {
  const { container } = render(<App />);
  const field = name => container.querySelector(`[name="${name}"]`);
  fireEvent.change(field('processId'), { target: { value: 'D-1' } });
  fireEvent.change(field('processName'), { target: { value: 'Dispatch' } });
  fireEvent.click(screen.getByRole('radio', { name: 'Extended (All fields)' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add impact assessment' }));
  fireEvent.change(screen.getByLabelText('Scenario 1'), { target: { value: 'Outage' } });
  fireEvent.change(screen.getByLabelText('Disruption duration assessed (hours) 1'), { target: { value: '24' } });
  expect(screen.getByLabelText('Disruption duration assessed (hours) 1').closest('label')).toHaveAttribute('title', expect.stringContaining('not the predicted incident duration'));
  fireEvent.change(screen.getByLabelText('Impact category 1'), { target: { value: 'Financial' } });
  fireEvent.change(screen.getByLabelText('Impact severity 1'), { target: { value: '5' } });
  fireEvent.change(screen.getByLabelText('Financial loss 1'), { target: { value: '5000' } });
  fireEvent.change(screen.getByLabelText('Currency code 1'), { target: { value: 'aud' } });
  fireEvent.change(screen.getByLabelText('Loss basis 1'), { target: { value: 'Cumulative' } });
  expect(field('criticality')).toHaveValue('5');
  fireEvent.change(field('criticality'), { target: { value: '3' } });
  fireEvent.change(screen.getByLabelText('Impact notes 1'), { target: { value: 'Estimated loss' } });
  expect(field('criticality')).toHaveValue('3');
  fireEvent.click(screen.getByRole('button', { name: 'Add impact assessment' }));
  fireEvent.change(screen.getByLabelText('Impact severity 2'), { target: { value: '4' } });
  expect(field('criticality')).toHaveValue('5');
  fireEvent.click(screen.getByRole('button', { name: 'Submit Process Details' }));
  const report = within(container.querySelector('.bia-report-container'));
  expect(report.getByText(/Outage; disruption duration assessed: 24 hours; Financial; severity 5; loss 5000 AUD Cumulative/)).toBeInTheDocument();
  expect(report.getByText('Incomplete duration assessments:').parentElement).toHaveTextContent('1');
  fireEvent.click(screen.getByText('D-1').closest('tr'));
  fireEvent.click(screen.getByRole('button', { name: 'Remove impact assessment 1' }));
  expect(screen.getByLabelText('Impact severity 1')).toHaveValue('4');
  expect(field('criticality')).toHaveValue('4');
});

test('flags child severity mismatches without changing the matching parent score', () => {
  const { container } = render(<App />);
  fireEvent.change(container.querySelector('[name="processId"]'), { target: { value: 'C-1' } });
  fireEvent.change(container.querySelector('[name="processName"]'), { target: { value: 'Child review' } });
  fireEvent.change(container.querySelector('[name="financialImpactScore"]'), { target: { value: '2' } });
  fireEvent.click(screen.getByRole('radio', { name: 'Extended (All fields)' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add impact assessment' }));
  const block = within(screen.getByRole('group', { name: 'Impact assessment 1' }));
  fireEvent.change(block.getByLabelText('Impact category 1'), { target: { value: 'Financial' } });
  fireEvent.change(block.getByLabelText('Impact severity 1'), { target: { value: '4' } });
  expect(block.getByLabelText('Impact severity 1')).toHaveClass('bia-impact-select-level-4');
  expect(block.getByText('Severity mismatch: Financial child severity 4 exceeds parent severity 2.')).toBeInTheDocument();
  expect(container.querySelector('[name="financialImpactScore"]')).toHaveValue('2');
  fireEvent.change(container.querySelector('[name="financialImpactScore"]'), { target: { value: '4' } });
  expect(block.queryByText(/Severity mismatch:/)).not.toBeInTheDocument();
  fireEvent.change(block.getByLabelText('Impact severity 1'), { target: { value: '3' } });
  expect(block.queryByText(/Severity mismatch:/)).not.toBeInTheDocument();
  fireEvent.change(block.getByLabelText('Impact category 1'), { target: { value: 'Operational' } });
  expect(block.getByText(/matching parent category is not assessed/)).toBeInTheDocument();
  fireEvent.change(container.querySelector('[name="operationalImpactScore"]'), { target: { value: '2' } });
  expect(block.getByText('Severity mismatch: Operational child severity 3 exceeds parent severity 2.')).toBeInTheDocument();
  fireEvent.change(block.getByLabelText('Impact notes 1'), { target: { value: 'Lost sales.' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit Process Details' }));
  const warning = within(container.querySelector('.bia-report-container')).getByText('Severity mismatch: Operational child severity 3 exceeds parent severity 2.');
  expect(warning.parentElement).toHaveTextContent('Lost sales. Severity mismatch:');
});

test('flags an overall impact below specific parent or child scores without changing it', () => {
  const { container } = render(<App />);
  const overall = container.querySelector('[name="impactScore"]');
  const financial = container.querySelector('[name="financialImpactScore"]');
  fireEvent.change(overall, { target: { value: '2' } });
  fireEvent.change(financial, { target: { value: '4' } });
  expect(screen.getByText(/Overall Impact of Disruption 2 is below the highest specific impact severity 4/)).toBeInTheDocument();
  expect(overall).toHaveValue('2');
  fireEvent.change(overall, { target: { value: '4' } });
  expect(screen.queryByText(/Overall severity mismatch:/)).not.toBeInTheDocument();
  fireEvent.change(financial, { target: { value: '' } });
  fireEvent.click(screen.getByRole('radio', { name: 'Extended (All fields)' }));
  fireEvent.click(screen.getByRole('button', { name: 'Add impact assessment' }));
  fireEvent.change(screen.getByLabelText('Impact category 1'), { target: { value: 'Operational' } });
  fireEvent.change(screen.getByLabelText('Impact severity 1'), { target: { value: '5' } });
  expect(screen.getByText(/Overall Impact of Disruption 4 is below the highest specific impact severity 5/)).toBeInTheDocument();
  expect(overall).toHaveValue('4');
  fireEvent.change(overall, { target: { value: '' } });
  expect(screen.queryByText(/Overall severity mismatch:/)).not.toBeInTheDocument();
  fireEvent.change(overall, { target: { value: '2' } });
  fireEvent.change(container.querySelector('[name="processId"]'), { target: { value: 'OVER-1' } });
  fireEvent.change(container.querySelector('[name="processName"]'), { target: { value: 'Overall review' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit Process Details' }));
  expect(within(container.querySelector('.bia-report-container')).getByText(/Overall Impact of Disruption 2 is below the highest specific impact severity 5/)).toBeInTheDocument();
});

test('rejects invalid availability targets even for request-based measurements', () => {
  const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
  const { container } = render(<App />);
  fireEvent.change(container.querySelector('[name="processId"]'), { target: { value: 'S-2' } });
  fireEvent.change(container.querySelector('[name="processName"]'), { target: { value: 'Search' } });
  fireEvent.change(screen.getByLabelText('Availability measurement:'), { target: { value: 'Request-based' } });
  fireEvent.change(container.querySelector('[name="sla"]'), { target: { value: '101%' } });
  expect(screen.getByLabelText('Estimated downtime at target')).toHaveTextContent('Enter an availability target between 0% and 100%.');
  expect(screen.getByLabelText('Availability acceptance status')).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Submit Process Details' }));
  expect(alert).toHaveBeenCalledWith(expect.stringMatching(/between 0% and 100%/));
  expect(container.querySelector('.bia-table')).not.toBeInTheDocument();
  fireEvent.change(container.querySelector('[name="sla"]'), { target: { value: '' } });
  fireEvent.click(screen.getByRole('button', { name: 'Submit Process Details' }));
  expect(screen.getByText('S-2')).toBeInTheDocument();
});
