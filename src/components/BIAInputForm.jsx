import React, { useState } from "react";
import { criticalPeriods, maintenancePeriods, createYearFormat, formatCriticalYear, getCriticalYearFormat, parseCriticalYear } from "./criticalPeriods";
import { formatSlaDowntime, isValidAvailabilityTarget, slaDowntimeAssumptions } from "./slaDowntime";
import { assessMaintenanceOverlap, maintenanceOverlapAssumptions } from "./maintenanceOverlap";
import { emptyImpactAssessment, getImpactMismatch, getOverallImpactMismatch, impactCategories, isIncompleteImpact, meetsTarget, targetNames, targetSymbols } from "./assessment";
import { getMeasurementTimeZoneInfo, measurementTimeZoneAssumptions, supportedTimeZoneCodes } from "./measurementTimeZone";
import "./BIA.css";

const weekdays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const nextImpactId = assessments => {
  const ids = new Set(assessments.map(assessment => assessment.id));
  let id = 1;
  while (ids.has(String(id))) id++;
  return String(id);
};

const TargetControls = ({ field, form, handleChange }) => (
  <>
    <select name={targetSymbols[field]} value={form[targetSymbols[field]]} onChange={handleChange} aria-label={`${targetNames[field]} comparison`} title="Comparison against this target threshold; recovery actuals are assessed using this operator." className="bia-select-criticality">
      {["<", "≤", "=", ">", "≥"].map(symbol => <option key={symbol} value={symbol}>{symbol}</option>)}
    </select>{" "}
  </>
);

const TargetStatus = ({ field, form, handleChange }) => (
  <label>
    {" "}Status:{" "}
    <select name="targetStatus" data-target={field} value={form.targetStatus[field]} onChange={handleChange} disabled={!form[field] || (field === "sla" && !isValidAvailabilityTarget(form.sla))} aria-label={`${targetNames[field]} acceptance status`} title="Mark this individual target as accepted after review; changes return it to provisional." className="bia-select-criticality">
      <option value="Provisional">Provisional</option>
      <option value="Accepted">Accepted</option>
    </select>
  </label>
);

const CriticalYearInput = ({ name, label, value, handleChange, format, onValidityChange, initialDraft }) => {
  const [draft, setDraft] = useState(() => initialDraft ? { ...initialDraft, value } : null);
  const activeDraft = draft && draft.value === value ? draft : null;
  const activeFormat = activeDraft ? createYearFormat(activeDraft.monthFirst, activeDraft.separator) : format;
  const input = activeDraft ? activeDraft.input : formatCriticalYear(value, format);

  const handleYearChange = (event) => {
    const next = event.target.value;
    const parsed = parseCriticalYear(next, activeFormat);
    setDraft(parsed === null ? { input: next, value, monthFirst: activeFormat.monthFirst, separator: activeFormat.separator } : null);
    onValidityChange(name, parsed !== null);
    if (parsed !== null) handleChange({ target: { name, value: parsed } });
  };

  return (
    <input
      type="text"
      name={name}
      value={input}
      onChange={handleYearChange}
      aria-label={label}
      className="bia-input-criticality"
      placeholder={activeFormat.placeholder}
      pattern={activeFormat.pattern}
      data-month-first={activeFormat.monthFirst}
      data-separator={activeFormat.separator}
      title={`Enter a valid day and month as ${activeFormat.placeholder}`}
    />
  );
};

const CriticalPeriodInput = ({ period, direction, form, handleChange, maintenance = false, onYearValidityChange, initialYearDrafts }) => {
  const name = period[direction];
  const label = maintenance
    ? `Acceptable maintenance window ${period.label.toLowerCase()} ${direction}`
    : `Most critical time of ${period.key} ${direction}`;
  const common = {
    name,
    value: form[name] ?? "",
    onChange: handleChange,
    "aria-label": label,
  };

  if (period.key === "year") {
    return <CriticalYearInput name={name} label={label} value={form[name] ?? ""} handleChange={handleChange} format={getCriticalYearFormat()} onValidityChange={onYearValidityChange} initialDraft={initialYearDrafts?.[name]} />;
  }
  if (period.key === "day") {
    return <input {...common} type="time" className="bia-input-criticality" />;
  }

  const options = period.key === "month"
    ? [...Array.from({ length: 31 }, (_, index) => String(index + 1)), "End of month"]
    : weekdays;
  return (
    <select {...common} className="bia-select-criticality">
      <option value="">Select</option>
      {options.map(option => <option key={option} value={option}>{option}</option>)}
    </select>
  );
};

