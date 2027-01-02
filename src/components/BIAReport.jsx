import React from "react";
import { criticalPeriods, maintenancePeriods, formatCriticalPeriod } from "./criticalPeriods";
import { formatSlaDowntime, slaDowntimeAssumptions } from "./slaDowntime";
import { assessMaintenanceOverlap, maintenanceOverlapAssumptions } from "./maintenanceOverlap";
import { assessedScores, formatTarget, getImpactMismatch, getOverallImpactMismatch, impactCategories, impactFields, isIncompleteImpact, meetsTarget, plannedDowntimeLabel, targetNames } from "./assessment";
import { formatMeasurementTimeZone, getMeasurementTimeZoneInfo, measurementTimeZoneAssumptions } from "./measurementTimeZone";
import "./BIA.css";

// Donut Chart Component
const CriticalityDonutChart = ({ data, total, formatCriticalityRating }) => {
  const [tooltip, setTooltip] = React.useState({ show: false, content: '', x: 0, y: 0 });

  const size = 200;
  const strokeWidth = 40;
  const radius = (size - strokeWidth) / 2;
  const centreX = size / 2;
  const centreY = size / 2;

  // Colour mapping for criticality levels - consistent scheme: 1=Green, 2=Blue, 3=Purple, 4=Yellow/Gold, 5=Red
  const colours = {
    "5": "#d32f2f",   // 5 - Red (Platinum)
    "4": "#fbc02d",   // 4 - Yellow/Gold (Gold)
    "3": "#7b1fa2",   // 3 - Purple (Silver)
    "2": "#0099cc",   // 2 - Blue (Bronze)
    "1": "#388e3c",   // 1 - Green (Negligible)
    "unassessed": "#757575"
  };

  const handleMouseEnter = (event, content) => {
    const rect = event.currentTarget.closest('svg').getBoundingClientRect();
    setTooltip({
      show: true,
      content,
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    });
  };

  const handleMouseLeave = () => {
    setTooltip({ show: false, content: '', x: 0, y: 0 });
  };

  // Sort data by rating (highest first)
  const sortedData = Object.entries(data).sort(([a], [b]) => b - a);

  // Handle single segment case (full circle)
  if (sortedData.length === 1) {
    const [rating, count] = sortedData[0];
    const tooltipContent = `${formatCriticalityRating(rating)}: ${count} processes (100%)`;

    return (
      <div className="bia-donut-chart" style={{ position: 'relative' }}>
        <div className="bia-donut-content">
          <svg width={size} height={size} className="bia-donut-svg">
            <circle
              cx={centreX}
              cy={centreY}
              r={radius}
              fill="none"
              stroke={colours[rating]}
              strokeWidth={strokeWidth}
              className="bia-donut-segment"
              onMouseEnter={(e) => handleMouseEnter(e, tooltipContent)}
              onMouseLeave={handleMouseLeave}
            />
            <text
              x={centreX}
              y={centreY - 5}
              textAnchor="middle"
              className="bia-donut-centre-number"
            >
              {total}
            </text>
            <text
              x={centreX}
              y={centreY + 15}
              textAnchor="middle"
              className="bia-donut-centre-label"
            >
              Processes
            </text>
          </svg>
          <div className="bia-donut-legend">
          <div className="bia-donut-legend-item">
            <div 
              className="bia-donut-legend-colour" 
              style={{ backgroundColor: colours[rating] }}
            ></div>
            <span>{formatCriticalityRating(rating)}: {count}</span>
          </div>
        </div>
        </div>
        {tooltip.show && (
          <div 
            className="bia-donut-tooltip" 
            style={{ 
              left: tooltip.x + 10, 
              top: tooltip.y - 30,
              position: 'absolute',
              pointerEvents: 'none'
            }}
          >
            {tooltip.content}
          </div>
        )}
      </div>
    );
  }

  // Calculate angles for multiple segments
  let cumulativeAngle = 0;
  const segments = sortedData.map(([rating, count]) => {
    const percentage = count / total;
    const angle = percentage * 360;
    const startAngle = cumulativeAngle;
    const endAngle = cumulativeAngle + angle;
    cumulativeAngle += angle;

    // Convert angles to radians
    const startRad = (startAngle - 90) * (Math.PI / 180);
    const endRad = (endAngle - 90) * (Math.PI / 180);

    // Calculate arc path
    const x1 = centreX + radius * Math.cos(startRad);
    const y1 = centreY + radius * Math.sin(startRad);
    const x2 = centreX + radius * Math.cos(endRad);
    const y2 = centreY + radius * Math.sin(endRad);

    const largeArcFlag = angle > 180 ? 1 : 0;

    const pathData = [
      `M ${centreX} ${centreY}`,
      `L ${x1} ${y1}`,
      `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2}`,
      'Z'
    ].join(' ');

    return {
      rating,
      count,
      pathData,
      color: colours[rating],
      percentage: (percentage * 100).toFixed(1)
    };
  });

  return (
    <div className="bia-donut-chart" style={{ position: 'relative' }}>
      <div className="bia-donut-content">
        <svg width={size} height={size} className="bia-donut-svg">
          {segments.map((segment) => {
            const tooltipContent = `${formatCriticalityRating(segment.rating)}: ${segment.count} processes (${segment.percentage}%)`;
            return (
              <path
                key={segment.rating}
                d={segment.pathData}
                fill={segment.color}
                stroke="#fff"
                strokeWidth="2"
                className="bia-donut-segment"
                style={{ opacity: 0.9 }}
                onMouseEnter={(e) => handleMouseEnter(e, tooltipContent)}
                onMouseLeave={handleMouseLeave}
              />
            );
          })}
          <circle
            cx={centreX}
            cy={centreY}
            r={radius - strokeWidth / 2}
            fill="var(--sc3-bg)"
            stroke="none"
          />
          <text
            x={centreX}
            y={centreY - 5}
            textAnchor="middle"
            className="bia-donut-centre-number"
          >
            {total}
          </text>
          <text
            x={centreX}
            y={centreY + 15}
            textAnchor="middle"
            className="bia-donut-centre-label"
          >
            Processes
          </text>
        </svg>
        <div className="bia-donut-legend">
          {segments.map((segment) => (
            <div key={segment.rating} className="bia-donut-legend-item">
              <div 
                className="bia-donut-legend-colour" 
                style={{ backgroundColor: segment.color }}
              ></div>
              <span>{formatCriticalityRating(segment.rating)}: {segment.count} ({segment.percentage}%)</span>
            </div>
          ))}
        </div>
      </div>
      {tooltip.show && (
        <div 
          className="bia-donut-tooltip" 
          style={{ 
            left: tooltip.x + 10, 
            top: tooltip.y - 30,
            position: 'absolute',
            pointerEvents: 'none'
          }}
        >
          {tooltip.content}
        </div>
      )}
    </div>
  );
};

