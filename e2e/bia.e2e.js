import { test, expect } from '@playwright/test';
import ExcelJS from 'exceljs-community';
import { readFile } from 'node:fs/promises';

const overlapMessage = 'Warning: maintenance overlaps a critical period (local-time comparison; daylight-saving transitions not assessed).';
const noOverlapMessage = 'No overlap found (local-time comparison; daylight-saving transitions not assessed).';

test.describe('BIA critical periods', () => {
  test.use({ locale: 'en-GB' });

  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('uses the section colour sequence independently of child assessments', async ({ page }) => {
    await page.getByRole('radio', { name: 'Extended (All fields)' }).check();
    await page.getByRole('button', { name: 'Add impact assessment' }).click();

    const sections = [
      ['Business Process Details', 'rgb(0, 51, 102)', 'rgb(245, 250, 255)'],
      ['Impact Assessment', 'rgb(56, 142, 60)', 'rgb(248, 255, 245)'],
      ['Process Criticality', 'rgb(123, 31, 162)', 'rgb(237, 231, 246)'],
      ['Recovery Evidence and Assessment Governance', 'rgb(251, 192, 45)', 'rgb(255, 251, 234)'],
      ['Dependencies and Obligations', 'rgb(179, 71, 0)', 'rgb(255, 244, 235)'],
    ];
    for (const [name, colour, background] of sections) {
      const section = page.getByRole('group', { name, exact: true });
      await expect(section).toHaveCSS('border-top-color', colour);
      await expect(section).toHaveCSS('background-color', background);
      await expect(section.locator(':scope > legend')).toHaveCSS('color', colour);
    }
  });

  test('matches table dependency colours to the form on desktop and mobile', async ({ page }) => {
    await page.getByRole('radio', { name: 'Extended (All fields)' }).check();
    const formSection = page.getByRole('group', { name: 'Dependencies and Obligations', exact: true });
    const border = await formSection.evaluate(element => getComputedStyle(element).borderTopColor);
    const background = await formSection.evaluate(element => getComputedStyle(element).backgroundColor);
    const text = await formSection.locator(':scope > legend').evaluate(element => getComputedStyle(element).color);
    await page.locator('[name="processId"]').fill('P-1');
    await page.locator('[name="processName"]').fill('Payroll');
    await page.getByRole('button', { name: 'Submit Process Details' }).click();

    for (const width of [1280, 320]) {
      await page.setViewportSize({ width, height: 800 });
      const table = page.locator('.bia-table');
      const group = table.locator('.bia-th-group-dependencies');
      await expect(group).toHaveCSS('border-top-color', border);
      await expect(group).toHaveCSS('background-color', background);
      await expect(group).toHaveCSS('color', text);
      const headers = table.locator('.bia-th-dependency');
      const cells = table.locator('.bia-td-dependency');
      await expect(headers).toHaveCount(7);
      await expect(cells).toHaveCount(7);
      for (let index = 0; index < 7; index++) {
        await expect(headers.nth(index)).toHaveCSS('border-right-color', border);
        await expect(headers.nth(index)).toHaveCSS('background-color', background);
        await expect(cells.nth(index)).toHaveCSS('border-right-color', border);
      }
    }
  });

  test('serves project and security discovery files', async ({ request }) => {
    const llms = await request.get('/llms.txt');
    expect(llms.ok()).toBe(true);
    expect(llms.headers()['content-type']).toMatch(/^text\/plain\b/i);
    expect(await llms.text()).toMatch(/^# SC3 Business Impact Assessment/m);

    const security = await request.get('/.well-known/security.txt');
    expect(security.ok()).toBe(true);
    expect(security.headers()['content-type']).toMatch(/^text\/plain\b/i);
    const content = await security.text();
    expect(content).toMatch(/^Contact: mailto:hello@sc3\.com\.au$/m);
    const expires = content.match(/^Expires: (.+)$/m);
    expect(expires).not.toBeNull();
    expect(Date.parse(expires[1])).toBeGreaterThan(Date.now());
  });

  test('backs up and restores assessments, defaults and an unfinished entry across browser sessions', async ({ page, browser }) => {
    await page.locator('.bia-intro-summary').click();
    await page.locator('#bia-intro-rto-4').fill('17');
    await page.locator('[name="processId"]').fill('P-1');
    await page.locator('[name="processName"]').fill('Payroll');
    await page.locator('[name="financialImpactScore"]').selectOption('4');
    await expect(page.locator('[name="recoveryTimeObjective"]')).toHaveValue('17');
    await page.locator('[name="recoveryTimeObjective"]').fill('9');
    await page.getByLabel('RTO comparison').selectOption('<');
    await page.getByLabel('RTO acceptance status').selectOption('Accepted');
    await page.getByLabel('Availability measurement:').selectOption('Request-based');
    await page.getByLabel('Measurement scope and exclusions:').fill('Exclude test requests');
    await page.getByLabel('Availability includes planned downtime:').selectOption('Excluded');
    await page.getByRole('radio', { name: 'Extended (All fields)' }).check();
    await page.getByRole('button', { name: 'Add impact assessment' }).click();
    await page.getByLabel('Scenario 1').fill('Outage');
    await page.getByLabel('Disruption duration assessed (hours) 1').fill('24');
    await page.getByLabel('Impact category 1').selectOption('Financial');
    await page.getByLabel('Impact severity 1').selectOption('3');
    await page.getByLabel('Financial loss 1').fill('5000');
    await page.getByLabel('Currency code 1').fill('AUD');
    await page.getByLabel('Loss basis 1').selectOption('Cumulative');
    await page.getByLabel('RTA observation type:').selectOption('Test');
    await page.getByLabel('RTA observation date:').fill('2026-10-01');
    await page.getByLabel('Assessment approver:').fill('Manager');
    await page.getByRole('button', { name: 'Submit Process Details' }).click();
    await page.getByRole('button', { name: '+ Add New Process' }).click();
    await page.locator('[name="processId"]').fill('D-1');
    await page.getByRole('radio', { name: 'Extended (All fields)' }).check();
    await page.getByLabel('Most critical time of year from').fill('31/02');

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export JSON Backup' }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^SC3_BIA_Backup_.*\.json$/);
    const backupPath = await download.path();
    const backup = JSON.parse(await readFile(backupPath, 'utf8'));
    expect(backup.entries[0].manualTargets.recoveryTimeObjective).toBe(true);
    expect(backup.entries[0].rtoSymbol).toBe('<');
    expect(backup.entries[0].targetStatus.recoveryTimeObjective).toBe('Accepted');
    expect(backup.entries[0].impactAssessments[0]).toMatchObject({ scenario: 'Outage', durationHours: '24', currency: 'AUD' });
    expect(backup.entries[0].slaPlannedAssessed).toBe(true);
    expect(backup.entries[0].rtaObservationDate).toBe('2026-10-01');
    expect(backup.criticalityDefaults['4'].rto).toBe('17');
    expect(backup.draft.yearDrafts.criticalYearFrom.input).toBe('31/02');

    const context = await browser.newContext({ locale: 'en-US' });
    try {
      const restored = await context.newPage();
      await restored.goto(page.url());
      await restored.locator('[name="processId"]').fill('CURRENT');
      const input = restored.locator('input[aria-label="JSON backup file"]');
      let dialogPromise = restored.waitForEvent('dialog');
      await input.setInputFiles(backupPath);
      let dialog = await dialogPromise;
      expect(dialog.message()).toMatch(/replace all current assessments/i);
      await dialog.dismiss();
      await expect(restored.locator('[name="processId"]')).toHaveValue('CURRENT');

      dialogPromise = restored.waitForEvent('dialog');
      await input.setInputFiles(backupPath);
      dialog = await dialogPromise;
      await dialog.accept();
      await expect(restored.locator('[name="processId"]')).toHaveValue('D-1');
      await expect(restored.locator('#bia-intro-rto-4')).toHaveValue('17');
      const year = restored.getByLabel('Most critical time of year from');
      await expect(year).toHaveValue('31/02');
      await expect(year).toHaveAttribute('placeholder', 'DD/MM');
      expect(await year.evaluate(element => element.checkValidity())).toBe(false);
      const [resaved] = await Promise.all([
        restored.waitForEvent('download'),
        restored.getByRole('button', { name: 'Export JSON Backup' }).click(),
      ]);
      const resavedBackup = JSON.parse(await readFile(await resaved.path(), 'utf8'));
      expect(resavedBackup.draft.yearDrafts.criticalYearFrom.input).toBe('31/02');
      await year.fill('28/02');
      await expect(year).toHaveValue('02/28');
      await restored.locator('[name="processName"]').fill('Draft process');
      await restored.getByRole('button', { name: 'Submit Process Details' }).click();
      const rows = restored.locator('.bia-table tbody tr');
      await expect(rows).toHaveCount(2);
      await rows.filter({ hasText: 'P-1' }).locator('td').first().click();
      await expect(restored.locator('[name="recoveryTimeObjective"]')).toHaveValue('9');
      await expect(restored.getByLabel('RTO comparison')).toHaveValue('<');
      await expect(restored.getByLabel('RTO acceptance status')).toHaveValue('Accepted');
      await expect(restored.getByLabel('Scenario 1')).toHaveValue('Outage');
      await expect(restored.getByLabel('RTA observation date:')).toHaveValue('2026-10-01');
      await expect(restored.getByLabel('Assessment approver:')).toHaveValue('Manager');
      await expect(restored.getByLabel('Availability includes planned downtime:')).toHaveValue('Excluded');
      await restored.locator('[name="financialImpactScore"]').selectOption('5');
      await expect(restored.locator('[name="recoveryTimeObjective"]')).toHaveValue('9');
      await expect(restored.getByLabel('Measurement scope and exclusions:')).toHaveValue('Exclude test requests');
    } finally {
      await context.close();
    }
  });

  test('restores an edit without duplicating its entry and rejects invalid backups', async ({ page }) => {
    await page.locator('[name="processId"]').fill('E-1');
    await page.locator('[name="processName"]').fill('Original');
    await page.getByRole('button', { name: 'Submit Process Details' }).click();
    await page.locator('.bia-table tbody tr').first().locator('td').first().click();
    await page.locator('[name="processName"]').fill('Unfinished edit');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export JSON Backup' }).click(),
    ]);
    const backupPath = await download.path();
    const backup = JSON.parse(await readFile(backupPath, 'utf8'));
    expect(backup.draft.editIndex).toBe(0);
    await page.reload();
    await page.locator('[name="processId"]').fill('KEEP');
    await page.locator('[name="processName"]').fill('Existing draft');
    const input = page.locator('input[aria-label="JSON backup file"]');

    for (const invalid of [
      'not JSON',
      JSON.stringify({ ...backup, version: 999 }),
      JSON.stringify({ ...backup, entries: [{ ...backup.entries[0], manualTargets: null }] }),
      JSON.stringify({ ...backup, entries: [{ ...backup.entries[0], dateCreated: '2026-02-30' }] }),
      JSON.stringify({ ...backup, entries: [{ ...backup.entries[0], recoveryTimeObjective: 'not a number' }] }),
      JSON.stringify({ ...backup, entries: [{ ...backup.entries[0], slaMeasurement: 'unknown' }] }),
      JSON.stringify({ ...backup, entries: [{ ...backup.entries[0], sla: '101%' }] }),
      JSON.stringify({ ...backup, entries: [{ ...backup.entries[0], rtoSymbol: '?' }] }),
      JSON.stringify({ ...backup, entries: [{ ...backup.entries[0], slaIncludesPlanned: true, slaPlannedAssessed: false }] }),
      JSON.stringify({ ...backup, entries: [{ ...backup.entries[0], targetStatus: { ...backup.entries[0].targetStatus, mtpd: 'Accepted' } }] }),
      JSON.stringify({ ...backup, entries: [backup.entries[0], backup.entries[0]] }),
      JSON.stringify({ ...backup, draft: { ...backup.draft, editIndex: 1 } }),
    ]) {
      const dialogPromise = page.waitForEvent('dialog');
      await input.setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from(invalid) });
      const dialog = await dialogPromise;
      expect(dialog.type()).toBe('alert');
      expect(dialog.message()).toMatch(/failed to import json/i);
      await dialog.accept();
      await expect(page.locator('[name="processName"]')).toHaveValue('Existing draft');
    }

    const dialogPromise = page.waitForEvent('dialog');
    await input.setInputFiles(backupPath);
    const dialog = await dialogPromise;
    await dialog.accept();
    await expect(page.locator('[name="processName"]')).toHaveValue('Unfinished edit');
    await page.getByRole('button', { name: 'Update Entry' }).click();
    await expect(page.locator('.bia-table tbody tr')).toHaveCount(1);
    await expect(page.locator('.bia-table tbody tr').first()).toContainText('Unfinished edit');
    const [submittedDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export JSON Backup' }).click(),
    ]);
    const submittedPath = await submittedDownload.path();
    expect(JSON.parse(await readFile(submittedPath, 'utf8')).draft).toBeNull();
    await page.reload();
    const submittedDialogPromise = page.waitForEvent('dialog');
    await input.setInputFiles(submittedPath);
    await (await submittedDialogPromise).accept();
    await expect(page.locator('.bia-table tbody tr')).toHaveCount(1);
    await expect(page.locator('.bia-table tbody tr').first()).toContainText('Unfinished edit');
    await page.getByRole('button', { name: '+ Add New Process' }).click();
    await page.locator('[name="processId"]').fill('E-1');
    await page.locator('[name="processName"]').fill('Second entry');
    await page.getByRole('button', { name: 'Submit Process Details' }).click();
    await expect(page.locator('.bia-table tbody tr')).toHaveCount(2);
  });

  test('flags legacy ambiguous time zones on import without losing the assessment', async ({ page }) => {
    await page.locator('[name="processId"]').fill('TZ-1');
    await page.locator('[name="processName"]').fill('Legacy assessment');
    await page.getByLabel('Measurement time zone:').fill('Australia/Sydney');
    await expect(page.locator('#slaTimezoneInfo')).toContainText('daylight-saving rules may apply');
    await page.getByRole('button', { name: 'Submit Process Details' }).click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export JSON Backup' }).click(),
    ]);
    const backup = JSON.parse(await readFile(await download.path(), 'utf8'));
    backup.entries[0].slaTimezone = 'CST';
    await page.reload();

    const confirmation = page.waitForEvent('dialog');
    await page.locator('input[aria-label="JSON backup file"]').setInputFiles({
      name: 'legacy.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)),
    });
    const confirmDialog = await confirmation;
    expect(confirmDialog.type()).toBe('confirm');
    const warning = page.waitForEvent('dialog');
    await confirmDialog.accept();
    const warningDialog = await warning;
    expect(warningDialog.message()).toMatch(/unverified measurement time zones/i);
    await warningDialog.accept();
    const row = page.locator('.bia-table tbody tr').filter({ hasText: 'TZ-1' });
    await expect(row).toContainText('CST (unverified)');
    await row.locator('td').first().click();
    const zone = page.getByLabel('Measurement time zone:');
    await expect(zone).toHaveValue('CST');
    await expect(zone).toHaveAttribute('aria-invalid', 'true');
    await zone.fill('UTC+09:30');
    await expect(page.locator('#slaTimezoneInfo')).toContainText('fixed offset');
    await page.getByRole('button', { name: 'Update Entry' }).click();
    await expect(row).toContainText('UTC+09:30');
  });

  test('preserves measurement time zone formats in the report, workbook and backup', async ({ page }) => {
    const zones = ['Australia/Sydney', 'UTC+09:30', 'AEST', 'AEDT'];
    for (const [index, zone] of zones.entries()) {
      if (index) await page.getByRole('button', { name: '+ Add New Process' }).click();
      await page.locator('[name="processId"]').fill(`ZONE-${index + 1}`);
      await page.locator('[name="processName"]').fill(`Zone ${index + 1}`);
      await page.getByLabel('Measurement time zone:').fill(zone);
      await expect(page.getByLabel('Measurement time zone:')).toHaveAttribute('aria-invalid', 'false');
      await page.getByRole('button', { name: 'Submit Process Details' }).click();
      await expect(page.locator('.bia-table tbody tr').filter({ hasText: `ZONE-${index + 1}` })).toContainText(zone);
    }

    await page.locator('.bia-report-summary').click();
    const report = page.locator('.bia-report-container');
    await expect(report.getByText('Time zone: Australia/Sydney')).toBeVisible();
    await expect(report.getByText('Time zone: UTC+09:30')).toBeVisible();
    await expect(report.getByText('Time zone: AEST')).toBeVisible();
    await expect(report.getByText('Time zone: AEDT')).toBeVisible();
    await expect(report.getByText(/measurement time zone is recorded only/i)).toBeVisible();

    const [xlsx] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Export to Excel/ }).click(),
    ]);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(await xlsx.path());
    const entries = workbook.getWorksheet('BIA Entries');
    const zoneColumn = entries.getRow(2).values.indexOf('Measurement Time Zone');
    expect(zones.map((_, index) => entries.getRow(index + 3).getCell(zoneColumn).value)).toEqual(zones);
    const details = workbook.getWorksheet('Assessment Details');
    const descriptionColumn = details.getRow(1).values.indexOf('Measurement Time Zone Interpretation');
    expect(details.getRow(4).getCell(descriptionColumn).value).toContain('UTC+10:00');
    expect(details.getRow(5).getCell(descriptionColumn).value).toContain('UTC+11:00');

    const [json] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export JSON Backup' }).click(),
    ]);
    const backupPath = await json.path();
    expect(JSON.parse(await readFile(backupPath, 'utf8')).entries.map(entry => entry.slaTimezone)).toEqual(zones);
    await page.reload();
    const confirmation = page.waitForEvent('dialog');
    await page.locator('input[aria-label="JSON backup file"]').setInputFiles(backupPath);
    await (await confirmation).accept();
    for (const [index, zone] of zones.entries()) {
      await expect(page.locator('.bia-table tbody tr').filter({ hasText: `ZONE-${index + 1}` })).toContainText(zone);
    }
  });

  test('warns about sensitive unencrypted JSON data before downloading', async ({ page }) => {
    await page.locator('[name="processId"]').fill('SEC-1');
    const dialogPromise = page.waitForEvent('dialog');
    const clickPromise = page.getByRole('button', { name: 'Export JSON Backup' }).click();
    const dialog = await dialogPromise;
    expect(dialog.type()).toBe('alert');
    expect(dialog.message()).toMatch(/sensitive.*unencrypted.*store it securely/i);
    const downloadPromise = page.waitForEvent('download');
    await dialog.accept();
    await clickPromise;
    const backup = JSON.parse(await readFile(await (await downloadPromise).path(), 'utf8'));
    expect(backup.draft.form.processId).toBe('SEC-1');
  });

  test('warns instead of losing incomplete browser number inputs in a JSON backup', async ({ page }) => {
    const formNumber = page.locator('[name="recoveryTimeActual"]');
    await formNumber.pressSequentially('1e');
    expect(await formNumber.evaluate(element => element.validity.badInput)).toBe(true);

    const expectWarning = async () => {
      const dialogPromise = page.waitForEvent('dialog');
      const clickPromise = page.getByRole('button', { name: 'Export JSON Backup' }).click();
      const dialog = await dialogPromise;
      expect(dialog.message()).toMatch(/complete or clear invalid number or date inputs/i);
      await dialog.accept();
      await clickPromise;
    };
    await expectWarning();
    await formNumber.fill('');
    await page.locator('.bia-intro-summary').click();
    const defaultNumber = page.locator('#bia-intro-rto-4');
    await defaultNumber.fill('');
    await defaultNumber.pressSequentially('1e');
    expect(await defaultNumber.evaluate(element => element.validity.badInput)).toBe(true);
    await expectWarning();
  });

  test('preserves assessment targets and request-based measurement details', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 });
    await page.locator('[name="processId"]').fill('A-1');
    await page.locator('[name="processName"]').fill('Payments');
    await expect(page.locator('[name="criticality"]')).toHaveValue('');
    await page.locator('[name="financialImpactScore"]').selectOption('4');
    await expect(page.locator('[name="recoveryTimeObjective"]')).toHaveValue('12');
    await page.locator('[name="recoveryTimeObjective"]').fill('9');
    await page.locator('[name="impactScore"]').selectOption('5');
    await expect(page.locator('[name="financialImpactScore"]')).toHaveValue('4');
    await expect(page.locator('[name="recoveryTimeObjective"]')).toHaveValue('9');
    await page.getByLabel('Availability measurement:').selectOption('Request-based');
    await page.getByLabel('Measurement window:').selectOption('Rolling');
    await page.getByLabel('Measurement time zone:').fill('Europe/London');
    await page.getByLabel('Indicator and data source:').fill('Successful requests');
    await page.getByLabel('Measurement scope and exclusions:').fill('Excludes test requests');
    await expect(page.getByLabel('Estimated downtime at target')).toHaveText('Not applicable for request-based availability.');
    for (const selector of ['#slaMeasurement', '#slaWindow', '#slaTimezone', '#slaSource', '#slaExclusions', 'button:has-text("Export JSON Backup")', 'button:has-text("Import JSON Backup")']) {
      const box = await page.locator(selector).boundingBox();
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, `${selector} must fit in the viewport`).toBeLessThanOrEqual(320);
    }
    await page.getByRole('button', { name: 'Submit Process Details' }).click();
    const row = page.locator('.bia-table tbody tr').filter({ hasText: 'A-1' });
    await expect(row).toContainText('Request-based');
    await expect(row).toContainText('Europe/London');
    await row.locator('td').first().click();
    await expect(page.getByLabel('Measurement window:')).toHaveValue('Rolling');
    await expect(page.locator('[name="recoveryTimeObjective"]')).toHaveValue('9');
  });

  test('captures, edits and exports critical periods', async ({ page }) => {
    await page.locator('[name="processId"]').fill('P-1');
    await page.locator('[name="processName"]').fill('Payroll');
    const downtime = page.getByLabel('Estimated downtime at target');
    await page.locator('[name="sla"]').fill('90%');
    await expect(downtime).toHaveText('3 days 1 hour');
    await page.locator('[name="sla"]').fill('invalid');
    await expect(downtime).toHaveText('Enter an availability target between 0% and 100%.');
    await page.locator('[name="sla"]').fill('99.9%');
    await expect(downtime).toHaveText('43 minutes 48 seconds');
    await page.locator('[name="slaPeriod"]').selectOption('Quarter');
    await expect(downtime).toHaveText('2 hours 11 minutes 24 seconds');
    await expect(page.getByLabel('Most critical time of year from')).toHaveCount(0);
    await page.getByRole('radio', { name: 'Extended (All fields)' }).check();

    const yearFrom = page.getByLabel('Most critical time of year from');
    await expect(yearFrom).toHaveAttribute('placeholder', 'DD/MM');
    await yearFrom.fill('31/02');
    expect(await yearFrom.evaluate(input => input.checkValidity())).toBe(false);
    await page.getByRole('radio', { name: 'Basic (Essential fields only)' }).click();
    await expect(page.getByRole('radio', { name: 'Extended (All fields)' })).toBeChecked();
    await yearFrom.fill('15/11');
    await page.getByLabel('Most critical time of year to').fill('10/01');
    await page.getByLabel('Most critical time of month from').selectOption('25');
    await page.getByLabel('Most critical time of month to').selectOption('End of month');
    await page.getByLabel('Most critical time of week from').selectOption('Friday');
    await page.getByLabel('Most critical time of week to').selectOption('Monday');
    await page.getByLabel('Most critical time of day from').fill('22:00');
    await page.getByLabel('Most critical time of day to').fill('02:00');
    await page.getByRole('radio', { name: 'Basic (Essential fields only)' }).check();
    await expect(yearFrom).toHaveCount(0);
    await page.getByRole('button', { name: 'Submit Process Details' }).click();

    const row = page.locator('.bia-table tbody tr').filter({ hasText: 'P-1' });
    await expect(row).toContainText('15/11 – 10/01');
    await expect(row).toContainText('25 – End of month');
    await expect(row).toContainText('Friday – Monday');
    await expect(row).toContainText('22:00 – 02:00');
    await expect(row).toContainText('2 hours 11 minutes 24 seconds');
    await page.locator('.bia-report-summary').click();
    await expect(page.getByText('Year: 15/11 – 10/01')).toBeVisible();
    await expect(page.getByText('Quarter: 2 hours 11 minutes 24 seconds')).toBeVisible();

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Export to Excel/ }).click(),
    ]);
    expect(download.suggestedFilename()).toMatch(/^SC3_BIA_Export_.*\.xlsx$/);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(await download.path());
    const sheet = workbook.getWorksheet('BIA Entries');
    const headers = sheet.getRow(2).values;
    const values = Object.fromEntries(headers.slice(1).map((header, index) => [header, sheet.getRow(3).getCell(index + 1).value]));
    expect(values).toMatchObject({
      'Entry Number': 1,
      'Most Critical Time of Year From (DD/MM)': '15/11',
      'Most Critical Time of Year To (DD/MM)': '10/01',
      'Most Critical Time of Month To': 'End of month',
      'Most Critical Time of Week From': 'Friday',
      'Most Critical Time of Week To': 'Monday',
      'Most Critical Time of Day From (local)': '22:00',
      'Most Critical Time of Day To (local)': '02:00',
      'Estimated Downtime at Target': '2 hours 11 minutes 24 seconds',
    });
    expect(workbook.getWorksheet('Assessment Details').getRow(2).getCell(1).value).toBe(values['Entry Number']);

    await row.locator('td').first().click();
    await page.getByRole('radio', { name: 'Extended (All fields)' }).check();
    await expect(page.getByLabel('Most critical time of year from')).toHaveValue('15/11');
    await page.getByLabel('Most critical time of week to').selectOption('Tuesday');
    await page.getByRole('button', { name: 'Update Entry' }).click();
    await expect(row).toContainText('Friday – Tuesday');
  });

  test('keeps completed impact assessment controls grouped and spaced responsively', async ({ page }) => {
    await page.getByRole('radio', { name: 'Extended (All fields)' }).check();
    await page.getByRole('button', { name: 'Add impact assessment' }).click();
    await page.getByLabel('Scenario 1', { exact: true }).fill('Outage');
    await page.getByLabel('Disruption duration assessed (hours) 1', { exact: true }).fill('24');
    await page.getByLabel('Impact category 1').selectOption('Financial');
    await page.getByLabel('Impact notes 1').fill('Lost sales');
    await page.getByLabel('Impact severity 1').selectOption({ label: '5 (Critical Impact)' });
    await page.getByLabel('Financial loss 1').fill('5000');
    await page.getByLabel('Currency code 1').fill('AUD');
    await page.getByLabel('Loss basis 1').selectOption('Cumulative');
    const block = page.getByRole('group', { name: 'Impact assessment 1', exact: true });
    await expect(block.getByText(/Incomplete:/)).toHaveCount(0);
    const order = await block.locator('input, select, textarea').evaluateAll(elements => elements.map(element => element.getAttribute('aria-label')));
    expect(order).toEqual([
      'Impact category 1', 'Scenario 1', 'Impact notes 1', 'Impact severity 1',
      'Disruption duration assessed (hours) 1', 'Loss basis 1', 'Financial loss 1', 'Currency code 1',
    ]);
    await expect(page.getByLabel('Impact severity 1')).toHaveClass(/bia-impact-select-level-5/);
    await page.locator('[name="financialImpactScore"]').selectOption('5');

    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const loss = await page.getByLabel('Financial loss 1').boundingBox();
      const currency = await page.getByLabel('Currency code 1').boundingBox();
      expect(Math.abs(loss.y - currency.y)).toBeLessThan(1);
      expect(currency.x).toBeGreaterThanOrEqual(loss.x + loss.width);
      expect(currency.x + currency.width).toBeLessThanOrEqual(width);
      const controls = await block.locator('.bia-impact-assessment-fields').boundingBox();
      const remove = await block.getByRole('button', { name: 'Remove impact assessment 1' }).boundingBox();
      expect(remove.y - (controls.y + controls.height)).toBeGreaterThanOrEqual(8);
    }
  });

  test('aligns To fields and keeps controls within the viewport', async ({ page }) => {
    await page.getByRole('radio', { name: 'Extended (All fields)' }).check();
    await page.getByLabel('Availability includes planned downtime:').selectOption('Included');
    await page.getByLabel('Most critical time of month from').selectOption('End of month');
    await page.getByRole('button', { name: 'Add impact assessment' }).click();

    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const ranges = [
        ...['year', 'month', 'week', 'day'].map(period => `Most critical time of ${period}`),
        'Acceptable maintenance window day of week',
        'Acceptable maintenance window time of day',
      ];
      const positions = await Promise.all(ranges.map(async label => {
        const from = await page.getByLabel(`${label} from`).boundingBox();
        const to = await page.getByLabel(`${label} to`).boundingBox();
        return { from, to };
      }));
      const lefts = positions.map(({ to }) => to.x);
      expect(Math.max(...lefts) - Math.min(...lefts)).toBeLessThan(1);
      for (const { from, to } of positions) {
        expect(from.x).toBeGreaterThanOrEqual(0);
        expect(from.x + from.width).toBeLessThanOrEqual(width);
        expect(to.x).toBeGreaterThanOrEqual(0);
        expect(to.x + to.width).toBeLessThanOrEqual(width);
      }
      for (const label of ['Scenario 1', 'Disruption duration assessed (hours) 1', 'Financial loss 1', 'Currency code 1', 'Impact category 1', 'Impact severity 1', 'Loss basis 1', 'RTO comparison', 'RTO acceptance status', 'Assessment approver:', 'Financial impact currency code']) {
        const box = await page.getByLabel(label, { exact: true }).boundingBox();
        expect(box.x, `${label} at ${width}px`).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width, `${label} at ${width}px`).toBeLessThanOrEqual(width);
      }
      if (width >= 768) {
        for (const { from, to } of positions) {
          expect(Math.abs(from.y - to.y)).toBeLessThan(3);
        }
      }
    }
  });

  test('captures and exports an acceptable maintenance window', async ({ page }) => {
    await page.locator('[name="processId"]').fill('M-1');
    await page.locator('[name="processName"]').fill('Payments');
    const planned = page.getByLabel('Availability includes planned downtime:');
    const from = page.getByLabel('Acceptable maintenance window day of week from');
    await planned.selectOption('Included');
    await expect(from).toHaveCount(0);
    await page.getByRole('radio', { name: 'Extended (All fields)' }).check();
    await from.selectOption('Saturday');
    await page.getByLabel('Acceptable maintenance window day of week to').selectOption('Sunday');
    await page.getByLabel('Acceptable maintenance window time of day from').fill('23:00');
    await page.getByLabel('Acceptable maintenance window time of day to').fill('02:00');
    const assessment = page.getByLabel('Maintenance overlap assessment');
    await expect(assessment).toContainText('Not assessed');
    await page.getByLabel('Most critical time of week from').selectOption('Sunday');
    await page.getByLabel('Most critical time of week to').selectOption('Sunday');
    await page.getByLabel('Most critical time of day from').fill('01:00');
    await page.getByLabel('Most critical time of day to').fill('03:00');
    await expect(assessment).toHaveText(overlapMessage);
    await page.getByLabel('Most critical time of day from').fill('02:00');
    await expect(assessment).toHaveText(noOverlapMessage);
    await page.getByLabel('Most critical time of day from').fill('01:00');
    await page.getByLabel('Most critical time of year from').fill('31/02');
    await expect(assessment).toHaveText('Not assessed: enter valid critical year dates.');
    await page.getByLabel('Most critical time of year from').fill('');
    await expect(assessment).toHaveText(overlapMessage);
    await planned.selectOption('Excluded');
    await expect(from).toHaveCount(0);
    await planned.selectOption('Included');
    await expect(from).toHaveValue('Saturday');
    await page.getByRole('radio', { name: 'Basic (Essential fields only)' }).check();
    await page.getByRole('button', { name: 'Submit Process Details' }).click();

    const row = page.locator('.bia-table tbody tr').filter({ hasText: 'M-1' });
    await expect(row).toContainText('Saturday – Sunday');
    await expect(row).toContainText('23:00 – 02:00');
    await expect(row).toContainText(overlapMessage);
    await page.locator('.bia-report-summary').click();
    await expect(page.getByText('Maintenance window time of day (local): 23:00 – 02:00')).toBeVisible();
    await expect(page.locator('.bia-report-container').getByText(overlapMessage)).toBeVisible();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Export to Excel/ }).click(),
    ]);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(await download.path());
    const sheet = workbook.getWorksheet('BIA Entries');
    const headers = sheet.getRow(2).values;
    const values = Object.fromEntries(headers.slice(1).map((header, index) => [header, sheet.getRow(3).getCell(index + 1).value]));
    expect(values).toMatchObject({
      'Maintenance Window Day of Week From': 'Saturday',
      'Maintenance Window Day of Week To': 'Sunday',
      'Maintenance Window Time of Day From (local)': '23:00',
      'Maintenance Window Time of Day To (local)': '02:00',
      'Maintenance / Critical Period Overlap': overlapMessage,
    });

    await row.locator('td').first().click();
    await page.getByRole('radio', { name: 'Extended (All fields)' }).check();
    await expect(from).toHaveValue('Saturday');
    await page.getByLabel('Acceptable maintenance window time of day to').fill('03:00');
    await page.getByRole('button', { name: 'Update Entry' }).click();
    await expect(row).toContainText('23:00 – 03:00');
  });
});

test.describe('US date format', () => {
  test.use({ locale: 'en-US' });

  test('uses month/day order for annual periods', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('radio', { name: 'Extended (All fields)' }).check();
    const from = page.getByLabel('Most critical time of year from');
    await expect(from).toHaveAttribute('placeholder', 'MM/DD');
    await from.fill('02/29');
    expect(await from.evaluate(input => input.checkValidity())).toBe(true);
    await from.fill('02/30');
    expect(await from.evaluate(input => input.checkValidity())).toBe(false);
  });
});
