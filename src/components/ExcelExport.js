import ExcelJS from 'exceljs-community';
import { formatCriticalYear, getCriticalYearFormat } from './criticalPeriods';
import { formatSlaDowntime, slaDowntimeAssumptions } from './slaDowntime';
import { assessMaintenanceOverlap, maintenanceOverlapAssumptions } from './maintenanceOverlap';
import { formatTarget, getImpactMismatch, getOverallImpactMismatch, plannedDowntimeLabel } from './assessment';
import { formatMeasurementTimeZone, getMeasurementTimeZoneInfo, measurementTimeZoneAssumptions, supportedTimeZoneCodes } from './measurementTimeZone';

/**
 * Excel Export Utility for BIA (Business Impact Assessment) data
 * Exports entries to a structured Excel file with guidance and data sheets
 */

export const exportBIAToExcel = async (entries) => {
  try {
    // Create a new workbook
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'SC3 Business Impact Assessment Tool';
    workbook.lastModifiedBy = 'SC3 Business Impact Assessment Tool';
    workbook.created = new Date();
    workbook.modified = new Date();

    // Add a worksheet for BIA Guidance
    const guidanceData = createGuidanceWorksheet();
    const guidanceWorksheet = workbook.addWorksheet('BIA Guidance');
    guidanceWorksheet.addRows(guidanceData);
    guidanceWorksheet.getColumn(1).width = 100;
    styleGuidanceWorksheet(guidanceWorksheet);

    // Add a worksheet for BIA Entries
    const numberedEntries = entries.map((entry, index) => ({ entry, entryNumber: index + 1 }));
    const entriesData = createEntriesWorksheet(numberedEntries);
    const entriesWorksheet = workbook.addWorksheet('BIA Entries');
    entriesWorksheet.addRows(entriesData);
    autoSizeWorksheetColumns(entriesWorksheet, entriesData);
    styleEntriesWorksheet(entriesWorksheet, entriesData);

    const detailsWorksheet = workbook.addWorksheet('Assessment Details');
    const detailFields = [
      ['RTA Observation Type', 'rtaObservationType'], ['RTA Observation Date', 'rtaObservationDate'],
      ['RTA Scenario', 'rtaObservationScenario'], ['RTA Evidence', 'rtaObservationEvidence'],
      ['RPA Observation Type', 'rpaObservationType'], ['RPA Observation Date', 'rpaObservationDate'],
      ['RPA Scenario', 'rpaObservationScenario'], ['RPA Evidence', 'rpaObservationEvidence'],
      ['Assessment Approver', 'assessmentApprover'], ['Approval Date', 'approvalDate'], ['Next Review Date', 'reviewDate'],
      ['Override Rationale', 'overrideRationale'], ['Minimum Service', 'minimumService'], ['Minimum Staffing', 'minimumStaffing'],
      ['Workaround', 'workaround'], ['Backlog Recovery', 'backlogRecovery'], ['Dependency Recovery Order', 'recoverySequence'],
    ];
    detailsWorksheet.addRow(['Entry Number', 'Process ID', 'Process Name', ...detailFields.map(([label]) => label), 'Measurement Time Zone Interpretation', 'Overall Impact Severity Review']);
    numberedEntries.forEach(({ entry, entryNumber }) => detailsWorksheet.addRow([entryNumber, entry.processId, entry.processName, ...detailFields.map(([, field]) => entry[field] || ''), getMeasurementTimeZoneInfo(entry.slaTimezone).description, getOverallImpactMismatch(entry)]));
    detailsWorksheet.columns.forEach(column => { column.width = 25; });

    const impactWorksheet = workbook.addWorksheet('Impact Assessments');
    impactWorksheet.addRow(['Entry Number', 'Process ID', 'Process Name', 'Scenario', 'Disruption Duration Assessed (hours)', 'Category', 'Severity', 'Financial Loss', 'Currency Code', 'Loss Basis', 'Notes', 'Parent Severity Review']);
    numberedEntries.forEach(({ entry, entryNumber }) => (entry.impactAssessments || []).forEach(impact => impactWorksheet.addRow([
      entryNumber, entry.processId, entry.processName, impact.scenario, impact.durationHours, impact.category,
      impact.score, impact.financialLoss, impact.currency, impact.lossBasis, impact.notes, getImpactMismatch(entry, impact),
    ])));
    impactWorksheet.columns.forEach(column => { column.width = 25; });

    // Generate timestamp for filename
    const now = new Date();
    const timestamp = now.toISOString().replace(/[:.]/g, '-').slice(0, -5); // Format: YYYY-MM-DDTHH-MM-SS
    const filename = `SC3_BIA_Export_${timestamp}.xlsx`;

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Error creating Excel export:', error);
    alert('An error occurred while creating the Excel file. Please try again.');
  }
};