// Impact Donut Chart Component
const ImpactDonutChart = ({ data, total, formatImpactScore }) => {
  const [tooltip, setTooltip] = React.useState({ show: false, content: '', x: 0, y: 0 });

  const size = 200;
  const strokeWidth = 40;
  const radius = (size - strokeWidth) / 2;
  const centreX = size / 2;
  const centreY = size / 2;

  // Colour mapping for impact scores - consistent scheme: 1=Green, 2=Blue, 3=Purple, 4=Yellow/Gold, 5=Red
  const colours = {
    "5": "#d32f2f",   // 5 - Red (Critical)
    "4": "#fbc02d",   // 4 - Yellow/Gold (High)
    "3": "#7b1fa2",   // 3 - Purple (Moderate)
    "2": "#0099cc",   // 2 - Blue (Low)
    "1": "#388e3c",   // 1 - Green (Negligible)
    "unassessed": "#757575"
  };

  const handleMouseEnter = (event, content) => {
    const rect = event.currentTarget.closest('svg').getBoundingClientRect();
    setTooltip({
      show: true,
      content,
      x: event.clientX - rect.left,
      y: event.clientY - rect.top
    });
  };

  const handleMouseLeave = () => {
    setTooltip({ show: false, content: '', x: 0, y: 0 });
  };

  // Sort data by score (highest first)
  const sortedData = Object.entries(data).sort(([a], [b]) => b - a);

  // Handle single segment case (full circle)
  if (sortedData.length === 1) {
    const [score, count] = sortedData[0];
    const tooltipContent = `${formatImpactScore(score)}: ${count} processes (100%)`;

    return (
      <div className="bia-donut-chart" style={{ position: 'relative' }}>
        <div className="bia-donut-content">
          <svg width={size} height={size} className="bia-donut-svg">
            <circle
              cx={centreX}
              cy={centreY}
              r={radius}
              fill="none"
              stroke={colours[score]}
              strokeWidth={strokeWidth}
              className="bia-donut-segment"
              onMouseEnter={(e) => handleMouseEnter(e, tooltipContent)}
              onMouseLeave={handleMouseLeave}
            />
            <text
              x={centreX}
              y={centreY - 5}
              textAnchor="middle"
              className="bia-donut-centre-number"
            >
              {total}
            </text>
            <text
              x={centreX}
              y={centreY + 15}
              textAnchor="middle"
              className="bia-donut-centre-label"
            >
              Processes
            </text>
          </svg>
          <div className="bia-donut-legend">
          <div className="bia-donut-legend-item">
            <div 
              className="bia-donut-legend-colour" 
              style={{ backgroundColor: colours[score] }}
            ></div>
            <span>{formatImpactScore(score)}: {count}</span>
          </div>
        </div>
        </div>
        {tooltip.show && (
          <div 
            className="bia-donut-tooltip" 
            style={{ 
              left: tooltip.x + 10, 
              top: tooltip.y - 30,
              position: 'absolute',
              pointerEvents: 'none'
            }}
          >
            {tooltip.content}
          </div>
        )}
      </div>
    );
  }

  // Calculate angles for multiple segments
  let cumulativeAngle = 0;
  const segments = sortedData.map(([score, count]) => {
    const percentage = count / total;
    const angle = percentage * 360;
    const startAngle = cumulativeAngle;
    const endAngle = cumulativeAngle + angle;
    cumulativeAngle += angle;

    // Convert angles to radians
    const startRad = (startAngle - 90) * (Math.PI / 180);
    const endRad = (endAngle - 90) * (Math.PI / 180);

    // Calculate arc path
    const x1 = centreX + radius * Math.cos(startRad);
    const y1 = centreY + radius * Math.sin(startRad);
    const x2 = centreX + radius * Math.cos(endRad);
    const y2 = centreY + radius * Math.sin(endRad);

    const largeArcFlag = angle > 180 ? 1 : 0;

    const pathData = [
      `M ${centreX} ${centreY}`,
      `L ${x1} ${y1}`,
      `A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2}`,
      'Z'
    ].join(' ');

    return {
      score,
      count,
      pathData,
      color: colours[score],
      percentage: (percentage * 100).toFixed(1)
    };
  });

  return (
    <div className="bia-donut-chart" style={{ position: 'relative' }}>
      <div className="bia-donut-content">
        <svg width={size} height={size} className="bia-donut-svg">
          {segments.map((segment) => {
            const tooltipContent = `${formatImpactScore(segment.score)}: ${segment.count} processes (${segment.percentage}%)`;
            return (
              <path
                key={segment.score}
                d={segment.pathData}
                fill={segment.color}
                stroke="#fff"
                strokeWidth="2"
                className="bia-donut-segment"
                style={{ opacity: 0.9 }}
                onMouseEnter={(e) => handleMouseEnter(e, tooltipContent)}
                onMouseLeave={handleMouseLeave}
              />
            );
          })}
          <circle
            cx={centreX}
            cy={centreY}
            r={radius - strokeWidth / 2}
            fill="var(--sc3-bg)"
            stroke="none"
          />
          <text
            x={centreX}
            y={centreY - 5}
            textAnchor="middle"
            className="bia-donut-centre-number"
          >
            {total}
          </text>
          <text
            x={centreX}
            y={centreY + 15}
            textAnchor="middle"
            className="bia-donut-centre-label"
          >
            Processes
          </text>
        </svg>
        <div className="bia-donut-legend">
          {segments.map((segment) => (
            <div key={segment.score} className="bia-donut-legend-item">
              <div 
                className="bia-donut-legend-colour" 
                style={{ backgroundColor: segment.color }}
              ></div>
              <span>{formatImpactScore(segment.score)}: {segment.count} ({segment.percentage}%)</span>
            </div>
          ))}
        </div>
      </div>
      {tooltip.show && (
        <div 
          className="bia-donut-tooltip" 
          style={{ 
            left: tooltip.x + 10, 
            top: tooltip.y - 30,
            position: 'absolute',
            pointerEvents: 'none'
          }}
        >
          {tooltip.content}
        </div>
      )}
    </div>
  );
};


