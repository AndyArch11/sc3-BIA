import { createYearFormat, parseCriticalYear } from './criticalPeriods';
import { emptyImpactAssessment, impactCategories, targetNames, targetSymbols } from './assessment';
import { isValidAvailabilityTarget } from './slaDowntime';

const format = 'sc3-bia';
const version = 2;
const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const periods = ['Day', 'Week', 'Month', 'Quarter', 'Year'];
const scores = ['', '1', '2', '3', '4', '5'];
const symbols = ['<', '≤', '=', '>', '≥'];
const yearFields = ['criticalYearFrom', 'criticalYearTo'];

const fail = message => { throw new Error(`Invalid BIA backup: ${message}`); };

const requireObject = (value, label) => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${label} must be an object.`);
};

const requireKeys = (value, keys, label) => {
  requireObject(value, label);
  if (Object.keys(value).length !== keys.length || keys.some(key => !Object.hasOwn(value, key))) {
    fail(`${label} has missing or unrecognised fields.`);
  }
};

const requireChoice = (value, choices, label) => {
  if (!choices.includes(value)) fail(`${label} has an unsupported value.`);
};

const validateNumber = (value, label) => {
  if (value && (!/^-?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(value) || !Number.isFinite(Number(value)))) {
    fail(`${label} is not a valid number.`);
  }
};

const validateDate = (value, label) => {
  if (!value) return;
  const match = /^(\d{4,})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) fail(`${label} is not a valid date.`);
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (!Number.isSafeInteger(year) || year < 1 || month < 1 || month > 12 || day < 1 || day > days[month - 1]) fail(`${label} is not a valid date.`);
};

const validateForm = (form, template, targetFields, label, hasId, isDraft = false) => {
  requireKeys(form, [...Object.keys(template), ...(hasId ? ['entryId'] : [])], label);
  for (const [key, defaultValue] of Object.entries(template)) {
    if (key === 'manualTargets') {
      requireObject(form[key], `${label}.${key}`);
      for (const [target, manual] of Object.entries(form[key])) {
        if (!targetFields.includes(target) || typeof manual !== 'boolean') fail(`${label}.${key} contains an invalid target.`);
      }
    } else if (key === 'targetStatus') {
      requireKeys(form[key], Object.keys(targetNames), `${label}.${key}`);
      for (const [target, status] of Object.entries(form[key])) {
        requireChoice(status, ['Provisional', 'Accepted'], `${label}.${key}.${target}`);
        if (status === 'Accepted' && !form[target]) fail(`${label}.${key}.${target} requires a target.`);
      }
    } else if (key === 'impactAssessments') {
      if (!Array.isArray(form[key])) fail(`${label}.${key} must be an array.`);
      const impactIds = new Set();
      form[key].forEach((assessment, index) => {
        const itemLabel = `${label}.${key}[${index}]`;
        requireKeys(assessment, Object.keys(emptyImpactAssessment), itemLabel);
        for (const [field, value] of Object.entries(assessment)) {
          if (typeof value !== 'string') fail(`${itemLabel}.${field} has an invalid type.`);
        }
        if (!/^[1-9]\d*$/.test(assessment.id) || !Number.isSafeInteger(Number(assessment.id)) || impactIds.has(assessment.id)) fail(`${itemLabel} has an invalid or duplicate ID.`);
        impactIds.add(assessment.id);
        requireChoice(assessment.category, ['', ...impactCategories], `${itemLabel}.category`);
        requireChoice(assessment.score, scores, `${itemLabel}.score`);
        requireChoice(assessment.lossBasis, ['', 'Cumulative', 'Per hour', 'Per day', 'Other'], `${itemLabel}.lossBasis`);
        for (const field of ['durationHours', 'financialLoss']) {
          validateNumber(assessment[field], `${itemLabel}.${field}`);
          if (assessment[field] && Number(assessment[field]) < 0) fail(`${itemLabel}.${field} must not be negative.`);
        }
        if (!/^[A-Z]{0,3}$/.test(assessment.currency) || (!isDraft && assessment.currency && assessment.currency.length !== 3)) fail(`${itemLabel}.currency must be a three-letter currency code or empty.`);
      });
    } else if (typeof form[key] !== typeof defaultValue) {
      fail(`${label}.${key} has an invalid type.`);
    }
  }
  if (hasId && (!Number.isSafeInteger(form.entryId) || form.entryId < 0)) fail(`${label} has an invalid entry ID.`);

  for (const field of ['dateCreated', 'approvalDate', 'reviewDate', 'rtaObservationDate', 'rpaObservationDate']) validateDate(form[field], `${label}.${field}`);
  for (const field of ['financialImpact', 'numberOfStaffImpacted', 'numberOfSitesImpacted', 'mtpd', 'recoveryTimeObjective', 'recoveryTimeActual', 'recoveryPointObjective', 'recoveryPointActual']) {
    validateNumber(form[field], `${label}.${field}`);
  }
  for (const field of ['impactScore', 'financialImpactScore', 'operationalImpactScore', 'ohsImpactScore', 'environmentalImpactScore', 'staffImpactScore', 'sitesImpactScore', 'reputationalImpactScore', 'statutoryImpactScore', 'infosecImpactScore', 'criticality']) {
    requireChoice(form[field], scores, `${label}.${field}`);
  }
  requireChoice(form.slaPeriod, periods, `${label}.slaPeriod`);
  if (!form.slaPlannedAssessed && form.slaIncludesPlanned) fail(`${label} has an inconsistent planned-downtime answer.`);
  if ((!isDraft || form.targetStatus.sla === 'Accepted') && form.sla.trim() && !isValidAvailabilityTarget(form.sla)) fail(`${label}.sla must be between 0% and 100%.`);
  requireChoice(form.slaMeasurement, ['Time-based', 'Request-based'], `${label}.slaMeasurement`);
  requireChoice(form.slaWindow, ['', 'Calendar', 'Rolling', 'Other'], `${label}.slaWindow`);
  for (const field of Object.values(targetSymbols)) requireChoice(form[field], symbols, `${label}.${field}`);
  for (const field of ['rtaObservationType', 'rpaObservationType']) requireChoice(form[field], ['', 'Test', 'Incident'], `${label}.${field}`);
  requireChoice(form.financialImpactCurrency, ['dollar', 'euro', 'pound', 'yen', 'rupee', 'peso', 'won', 'lira', 'franc', 'shekel', 'other'], `${label}.financialImpactCurrency`);
  requireChoice(form.financialImpactBasis, ['', 'Cumulative', 'Per hour', 'Per day', 'Other'], `${label}.financialImpactBasis`);
  if (!/^[A-Z]{0,3}$/.test(form.financialImpactCurrencyCode) || (!isDraft && form.financialImpactCurrencyCode && form.financialImpactCurrencyCode.length !== 3)) fail(`${label}.financialImpactCurrencyCode must be a three-letter currency code or empty.`);
  for (const field of yearFields) {
    if (parseCriticalYear(form[field], createYearFormat(true, '-')) === null) fail(`${label}.${field} is not a valid date.`);
  }
  for (const field of ['criticalMonthFrom', 'criticalMonthTo']) {
    requireChoice(form[field], ['', ...Array.from({ length: 31 }, (_, index) => String(index + 1)), 'End of month'], `${label}.${field}`);
  }
  for (const field of ['criticalWeekFrom', 'criticalWeekTo', 'maintenanceWeekFrom', 'maintenanceWeekTo']) {
    requireChoice(form[field], ['', ...weekdays], `${label}.${field}`);
  }
  for (const field of ['criticalDayFrom', 'criticalDayTo', 'maintenanceDayFrom', 'maintenanceDayTo']) {
    if (form[field] && !/^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?$/.test(form[field])) fail(`${label}.${field} is not a valid time.`);
  }
};

const validateDefaults = (defaults, template) => {
  requireKeys(defaults, Object.keys(template), 'criticality defaults');
  for (const level of Object.keys(template)) {
    const current = defaults[level];
    requireKeys(current, Object.keys(template[level]), `criticality defaults ${level}`);
    for (const [key, value] of Object.entries(template[level])) {
      if (typeof current[key] !== typeof value) fail(`criticality defaults ${level}.${key} has an invalid type.`);
    }
    for (const field of ['mtpdSymbol', 'rtoSymbol', 'rpoSymbol', 'slaSymbol']) {
      requireChoice(current[field], symbols, `criticality defaults ${level}.${field}`);
    }
    for (const field of ['mtpd', 'rto', 'rpo']) validateNumber(current[field], `criticality defaults ${level}.${field}`);
    requireChoice(current.slaPeriod, periods, `criticality defaults ${level}.slaPeriod`);
    if (!current.slaPlannedAssessed && current.slaIncludesPlanned) fail(`criticality defaults ${level} has an inconsistent planned-downtime answer.`);
  }
};

export const createBiaSnapshot = (entries, criticalityDefaults, draft) => ({
  format,
  version,
  entries,
  criticalityDefaults,
  draft,
});

export const parseBiaSnapshot = (text, formTemplate, defaultsTemplate, targetFields) => {
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    if (error instanceof SyntaxError) fail('the file is not valid JSON.');
    throw error;
  }
  requireObject(data, 'file');
  if (data.format !== format || data.version !== version) fail('the file format or version is not supported.');
  requireKeys(data, ['format', 'version', 'entries', 'criticalityDefaults', 'draft'], 'file');
  if (!Array.isArray(data.entries)) fail('entries must be an array.');
  const ids = new Set();
  data.entries.forEach((entry, index) => {
    validateForm(entry, formTemplate, targetFields, `entry ${index + 1}`, true);
    if (ids.has(entry.entryId)) fail('entry IDs must be unique.');
    ids.add(entry.entryId);
  });
  validateDefaults(data.criticalityDefaults, defaultsTemplate);

  if (data.draft !== null) {
    const draft = data.draft;
    requireKeys(draft, ['form', 'editIndex', 'viewMode', 'yearDrafts'], 'draft');
    const editing = draft.editIndex !== null;
    if (editing && (!Number.isInteger(draft.editIndex) || draft.editIndex < 0 || draft.editIndex >= data.entries.length)) fail('draft edit index is invalid.');
    validateForm(draft.form, formTemplate, targetFields, 'draft form', editing, true);
    if (editing && draft.form.entryId !== data.entries[draft.editIndex].entryId) fail('draft does not match the entry being edited.');
    requireChoice(draft.viewMode, ['basic', 'extended'], 'draft view mode');
    requireObject(draft.yearDrafts, 'draft year inputs');
    for (const [name, yearDraft] of Object.entries(draft.yearDrafts)) {
      if (!yearFields.includes(name)) fail('draft has an unrecognised year input.');
      requireKeys(yearDraft, ['input', 'monthFirst', 'separator'], `draft ${name}`);
      if (typeof yearDraft.input !== 'string' || !yearDraft.input || typeof yearDraft.monthFirst !== 'boolean' || typeof yearDraft.separator !== 'string' || !yearDraft.separator) {
        fail(`draft ${name} has an invalid format.`);
      }
      if (parseCriticalYear(yearDraft.input, createYearFormat(yearDraft.monthFirst, yearDraft.separator)) !== null) fail(`draft ${name} is not an unfinished date.`);
    }
    if (Object.keys(draft.yearDrafts).length && draft.viewMode !== 'extended') fail('draft year inputs require extended view.');
  }

  const entries = data.entries.map((entry, index) => ({ ...entry, entryId: index }));
  const draft = data.draft && {
    ...data.draft,
    form: data.draft.editIndex === null ? data.draft.form : { ...data.draft.form, entryId: data.draft.editIndex },
  };
  return { entries, criticalityDefaults: data.criticalityDefaults, draft };
};