const styleGuidanceWorksheet = (worksheet) => {
  if (worksheet.getRow(1).cellCount > 0) {
    const headerCell = worksheet.getRow(1).getCell(1);
    headerCell.font = { bold: true, size: 16, color: { rgb: 'FFFFFF' } };
    headerCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { rgb: '2F5233' }
    };
    headerCell.alignment = { horizontal: 'center' };
  }
};

const autoSizeWorksheetColumns = (worksheet, worksheetData) => {
  if (worksheetData.length > 0 && worksheetData[0]) {
    const maxWidth = worksheetData[0].length;
    for (let i = 1; i <= maxWidth; i++) {
      let maxLength = 10;
      worksheetData.forEach(row => {
        if (row[i - 1] && row[i - 1].toString().length > maxLength) {
          maxLength = row[i - 1].toString().length;
        }
      });
      worksheet.getColumn(i).width = Math.min(Math.max(maxLength + 2, 10), 50);
    }
  }
};

const createGuidanceWorksheet = () => {
  return [
    ["BIA Guidance and Preparation"],
    [""],
    ["Also see:"],
    [
      "ISO 22301 - Security and Resilience — Business Continuity Management Systems — Requirements",
    ],
    [
      "ISO 22313 - Security and Resilience — Business Continuity Management Systems — Guidance on the use of ISO 22301",
    ],
    [
      "ISO/TS 22317 - Security and Resilience — Business Continuity Management Systems — Guidelines for Business Impact Analysis",
    ],
    [
      "ISO-TS-22317-2021.pdf: https://cdn.standards.iteh.ai/samples/79000/1c0f02d98ec647a8b1661e6c949a4bc2/ISO-TS-22317-2021.pdf"
    ],
    [""],
    ["Before commencing the BIA process:"],
    ["• Identify the context, scope and objectives of the BIA."],
    ["• Define and communicate the roles and responsibilities of the BIA team:"],
    ["    - BIA Leader: Responsible for overseeing the BIA process and ensuring its alignment with business objectives and obtaining approval of the BIA outcomes from management."],
    ["    - Activity Owner: Responsible for providing detailed information about the business processes and their dependencies."],
    ["    - Subject Matter Experts (SMEs): Provide expertise and insights into specific business areas and processes."],
    ["• Obtain leadership commitment and have adequate resources allocated."],
    ["• Engage stakeholders and subject matter experts."],
    ["• Identify and document the potential impacts of disruptions to the business processes."],
    ["• Assess the impact against the most important period of activity."],
    ["• Consider both quantitative and qualitative factors in the assessment."],
    ["• Engage stakeholders and subject matter experts to validate the assessment."],
    [""],
    ["Impact Score:"],
    ["1: Negligible - no significant impact"],
    ["2: Low - minor impact"],
    ["3: Moderate - noticeable impact"],
    ["4: High - significant impact"],
    ["5: Critical - major impact on the organisation"],
    ["Scores start as not assessed. Define organisation-specific severity thresholds and assess impacts at relevant disruption durations, for example 4, 24 and 72 hours and one week. Disruption duration assessed means the impact if the process remains disrupted for that many hours, not the predicted incident duration or time spent recovering. Structured assessments record scenario, disruption duration assessed and financial loss basis. The highest assessed score initially determines criticality, which can be overridden manually."],
    [
      "It is important to note that the BIA is an iterative process and should be revisited regularly to ensure it remains aligned with the business objectives and the changing environment. These requirements feed into the overall risk assessment process and the Business Continuity Planning (BCP) process."
    ],
    [""],
    ["Entry Number links rows across BIA Entries, Assessment Details and Impact Assessments within this workbook. Numbers can change between exports."],
    [""],
    [
      "MTPD, RTO, RPO and availability defaults are provisional; validate them against business requirements and scenarios."
    ],
    ["MTPD is the duration after which disruption impacts become unacceptable. RTO is the target time from disruption to a defined minimum service level. RPO is the maximum acceptable age of recovered data."],
    ["An SLI is a measurement, an SLO is its target and an SLA is an agreement containing service commitments. Specify eligible time or requests, measurement source, window, time zone and exclusions."],
    [measurementTimeZoneAssumptions],
    [`Supported fixed time zone codes: ${supportedTimeZoneCodes}. Ambiguous or unknown codes require an IANA area/city or UTC offset.`],
    [slaDowntimeAssumptions + " The estimate is the boundary at the target, not necessarily an allowance for the selected comparison."],
    [maintenanceOverlapAssumptions],
    [
      "Note: These Non-Functional Requirements (NFRs) are naive blunt instruments and do not usually account for the scenarios that they are meant to address and those that they don't address, whether they are applicable equally or not for nodal scoped events, locale scoped events, or regional scoped events, or for outages vs data corruption, etc."
    ],
    [
      "RTOs and RPOs are business objectives. Recovery Time Actuals (RTAs) and Recovery Point Actuals (RPAs) are the actual metrics that are measured and reported against these objectives which may be significantly less than or greater than the stated objectives. RTAs and RPAs are often mistakenly conflated with RTOs and RPOs, but they serve different purposes in the BCP process."
    ],
    [""],
    ["Dependencies and Obligations:"],
    ["Identify and document the dependencies and obligations related to the business processes. These may contribute towards planning and executing effective business continuity strategies and the recovery from any process disruptions."],
    [""],
    ["It is important to regularly review and update the NFRs to ensure that they remain relevant and effective in addressing the evolving business landscape."],
    [""],
    ["Disclaimer: The information provided here is for general informational purposes only and will require adaptation for specific businesses and maturity capabilities and is not intended as legal advice. Please consult with a qualified legal professional for specific legal advice tailored to your situation."],
    [""],
    [
      `BIA Assessment Form - Generated on ${new Date().toLocaleDateString()}`
    ]
  ];
};