const InputForm = ({ 
  formRef,
  form, 
  handleChange, 
  applyCriticalityDefaults,
  handleSubmit, 
  handleCancel,
  editIndex, 
  fieldsOpen, 
  setFieldsOpen,
  initialYearDrafts,
  clearInitialYearDraft,
  viewMode,
  setViewMode
}) => {
  const [invalidYearFields, setInvalidYearFields] = useState(() => Object.fromEntries(Object.keys(initialYearDrafts).map(name => [name, true])));
  const onYearValidityChange = (name, valid) => {
    setInvalidYearFields(previous => ({ ...previous, [name]: !valid }));
    clearInitialYearDraft(name);
  };
  const overlap = React.useMemo(() => assessMaintenanceOverlap(form), [form]);
  const overlapMessage = Object.values(invalidYearFields).some(Boolean)
    ? "Not assessed: enter valid critical year dates."
    : overlap.message;
  const timeZoneInfo = getMeasurementTimeZoneInfo(form.slaTimezone);
  const updateAssessments = assessments => handleChange({ target: { name: "impactAssessments", value: assessments } });
  const updateAssessment = (index, field, value) => updateAssessments(form.impactAssessments.map((assessment, i) => (
    i === index ? { ...assessment, [field]: value } : assessment
  )));

  // Highlight selects in Impact Assessment when value > 1
  const getImpactHighlightClass = (val) => {
    const n = parseInt(val, 10);
    if (!Number.isFinite(n) || n <= 1) return "";
    return `bia-impact-select-highlight bia-impact-select-level-${n}`;
  };

  // Highlight criticality select for all levels (1-5)
  const getCriticalityHighlightClass = (val) => {
    const n = parseInt(val, 10);
    if (!Number.isFinite(n) || n < 1 || n > 5) return "";
    return `bia-criticality-colour-${n}`;
  };

  const handleViewModeChange = (event) => {
    if (event.target.value === "basic") {
      for (const name of ["criticalYearFrom", "criticalYearTo"]) {
        const input = event.target.form.elements.namedItem(name);
        if (input && !input.reportValidity()) return;
      }
    }
    setViewMode(event.target.value);
  };

  return (
    <form ref={formRef} onSubmit={handleSubmit}>
      <details open={fieldsOpen} onToggle={e => setFieldsOpen(e.target.open)}>
        <summary className="bia-form-summary">✏️ BIA Form Fields</summary>
        
        {/* View Mode Selection */}
        <div className="bia-view-mode-container">
          <label>
            View Mode:
          </label>
          <div className="bia-view-mode-options">
            <label className="bia-view-mode-label">
              <input
                type="radio"
                value="basic"
                checked={viewMode === 'basic'}
                onChange={handleViewModeChange}
              />
              Basic (Essential fields only)
            </label>
            <label className="bia-view-mode-label">
              <input
                type="radio"
                value="extended"
                checked={viewMode === 'extended'}
                onChange={handleViewModeChange}
              />
              Extended (All fields)
            </label>
          </div>
        </div>
        
        <table className="bia-form-table">
          <tbody>
            {/* Business Process Details */}
            <tr>
              <td colSpan={2}>
                <fieldset className="bia-fieldset bia-fieldset-business">
                  <legend className="bia-legend bia-legend-business">Business Process Details</legend>
                  <table className="bia-field-table">
                    <tbody>
                      <tr title="A unique identifier for this business process (e.g. FIN-001, HR-002)">
                        <td className="bia-field-cell-label"><label className="bia-form-label">Business Process ID:<span className="bia-required">*</span></label></td>
                        <td>
                          <input
                            type="text"
                            name="processId"
                            value={form.processId}
                            onChange={handleChange}
                            required
                            className="bia-input"
                          />
                        </td>
                      </tr>
                      <tr title="The name of the business process (e.g. Payroll Processing)"> 
                        <td className="bia-field-cell-label"><label className="bia-form-label">Business Process Name:<span className="bia-required">*</span></label></td>                            
                        <td>
                          <input
                            type="text"
                            name="processName"
                            value={form.processName}
                            onChange={handleChange}
                            required  
                            className="bia-input"                  
                          />
                        </td>
                      </tr>
                      {viewMode === 'extended' && (
                        <>
                          <tr title="The business unit or department responsible for this process">
                            <td className="bia-field-cell-label"><label className="bia-form-label">Business Unit:</label></td>
                            <td>
                              <input
                                type="text"
                                name="businessUnit"
                                value={form.businessUnit}
                                onChange={handleChange}
                                className="bia-input"
                              />
                            </td>
                          </tr>
                          <tr title="The person accountable for this process">
                            <td className="bia-field-cell-label"><label className="bia-form-label">Process Owner:</label></td>
                            <td>
                              <input
                                type="text"
                                name="owner"
                                value={form.owner}
                                onChange={handleChange}
                                className="bia-input"
                              />
                            </td>
                          </tr>
                          <tr title="Briefly describe the purpose and scope of this process">
                            <td className="bia-field-cell-label"><label className="bia-form-label">Description:</label></td>
                            <td>
                              <textarea
                                name="description"
                                value={form.description}
                                onChange={handleChange}
                                className="bia-textarea"
                              />
                            </td>
                          </tr>
                          <tr title="List scenarios or events that are considered in-scope for this BIA (e.g. system outage, data loss)">
                            <td className="bia-field-cell-label"><label className="bia-form-label">In Scope Scenarios:</label></td>
                            <td>
                              <textarea
                                name="inScopeScenarios"
                                value={form.inScopeScenarios}
                                onChange={handleChange}  
                                className="bia-textarea"                              
                              />
                            </td>
                          </tr>
                          <tr title="List scenarios or events that are not considered in-scope for this BIA">
                            <td className="bia-field-cell-label"><label className="bia-form-label">Out of Scope Scenarios:</label></td>
                            <td>
                              <textarea
                                name="outOfScopeScenarios"
                                value={form.outOfScopeScenarios}
                                onChange={handleChange}
                                className="bia-textarea"
                              />
                            </td>
                          </tr>
                          <tr title="Name of the person completing this form">
                            <td className="bia-field-cell-label"><label className="bia-form-label">Created By:</label></td>
                            <td>
                              <input
                                type="text"
                                name="createdBy"
                                value={form.createdBy}
                                onChange={handleChange}  
                                className="bia-input"                              
                              />
                            </td>
                          </tr>
                          <tr title="Date this entry was created">
                            <td className="bia-field-cell-label"><label className="bia-form-label">Date Created:</label></td>
                            <td>
                              <input
                                type="date"
                                name="dateCreated"
                                value={form.dateCreated}
                                onChange={handleChange}   
                                className="bia-input-date"                        
                              />
                            </td>
                          </tr>
                        </>
                      )}                      
                    </tbody>
                  </table>
                </fieldset>
              </td>
            </tr>

            {/* Impact Assessment */}
            <tr>
              <td colSpan={2}>
                <fieldset className="bia-fieldset bia-fieldset-impact">
                  <legend className="bia-legend bia-legend-impact">Impact Assessment</legend>
                  <p><small>Scores start as not assessed. Criticality is the highest assessed score, including the overall score. Assess severity, not likelihood; describe the disruption duration and use your organisation&apos;s impact thresholds.</small></p>
                  <table className="bia-field-table">
                    <tbody>
                      <tr className="bia-impact-row-other" title="The overall impact for this process">
                        <td className="bia-field-cell-label-wide"><label className="bia-form-label">Overall Impact of Disruption:</label></td>
                        <td>
                          <div className="bia-flex-container">
                          <select
                            name="impactScore"
                            value={form.impactScore}
                            onChange={handleChange}
                            className={`bia-select ${getImpactHighlightClass(form.impactScore)}`}
                            aria-describedby={getOverallImpactMismatch(form) ? "overall-impact-mismatch" : undefined}
                          >
                            <option value="">Not assessed</option>
                            <option value="1">1 (Negligible Impact)</option>
                            <option value="2">2 (Low Impact)</option>
                            <option value="3">3 (Moderate Impact)</option>
                            <option value="4">4 (High Impact)</option>
                            <option value="5">5 (Critical Impact)</option>
                          </select>
                          <textarea
                            name="impact"
                            value={form.impact}
                            onChange={handleChange}
                            className="bia-textarea"
                          />
                          </div>
                          <div id="overall-impact-mismatch" aria-live="polite" className={getOverallImpactMismatch(form) ? "bia-objective-warning" : undefined}>{getOverallImpactMismatch(form)}</div>
                        </td>
                      </tr>
                      <tr>
                        <td colSpan="2" style={{ padding: 0 }}>
                          <div className="bia-or-line-container">
                            <hr className="bia-or-line-left" />
                            <span className="bia-or-text">And/or</span>
                            <hr className="bia-or-line-right" />
                          </div>
                        </td>
                      </tr>
                      <tr className="bia-impact-row-other" title="The financial impact of disruption to this process, which may also be a factor of the duration of the disruption">
                        <td className="bia-field-cell-label-wide"><label className="bia-form-label">Financial Impact:</label></td>
                        <td>
                          <div className="bia-flex-container">
                            <select
                              name="financialImpactScore"
                              value={form.financialImpactScore}
                              onChange={handleChange}
                              className={`bia-select ${getImpactHighlightClass(form.financialImpactScore)}`}
                            >
                              <option value="">Not assessed</option>
                              <option value="1">1 (Negligible Impact)</option>
                              <option value="2">2 (Low Impact)</option>
                              <option value="3">3 (Moderate Impact)</option>
                              <option value="4">4 (High Impact)</option>
                              <option value="5">5 (Critical Impact)</option>
                            </select>
                            <select
                              name="financialImpactCurrency"
                              value={form.financialImpactCurrency}
                              onChange={handleChange}
                              className="bia-select"
                            >
                              <option value="dollar">$ (dollar)</option>
                              <option value="euro">€ (euro)</option>
                              <option value="pound">£ (pound)</option>
                              <option value="yen">¥ (yen)</option>
                              <option value="rupee">₹ (rupee)</option>
                              <option value="peso">₱ (peso)</option>
                              <option value="won">₩ (won)</option>
                              <option value="lira">₺ (lira)</option>
                              <option value="franc">₣ (franc)</option>
                              <option value="shekel">₪ (shekel)</option>
                              <option value="other">¤ (other)</option>
                            </select>
                            <input
                              type="number"
                              name="financialImpact"
                              value={form.financialImpact}
                              onChange={handleChange}
                              min="0"
                              step="any"
                              placeholder="Currency Amount"
                              className="bia-input"
                            />
                          </div>
                          <div className="bia-flex-container">
                            <input name="financialImpactCurrencyCode" value={form.financialImpactCurrencyCode} onChange={event => handleChange({ target: { name: "financialImpactCurrencyCode", value: event.target.value.toUpperCase() } })} aria-label="Financial impact currency code" placeholder="ISO code (e.g. AUD)" pattern="[A-Z]{3}" maxLength={3} className="bia-input" title="Three-letter currency code, for example AUD or USD" />
                            <select name="financialImpactBasis" value={form.financialImpactBasis} onChange={handleChange} aria-label="Financial impact loss basis" className="bia-select" title="Whether the amount is cumulative or a rate">
                              <option value="">Loss basis not specified</option>
                              {["Cumulative", "Per hour", "Per day", "Other"].map(basis => <option key={basis}>{basis}</option>)}
                            </select>
                          </div>
                          <small>When provided, the currency code takes precedence over the symbol in reports and exports.</small>
                        </td>
                      </tr>
                      <tr className="bia-impact-row-other" title="The operational impact of disruption to this process, which may also be a factor of the duration of the disruption">
                        <td className="bia-field-cell-label-wide"><label className="bia-form-label">Operational Impact:</label></td>
                        <td>
                          <div className="bia-impact-container">
                          <select
                            name="operationalImpactScore"
                            value={form.operationalImpactScore}
                            onChange={handleChange}
                            className={`bia-select bia-select-impact ${getImpactHighlightClass(form.operationalImpactScore)}`}
                          >
                            <option value="">Not assessed</option>
                            <option value="1">1 (Negligible Impact)</option>
                            <option value="2">2 (Low Impact)</option>
                            <option value="3">3 (Moderate Impact)</option>
                            <option value="4">4 (High Impact)</option>
                            <option value="5">5 (Critical Impact)</option>
                          </select>
                          <textarea
                            name="operationalImpact"
                            value={form.operationalImpact}
                            onChange={handleChange}
                            className="bia-textarea bia-textarea-impact"
                          />
                          </div>
                        </td>
                      </tr>
                      <tr className="bia-impact-row-other" title="The impact on employee health and safety due to disruption of this process">
                        <td className="bia-field-cell-label-wide"><label className="bia-form-label">Occupational Health & Safety Impact:</label></td>
                        <td>
                          <div className="bia-impact-container">
                            <select
                              name="ohsImpactScore"
                              value={form.ohsImpactScore}
                              onChange={handleChange}
                              className={`bia-select bia-select-impact ${getImpactHighlightClass(form.ohsImpactScore)}`}
                            >
                              <option value="">Not assessed</option>
                              <option value="1">1 (Negligible Impact)</option>
                              <option value="2">2 (Low Impact)</option>
                              <option value="3">3 (Moderate Impact)</option>
                              <option value="4">4 (High Impact)</option>
                              <option value="5">5 (Critical Impact)</option>
                            </select>
                            <textarea
                              name="ohsImpact"
                              value={form.ohsImpact}
                              onChange={handleChange}
                              className="bia-textarea bia-textarea-impact"
                            />
                          </div>
                        </td>
                      </tr>
                      <tr className="bia-impact-row-other" title="The impact on the environment due to disruption of this process">
                        <td className="bia-field-cell-label-wide"><label className="bia-form-label">Environmental Impact:</label></td>
                        <td>
                          <div className="bia-impact-container">
                            <select
                              name="environmentalImpactScore"
                              value={form.environmentalImpactScore}
                              onChange={handleChange}
                              className={`bia-select bia-select-impact ${getImpactHighlightClass(form.environmentalImpactScore)}`}
                            >
                              <option value="">Not assessed</option>
                              <option value="1">1 (Negligible Impact)</option>
                              <option value="2">2 (Low Impact)</option>
                              <option value="3">3 (Moderate Impact)</option>
                              <option value="4">4 (High Impact)</option>
                              <option value="5">5 (Critical Impact)</option>
                            </select>
                            <textarea
                              name="environmentalImpact"
                              value={form.environmentalImpact}
                              onChange={handleChange}
                              className="bia-textarea bia-textarea-impact"
                            />
                          </div>
                        </td>
                      </tr>
                      <tr className="bia-impact-row-other" title="The impact on staff due to disruption of this process">
                        <td className="bia-field-cell-label-wide"><label className="bia-form-label">Number of Staff Impacted:</label></td>
                        <td>
                          <div className="bia-impact-container">
                            <select
                              name="staffImpactScore"
                              value={form.staffImpactScore}
                              onChange={handleChange}
                              className={`bia-select bia-select-impact ${getImpactHighlightClass(form.staffImpactScore)}`}
                            >
                              <option value="">Not assessed</option>
                              <option value="1">1 (Negligible Impact)</option>
                              <option value="2">2 (Low Impact)</option>
                              <option value="3">3 (Moderate Impact)</option>
                              <option value="4">4 (High Impact)</option>
                              <option value="5">5 (Critical Impact)</option>
                            </select>
                            <input
                              type="number"
                              name="numberOfStaffImpacted"
                              value={form.numberOfStaffImpacted}
                              onChange={handleChange}
                              min="0"
                              placeholder="Number"
                              className="bia-input bia-input-impact"
                          />
                          </div>
                        </td>
                      </tr>
                      <tr className="bia-impact-row-other" title="The impact on sites due to disruption of this process">
                        <td className="bia-field-cell-label-wide"><label className="bia-form-label">Number of Sites Impacted:</label></td>
                        <td>
                          <div className="bia-impact-container">
                            <select
                              name="sitesImpactScore"
                              value={form.sitesImpactScore}
                              onChange={handleChange}
                              className={`bia-select bia-select-impact ${getImpactHighlightClass(form.sitesImpactScore)}`}
                            >
                              <option value="">Not assessed</option>
                              <option value="1">1 (Negligible Impact)</option>
                              <option value="2">2 (Low Impact)</option>
                              <option value="3">3 (Moderate Impact)</option>
                              <option value="4">4 (High Impact)</option>
                              <option value="5">5 (Critical Impact)</option>
                            </select>
                            <input
                              type="number"
                              name="numberOfSitesImpacted"
                              value={form.numberOfSitesImpacted}
                              onChange={handleChange}
                              min="0"
                              placeholder="Number"
                              className="bia-input bia-input-impact"
                          />
                          </div>
                        </td>
                      </tr>
                      <tr className="bia-impact-row-other" title="The impact on customers and their loyalty to the brand due to disruption of this process">
                        <td className="bia-field-cell-label-wide"><label className="bia-form-label">Reputational Impact:</label></td>
                        <td>
                          <div className="bia-impact-container">
                            <select
                              name="reputationalImpactScore"
                              value={form.reputationalImpactScore}
                              onChange={handleChange}
                              className={`bia-select bia-select-impact ${getImpactHighlightClass(form.reputationalImpactScore)}`}
                            >
                              <option value="">Not assessed</option>
                              <option value="1">1 (Negligible Impact)</option>
                              <option value="2">2 (Low Impact)</option>
                              <option value="3">3 (Moderate Impact)</option>
                              <option value="4">4 (High Impact)</option>
                              <option value="5">5 (Critical Impact)</option>
                            </select>
                          <textarea
                            name="reputationalImpact"
                            value={form.reputationalImpact}
                            onChange={handleChange}
                            className="bia-textarea bia-textarea-impact"
                          />
                          </div>
                        </td>
                      </tr>
                      <tr className="bia-impact-row-other" title="The impact on statutory and regulatory compliance due to disruption of this process">
                        <td className="bia-field-cell-label-wide"><label className="bia-form-label">Statutory / Regulatory Impact:</label></td>
                        <td>
                          <div className="bia-impact-container">
                            <select
                              name="statutoryImpactScore"
                              value={form.statutoryImpactScore}
                              onChange={handleChange}
                              className={`bia-select bia-select-impact ${getImpactHighlightClass(form.statutoryImpactScore)}`}
                            >
                              <option value="">Not assessed</option>
                              <option value="1">1 (Negligible Impact)</option>
                              <option value="2">2 (Low Impact)</option>
                              <option value="3">3 (Moderate Impact)</option>
                              <option value="4">4 (High Impact)</option>
                              <option value="5">5 (Critical Impact)</option>
                            </select>
                            <textarea
                              name="statutoryImpact"
                              value={form.statutoryImpact}
                              onChange={handleChange}
                              className="bia-textarea bia-textarea-impact"
                            />
                          </div>
                        </td>
                      </tr>
                      <tr className="bia-impact-row-other" title="The impact on information security due to disruption of this process">
                        <td className="bia-field-cell-label-wide"><label className="bia-form-label">Information Security Impact:</label></td>
                        <td>
                          <div className="bia-impact-container">
                            <select
                              name="infosecImpactScore"
                              value={form.infosecImpactScore}
                              onChange={handleChange}
                              className={`bia-select bia-select-impact ${getImpactHighlightClass(form.infosecImpactScore)}`}
                            >
                              <option value="">Not assessed</option>
                              <option value="1">1 (Negligible Impact)</option>
                              <option value="2">2 (Low Impact)</option>
                              <option value="3">3 (Moderate Impact)</option>
                              <option value="4">4 (High Impact)</option>
                              <option value="5">5 (Critical Impact)</option>
                            </select>
                            <textarea
                              name="infosecImpact"
                              value={form.infosecImpact}
                              onChange={handleChange}
                              className="bia-textarea bia-textarea-impact"
                            />
                          </div>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  {viewMode === 'extended' && (
                        <div>
                            <h4>Impact assessments by duration and scenario</h4>
                            <p><small>Add one record per category, scenario and disruption duration assessed. Assess the impact if the process remains disrupted for that many hours, not the predicted incident duration or time spent recovering. These scores also determine initial criticality. Higher child scores flag a mismatch without changing the parent category; lower child scores are allowed. Use ISO currency codes, such as AUD or USD.</small></p>
                            {form.impactAssessments.map((assessment, index) => (
                              <fieldset key={assessment.id} className="bia-fieldset">
                                <legend>Impact assessment {index + 1}</legend>
                                <div className="bia-impact-assessment-fields">
                                <label title="The parent impact category assessed for this scenario and duration">Category{" "}
                                  <select aria-label={`Impact category ${index + 1}`} value={assessment.category} onChange={event => updateAssessment(index, "category", event.target.value)} className="bia-select">
                                    <option value="">Not specified</option>
                                    {impactCategories.map(category => <option key={category}>{category}</option>)}
                                  </select>
                                </label>
                                <label title="Scenario">Scenario
                                  <input aria-label={`Scenario ${index + 1}`} value={assessment.scenario} onChange={event => updateAssessment(index, "scenario", event.target.value)} className="bia-input" />
                                </label>
                                <label title="Describe the impact for the selected category, scenario and duration">Impact notes{" "}
                                  <textarea aria-label={`Impact notes ${index + 1}`} value={assessment.notes} onChange={event => updateAssessment(index, "notes", event.target.value)} className="bia-textarea" />
                                </label>
                                <label title="Impact severity for this scenario and duration, from negligible to critical">Severity{" "}
                                  <select aria-label={`Impact severity ${index + 1}`} value={assessment.score} onChange={event => updateAssessment(index, "score", event.target.value)} className={`bia-select ${getImpactHighlightClass(assessment.score)}`} aria-describedby={getImpactMismatch(form, assessment) ? `impact-mismatch-${assessment.id}` : undefined}>
                                    <option value="">Not assessed</option>
                                    {["Negligible", "Low", "Moderate", "High", "Critical"].map((label, score) => <option key={label} value={score + 1}>{score + 1} ({label} Impact)</option>)}
                                  </select>
                                </label>{" "}
                                <label title="Assess the impact if this process remains disrupted for this many hours. This is not the predicted incident duration or time spent recovering.">Disruption duration assessed (hours)
                                  <input aria-label={`Disruption duration assessed (hours) ${index + 1}`} type="number" value={assessment.durationHours} onChange={event => updateAssessment(index, "durationHours", event.target.value)} min="0" step="any" className="bia-input" />
                                </label>
                                <label title="Whether the financial loss is cumulative or a rate over time">Loss basis{" "}
                                  <select aria-label={`Loss basis ${index + 1}`} value={assessment.lossBasis} onChange={event => updateAssessment(index, "lossBasis", event.target.value)} className="bia-select">
                                    <option value="">Not specified</option>
                                    {["Cumulative", "Per hour", "Per day", "Other"].map(basis => <option key={basis}>{basis}</option>)}
                                  </select>
                                </label>
                                <div className="bia-impact-assessment-financial">
                                  <label title="The financial loss for this scenario and duration">Financial loss
                                    <input aria-label={`Financial loss ${index + 1}`} type="number" value={assessment.financialLoss} onChange={event => updateAssessment(index, "financialLoss", event.target.value)} min="0" step="any" className="bia-input" />
                                  </label>
                                  <label title="Three-letter currency code, for example AUD or USD">Currency code
                                    <input aria-label={`Currency code ${index + 1}`} value={assessment.currency} onChange={event => updateAssessment(index, "currency", event.target.value.toUpperCase())} pattern="[A-Z]{3}" maxLength={3} className="bia-input" />
                                  </label>
                                </div>
                                </div>
                                <div id={`impact-mismatch-${assessment.id}`} aria-live="polite" className={getImpactMismatch(form, assessment) ? "bia-objective-warning" : undefined}>{getImpactMismatch(form, assessment)}</div>
                                {isIncompleteImpact(assessment) && <p><small>Incomplete: specify scenario, disruption duration assessed, category and severity; financial losses also need a currency code and loss basis.</small></p>}
                                <button type="button" className="bia-btn bia-btn-outline bia-remove-impact-assessment" onClick={() => updateAssessments(form.impactAssessments.filter((_, i) => i !== index))}>Remove impact assessment {index + 1}</button>
                              </fieldset>
                            ))}
                            <button type="button" className="bia-btn bia-btn-outline" onClick={() => updateAssessments([...form.impactAssessments, { ...emptyImpactAssessment, id: nextImpactId(form.impactAssessments) }])}>Add impact assessment</button>
                        </div>
                      )}
                </fieldset>
              </td>
            </tr>

            {/* Process Criticality */}
            <tr>
              <td colSpan={2}>
                <fieldset className="bia-fieldset bia-fieldset-criticality">
                  <legend className="bia-legend bia-legend-criticality">Process Criticality</legend>
                  <table className="bia-field-table">
                    <tbody>
                      <tr className="bia-criticality-row" title="The importance of this process to the organisation">
                        <td className="bia-field-cell-label-wide"><label className="bia-form-label">Criticality Rating:</label></td>
                        <td>
                          <select
                            name="criticality"
                            value={form.criticality}
                            onChange={handleChange}
                            className={`bia-select-criticality ${getCriticalityHighlightClass(form.criticality)}`}
                          >
                            <option value="">Not assessed</option>
                            <option value="1">1 (Negligible)</option>
                            <option value="2">2 (Bronze)</option>
                            <option value="3">3 (Silver)</option>
                            <option value="4">4 (Gold)</option>
                            <option value="5">5 (Platinum)</option>
                          </select>
                          <div><small>Defaults are provisional. Changing a score updates untouched defaults; manually edited values are retained.</small></div>
                          <button type="button" className="bia-btn bia-btn-outline-secondary bia-apply-defaults" onClick={applyCriticalityDefaults} disabled={!form.criticality}>Reset targets to criticality defaults</button>
                        </td>
                      </tr>
                      {viewMode === 'extended' && (
                        <>
                          {criticalPeriods.map(period => (
                            <tr className="bia-criticality-row" key={period.key}>
                              <td className="bia-field-cell-label-wide">
                                <span className="bia-form-label">Most critical time of {period.key}:</span>
                              </td>
                              <td>
                                <div className="bia-critical-period-range">
                                  <label>
                                    From
                                    <CriticalPeriodInput period={period} direction="from" form={form} handleChange={handleChange} onYearValidityChange={onYearValidityChange} initialYearDrafts={initialYearDrafts} />
                                  </label>
                                  <label>
                                    To
                                    <CriticalPeriodInput period={period} direction="to" form={form} handleChange={handleChange} onYearValidityChange={onYearValidityChange} initialYearDrafts={initialYearDrafts} />
                                  </label>
                                </div>
                              </td>
                            </tr>
                          ))}
                          <tr>
                            <td colSpan={2}>
                              <small>Periods recur and may cross into the next year, month, week or day. All specified ranges must apply together: for example, December and Monday means Mondays in December. Enter dates as {getCriticalYearFormat().placeholder} (29 February applies in leap years); day 31 applies only in months with 31 days. Times are local to the business process.</small>
                            </td>
                          </tr>
                        </>
                      )}
                      <tr className="bia-criticality-row" title="The maximum tolerable period of disruption for this process">
                        <td className="bia-field-cell-label-wide"><label className="bia-form-label">MTPD - Maximum Tolerable Period of Disruption (hours):</label></td>
                        <td>
                          <TargetControls field="mtpd" form={form} handleChange={handleChange} />
                          <input
                            type="number"
                            name="mtpd"
                            value={form.mtpd}
                            onChange={handleChange}
                            placeholder="Hours"
                            min="0"
                            step="0.01"
                            className="bia-input-criticality"
                          />
                          <TargetStatus field="mtpd" form={form} handleChange={handleChange} />
                        </td>
                      </tr>
                      <tr className="bia-criticality-row" title="The recovery time objective for this process">
                        <td className="bia-field-cell-label-wide"><label className="bia-form-label">RTO - Recovery Time Objective (hours):</label></td>
                        <td>
                          <TargetControls field="recoveryTimeObjective" form={form} handleChange={handleChange} />
                          <input
                            type="number"
                            name="recoveryTimeObjective"
                            value={form.recoveryTimeObjective}
                            onChange={handleChange}
                            placeholder="Hours"
                            min="0"
                            step="0.01"
                            className="bia-input-criticality"
                          />
                          <TargetStatus field="recoveryTimeObjective" form={form} handleChange={handleChange} />
                          {form.mtpd !== "" && form.recoveryTimeObjective !== "" && Number(form.recoveryTimeObjective) >= Number(form.mtpd) && <div className="bia-objective-warning">Review: the RTO threshold is at or above the MTPD threshold; consider the comparisons and business requirements.</div>}
                        </td>
                      </tr>
                      <tr className="bia-criticality-row" title="The actual recovery time achieved for this process">
                        <td className="bia-field-cell-label-wide"><label className="bia-form-label">RTA - Recovery Time Actual (hours):</label></td>
                        <td>
                          <input
                            type="number"
                            name="recoveryTimeActual"
                            value={form.recoveryTimeActual}
                            onChange={handleChange}
                            placeholder="Hours"
                            min="0"
                            step="0.01"
                            className={`bia-input-criticality ${
                              meetsTarget(form.recoveryTimeActual, form.recoveryTimeObjective, form.rtoSymbol) === false
                                ? 'bia-input-objective-exceeded' 
                                : ''
                            }`}
                          />
                          {meetsTarget(form.recoveryTimeActual, form.recoveryTimeObjective, form.rtoSymbol) === false && (
                            <div className="bia-objective-warning">
                              ⚠️ RTA does not meet RTO
                            </div>
                          )}
                        </td>
                      </tr>
                      <tr className="bia-criticality-row" title="The recovery point objective for this process">
                        <td className="bia-field-cell-label-wide"><label className="bia-form-label">RPO - Recovery Point Objective (hours):</label></td>
                        <td>
                          <TargetControls field="recoveryPointObjective" form={form} handleChange={handleChange} />
                          <input
                            type="number"
                            name="recoveryPointObjective"
                            value={form.recoveryPointObjective}
                            onChange={handleChange}
                            placeholder="Hours"
                            min="0"
                            step="0.01"
                            className="bia-input-criticality"
                          />
                          <TargetStatus field="recoveryPointObjective" form={form} handleChange={handleChange} />
                        </td>
                      </tr>
                      <tr className="bia-criticality-row" title="The actual recovery point achieved for this process">
                        <td className="bia-field-cell-label-wide"><label className="bia-form-label">RPA - Recovery Point Actual (hours):</label></td>
                        <td>
                          <input
                            type="number"
                            name="recoveryPointActual"
                            value={form.recoveryPointActual}
                            onChange={handleChange}
                            placeholder="Hours"
                            min="0"
                            step="0.01"
                            className={`bia-input-criticality ${
                              meetsTarget(form.recoveryPointActual, form.recoveryPointObjective, form.rpoSymbol) === false
                                ? 'bia-input-objective-exceeded' 
                                : ''
                            }`}
                          />
                          {meetsTarget(form.recoveryPointActual, form.recoveryPointObjective, form.rpoSymbol) === false && (
                            <div className="bia-objective-warning">
                              ⚠️ RPA does not meet RPO
                            </div>
                          )}
                        </td>
                      </tr>
                      <tr className="bia-criticality-row" title="Target for the chosen availability indicator; an SLA may include this target as a commitment">
                        <td className="bia-field-cell-label-wide"><label className="bia-form-label">Availability target (%):</label></td>
                        <td>
                          <TargetControls field="sla" form={form} handleChange={handleChange} />
                          <input
                            type="text"
                            name="sla"
                            value={form.sla}
                            onChange={handleChange}
                            placeholder="e.g. 99.9%"
                            aria-invalid={Boolean(form.sla.trim()) && !isValidAvailabilityTarget(form.sla)}
                            className="bia-input-criticality"          
                          />
                          <TargetStatus field="sla" form={form} handleChange={handleChange} />
                          {form.sla.trim() && !isValidAvailabilityTarget(form.sla) && <div className="bia-objective-warning">Enter a target between 0% and 100%, or clear it.</div>}
                        </td>
                      </tr>
                      <tr className="bia-criticality-row" title="The measurement period for the availability target">
                        <td className="bia-field-cell-label-wide"><label className="bia-form-label">Availability period:</label></td>
                        <td>
                          <select
                            name="slaPeriod"
                            value={form.slaPeriod || "Month"}
                            onChange={handleChange}
                            className="bia-select-criticality"
                          >
                            <option value="Day">Day</option>
                            <option value="Week">Week</option>
                            <option value="Month">Month</option>
                            <option value="Quarter">Quarter</option>
                            <option value="Year">Year</option>
                          </select>
                        </td>
                      </tr>
                      <tr className="bia-criticality-row" title="Choose whether availability is measured by usable time or the proportion of eligible requests that succeed.">
                        <td className="bia-field-cell-label-wide"><label htmlFor="slaMeasurement" className="bia-form-label">Availability measurement:</label></td>
                        <td><select id="slaMeasurement" name="slaMeasurement" value={form.slaMeasurement} onChange={handleChange} className="bia-select-criticality">
                          <option value="Time-based">Time-based</option>
                          <option value="Request-based">Request-based</option>
                        </select></td>
                      </tr>
                      <tr className="bia-criticality-row" title="Choose a fixed calendar period, a continuously moving rolling period, or another window described in the scope and exclusions.">
                        <td className="bia-field-cell-label-wide"><label htmlFor="slaWindow" className="bia-form-label">Measurement window:</label></td>
                        <td><select id="slaWindow" name="slaWindow" value={form.slaWindow} onChange={handleChange} className="bia-select-criticality">
                          <option value="">Not specified</option>
                          <option value="Calendar">Calendar</option>
                          <option value="Rolling">Rolling</option>
                          <option value="Other">Other</option>
                        </select></td>
                      </tr>
                      <tr className="bia-criticality-row" title="The time zone used for measurement and reporting boundaries; IANA zones, UTC offsets and supported fixed codes are accepted.">
                        <td className="bia-field-cell-label-wide"><label htmlFor="slaTimezone" className="bia-form-label">Measurement time zone:</label></td>
                        <td>
                          <input id="slaTimezone" name="slaTimezone" value={form.slaTimezone} onChange={handleChange} placeholder="e.g. Australia/Sydney, UTC+10:00, AEST" size="12" className="bia-input" aria-invalid={!timeZoneInfo.valid} aria-describedby="slaTimezoneInfo slaTimezoneAssumptions" />
                          <div id="slaTimezoneInfo" aria-live="polite" className={!timeZoneInfo.valid ? "bia-objective-warning" : undefined}><small>{timeZoneInfo.description}</small></div>
                          <div id="slaTimezoneAssumptions"><small>{measurementTimeZoneAssumptions} Supported codes: {supportedTimeZoneCodes}.</small></div>
                        </td>
                      </tr>
                      <tr className="bia-criticality-row" title="Describe what is measured, where it is observed and the source of the availability data.">
                        <td className="bia-field-cell-label-wide"><label htmlFor="slaSource" className="bia-form-label">Indicator and data source:</label></td>
                        <td><input id="slaSource" name="slaSource" value={form.slaSource} onChange={handleChange} placeholder="Measurement point and source" className="bia-input" /></td>
                      </tr>
                      <tr className="bia-criticality-row" title="Specify the eligible time or requests, any exclusions, other window details and the reset cadence.">
                        <td className="bia-field-cell-label-wide"><label htmlFor="slaExclusions" className="bia-form-label">Measurement scope and exclusions:</label></td>
                        <td><textarea id="slaExclusions" name="slaExclusions" value={form.slaExclusions} onChange={handleChange} placeholder="Eligible time or requests, exclusions and reset cadence" className="bia-textarea" /></td>
                      </tr>
                      <tr className="bia-criticality-row" title={slaDowntimeAssumptions}>
                        <td className="bia-field-cell-label-wide"><span className="bia-form-label">Estimated downtime at target:</span></td>
                        <td>
                          <output aria-label="Estimated downtime at target" aria-live="polite">{formatSlaDowntime(form.sla, form.slaPeriod || "Month", form.slaMeasurement)}</output>
                          <div><small>{slaDowntimeAssumptions} This is the boundary at the stated percentage, not necessarily an allowance for the selected comparison.</small></div>
                        </td>
                      </tr>
                      <tr className="bia-criticality-row" title="Whether planned downtime counts against the availability target; other exclusions may also apply">
                        <td className="bia-field-cell-label-wide"><label htmlFor="slaPlannedTreatment" className="bia-form-label">Availability includes planned downtime:</label></td>
                        <td>
                          <select id="slaPlannedTreatment" name="slaPlannedTreatment" value={form.slaPlannedAssessed ? (form.slaIncludesPlanned ? "Included" : "Excluded") : ""} onChange={handleChange} className="bia-select-criticality">
                            <option value="">Not assessed</option>
                            <option value="Included">Yes - included</option>
                            <option value="Excluded">No - excluded</option>
                          </select>
                        </td>
                      </tr>
                      {viewMode === 'extended' && form.slaIncludesPlanned && (
                        <>
                          {maintenancePeriods.map(period => (
                            <tr className="bia-criticality-row" key={period.key}>
                              <td className="bia-field-cell-label-wide">
                                <span className="bia-form-label">Acceptable maintenance window {period.label.toLowerCase()}:</span>
                              </td>
                              <td>
                                <div className="bia-critical-period-range">
                                  <label>
                                    From
                                    <CriticalPeriodInput period={period} direction="from" form={form} handleChange={handleChange} maintenance />
                                  </label>
                                  <label>
                                    To
                                    <CriticalPeriodInput period={period} direction="to" form={form} handleChange={handleChange} maintenance />
                                  </label>
                                </div>
                              </td>
                            </tr>
                          ))}
                          <tr><td colSpan={2}><small>Maintenance window times are local to the business process.</small></td></tr>
                        </>
                      )}
                      {form.slaIncludesPlanned && (
                        <tr className="bia-criticality-row">
                          <td className="bia-field-cell-label-wide"><span className="bia-form-label">Maintenance / critical period overlap:</span></td>
                          <td>
                            <output aria-label="Maintenance overlap assessment" aria-live="polite" className={overlapMessage === overlap.message && overlap.status === "overlap" ? "bia-objective-warning" : undefined}>{overlapMessage}</output>
                            <div><small>{maintenanceOverlapAssumptions}</small></div>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </fieldset>
              </td>
            </tr>

            {/* Recovery evidence and dependencies */}
            {viewMode === 'extended' && (
              <tr>
                <td colSpan={2}>
                  <fieldset className="bia-fieldset bia-fieldset-recovery">
                    <legend className="bia-legend bia-legend-recovery">Recovery Evidence and Assessment Governance</legend>
                    <p><small>Record the observation associated with each actual. Acceptance is specific to each target and must be reconfirmed when the target changes; assessment approval does not automatically accept targets.</small></p>
                    <table className="bia-field-table"><tbody>
                      {["rta", "rpa"].map(prefix => (
                        <React.Fragment key={prefix}>
                          <tr title={`Whether the ${prefix.toUpperCase()} observation came from a test or an incident`}>
                            <td className="bia-field-cell-label-wide"><label htmlFor={`${prefix}ObservationType`} className="bia-form-label">{prefix.toUpperCase()} observation type:</label></td>
                            <td><select id={`${prefix}ObservationType`} name={`${prefix}ObservationType`} value={form[`${prefix}ObservationType`]} onChange={handleChange} className="bia-select">
                              <option value="">Not specified</option><option>Test</option><option>Incident</option>
                            </select></td>
                          </tr>
                          {[
                            [`${prefix}ObservationDate`, `${prefix.toUpperCase()} observation date`, "date"],
                            [`${prefix}ObservationScenario`, `${prefix.toUpperCase()} scenario`, "text"],
                            [`${prefix}ObservationEvidence`, `${prefix.toUpperCase()} evidence or reference`, "text"],
                          ].map(([name, label, type]) => (
                            <tr key={name} title={label}>
                              <td className="bia-field-cell-label-wide"><label htmlFor={name} className="bia-form-label">{label}:</label></td>
                              <td><input id={name} name={name} type={type} value={form[name]} onChange={handleChange} className="bia-input" /></td>
                            </tr>
                          ))}
                        </React.Fragment>
                      ))}
                      {[
                        ["assessmentApprover", "Assessment approver", "text"],
                        ["approvalDate", "Assessment approval date", "date"],
                        ["reviewDate", "Next review date", "date"],
                        ["overrideRationale", "Criticality or target override rationale", "text"],
                        ["minimumService", "Minimum service level and capacity", "text"],
                        ["minimumStaffing", "Minimum staffing and skills", "text"],
                        ["workaround", "Workaround and maximum duration", "text"],
                        ["backlogRecovery", "Backlog and catch-up time", "text"],
                        ["recoverySequence", "Dependency recovery order", "text"],
                      ].map(([name, label, type]) => (
                        <tr key={name} title={label}>
                          <td className="bia-field-cell-label-wide"><label htmlFor={name} className="bia-form-label">{label}:</label></td>
                          <td><input id={name} name={name} type={type} value={form[name]} onChange={handleChange} className="bia-input" /></td>
                        </tr>
                      ))}
                    </tbody></table>
                  </fieldset>
                  <fieldset className="bia-fieldset bia-fieldset-dependencies">
                    <legend className="bia-legend bia-legend-dependencies">Dependencies and Obligations</legend>
                    <table className="bia-field-table">
                      <tbody>
                        <tr title="Legal, regulatory, and contractual obligations that this process must comply with">
                          <td className="bia-field-cell-label-wide"><label className="bia-form-label">Legal, Regulatory, and Contractual Obligations:</label></td>
                          <td>
                            <textarea
                              name="legalObligations"
                              value={form.legalObligations}
                              onChange={handleChange}
                              className="bia-textarea bia-textarea-dependencies"
                            />
                          </td>
                        </tr>
                        <tr title="The resources required to recover this process">
                          <td className="bia-field-cell-label-wide"><label className="bia-form-label">Resources Required for Recovery:</label></td>
                          <td>
                            <textarea
                              name="resources"
                              value={form.resources}
                              onChange={handleChange}
                              className="bia-textarea bia-textarea-dependencies"
                            />
                          </td>
                        </tr>
                        <tr title="Key dependencies, including suppliers and third parties">
                          <td className="bia-field-cell-label-wide"><label className="bia-form-label">Key Dependencies, including Suppliers and Third Parties:</label></td>
                          <td>
                            <textarea
                              name="dependencies"
                              value={form.dependencies}
                              onChange={handleChange}
                              className="bia-textarea bia-textarea-dependencies"
                            />
                          </td>
                        </tr>
                        <tr title="Dependencies on IT Systems and Applications">
                          <td className="bia-field-cell-label-wide"><label className="bia-form-label">Dependencies on IT Systems and Applications:</label></td>
                          <td>
                            <textarea
                              name="itDependencies"
                              value={form.itDependencies}
                              onChange={handleChange}
                              className="bia-textarea bia-textarea-dependencies"
                            />
                          </td>
                        </tr>
                        <tr title="Dependencies on people and skills">
                          <td className="bia-field-cell-label-wide"><label className="bia-form-label">Dependencies on people and skills:</label></td>
                          <td>
                            <textarea
                              name="peopleDependencies"
                              value={form.peopleDependencies}
                              onChange={handleChange}
                              className="bia-textarea bia-textarea-dependencies"
                            />
                          </td>
                        </tr>
                        <tr title="Dependencies on facilities and infrastructure">
                          <td className="bia-field-cell-label-wide"><label className="bia-form-label">Dependencies on facilities and infrastructure:</label></td>
                          <td>
                            <textarea
                              name="facilitiesDependencies"
                              value={form.facilitiesDependencies}
                              onChange={handleChange}
                              className="bia-textarea bia-textarea-dependencies"
                            />
                          </td>
                        </tr>
                        <tr title="Dependencies on other business processes">
                          <td className="bia-field-cell-label-wide"><label className="bia-form-label">Dependencies on other business processes:</label></td>
                          <td>
                            <textarea
                              name="processDependencies"
                              value={form.processDependencies}
                              onChange={handleChange}
                              className="bia-textarea bia-textarea-dependencies"
                            />
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </fieldset>
                </td>
              </tr>
            )}
          </tbody>
        </table>
        <div className="bia-button-container">
          <div className="bia-button-group">
            <button
              type="submit"
              className="bia-btn bia-btn-secondary"
            >
              {editIndex !== null ? "Update Entry" : "Submit Process Details"}
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="bia-btn bia-btn-outline"
            >
              Cancel
            </button>
          </div>
        </div>
      </details>
    </form>
  );
};

export default InputForm;
