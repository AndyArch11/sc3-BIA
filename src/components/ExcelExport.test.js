import ExcelJS from 'exceljs-community';
import { vi } from 'vitest';
import { exportBIAToExcel } from './ExcelExport';

test('exports a workbook containing the BIA entries', async () => {
  let exportedBuffer;
  const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
  const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('en-GB');
  vi.stubGlobal('Blob', class {
    constructor(parts) {
      [exportedBuffer] = parts;
    }
  });
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL() { return 'blob:test'; }
    static revokeObjectURL() {}
  });

  try {
    const sourceEntries = [{
      processId: 'P-1',
      processName: 'Order processing',
      criticalYearFrom: '11-15',
      criticalYearTo: '01-10',
      criticalMonthFrom: '25',
      criticalMonthTo: 'End of month',
      criticalWeekFrom: 'Friday',
      criticalWeekTo: 'Monday',
      criticalDayFrom: '22:00',
      criticalDayTo: '02:00',
      sla: '99.9%',
      slaPeriod: 'Quarter',
      slaMeasurement: 'Request-based',
      slaWindow: 'Rolling',
      slaTimezone: 'Europe/London',
      slaSource: 'Successful payment requests',
      slaExclusions: 'Excludes test traffic',
      slaIncludesPlanned: true,
      slaPlannedAssessed: true,
      financialImpact: '100',
      financialImpactCurrency: 'dollar',
      financialImpactCurrencyCode: 'EUR',
      financialImpactBasis: 'Per hour',
      impactScore: '2',
      rtoSymbol: '<',
      recoveryTimeObjective: '4',
      manualTargets: { recoveryTimeObjective: true },
      targetStatus: { recoveryTimeObjective: 'Accepted' },
      rtaObservationType: 'Test',
      rtaObservationDate: '2026-10-01',
      assessmentApprover: 'Manager',
      impactAssessments: [
        { scenario: 'Outage', durationHours: '24', category: 'Financial', score: '5', financialLoss: '5000', currency: 'AUD', lossBasis: 'Cumulative', notes: 'Estimate' },
        { scenario: 'Long outage', durationHours: '48', category: 'Financial', score: '5', financialLoss: '10000', currency: 'AUD', lossBasis: 'Cumulative', notes: '' },
      ],
      maintenanceWeekFrom: 'Saturday',
      maintenanceWeekTo: 'Sunday',
      maintenanceDayFrom: '23:00',
      maintenanceDayTo: '02:00',
    }, {
      processId: 'P-2',
      processName: 'Reporting',
      slaTimezone: 'CST',
      slaIncludesPlanned: false,
      maintenanceWeekFrom: 'Saturday',
      maintenanceWeekTo: 'Sunday',
      maintenanceDayFrom: '23:00',
      maintenanceDayTo: '02:00',
    }, {
      processId: 'P-1',
      processName: 'Order processing',
      impactAssessments: [{ scenario: 'Second entry', durationHours: '4', category: 'Operational', score: '2', financialLoss: '', currency: '', lossBasis: '', notes: '' }],
    }];
    await exportBIAToExcel(sourceEntries);

    expect(alert).not.toHaveBeenCalled();
    expect(click).toHaveBeenCalledOnce();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(exportedBuffer);
    const guidance = workbook.getWorksheet('BIA Guidance');
    expect(guidance.getCell('A4').value).toMatch(/^ISO 22301 /);
    expect(guidance.getCell('A5').value).toMatch(/^ISO 22313 /);
    const entries = workbook.getWorksheet('BIA Entries');
    expect(entries.getCell('A3').value).toBe(1);
    expect(entries.getCell('B3').value).toBe('P-1');
    expect(entries.getCell('C3').value).toBe('Order processing');
    const headers = entries.getRow(2).values;
    const exported = Object.fromEntries(headers.slice(1).map((header, index) => [header, entries.getRow(3).getCell(index + 1).value]));
    expect(exported).toMatchObject({
      'Entry Number': 1,
      'Most Critical Time of Year From (DD/MM)': '15/11',
      'Most Critical Time of Year To (DD/MM)': '10/01',
      'Most Critical Time of Month From': '25',
      'Most Critical Time of Month To': 'End of month',
      'Most Critical Time of Week From': 'Friday',
      'Most Critical Time of Week To': 'Monday',
      'Most Critical Time of Day From (local)': '22:00',
      'Most Critical Time of Day To (local)': '02:00',
      'Impact Score': '2',
      'Financial Impact Score': 'Not assessed',
      'Financial Impact': '100 EUR (Per hour)',
      'Criticality Rating': 'Not assessed',
      'Availability Measurement': 'Request-based',
      'Measurement Window': 'Rolling',
      'Measurement Time Zone': 'Europe/London',
      'Indicator and Data Source': 'Successful payment requests',
      'Measurement Scope and Exclusions': 'Excludes test traffic',
      'Estimated Downtime at Target': 'Not applicable for request-based availability.',
      'RTO (hours)': '< 4 (Accepted; manual)',
      'Availability Includes Planned Outages': 'Included',
      'Maintenance Window Day of Week From': 'Saturday',
      'Maintenance Window Day of Week To': 'Sunday',
      'Maintenance Window Time of Day From (local)': '23:00',
      'Maintenance Window Time of Day To (local)': '02:00',
      'Maintenance / Critical Period Overlap': 'Warning: maintenance overlaps a critical period (local-time comparison; daylight-saving transitions not assessed).',
    });
    for (const header of ['Maintenance Window Day of Week From', 'Maintenance Window Day of Week To', 'Maintenance Window Time of Day From (local)', 'Maintenance Window Time of Day To (local)']) {
      expect(entries.getRow(4).getCell(headers.indexOf(header)).value).toBeFalsy();
    }
    expect(entries.getCell('J3').fill.fgColor.argb).toBe('FFF5FAFF');
    expect(entries.getCell('K3').fill.fgColor.argb).toBe('FFF8FFF5');
    expect(entries.getCell('AD3').fill.fgColor.argb).toBe('FFF8FFF5');
    expect(entries.getCell('AE3').fill.fgColor.argb).toBe('FFEDE7F6');
    expect(entries.getCell('BF3').fill.fgColor.argb).toBe('FFEDE7F6');
    expect(entries.getCell('BG3').fill.fgColor.argb).toBe('FFFFFBEA');
    expect(entries.getCell('BG1').value).toBe('Dependencies and Obligations');
    expect(entries.getRow(4).getCell(headers.indexOf('Maintenance / Critical Period Overlap')).value).toBe('Not applicable');
    expect(entries.getRow(4).getCell(headers.indexOf('Measurement Time Zone')).value).toBe('CST (unverified)');
    const details = workbook.getWorksheet('Assessment Details');
    expect(details.getRow(2).values).toContain('Test');
    expect(details.getRow(2).values).toContain('Manager');
    expect(details.getRow(2).values).toContain('Overall severity mismatch: Overall Impact of Disruption 2 is below the highest specific impact severity 5. Review the overall score; it has not been changed.');
    expect(details.getRow(2).values).toContain('IANA time zone; daylight-saving rules may apply, but are not calculated by this app.');
    const impacts = workbook.getWorksheet('Impact Assessments');
    expect(impacts.getRow(2).values.slice(1)).toEqual([1, 'P-1', 'Order processing', 'Outage', '24', 'Financial', '5', '5000', 'AUD', 'Cumulative', 'Estimate', 'Review: Financial child severity is 5, but the matching parent category is not assessed.']);
    expect([2, 3, 4].map(row => entries.getRow(row + 1).getCell(1).value)).toEqual([1, 2, 3]);
    expect([2, 3, 4].map(row => details.getRow(row).getCell(1).value)).toEqual([1, 2, 3]);
    expect([2, 3, 4].map(row => impacts.getRow(row).getCell(1).value)).toEqual([1, 1, 3]);
    expect(impacts.getRow(4).getCell(4).value).toBe('Second entry');

    await exportBIAToExcel(sourceEntries.slice(1));
    const reordered = new ExcelJS.Workbook();
    await reordered.xlsx.load(exportedBuffer);
    expect(reordered.getWorksheet('BIA Entries').getRow(3).values.slice(1, 4)).toEqual([1, 'P-2', 'Reporting']);
    expect(reordered.getWorksheet('BIA Entries').getRow(4).values.slice(1, 4)).toEqual([2, 'P-1', 'Order processing']);
    expect(reordered.getWorksheet('Assessment Details').getRow(3).getCell(1).value).toBe(2);
    expect(reordered.getWorksheet('Impact Assessments').getRow(2).values.slice(1, 4)).toEqual([2, 'P-1', 'Order processing']);
  } finally {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  }
});