const createEntriesWorksheet = (numberedEntries) => {
  if (numberedEntries.length === 0) {
      return [
          ['No AI Risk Assessment entries found'],
          ['Please create some risk assessments first before exporting.']
      ];
  }

  const sectionHeaders = [
    'Business Process Details', ...Array(9).fill(''),
    'Impact Assessment', ...Array(19).fill(''),
    'Process Criticality', ...Array(27).fill(''),
    'Dependencies and Obligations', ...Array(6).fill('')
  ];

  const yearFormat = getCriticalYearFormat();
  // Transform entries data for export with proper column ordering
  const data = numberedEntries.map(({ entry, entryNumber }) => ({
    "Entry Number": entryNumber,
    "Process ID": entry.processId,
    "Process Name": entry.processName,
    "Business Unit": entry.businessUnit,
    "Owner": entry.owner,
    "Description": entry.description,
    "In Scope Scenarios": entry.inScopeScenarios,
    "Out of Scope Scenarios": entry.outOfScopeScenarios,
    "Created By": entry.createdBy,
    "Date Created": entry.dateCreated,
    "Impact Score": entry.impactScore || "Not assessed",
    "Impact": entry.impact,
    "Financial Impact Score": entry.financialImpactScore || "Not assessed",
    "Financial Impact": entry.financialImpact ? (entry.financialImpactCurrencyCode ? "" : (
      entry.financialImpactCurrency === "dollar" ? "$" :
      entry.financialImpactCurrency === "euro" ? "€" :
      entry.financialImpactCurrency === "pound" ? "£" :
      entry.financialImpactCurrency === "yen" ? "¥" :
      entry.financialImpactCurrency === "rupee" ? "₹" :
      entry.financialImpactCurrency === "peso" ? "₱" :
      entry.financialImpactCurrency === "won" ? "₩" :
      entry.financialImpactCurrency === "lira" ? "₺" :
      entry.financialImpactCurrency === "franc" ? "₣" :
      entry.financialImpactCurrency === "shekel" ? "₪" :
      entry.financialImpactCurrency === "other" ? "¤" : "")) + entry.financialImpact + (entry.financialImpactCurrencyCode ? ` ${entry.financialImpactCurrencyCode}` : '') + (entry.financialImpactBasis ? ` (${entry.financialImpactBasis})` : '') : "",
    "Operational Impact Score": entry.operationalImpactScore || "Not assessed",
    "Operational Impact": entry.operationalImpact,
    "OH&S Impact Score": entry.ohsImpactScore || "Not assessed",
    "OH&S Impact": entry.ohsImpact,
    "Environmental Impact Score": entry.environmentalImpactScore || "Not assessed",
    "Environmental Impact": entry.environmentalImpact,
    "Staff Impact Score": entry.staffImpactScore || "Not assessed",
    "# Staff Impacted": entry.numberOfStaffImpacted,
    "Sites Impact Score": entry.sitesImpactScore || "Not assessed",
    "# Sites Impacted": entry.numberOfSitesImpacted,
    "Reputational Impact Score": entry.reputationalImpactScore || "Not assessed",
    "Reputational Impact": entry.reputationalImpact,
    "Statutory Impact Score": entry.statutoryImpactScore || "Not assessed",
    "Statutory Impact": entry.statutoryImpact,
    "InfoSec Impact Score": entry.infosecImpactScore || "Not assessed",
    "InfoSec Impact": entry.infosecImpact,
    "Criticality Rating": entry.criticality || "Not assessed",
    [`Most Critical Time of Year From (${yearFormat.placeholder})`]: formatCriticalYear(entry.criticalYearFrom, yearFormat),
    [`Most Critical Time of Year To (${yearFormat.placeholder})`]: formatCriticalYear(entry.criticalYearTo, yearFormat),
    "Most Critical Time of Month From": entry.criticalMonthFrom,
    "Most Critical Time of Month To": entry.criticalMonthTo,
    "Most Critical Time of Week From": entry.criticalWeekFrom,
    "Most Critical Time of Week To": entry.criticalWeekTo,
    "Most Critical Time of Day From (local)": entry.criticalDayFrom,
    "Most Critical Time of Day To (local)": entry.criticalDayTo,
    "MTPD (hours)": formatTarget(entry, 'mtpd'),
    "RTO (hours)": formatTarget(entry, 'recoveryTimeObjective'),
    "RTA (hours)": entry.recoveryTimeActual,
    "RPO (hours)": formatTarget(entry, 'recoveryPointObjective'),
    "RPA (hours)": entry.recoveryPointActual,
    "Availability Target": formatTarget(entry, 'sla'),
    "Availability Period": entry.slaPeriod || "Month",
    "Availability Measurement": entry.slaMeasurement || "Time-based",
    "Measurement Window": entry.slaWindow,
    "Measurement Time Zone": entry.slaTimezone ? formatMeasurementTimeZone(entry.slaTimezone) : '',
    "Indicator and Data Source": entry.slaSource,
    "Measurement Scope and Exclusions": entry.slaExclusions,
    "Estimated Downtime at Target": formatSlaDowntime(entry.sla, entry.slaPeriod || "Month", entry.slaMeasurement),
    "Availability Includes Planned Outages": plannedDowntimeLabel(entry),
    "Maintenance Window Day of Week From": entry.slaIncludesPlanned ? entry.maintenanceWeekFrom : "",
    "Maintenance Window Day of Week To": entry.slaIncludesPlanned ? entry.maintenanceWeekTo : "",
    "Maintenance Window Time of Day From (local)": entry.slaIncludesPlanned ? entry.maintenanceDayFrom : "",
    "Maintenance Window Time of Day To (local)": entry.slaIncludesPlanned ? entry.maintenanceDayTo : "",
    "Maintenance / Critical Period Overlap": assessMaintenanceOverlap(entry).message,
    "Legal": entry.legalObligations,
    "Resources": entry.resources,
    "Dependencies": entry.dependencies,
    "IT": entry.itDependencies,
    "People": entry.peopleDependencies,
    "Facilities": entry.facilitiesDependencies,
    "Process": entry.processDependencies,
  }));

  const headerRow = Object.keys(data[0] || {});
  const dataRows = data.map(row => Object.values(row));

  return [sectionHeaders, headerRow, ...dataRows];
};

const styleEntriesWorksheet = (worksheet, worksheetData) => {
  const columnGroups = [
    { start: 1, end: 10, fill: 'F5FAFF' },
    { start: 11, end: 30, fill: 'F8FFF5' },
    { start: 31, end: 58, fill: 'EDE7F6', font: '4A148C' },
    { start: 59, end: 65, fill: 'FFFBEA' }
  ];

  const applyCellStyle = (cell, fill, font) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: `FF${fill}` } };
    cell.alignment = { vertical: 'top', wrapText: true };
    if (font) cell.font = { color: { argb: `FF${font}` }, bold: true };
  };

  columnGroups.forEach(({ start, end, fill, font }) => {
    for (let columnNumber = start; columnNumber <= end; columnNumber++) {
      for (let rowNumber = 1; rowNumber <= worksheetData.length; rowNumber++) {
        applyCellStyle(worksheet.getCell(rowNumber, columnNumber), fill, rowNumber <= 2 ? (font || '003366') : font);
      }
    }
  });

  worksheet.getRow(1).eachCell((cell) => {
    cell.font = { bold: true, color: { rgb: 'FFFFFF' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { rgb: '2F5233' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  });
};
