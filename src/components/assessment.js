export const impactFields = [
  "impactScore", "financialImpactScore", "operationalImpactScore", "ohsImpactScore",
  "environmentalImpactScore", "staffImpactScore", "sitesImpactScore",
  "reputationalImpactScore", "statutoryImpactScore", "infosecImpactScore",
];

export const targetNames = {
  mtpd: "MTPD",
  recoveryTimeObjective: "RTO",
  recoveryPointObjective: "RPO",
  sla: "Availability",
};

export const targetSymbols = {
  mtpd: "mtpdSymbol",
  recoveryTimeObjective: "rtoSymbol",
  recoveryPointObjective: "rpoSymbol",
  sla: "slaSymbol",
};

export const emptyImpactAssessment = {
  id: "", scenario: "", durationHours: "", category: "", score: "",
  financialLoss: "", currency: "", lossBasis: "", notes: "",
};

export const impactCategories = [
  "Overall", "Financial", "Operational", "Health and safety", "Environmental",
  "Staff", "Sites", "Reputational", "Statutory", "Information security",
];

export const assessedScores = entry => [
  ...impactFields.map(field => entry[field]),
  ...(entry.impactAssessments || []).map(assessment => assessment.score),
].filter(score => /^[1-5]$/.test(score)).map(Number);

export const isIncompleteImpact = item => !item.scenario.trim() || !item.durationHours || !item.category || !item.score
  || Boolean(item.financialLoss && (!/^[A-Z]{3}$/.test(item.currency) || !item.lossBasis));

export const getImpactMismatch = (entry, assessment) => {
  const index = impactCategories.indexOf(assessment.category);
  if (index < 0 || !/^[1-5]$/.test(assessment.score)) return "";
  const parentScore = entry[impactFields[index]];
  if (!/^[1-5]$/.test(parentScore)) return `Review: ${assessment.category} child severity is ${assessment.score}, but the matching parent category is not assessed.`;
  return Number(assessment.score) > Number(parentScore)
    ? `Severity mismatch: ${assessment.category} child severity ${assessment.score} exceeds parent severity ${parentScore}.`
    : "";
};

export const getOverallImpactMismatch = entry => {
  if (!/^[1-5]$/.test(entry.impactScore)) return "";
  const specificScores = [
    ...impactFields.slice(1).map(field => entry[field]),
    ...(entry.impactAssessments || []).filter(item => impactCategories.slice(1).includes(item.category)).map(item => item.score),
  ].filter(score => /^[1-5]$/.test(score)).map(Number);
  const highest = specificScores.length ? Math.max(...specificScores) : null;
  return highest !== null && highest > Number(entry.impactScore)
    ? `Overall severity mismatch: Overall Impact of Disruption ${entry.impactScore} is below the highest specific impact severity ${highest}. Review the overall score; it has not been changed.`
    : "";
};

export const meetsTarget = (actual, target, symbol) => {
  if (actual === "" || target === "" || actual == null || target == null) return null;
  const a = Number(actual);
  const b = Number(target);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  switch (symbol) {
    case "<": return a < b;
    case "≤": return a <= b;
    case "=": return a === b;
    case ">": return a > b;
    case "≥": return a >= b;
    default: return null;
  }
};

export const plannedDowntimeLabel = entry => !entry.slaPlannedAssessed
  ? "Not assessed"
  : entry.slaIncludesPlanned ? "Included" : "Excluded";

export const formatTarget = (entry, field) => entry[field]?.trim()
  ? `${entry[targetSymbols[field]] || "(comparison not specified)"} ${entry[field]} (${entry.targetStatus?.[field] || "Provisional"}; ${entry.manualTargets?.[field] ? "manual" : "default"})`
  : "Not assessed";
