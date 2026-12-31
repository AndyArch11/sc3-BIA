import React, { useRef, useState } from "react";
import BIAInputForm from "./BIAInputForm";
import BIAIntro from "./BIAIntro";
import BIATable from "./BIATable";
import BIAReport from "./BIAReport";
import { createBiaSnapshot, parseBiaSnapshot } from "./biaSnapshot";
import { assessedScores, impactFields, targetNames, targetSymbols } from "./assessment";
import { isValidAvailabilityTarget } from "./slaDowntime";
import { getMeasurementTimeZoneInfo } from "./measurementTimeZone";
import "./BIA.css";

const VERSION = "v0.4.0"; // Update version on new release

// Helper to get today's date in YYYY-MM-DD format
const getToday = () => {
  const d = new Date();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
};

const initialForm = {
  processId: "",
  processName: "",
  businessUnit: "",
  owner: "",
  description: "",
  inScopeScenarios: "",      
  outOfScopeScenarios: "",   
  createdBy: "", 
  dateCreated: getToday(), // Default to today
  processImpactScore: "",
  impactScore: "",
  impact: "",
  financialImpactScore: "",
  financialImpact: "",
  financialImpactCurrency: "dollar",
  financialImpactCurrencyCode: "",
  financialImpactBasis: "",
  operationalImpactScore: "",
  operationalImpact: "",
  ohsImpactScore: "",
  ohsImpact: "",
  environmentalImpactScore: "",
  environmentalImpact: "",
  staffImpactScore: "",
  numberOfStaffImpacted: "",
  sitesImpactScore: "",
  numberOfSitesImpacted: "", 
  reputationalImpactScore: "",
  reputationalImpact: "",
  statutoryImpactScore: "",
  statutoryImpact: "",
  infosecImpactScore: "",
  infosecImpact: "",
  impactAssessments: [],
  criticality: "",
  criticalYearFrom: "",
  criticalYearTo: "",
  criticalMonthFrom: "",
  criticalMonthTo: "",
  criticalWeekFrom: "",
  criticalWeekTo: "",
  criticalDayFrom: "",
  criticalDayTo: "",
  manualTargets: {},
  targetStatus: { mtpd: "Provisional", recoveryTimeObjective: "Provisional", recoveryPointObjective: "Provisional", sla: "Provisional" },
  mtpdSymbol: "=",
  rtoSymbol: "≤",
  rpoSymbol: "≤",
  slaSymbol: "≥",
  sla: "",
  slaPeriod: "Month",
  slaIncludesPlanned: false,
  slaPlannedAssessed: false,
  slaMeasurement: "Time-based",
  slaWindow: "",
  slaTimezone: "",
  slaExclusions: "",
  slaSource: "",
  maintenanceWeekFrom: "",
  maintenanceWeekTo: "",
  maintenanceDayFrom: "",
  maintenanceDayTo: "",
  mtpd: "",
  recoveryTimeObjective: "",
  recoveryTimeActual: "",
  recoveryPointObjective: "",
  recoveryPointActual: "",
  rtaObservationType: "",
  rtaObservationDate: "",
  rtaObservationScenario: "",
  rtaObservationEvidence: "",
  rpaObservationType: "",
  rpaObservationDate: "",
  rpaObservationScenario: "",
  rpaObservationEvidence: "",
  minimumService: "",
  minimumStaffing: "",
  workaround: "",
  backlogRecovery: "",
  recoverySequence: "",
  assessmentApprover: "",
  approvalDate: "",
  reviewDate: "",
  overrideRationale: "",
  legalObligations: "",
  resources: "",
  dependencies: "",
  itDependencies: "",
  peopleDependencies: "",
  facilitiesDependencies: "",
  processDependencies: ""
};

const CRITICALITY_DEFAULTS = {
  1: { mtpd: "168", mtpdSymbol: "=", rto: "72", rtoSymbol: "=", rpo: "48", rpoSymbol: "=", sla: "90%", slaSymbol: "=", slaPeriod: "Month", slaIncludesPlanned: false, slaPlannedAssessed: false },
  2: { mtpd: "120", mtpdSymbol: "<", rto: "48", rtoSymbol: "≤", rpo: "24", rpoSymbol: "≤", sla: "95%", slaSymbol: "≥", slaPeriod: "Month", slaIncludesPlanned: false, slaPlannedAssessed: false },
  3: { mtpd: "72", mtpdSymbol: "<", rto: "24", rtoSymbol: "≤", rpo: "12", rpoSymbol: "≤", sla: "99%", slaSymbol: "≥", slaPeriod: "Month", slaIncludesPlanned: false, slaPlannedAssessed: false },
  4: { mtpd: "48", mtpdSymbol: "<", rto: "12", rtoSymbol: "≤", rpo: "6", rpoSymbol: "≤", sla: "99.9%", slaSymbol: "≥", slaPeriod: "Month", slaIncludesPlanned: false, slaPlannedAssessed: false },
  5: { mtpd: "24", mtpdSymbol: "<", rto: "4", rtoSymbol: "≤", rpo: "1", rpoSymbol: "≤", sla: "99.95%", slaSymbol: "≥", slaPeriod: "Month", slaIncludesPlanned: false, slaPlannedAssessed: false }
};

