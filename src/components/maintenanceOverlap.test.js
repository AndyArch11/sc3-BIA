import { assessMaintenanceOverlap } from './maintenanceOverlap';

const maintenance = {
  slaIncludesPlanned: true,
  maintenanceWeekFrom: 'Saturday',
  maintenanceDayFrom: '23:00',
  maintenanceWeekTo: 'Sunday',
  maintenanceDayTo: '02:00',
};

test('requires a complete maintenance window and at least one complete critical period', () => {
  expect(assessMaintenanceOverlap({ ...maintenance, slaIncludesPlanned: false }).status).toBe('inactive');
  expect(assessMaintenanceOverlap({ ...maintenance, maintenanceDayTo: '' }).status).toBe('incomplete');
  expect(assessMaintenanceOverlap({ ...maintenance, maintenanceWeekTo: 'Saturday', maintenanceDayTo: '23:00' }).status).toBe('incomplete');
  expect(assessMaintenanceOverlap(maintenance).status).toBe('incomplete');
  expect(assessMaintenanceOverlap({ ...maintenance, criticalWeekFrom: 'Sunday' }).status).toBe('incomplete');
  expect(assessMaintenanceOverlap({ ...maintenance, criticalDayFrom: '02:00', criticalDayTo: '02:00' }).status).toBe('incomplete');
  expect(assessMaintenanceOverlap({ ...maintenance, criticalYearFrom: '02-30', criticalYearTo: '03-01' }).status).toBe('incomplete');
});

test('checks overnight windows against combined weekday and time ranges', () => {
  const critical = { criticalWeekFrom: 'Sunday', criticalWeekTo: 'Sunday', criticalDayFrom: '01:00', criticalDayTo: '03:00' };
  expect(assessMaintenanceOverlap({ ...maintenance, ...critical }).status).toBe('overlap');
  expect(assessMaintenanceOverlap({ ...maintenance, ...critical, criticalDayFrom: '02:00' }).status).toBe('clear');
  expect(assessMaintenanceOverlap({ ...maintenance, ...critical, criticalWeekFrom: 'Monday', criticalWeekTo: 'Monday' }).status).toBe('clear');
  expect(assessMaintenanceOverlap({
    ...maintenance, criticalWeekFrom: 'Friday', criticalWeekTo: 'Monday',
    criticalDayFrom: '22:00', criticalDayTo: '01:00',
  }).status).toBe('overlap');
});

test('treats a same-day earlier end as a window ending the following week', () => {
  expect(assessMaintenanceOverlap({
    ...maintenance, maintenanceWeekFrom: 'Monday', maintenanceDayFrom: '23:00',
    maintenanceWeekTo: 'Monday', maintenanceDayTo: '02:00',
    criticalWeekFrom: 'Wednesday', criticalWeekTo: 'Wednesday',
  }).status).toBe('overlap');
});

test('combines calendar constraints rather than flagging them independently', () => {
  const entry = {
    ...maintenance, criticalYearFrom: '01-15', criticalYearTo: '01-15',
    criticalMonthFrom: '20', criticalMonthTo: '25',
  };
  expect(assessMaintenanceOverlap(entry).status).toBe('clear');
  expect(assessMaintenanceOverlap({ ...entry, criticalMonthFrom: '15', criticalMonthTo: '15' }).status).toBe('overlap');
});

test('handles leap days, year boundaries and nonexistent monthly endpoints', () => {
  const allWeek = {
    ...maintenance, maintenanceWeekFrom: 'Monday', maintenanceDayFrom: '00:00',
    maintenanceWeekTo: 'Sunday', maintenanceDayTo: '23:59',
  };
  expect(assessMaintenanceOverlap({
    ...allWeek, criticalYearFrom: '02-29', criticalYearTo: '02-29',
    criticalWeekFrom: 'Thursday', criticalWeekTo: 'Thursday',
  }).status).toBe('overlap');
  expect(assessMaintenanceOverlap({
    ...allWeek, criticalYearFrom: '11-15', criticalYearTo: '01-10',
    criticalMonthFrom: '25', criticalMonthTo: '2',
  }).status).toBe('overlap');
  const monthWrap = { ...allWeek, criticalMonthFrom: '31', criticalMonthTo: '2' };
  expect(assessMaintenanceOverlap({ ...monthWrap, criticalYearFrom: '02-01', criticalYearTo: '02-02' }).status).toBe('overlap');
  expect(assessMaintenanceOverlap({ ...monthWrap, criticalYearFrom: '03-01', criticalYearTo: '03-02' }).status).toBe('clear');
});