const BIAReport = ({ entries }) => {
  const overlaps = React.useMemo(() => entries.map(assessMaintenanceOverlap), [entries]);
  if (entries.length === 0) {
    return null;
  }

  // Calculate summary statistics
  const totalProcesses = entries.length;
  
  // Criticality distribution
  const criticalityStats = entries.reduce((acc, entry) => {
    const rating = entry.criticality || "unassessed";
    acc[rating] = (acc[rating] || 0) + 1;
    return acc;
  }, {});

  const impactStats = entries.reduce((acc, entry) => {
    const impacts = assessedScores(entry);
    const score = impacts.length ? String(Math.max(...impacts)) : "unassessed";
    acc[score] = (acc[score] || 0) + 1;
    return acc;
  }, {});
  const categoryStats = impactCategories.map((category, index) => {
    const counts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, unassessed: 0 };
    for (const entry of entries) {
      const scores = [entry[impactFields[index]], ...entry.impactAssessments.filter(item => item.category === category).map(item => item.score)]
        .filter(score => /^[1-5]$/.test(score)).map(Number);
      counts[scores.length ? String(Math.max(...scores)) : "unassessed"]++;
    }
    return { category, counts };
  });

  // Business units
  const businessUnits = [...new Set(entries.map(entry => entry.businessUnit?.trim()).filter(Boolean))];
  const missingBusinessUnits = entries.filter(entry => !entry.businessUnit?.trim()).length;
  const scoredProcesses = entries.filter(entry => assessedScores(entry).length > 0).length;
  const unscoredFields = entries.reduce((sum, entry) => sum + impactFields.filter(field => !entry[field]).length, 0);
  const incompleteImpacts = entries.reduce((sum, entry) => sum + entry.impactAssessments.filter(isIncompleteImpact).length, 0);

  // Helper function to format numbers without unnecessary decimal places
  const formatNumber = (value) => {
    if (value === "N/A") return value;
    const num = parseFloat(value);
    if (isNaN(num)) return "N/A";
    // If the number is a whole number, don't show decimal places
    return num % 1 === 0 ? num.toString() : num.toFixed(2);
  };

  // RTO statistics
  const rtoValues = entries.map(entry => parseFloat(entry.recoveryTimeObjective)).filter(val => !isNaN(val));
  const avgRTO = rtoValues.length > 0 ? formatNumber((rtoValues.reduce((sum, val) => sum + val, 0) / rtoValues.length)) : "N/A";
  const minRTO = rtoValues.length > 0 ? formatNumber(Math.min(...rtoValues)) : "N/A";

  const rtaValues = entries.map(entry => parseFloat(entry.recoveryTimeActual)).filter(val => !isNaN(val));
  const avgRTA = rtaValues.length > 0 ? formatNumber((rtaValues.reduce((sum, val) => sum + val, 0) / rtaValues.length)) : "N/A";
  const maxRTAValue = rtaValues.length > 0 ? formatNumber(Math.max(...rtaValues)) : "N/A";

  // MTPD statistics
  const mtpdValues = entries.map(entry => parseFloat(entry.mtpd)).filter(val => !isNaN(val));
  const avgMTPD = mtpdValues.length > 0 ? formatNumber((mtpdValues.reduce((sum, val) => sum + val, 0) / mtpdValues.length)) : "N/A";
  const minMTPD = mtpdValues.length > 0 ? formatNumber(Math.min(...mtpdValues)) : "N/A";

  // RPO statistics
  const rpoValues = entries.map(entry => parseFloat(entry.recoveryPointObjective)).filter(val => !isNaN(val));
  const avgRPO = rpoValues.length > 0 ? formatNumber((rpoValues.reduce((sum, val) => sum + val, 0) / rpoValues.length)) : "N/A";
  const minRPO = rpoValues.length > 0 ? formatNumber(Math.min(...rpoValues)) : "N/A";

  const rpaValues = entries.map(entry => parseFloat(entry.recoveryPointActual)).filter(val => !isNaN(val));
  const avgRPA = rpaValues.length > 0 ? formatNumber((rpaValues.reduce((sum, val) => sum + val, 0) / rpaValues.length)) : "N/A";
  const maxRPAValue = rpaValues.length > 0 ? formatNumber(Math.max(...rpaValues)) : "N/A";
  const timeGaps = entries.filter(entry => meetsTarget(entry.recoveryTimeActual, entry.recoveryTimeObjective, entry.rtoSymbol) === false);
  const pointGaps = entries.filter(entry => meetsTarget(entry.recoveryPointActual, entry.recoveryPointObjective, entry.rpoSymbol) === false);
  const tightRTOs = entries.filter(entry => ["<", "≤"].includes(entry.rtoSymbol) && entry.recoveryTimeObjective !== "").map(entry => Number(entry.recoveryTimeObjective)).filter(Number.isFinite);
  const tightRPOs = entries.filter(entry => ["<", "≤"].includes(entry.rpoSymbol) && entry.recoveryPointObjective !== "").map(entry => Number(entry.recoveryPointObjective)).filter(Number.isFinite);
  const tightestRTO = tightRTOs.length ? Math.min(...tightRTOs) : null;
  const tightestRPO = tightRPOs.length ? Math.min(...tightRPOs) : null;

  // Helper function to format criticality rating
  const formatCriticalityRating = (rating) => {
    const ratings = {
      "1": "1 (Negligible)",
      "2": "2 (Bronze)",
      "3": "3 (Silver)",
      "4": "4 (Gold)",
      "5": "5 (Platinum)"
    };
    return ratings[rating] || (rating === "unassessed" ? "Not assessed" : rating);
  };

  // Helper function to format impact score
  const formatImpactScore = (score) => {
    const scores = {
      "1": "1 (Negligible)",
      "2": "2 (Low)",
      "3": "3 (Moderate)",
      "4": "4 (High)",
      "5": "5 (Critical)"
    };
    return scores[score] || (score === "unassessed" ? "Not assessed" : score);
  };

  // Calculate processes by criticality level
  const criticalProcesses = entries.filter(entry => (entry.criticality || "1") === "5").length;
  const highCriticalityProcesses = entries.filter(entry => (entry.criticality || "1") === "4").length;


  return (
    <div className="bia-report-container">
      <details className="bia-report-details">
        <summary className="bia-report-summary">
          📊 BIA Report
        </summary>
        <div>
          {/* Report content starts here */}
          <h3 className="bia-report-title">
              Business Impact Assessment Report
          </h3>
          <div className="bia-report-content">
            {/* Executive Summary */}
            <div className="bia-report-section">
              <h4 className="bia-report-section-title">Executive Summary</h4>
              <div className="bia-report-summary-grid">
                <div className="bia-report-summary-item">
                  <span className="bia-report-summary-label">Total Processes Entered:</span>
                  <span className="bia-report-summary-value">{totalProcesses}</span>
                </div>
                <div className="bia-report-summary-item"><span className="bia-report-summary-label">Processes with an impact score:</span><span className="bia-report-summary-value">{scoredProcesses}</span></div>
                <div className="bia-report-summary-item"><span className="bia-report-summary-label">Processes without an impact score:</span><span className="bia-report-summary-value">{totalProcesses - scoredProcesses}</span></div>
                <div className="bia-report-summary-item"><span className="bia-report-summary-label">Unscored general impact fields:</span><span className="bia-report-summary-value">{unscoredFields}</span></div>
                <div className="bia-report-summary-item"><span className="bia-report-summary-label">Incomplete duration assessments:</span><span className="bia-report-summary-value">{incompleteImpacts}</span></div>
                <div className="bia-report-summary-item">
                  <span className="bia-report-summary-label">Business Units Covered:</span>
                  <span className="bia-report-summary-value">{businessUnits.length}</span>
                </div>
                <div className="bia-report-summary-item">
                  <span className="bia-report-summary-label">Critical Processes (Platinum):</span>
                  <span className="bia-report-summary-value bia-report-critical">{criticalProcesses}</span>
                </div>
                <div className="bia-report-summary-item">
                  <span className="bia-report-summary-label">High Priority Processes (Gold):</span>
                  <span className="bia-report-summary-value bia-report-high">{highCriticalityProcesses}</span>
                </div>
              </div>
            </div>

            {/* Recovery Time Objectives */}
            <div className="bia-report-section">
              <h4 className="bia-report-section-title">Recovery Time Analysis</h4>
              <div className="bia-report-rto-grid">
                <div className="bia-report-metric">
                  <span className="bia-report-metric-label">Average MTPD:</span>
                  <span className="bia-report-metric-value">{avgMTPD === "N/A" ? "Not assessed" : `${avgMTPD} hours`}</span>
                </div>
                <div className="bia-report-metric">
                  <span className="bia-report-metric-label">Minimum MTPD:</span>
                  <span className="bia-report-metric-value">{minMTPD === "N/A" ? "Not assessed" : `${minMTPD} hours`}</span>
                </div>
                <div className="bia-report-metric">
                  <span className="bia-report-metric-label">Average RTO:</span>
                  <span className="bia-report-metric-value">{avgRTO === "N/A" ? "Not assessed" : `${avgRTO} hours`}</span>
                </div>
                <div className="bia-report-metric">
                  <span className="bia-report-metric-label">Minimum RTO:</span>
                  <span className="bia-report-metric-value">{minRTO === "N/A" ? "Not assessed" : `${minRTO} hours`}</span>
                </div>
                <div className="bia-report-metric">
                  <span className="bia-report-metric-label">Average RTA:</span>
                  <span className="bia-report-metric-value">{avgRTA === "N/A" ? "Not assessed" : `${avgRTA} hours`} ({rtaValues.length} assessed)</span>
                </div>
                <div className="bia-report-metric">
                  <span className="bia-report-metric-label">Maximum RTA:</span>
                  <span className="bia-report-metric-value">{maxRTAValue === "N/A" ? "Not assessed" : `${maxRTAValue} hours`}</span>
                </div>
                <div className="bia-report-metric">
                  <span className="bia-report-metric-label">Average RPO:</span>
                  <span className="bia-report-metric-value">{avgRPO === "N/A" ? "Not assessed" : `${avgRPO} hours`}</span>
                </div>
                <div className="bia-report-metric">
                  <span className="bia-report-metric-label">Minimum RPO:</span>
                  <span className="bia-report-metric-value">{minRPO === "N/A" ? "Not assessed" : `${minRPO} hours`}</span>
                </div>
                <div className="bia-report-metric">
                  <span className="bia-report-metric-label">Average RPA:</span>
                  <span className="bia-report-metric-value">{avgRPA === "N/A" ? "Not assessed" : `${avgRPA} hours`} ({rpaValues.length} assessed)</span>
                </div>
                <div className="bia-report-metric">
                  <span className="bia-report-metric-label">Maximum RPA:</span>
                  <span className="bia-report-metric-value">{maxRPAValue === "N/A" ? "Not assessed" : `${maxRPAValue} hours`}</span>
                </div>
              </div>
            </div>

            {/* Criticality Distribution */}
            <div className="bia-report-section">
              <h4 className="bia-report-section-title">Process Criticality Distribution</h4>
              
              {/* Donut Chart */}
              <div className="bia-report-criticality-chart">
                <CriticalityDonutChart 
                  key={JSON.stringify(criticalityStats)}
                  data={criticalityStats} 
                  total={totalProcesses}
                  formatCriticalityRating={formatCriticalityRating}
                />
              </div>

              {/* Bar Chart */}
              <div className="bia-report-distribution">
                {Object.entries(criticalityStats)
                  .sort(([a], [b]) => b - a)
                  .map(([rating, count]) => (
                    <div key={rating} className="bia-report-distribution-item">
                      <span className="bia-report-distribution-label">
                        {formatCriticalityRating(rating)}:
                      </span>
                      <span className="bia-report-distribution-value">{count}</span>
                      <div className="bia-report-distribution-bar">
                        <div 
                          className={`bia-report-distribution-fill bia-report-criticality-${rating}`}
                          style={{ width: `${(count / totalProcesses) * 100}%`, backgroundColor: rating === "unassessed" ? "#757575" : undefined }}
                        ></div>
                      </div>
                    </div>
                  ))}
              </div>
            </div>

            {/* Impact Distribution */}
            <div className="bia-report-section">
              <h4 className="bia-report-section-title">Highest Impact Score Distribution</h4>
              <p className="bia-report-section-description">
                Highest assessed score per process, including overall and duration assessments. Missing scores are not treated as zero.
              </p>
              
              {/* Donut Chart */}
              <div className="bia-report-criticality-chart">
                <ImpactDonutChart 
                  key={JSON.stringify(impactStats)}
                  data={impactStats} 
                  total={totalProcesses}
                  formatImpactScore={formatImpactScore}
                />
              </div>

              {/* Bar Chart */}
              <div className="bia-report-distribution">
                {Object.entries(impactStats)
                  .sort(([a], [b]) => b - a)
                  .map(([score, count]) => (
                    <div key={score} className="bia-report-distribution-item">
                      <span className="bia-report-distribution-label">
                        {formatImpactScore(score)}:
                      </span>
                      <span className="bia-report-distribution-value">{count}</span>
                      <div className="bia-report-distribution-bar">
                        <div 
                          className={`bia-report-distribution-fill bia-report-impact-${score}`}
                          style={{ width: `${(count / totalProcesses) * 100}%`, backgroundColor: score === "unassessed" ? "#757575" : undefined }}
                        ></div>
                      </div>
                    </div>
                  ))}
              </div>
              <p className="bia-report-section-description">Each count is the number of processes with that highest category score, including duration assessments.</p>
              <div className="bia-guidance-table-container">
                <table className="bia-report-category-table">
                  <caption>Highest score by category</caption>
                  <thead>
                    <tr>
                      <th scope="col">Category</th>
                      {["1 (Negligible)", "2 (Low)", "3 (Moderate)", "4 (High)", "5 (Critical)", "Not assessed"].map(label => (
                        <th key={label} scope="col">{label}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {categoryStats.map(({ category, counts }) => (
                      <tr key={category}>
                        <th scope="row">{category}</th>
                        {["1", "2", "3", "4", "5", "unassessed"].map(score => (
                          <td key={score} className={counts[score] > 0 ? (score === "unassessed" ? "bia-report-category-unassessed" : `bia-impact-colour-${score}`) : undefined}>{counts[score]}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Business Units */}
            <div className="bia-report-section">
              <h4 className="bia-report-section-title">Business Units Analysed</h4>
              <div className="bia-report-business-units">
                {businessUnits.length > 0 ? (
                  businessUnits.map(unit => (
                    <span key={unit} className="bia-report-business-unit">
                      {unit}
                    </span>
                  ))
                ) : (
                  <span className="bia-report-no-data">No business units specified</span>
                )}
              </div>
            </div>

            {entries.some(entry => criticalPeriods.some(period => entry[period.from] || entry[period.to])) && (
              <div className="bia-report-section">
                <h4 className="bia-report-section-title">Most Critical Business Periods</h4>
                <div className="bia-report-critical-processes">
                  {entries.filter(entry => criticalPeriods.some(period => entry[period.from] || entry[period.to])).map(entry => (
                    <div key={entry.entryId} className="bia-report-critical-process">
                      <div className="bia-report-process-name">{entry.processName || entry.processId}</div>
                      <div className="bia-report-process-details">
                        {criticalPeriods.map(period => (
                          <span key={period.key}>{period.label}: {formatCriticalPeriod(entry, period)}</span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="bia-report-section">
              <h4 className="bia-report-section-title">Availability Targets and Estimated Downtime</h4>
              <p className="bia-report-section-description">{slaDowntimeAssumptions} The estimate is the boundary at the target, not necessarily an allowance for the selected comparison.</p>
              <p className="bia-report-section-description">{measurementTimeZoneAssumptions}</p>
              {entries.some(entry => entry.slaIncludesPlanned) && <p className="bia-report-section-description">{maintenanceOverlapAssumptions}</p>}
              <div className="bia-report-critical-processes">
                {entries.map((entry, index) => (
                  <div key={entry.entryId} className="bia-report-critical-process">
                    <div className="bia-report-process-name">{entry.processName || entry.processId}</div>
                    <div className="bia-report-process-details">
                      <span>Availability target: {formatTarget(entry, "sla")}</span>
                      <span>{entry.slaPeriod || "Month"}: {formatSlaDowntime(entry.sla, entry.slaPeriod || "Month", entry.slaMeasurement)}</span>
                      <span>Measurement: {entry.slaMeasurement || "Time-based"}</span>
                      <span>Window: {entry.slaWindow || "Not specified"}</span>
                      <span>Time zone: {formatMeasurementTimeZone(entry.slaTimezone)}</span>
                      <span>Time zone interpretation: {getMeasurementTimeZoneInfo(entry.slaTimezone).description}</span>
                      <span>Indicator and source: {entry.slaSource || "Not specified"}</span>
                      <span>Scope and exclusions: {entry.slaExclusions || "Not specified"}</span>
                      <span>Planned downtime: {plannedDowntimeLabel(entry)}</span>
                      {entry.slaIncludesPlanned && maintenancePeriods.some(period => entry[period.from] || entry[period.to]) && maintenancePeriods.map(period => (
                        <span key={period.key}>Maintenance window {period.label.toLowerCase()}{period.key === "day" ? " (local)" : ""}: {formatCriticalPeriod(entry, period)}</span>
                      ))}
                      {entry.slaIncludesPlanned && (
                        <span className={overlaps[index].status === "overlap" ? "bia-objective-warning" : undefined}>{overlaps[index].message}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bia-report-section">
              <h4 className="bia-report-section-title">Assessment and Recovery Details</h4>
              {entries.map(entry => (
                <div key={entry.entryId} className="bia-report-critical-process">
                  <div className="bia-report-process-name">{entry.processName || entry.processId}</div>
                  <div className="bia-report-process-details">
                    {Object.entries(targetNames).map(([field, label]) => <span key={field}>{label}: {formatTarget(entry, field)}</span>)}
                    {getOverallImpactMismatch(entry) && <span className="bia-objective-warning">{getOverallImpactMismatch(entry)}</span>}
                    {entry.financialImpact && <span>Financial impact: {entry.financialImpact} {entry.financialImpactCurrencyCode || entry.financialImpactCurrency} {entry.financialImpactBasis || "(basis not specified)"}</span>}
                    {[
                      ["rtaObservationType", "RTA observation"], ["rtaObservationDate", "RTA date"], ["rtaObservationScenario", "RTA scenario"], ["rtaObservationEvidence", "RTA evidence"],
                      ["rpaObservationType", "RPA observation"], ["rpaObservationDate", "RPA date"], ["rpaObservationScenario", "RPA scenario"], ["rpaObservationEvidence", "RPA evidence"],
                      ["assessmentApprover", "Approver"], ["approvalDate", "Approval date"], ["reviewDate", "Next review"], ["overrideRationale", "Override rationale"],
                      ["minimumService", "Minimum service"], ["minimumStaffing", "Minimum staffing"], ["workaround", "Workaround"], ["backlogRecovery", "Backlog recovery"], ["recoverySequence", "Recovery order"],
                    ].map(([field, label]) => entry[field] && <span key={field}>{label}: {entry[field]}</span>)}
                    {entry.impactAssessments.map((assessment, index) => (
                      <span key={assessment.id}>Impact assessment {index + 1}: {assessment.scenario || "Scenario not specified"}; disruption duration assessed: {assessment.durationHours ? `${assessment.durationHours} hours` : "not specified"}; {assessment.category || "Category not specified"}; severity {assessment.score || "not assessed"}; loss {assessment.financialLoss || "not specified"} {assessment.currency} {assessment.lossBasis}; {assessment.notes}
                        {getImpactMismatch(entry, assessment) && <>{" "}<span className="bia-objective-warning">{getImpactMismatch(entry, assessment)}</span></>}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            {/* Critical Process Summary */}
            {criticalProcesses > 0 && (
              <div className="bia-report-section">
                <h4 className="bia-report-section-title">Critical Processes (Platinum Level)</h4>
                <div className="bia-report-critical-processes">
                  {entries
                    .filter(entry => (entry.criticality || "1") === "5")
                    .map(entry => (
                      <div key={entry.entryId} className="bia-report-critical-process">
                        <div className="bia-report-process-name">{entry.processName || entry.processId}</div>
                        <div className="bia-report-process-details">
                          <span>RTO: {formatTarget(entry, "recoveryTimeObjective")}</span>
                          <span>RTA: {formatNumber(entry.recoveryTimeActual) === "N/A" ? "N/A" : `${formatNumber(entry.recoveryTimeActual)}h`}</span>
                          <span>MTPD: {formatTarget(entry, "mtpd")}</span>
                          <span>RPO: {formatTarget(entry, "recoveryPointObjective")}</span>
                          <span>RPA: {formatNumber(entry.recoveryPointActual) === "N/A" ? "N/A" : `${formatNumber(entry.recoveryPointActual)}h`}</span>
                          <span>Unit: {entry.businessUnit || "N/A"}</span>
                        </div>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {/* Recommendations */}
            <div className="bia-report-section">
              <h4 className="bia-report-section-title">Key Recommendations</h4>
              <div className="bia-report-recommendations">
                {criticalProcesses > 0 && (
                  <div className="bia-report-recommendation">
                    <strong>Critical Process Focus:</strong> {criticalProcesses} critical processes require immediate attention for business continuity planning.
                  </div>
                )}
                {tightestRTO !== null && tightestRTO < 4 && (
                  <div className="bia-report-recommendation">
                    <strong>Aggressive Recovery Target:</strong> An RTO upper threshold of {tightestRTO} hours indicates a time-sensitive process requiring robust recovery capabilities.
                  </div>
                )}
                {timeGaps.map(entry => (
                  <div key={`time-${entry.entryId}`} className="bia-report-recommendation">
                    <strong>Recovery time gap:</strong> {entry.processName || entry.processId}: RTA {entry.recoveryTimeActual}h does not meet RTO {entry.rtoSymbol} {entry.recoveryTimeObjective}h.
                  </div>
                ))}
                {tightestRPO !== null && tightestRPO < 1 && (
                  <div className="bia-report-recommendation">
                    <strong>Critical Data Protection:</strong> Review data protection and restoration against the RPO upper threshold of {tightestRPO} hours and the relevant scenarios.
                  </div>
                )}
                {pointGaps.map(entry => (
                  <div key={`point-${entry.entryId}`} className="bia-report-recommendation">
                    <strong>Recovery point gap:</strong> {entry.processName || entry.processId}: RPA {entry.recoveryPointActual}h does not meet RPO {entry.rpoSymbol} {entry.recoveryPointObjective}h.
                  </div>
                ))}
                {missingBusinessUnits > 0 && (
                  <div className="bia-report-recommendation">
                    <strong>Documentation Gap:</strong> {missingBusinessUnits} process(es) have no business unit assigned.
                  </div>
                )}
                <div className="bia-report-recommendation">
                  <strong>Regular Review:</strong> BIA should be reviewed and updated at least annually or when significant business changes occur.
                </div>
              </div>
            </div>
          </div>
        </div>
      </details>
    </div>
  );
};

export default BIAReport;