const targetFields = ["mtpd", "recoveryTimeObjective", "recoveryPointObjective", "sla", "slaPeriod", "slaIncludesPlanned", "slaPlannedAssessed", ...Object.values(targetSymbols)];

const BIAForm = () => {
  const formRef = useRef(null);
  const defaultsRef = useRef(null);
  const jsonInputRef = useRef(null);
  const nextEntryIdRef = useRef(0);
  const [form, setForm] = useState(initialForm);
  const [entries, setEntries] = useState([]);
  const [submitted, setSubmitted] = useState(false);
  const [editIndex, setEditIndex] = useState(null);
  const [hoveredRowIndex, setHoveredRowIndex] = useState(null);
  const [fieldsOpen, setFieldsOpen] = useState(false);
  const [criticalityDefaults, setCriticalityDefaults] = useState(CRITICALITY_DEFAULTS);
  const [viewMode, setViewMode] = useState('basic'); // Default to basic view
  const [biaOpen, setBiaOpen] = useState(true); // BIA Table section open state
  const [formRevision, setFormRevision] = useState(0);
  const [initialYearDrafts, setInitialYearDrafts] = useState({});

  // Helper function to format impact score display
  const formatImpactScore = (score) => {
    if (!score) return 'Not assessed';
    const impactLabels = {
      '1': 'Negligible Impact',
      '2': 'Low Impact',
      '3': 'Moderate Impact',
      '4': 'High Impact',
      '5': 'Critical Impact'
    };
    return `${score} (${impactLabels[score] || 'Unknown'})`;
  };

  // Helper function to format criticality rating display
  const formatCriticalityRating = (rating) => {
    if (!rating) return 'Not assessed';
    const criticalityLabels = {
      '1': 'Negligible',
      '2': 'Bronze',
      '3': 'Silver',
      '4': 'Gold',
      '5': 'Platinum'
    };
    return `${rating} (${criticalityLabels[rating] || 'Unknown'})`;
  };

  const applyDefaults = (current, criticality, replaceManual = false) => {
    const defaults = criticalityDefaults[criticality];
    const values = {
      mtpd: defaults?.mtpd ?? "",
      recoveryTimeObjective: defaults?.rto ?? "",
      recoveryPointObjective: defaults?.rpo ?? "",
      sla: defaults?.sla ?? "",
      slaPeriod: defaults?.slaPeriod ?? "Month",
      slaIncludesPlanned: defaults?.slaIncludesPlanned ?? false,
      slaPlannedAssessed: defaults?.slaPlannedAssessed ?? false,
      mtpdSymbol: defaults?.mtpdSymbol ?? "=",
      rtoSymbol: defaults?.rtoSymbol ?? "≤",
      rpoSymbol: defaults?.rpoSymbol ?? "≤",
      slaSymbol: defaults?.slaSymbol ?? "≥",
    };
    const updated = { ...current, criticality, targetStatus: { ...current.targetStatus } };
    for (const field of targetFields) {
      const owner = Object.keys(targetSymbols).find(key => targetSymbols[key] === field) || field;
      if (replaceManual || !current.manualTargets?.[owner]) {
        if (Object.hasOwn(targetNames, owner) && current[field] !== values[field]) updated.targetStatus[owner] = "Provisional";
        if (["slaPeriod", "slaIncludesPlanned", "slaPlannedAssessed"].includes(field) && current[field] !== values[field]) updated.targetStatus.sla = "Provisional";
        updated[field] = values[field];
      }
    }
    if (replaceManual) {
      updated.manualTargets = {};
      updated.targetStatus = { ...initialForm.targetStatus };
    }
    return updated;
  };

  const handleChange = (e) => {
    const { name, type, checked } = e.target;
    const value = type === "checkbox" ? checked : e.target.value;
    let updatedForm = { ...form, [name]: value };

    if (targetFields.includes(name)) {
      const owner = Object.keys(targetSymbols).find(key => targetSymbols[key] === name) || name;
      updatedForm.manualTargets = { ...form.manualTargets, [owner]: true };
      if (Object.hasOwn(targetNames, owner)) updatedForm.targetStatus = { ...form.targetStatus, [owner]: "Provisional" };
    }
    if (name === "slaPlannedTreatment") {
      updatedForm = { ...form, slaIncludesPlanned: value === "Included", slaPlannedAssessed: value !== "", manualTargets: { ...form.manualTargets, slaIncludesPlanned: true, slaPlannedAssessed: true }, targetStatus: { ...form.targetStatus, sla: "Provisional" } };
    }
    if (["slaPeriod", "slaMeasurement", "slaWindow", "slaTimezone", "slaSource", "slaExclusions"].includes(name)) {
      updatedForm.targetStatus = { ...updatedForm.targetStatus, sla: "Provisional" };
    }
    if (name === "targetStatus") {
      updatedForm = { ...form, targetStatus: { ...form.targetStatus, [e.target.dataset.target]: value } };
    }
    if (name === "criticality") {
      updatedForm = applyDefaults(updatedForm, value);
    }
    const scoresChanged = name === "impactAssessments" && JSON.stringify(assessedScores(form).sort()) !== JSON.stringify(assessedScores(updatedForm).sort());
    if (impactFields.includes(name) || scoresChanged) {
      const scores = assessedScores(updatedForm);
      updatedForm.processImpactScore = scores.length ? String(scores.reduce((sum, score) => sum + score, 0)) : "";
      updatedForm = applyDefaults(updatedForm, scores.length ? String(Math.max(...scores)) : "");
    }

    setForm(updatedForm);
  };

  const validateAssessment = () => {
    const timeZone = getMeasurementTimeZoneInfo(form.slaTimezone);
    if (!timeZone.valid) {
      window.alert(`Measurement time zone: ${timeZone.description}`);
      setFieldsOpen(true);
      return false;
    }
    if (form.sla.trim() && !isValidAvailabilityTarget(form.sla)) {
      window.alert("Enter an availability target between 0% and 100%, or clear it.");
      setFieldsOpen(true);
      return false;
    }
    if (form.impactAssessments.some(item => item.currency && !/^[A-Z]{3}$/.test(item.currency))) {
      window.alert("Enter a three-letter currency code or clear it in each impact assessment.");
      setViewMode("extended");
      setFieldsOpen(true);
      return false;
    }
    return true;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validateAssessment()) return;
    setInitialYearDrafts({});
    if (editIndex !== null) {
      const updatedEntries = entries.map((entry, idx) =>
        idx === editIndex ? form : entry
      );
      setEntries(updatedEntries);
      setEditIndex(null);
    } else {
      setEntries([...entries, { ...form, entryId: nextEntryIdRef.current++ }]);
    }
    setSubmitted(true);
    setFieldsOpen(false); // Collapse form fields after submit
  };

  const handleBack = () => {
    setInitialYearDrafts({});
    setFormRevision(revision => revision + 1);
    setSubmitted(false);
    setForm(initialForm);
    setEditIndex(null);
    setFieldsOpen(true); // Expand form fields when returning to form
  };

  const handleExport = async () => {
    try {
      const { exportBIAToExcel } = await import('./ExcelExport');
      await exportBIAToExcel(entries);
    } catch (error) {
      console.error('Failed to load export module:', error);
      window.alert('Failed to load the Excel export module. Your assessments have not been changed. Export a JSON backup before refreshing the page, then import the backup and retry. If this persists, check the browser console and restart the development server.');
    }
  };

  const clearInitialYearDraft = (name) => {
    setInitialYearDrafts(previous => {
      if (!Object.hasOwn(previous, name)) return previous;
      const next = { ...previous };
      delete next[name];
      return next;
    });
  };

  const handleJsonExport = () => {
    let url;
    let link;
    try {
      let draft = null;
      for (const input of defaultsRef.current?.querySelectorAll('input[type="number"]') || []) {
        if (input.validity.badInput) throw new Error('Complete or clear invalid number or date inputs before exporting.');
      }
      if (!submitted || entries.length === 0) {
        for (const input of formRef.current?.elements || []) {
          if (input.validity?.badInput) throw new Error('Complete or clear invalid number or date inputs before exporting.');
        }
        const draftIndex = editIndex === null ? null : entries.findIndex(entry => entry.entryId === form.entryId);
        if (draftIndex === -1) throw new Error('The entry being edited could not be found.');
        const yearDrafts = {};
        for (const name of ['criticalYearFrom', 'criticalYearTo']) {
          const input = formRef.current?.elements.namedItem(name);
          if (input && !input.checkValidity()) {
            yearDrafts[name] = {
              input: input.value,
              monthFirst: input.dataset.monthFirst === 'true',
              separator: input.dataset.separator,
            };
          }
        }
        draft = { form, editIndex: draftIndex, viewMode, yearDrafts };
      }
      const json = JSON.stringify(createBiaSnapshot(entries, criticalityDefaults, draft), null, 2);
      parseBiaSnapshot(json, initialForm, CRITICALITY_DEFAULTS, targetFields);
      window.alert('This JSON backup may contain sensitive business data and is unencrypted. Store it securely and only share it with authorised recipients.');
      url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
      link = document.createElement('a');
      link.href = url;
      link.download = `SC3_BIA_Backup_${new Date().toISOString().replace(/[:.]/g, '-')}.json`;
      document.body.appendChild(link);
      link.click();
    } catch (error) {
      console.error('Failed to export BIA JSON:', error);
      window.alert(`Failed to export JSON: ${error.message}`);
    } finally {
      link?.remove();
      if (url) URL.revokeObjectURL(url);
    }
  };

  const handleJsonImport = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    let snapshot;
    try {
      snapshot = parseBiaSnapshot(await file.text(), initialForm, CRITICALITY_DEFAULTS, targetFields);
    } catch (error) {
      console.error('Failed to import BIA JSON:', error);
      window.alert(`Failed to import JSON: ${error.message}`);
      return;
    }
    if (!window.confirm('Importing this backup will replace all current assessments, defaults and unfinished edits. Continue?')) return;

    const { entries: importedEntries, criticalityDefaults: importedDefaults, draft } = snapshot;
    nextEntryIdRef.current = importedEntries.length;
    setEntries(importedEntries);
    setCriticalityDefaults(importedDefaults);
    setForm(draft ? draft.form : initialForm);
    setEditIndex(draft ? draft.editIndex : null);
    setViewMode(draft ? draft.viewMode : 'basic');
    setInitialYearDrafts(draft ? draft.yearDrafts : {});
    setFormRevision(revision => revision + 1);
    setSubmitted(!draft && importedEntries.length > 0);
    setFieldsOpen(Boolean(draft) || importedEntries.length === 0);
    setHoveredRowIndex(null);
    setDraggedEntryIndex(null);
    setDropTargetIndex(null);
    setSelectedEntryIndex(null);
    setBiaOpen(true);
    if ([...importedEntries, ...(draft ? [draft.form] : [])].some(entry => !getMeasurementTimeZoneInfo(entry.slaTimezone).valid)) {
      window.alert('This backup contains unverified measurement time zones. Review them before saving the affected assessments.');
    }
  };

  const handleRowClick = (idx) => {
    // If clicking on the row that's already being edited, save the changes
    if (editIndex === idx) {
      if (formRef.current && !formRef.current.reportValidity()) return;
      if (!validateAssessment()) return;
      const updatedEntries = entries.map((entry, entryIdx) =>
        entryIdx === editIndex ? form : entry
      );
      setEntries(updatedEntries);
      setEditIndex(null);
      setSubmitted(true);
      setFieldsOpen(false); // Collapse form fields after save
    } else {
      // If clicking on a different row, load it for editing
      setInitialYearDrafts({});
      setForm(entries[idx]);
      setEditIndex(idx);
      setSubmitted(false);
      setFieldsOpen(true); // Expand the BIA Form Fields when a row is clicked
    }
  };

  // Move row up handler
  const moveRowUp = (idx) => {
    if (idx === 0) return;
    setEntries((prev) => {
      const newEntries = [...prev];
      [newEntries[idx - 1], newEntries[idx]] = [newEntries[idx], newEntries[idx - 1]];
      return newEntries;
    });
    if (editIndex === idx) setEditIndex(idx - 1);
    else if (editIndex === idx - 1) setEditIndex(idx);
  };

  // Move row down handler
  const moveRowDown = (idx) => {
    if (idx === entries.length - 1) return;
    setEntries((prev) => {
      const newEntries = [...prev];
      [newEntries[idx], newEntries[idx + 1]] = [newEntries[idx + 1], newEntries[idx]];
      return newEntries;
    });
    if (editIndex === idx) setEditIndex(idx + 1);
    else if (editIndex === idx + 1) setEditIndex(idx);
  };

  // Remove entry handler
  const handleRemove = (idx) => {
    setEntries(entries.filter((_, i) => i !== idx));
    if (editIndex === idx) {
      setEditIndex(null);
      setForm(initialForm);
      setSubmitted(false);
    } else if (editIndex > idx) {
      setEditIndex(editIndex - 1);
    }
  };

 
  
  // Drag and drop state for reordering risks
  const [draggedEntryIndex, setDraggedEntryIndex] = useState(null);
  const [dropTargetIndex, setDropTargetIndex] = useState(null);

  const [selectedEntryIndex, setSelectedEntryIndex] = useState(null);

  // Drag and drop handlers for reordering processes
  const handleMoveProcess = (fromIndex, toIndex) => {
    if (fromIndex === toIndex || toIndex < 0 || toIndex >= entries.length) {
      return;
    }

    const updatedEntries = [...entries];
    const entryToMove = updatedEntries[fromIndex];
    updatedEntries.splice(fromIndex, 1);
    updatedEntries.splice(toIndex, 0, entryToMove);

    setEntries(updatedEntries);

    // Update selected process index if needed
    if (selectedEntryIndex === fromIndex) {
      setSelectedEntryIndex(toIndex);
    } else if (selectedEntryIndex !== null) {
      if (fromIndex < selectedEntryIndex && toIndex >= selectedEntryIndex) {
        setSelectedEntryIndex(selectedEntryIndex - 1);
      } else if (fromIndex > selectedEntryIndex && toIndex <= selectedEntryIndex) {
        setSelectedEntryIndex(selectedEntryIndex + 1);
      }
    }
  };
    
  return (
    <div className="bia-main-container">
      <h2 className="bia-main-heading">
        Business Impact Assessment Form
      </h2>

      <div className="bia-button-group">
        <button type="button" className="bia-btn bia-btn-outline-secondary" title="Download assessments, defaults and the unfinished entry as a JSON backup." onClick={handleJsonExport}>Export JSON Backup</button>
        <button type="button" className="bia-btn bia-btn-outline-primary" title="Import a JSON backup, replacing the current work after confirmation." onClick={() => jsonInputRef.current?.click()}>Import JSON Backup</button>
        <input ref={jsonInputRef} type="file" accept=".json,application/json" aria-label="JSON backup file" onChange={handleJsonImport} hidden />
      </div>

      <BIAIntro 
        defaultsRef={defaultsRef}
        criticalityDefaults={criticalityDefaults}
        setCriticalityDefaults={setCriticalityDefaults}
        initialCriticalityDefaults={CRITICALITY_DEFAULTS}
      />
      
      {(!submitted || entries.length === 0) ? (
        <BIAInputForm 
          key={`${formRevision}-${editIndex ?? "new"}`}
          formRef={formRef}
          form={form}
          handleChange={handleChange}
          applyCriticalityDefaults={() => setForm(current => applyDefaults(current, current.criticality, true))}
          handleSubmit={handleSubmit}
          handleCancel={handleBack}
          editIndex={editIndex}
          fieldsOpen={fieldsOpen || entries.length === 0}
          setFieldsOpen={setFieldsOpen}
          initialYearDrafts={initialYearDrafts}
          clearInitialYearDraft={clearInitialYearDraft}
          viewMode={viewMode}
          setViewMode={setViewMode}
        />
      ) : null}

      <BIATable
        entries={entries}
        editIndex={editIndex}
        hoveredRowIndex={hoveredRowIndex}
        setHoveredRowIndex={setHoveredRowIndex}
        handleRowClick={handleRowClick}
        moveRowUp={moveRowUp}
        moveRowDown={moveRowDown}
        handleRemove={handleRemove}
        formatImpactScore={formatImpactScore}
        formatCriticalityRating={formatCriticalityRating}
        handleExport={handleExport}
        initialForm={initialForm}
        setForm={next => { setInitialYearDrafts({}); setFormRevision(revision => revision + 1); setForm(next); }}
        setEditIndex={setEditIndex}
        setSubmitted={setSubmitted}
        setFieldsOpen={setFieldsOpen}
        setEntries={setEntries}
        setDraggedProcessIndex={setDraggedEntryIndex}
        draggedProcessIndex={draggedEntryIndex}
        setDropTargetIndex={setDropTargetIndex}
        dropTargetIndex={dropTargetIndex}
        handleMoveProcess={handleMoveProcess}
        biaOpen={biaOpen}
        setBiaOpen={setBiaOpen}
      />

      <BIAReport entries={entries} />
    </div>
  );
};

export default function WrappedBIAForm() {
  return (
    <>
      <BIAForm />
      <div className="bia-version">
        SC3 BIA Form {VERSION}
      </div>
    </>
  );
}