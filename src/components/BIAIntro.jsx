import React, { useState, useSyncExternalStore } from "react";
import "./BIA.css";

const subscribeToScroll = (callback) => {
  window.addEventListener('scroll', callback, { passive: true });
  return () => window.removeEventListener('scroll', callback);
};

const isScrolledDown = () => window.scrollY > 200;

const BIAIntro = ({ criticalityDefaults, setCriticalityDefaults, initialCriticalityDefaults, defaultsRef }) => {

  // State for guidance section
  const [showImplementationGuidance, setShowImplementationGuidance] = useState(false);
  
  // Function to scroll to top
  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  };  

  const showBackToTop = useSyncExternalStore(subscribeToScroll, isScrolledDown, () => false);

  return (
    <>
      <details className="bia-intro-details">
        <summary className="bia-intro-summary">
          📚 BIA Guidance and Preparation
        </summary>
        
        <p>A <i>Business Impact Analysis (BIA)</i> is a systematic process for evaluating the potential effects of an interruption to critical business operations as a result of a disaster, accident, or emergency. 
          It is dependent on an inventory of business processes and their interdependencies.</p>

        <div>
          <p>Also see:</p>
          <ul>
            <li>
              <em>
                <a 
                  href="https://www.iso.org/standard/75106.html" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="bia-intro-link"
                  id="bia-intro-iso22301"
                >
                  ISO 22301
                </a>
              </em> - Security and Resilience — Business Continuity Management Systems — Requirements
            </li>
            <li>
              <em>
                <a 
                  href="https://www.iso.org/standard/75107.html" 
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bia-intro-link"
                  id="bia-intro-iso22313"
                >
                  ISO 22313
                </a>
              </em> - Security and Resilience — Business Continuity Management Systems — Guidance on the use of ISO 22301
            </li>
            <li>
              <em>
                <a 
                  href="https://www.iso.org/standard/79000.html" 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="bia-intro-link"
                  id="bia-intro-iso22317"
                >
                  ISO/TS 22317
                </a>
              </em> - Security and Resilience — Business Continuity Management Systems — Guidelines for Business Impact Analysis
            </li>
          </ul>
          
          <p><b>Before commencing the BIA process:</b></p>
          <ul>
            <li>Identify the context, scope and objectives of the BIA.</li>
            <li>Identify and document the business processes and their interdependencies.</li>
            <li>Define and communicate the roles and responsibilities of the BIA team:
              <ul>
                <li><b>BIA Leader:</b> Responsible for overseeing the BIA process and ensuring its alignment with business objectives and obtaining approval of the BIA outcomes from management.</li>
                <li><b>Activity Owner:</b> Responsible for providing detailed information about the business processes and their dependencies.</li>
                <li><b>Subject Matter Experts (SMEs):</b> Provide expertise and insights into specific business areas and processes.</li>
              </ul>
            </li>
            <li>Obtain leadership commitment and have adequate resources allocated.</li>
          </ul>
          <p><b>Performing the BIA:</b></p>
          <ul>
            <li>Engage stakeholders and subject matter experts.</li>
            <li>Identify and document the potential impacts of disruptions to the business processes.</li>
            <li>Assess severity, not likelihood, at relevant disruption durations (for example 4 hours, 24 hours, 72 hours and one week) and during the most important periods of activity. Define organisation-specific thresholds for each impact category and duration.</li>
            <li>Disruption duration assessed is the length of disruption at which you assess the impact, not the predicted incident duration or time spent recovering.</li>
            <li>For example, operational thresholds might distinguish a short delay from missed service deadlines; financial thresholds might use organisation-specific loss bands. Record the duration in the impact notes.</li>
            <li>For financial impacts, distinguish cumulative loss from loss per hour or other period and record the time horizon in the impact notes.</li>
            <li>Consider both quantitative and qualitative factors in the assessment.</li>
            <li>Validate the assessment with stakeholders and subject matter experts.</li>
            <li>Document the findings and recommendations for business continuity planning.</li>
            <li>Obtain approval of the BIA outcomes from management.</li>
          </ul>

          <p><b>Impact Score</b></p>
          <p>Assess the potential impact of disruptions to business processes using a graded scale:</p>
          <ul>
            <li><b>1: Negligible</b> - no significant impact</li>
            <li><b>2: Low</b> - minor impact</li>
            <li><b>3: Moderate</b> - noticeable impact</li>
            <li><b>4: High</b> - significant impact</li>
            <li><b>5: Critical</b> - major impact on the organisation</li>
          </ul>

          <p>Scores start as not assessed. The highest assessed score, including the overall score and duration assessments, determines the initial criticality. An assessor can also select criticality manually; changing a score recalculates it. Defaults are provisional, and manually edited targets are retained when scores or criticality change. Each target has its own comparison and acceptance status.</p>

          <p>It is important to note that the BIA is an iterative process and should be revisited regularly to ensure it remains aligned with the business objectives and the changing environment. 
              These requirements feed into the overall risk assessment process and the Business Continuity Planning (BCP) process.</p>
          <p><b>Non-Functional Requirements (NFRs)</b> that are informed by the criticality levels:</p>
          <p><i>Set provisional MTPD, RTO, RPO and availability defaults for each criticality level. Validate each target against the assessed process and scenarios.</i></p>

          <div className="bia-intro-section">
            <div className="bia-intro-table-wrapper">
              {/* Outer wrapper for horizontal scroll so that scroll bar does not hide the last row - works for Chrome and Edge, not for Firefox */}
              <div className="bia-intro-table-scroll">
                <table className="bia-intro-table" ref={defaultsRef}>
                  <caption>Criticality Defaults</caption>
                  <thead>
                    <tr className="bia-intro-table-header">
                      <th scope="col" className="bia-intro-table-th">Criticality</th>
                      <th scope="col" className="bia-intro-table-th">MTPD (hours)</th>
                      <th scope="col" className="bia-intro-table-th">RTO (hours)</th>
                      <th scope="col" className="bia-intro-table-th">RPO (hours)</th>
                      <th scope="col" className="bia-intro-table-th">Availability (%)</th>
                      <th scope="col" className="bia-intro-table-th">Period</th>
                      <th scope="col" className="bia-intro-table-th">Incl. Planned?</th>
                    </tr>
                  </thead>
                  <tbody>
                  {Object.entries(criticalityDefaults).reverse().map(([level, defaults]) => (
                    <tr key={level} className="bia-intro-table-row">
                      <th scope="row" className={`bia-criticality-colour-${level} bia-intro-table-td`}>
                        {level} ({level === "1" ? "Negligible / Tier 5" : level === "2" ? "Bronze / Tier 4" : level === "3" ? "Silver / Tier 3" : level === "4" ? "Gold / Tier 2" : "Platinum / Tier 1"})
                      </th>
                      <td className={`bia-criticality-colour-${level} bia-intro-table-td`}>
                        <div className="bia-intro-cell-content">
                          <select
                            value={defaults.mtpdSymbol || "="}
                            onChange={e => setCriticalityDefaults(prev => ({
                              ...prev,
                              [level]: { ...prev[level], mtpdSymbol: e.target.value }
                            }))}
                            className="bia-intro-symbol-select"
                            id={`bia-intro-mtpd-symbol-${level}`}
                          >
                            <option value="<">&lt;</option>
                            <option value="≤">&#8804;</option>
                            <option value="=">=</option>
                            <option value=">">&gt;</option>
                            <option value="≥">&#8805;</option>
                          </select>
                          <input
                            type="number"
                            value={defaults.mtpd}
                            onChange={e => setCriticalityDefaults(prev => ({
                              ...prev,
                              [level]: { ...prev[level], mtpd: e.target.value }
                            }))}
                            className="bia-intro-input"
                            id={`bia-intro-mtpd-${level}`}
                          />
                        </div>
                      </td>
                      <td className={`bia-criticality-colour-${level} bia-intro-table-td`}>
                        <div className="bia-intro-cell-content">
                          <select
                            value={defaults.rtoSymbol || "="}
                            onChange={e => setCriticalityDefaults(prev => ({
                              ...prev,
                              [level]: { ...prev[level], rtoSymbol: e.target.value }
                            }))}
                            className="bia-intro-symbol-select"
                            id={`bia-intro-rto-symbol-${level}`}
                          >
                            <option value="<">&lt;</option>
                            <option value="≤">&#8804;</option>
                            <option value="=">=</option>
                            <option value=">">&gt;</option>
                            <option value="≥">&#8805;</option>
                          </select>
                          <input
                            type="number"
                            value={defaults.rto}
                            onChange={e => setCriticalityDefaults(prev => ({
                              ...prev,
                              [level]: { ...prev[level], rto: e.target.value }
                            }))}
                            className="bia-intro-input"
                            id={`bia-intro-rto-${level}`}
                          />
                        </div>
                      </td>
                      <td className={`bia-criticality-colour-${level} bia-intro-table-td`}>
                        <div className="bia-intro-cell-content">
                          <select
                            value={defaults.rpoSymbol || "="}
                            onChange={e => setCriticalityDefaults(prev => ({
                              ...prev,
                              [level]: { ...prev[level], rpoSymbol: e.target.value }
                            }))}
                            className="bia-intro-symbol-select"
                            id={`bia-intro-rpo-symbol-${level}`}
                          >
                            <option value="<">&lt;</option>
                            <option value="≤">&#8804;</option>
                            <option value="=">=</option>
                            <option value=">">&gt;</option>
                            <option value="≥">&#8805;</option>
                          </select>
                          <input
                            type="number"
                            value={defaults.rpo}
                            onChange={e => setCriticalityDefaults(prev => ({
                              ...prev,
                              [level]: { ...prev[level], rpo: e.target.value }
                            }))}
                            className="bia-intro-input"
                            id={`bia-intro-rpo-${level}`}
                          />
                        </div>
                      </td>
                      <td className={`bia-criticality-colour-${level} bia-intro-table-td`}>
                        <div className="bia-intro-cell-content">
                          <select
                            value={defaults.slaSymbol || "="}
                            onChange={e => setCriticalityDefaults(prev => ({
                              ...prev,
                              [level]: { ...prev[level], slaSymbol: e.target.value }
                            }))}
                            className="bia-intro-symbol-select"
                            id={`bia-intro-sla-symbol-${level}`}
                          >
                            <option value="<">&lt;</option>
                            <option value="≤">&#8804;</option>
                            <option value="=">=</option>
                            <option value=">">&gt;</option>
                            <option value="≥">&#8805;</option>
                          </select>
                          <input
                            type="text"
                            value={defaults.sla}
                            onChange={e => setCriticalityDefaults(prev => ({
                              ...prev,
                              [level]: { ...prev[level], sla: e.target.value }
                            }))}
                            className="bia-intro-input"
                            id={`bia-intro-sla-${level}`}
                          />
                        </div>
                      </td>
                      <td className={`bia-criticality-colour-${level} bia-intro-table-td`}>
                        <select
                          value={defaults.slaPeriod || "Month"}
                          onChange={(e) => setCriticalityDefaults(prev => ({
                            ...prev,
                            [level]: { ...prev[level], slaPeriod: e.target.value }
                          }))}
                          className="bia-intro-select"
                          id={`bia-intro-sla-period-${level}`}
                        >
                          <option value="Day">Day</option>
                          <option value="Week">Week</option>
                          <option value="Month">Month</option>
                          <option value="Quarter">Quarter</option>
                          <option value="Year">Year</option>
                        </select>
                      </td>
                      <td className={`bia-criticality-colour-${level} bia-intro-table-td bia-intro-checkbox-cell`}>
                        <select
                          value={defaults.slaPlannedAssessed ? (defaults.slaIncludesPlanned ? "Included" : "Excluded") : ""}
                          onChange={(e) => setCriticalityDefaults(prev => ({
                            ...prev,
                            [level]: { ...prev[level], slaIncludesPlanned: e.target.value === "Included", slaPlannedAssessed: e.target.value !== "" }
                          }))}
                          className="bia-intro-select"
                          id={`bia-intro-sla-includes-planned-${level}`}
                          aria-label={`Criticality ${level} planned downtime`}
                        >
                          <option value="">Not assessed</option>
                          <option value="Included">Included</option>
                          <option value="Excluded">Excluded</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCriticalityDefaults(initialCriticalityDefaults)}
            className="bia-intro-reset-button"
            id="bia-intro-reset-button"
          >
            Reset to Initial Defaults
          </button>

          <p><b>Note:</b> These Non-Functional Requirements (NFRs) are naive blunt instruments that do not usually account for the scenarios that they are meant to address or those that they don&apos;t address, 
          whether they are applicable equally or not for nodal scoped events, locale scoped events, or regional scoped events, or for outages vs data corruption, etc.</p>

          <p><b>MTPD (Maximum Tolerable Period of Disruption):</b> The duration after which the impact of a disruption to a business process becomes unacceptable.</p>

          <p><b>RTO (Recovery Time Objective):</b> The target time from disruption to restoration of a defined minimum acceptable level of service. Specify the start and end points and review whether it leaves sufficient margin before the MTPD.</p>

          <p><b>RPO (Recovery Point Objective):</b> The maximum acceptable age of recovered data, measured backwards from the disruption.</p>

          <p>RTOs and RPOs represent business-defined recovery objectives. In contrast, Recovery Time Actuals (RTAs) and Recovery Point Actuals (RPAs) are the empirical values recorded and assessed for a specific test or incident. 
              These actuals may deviate significantly—either exceeding or undershooting—the targeted objectives. RTAs and RPAs are often mistakenly conflated with RTOs and RPOs, but they serve different purposes in the BCP process.</p>

          <p><b>Availability measurement:</b> An SLI (service level indicator) measures service behaviour; an SLO is a target for that indicator. An SLA is an agreement containing service commitments and any applicable remedies. Agreements can be internal or external. Define the measurement point, eligible time or requests, data source, calendar or rolling window, time zone, reset cadence and exclusions.</p>
          <p>For measurement, enter an IANA area/city such as Australia/Sydney, a fixed UTC offset such as UTC+10:00, or a supported fixed code such as AEST or AEDT. AEST and AEDT do not automatically switch; an IANA zone can describe regional daylight-saving rules. The measurement zone is recorded only: downtime estimates and local-time maintenance overlap do not calculate daylight-saving transitions.</p>
          <p>For a time-based indicator, availability can be calculated as (eligible time minus counted unavailable time) divided by eligible time. Request-based indicators instead use eligible and successful requests. The estimated downtime below assumes continuous eligible time and does not determine contractual entitlement.</p>

          <p><b>Service Level Objectives (SLO) vs Service Level Agreements (SLA):</b></p>
          <div className="bia-guidance-table-container">
            <table className="bia-comparison-table">
              <caption>Service Level Objectives (SLO) vs Service Level Agreements (SLA)</caption>
              <thead>
                <tr className="bia-comparison-table-header">
                  <th scope="col" className="bia-comparison-table th">Aspect</th>
                  <th scope="col" className="bia-comparison-table th">SLO (Service Level Objective)</th>
                  <th scope="col" className="bia-comparison-table th">SLA (Service Level Agreement)</th>
                </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row" className="bia-comparison-table td bia-comparison-table-bold">Definition</th>
                <td className="bia-comparison-table td">Target for a measured service indicator</td>
                <td className="bia-comparison-table td">Agreement containing service commitments</td>
              </tr>
              <tr className="bia-comparison-table-row-alt">
                <th scope="row" className="bia-comparison-table td bia-comparison-table-bold">Audience</th>
                <td className="bia-comparison-table td">Internal or external stakeholders</td>
                <td className="bia-comparison-table td">Parties to an internal or external agreement</td>
              </tr>
              <tr>
                <th scope="row" className="bia-comparison-table td bia-comparison-table-bold">Consequences</th>
                <td className="bia-comparison-table td">Performance management and process improvement</td>
                <td className="bia-comparison-table td">Remedies or consequences as agreed, if applicable</td>
              </tr>
              <tr className="bia-comparison-table-row-alt">
                <th scope="row" className="bia-comparison-table td bia-comparison-table-bold">Flexibility</th>
                <td className="bia-comparison-table td">Can be adjusted based on operational needs</td>
                <td className="bia-comparison-table td">Changes depend on the agreement</td>
              </tr>
            </tbody>
          </table>
          </div>

          <p><b>Time-based availability downtime reference:</b> Estimates assume continuous measurement, a 365-day year and a month of 365/12 days; values are rounded.</p>
          <div className="bia-guidance-table-container">
            <table className="bia-downtime-table">
              <caption>Availability Downtime Reference</caption>
              <thead>
                <tr className="bia-downtime-table-header">
                  <th scope="col" className="bia-downtime-table th">Availability Percentage</th>
                  <th scope="col" className="bia-downtime-table th">Common Name</th>
                  <th scope="col" className="bia-downtime-table th">Downtime Per Day</th>
                  <th scope="col" className="bia-downtime-table th">Downtime Per Week</th>
                  <th scope="col" className="bia-downtime-table th">Downtime Per Month</th>
                  <th scope="col" className="bia-downtime-table th">Downtime Per Year</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row" className="bia-downtime-table td bia-downtime-table-bold">90%</th>
                  <td className="bia-downtime-table td">&quot;one nine&quot;</td>
                  <td className="bia-downtime-table td">2.4 hours</td>
                  <td className="bia-downtime-table td">16.8 hours</td>
                  <td className="bia-downtime-table td">73 hours</td>
                  <td className="bia-downtime-table td">36.5 days</td>
                </tr>
                <tr className="bia-downtime-table-row-alt">
                  <th scope="row" className="bia-downtime-table td bia-downtime-table-bold">95%</th>
                  <td className="bia-downtime-table td">&quot;one nine five&quot;</td>
                  <td className="bia-downtime-table td">1.2 hours</td>
                  <td className="bia-downtime-table td">8.4 hours</td>
                  <td className="bia-downtime-table td">36.5 hours</td>
                  <td className="bia-downtime-table td">18.3 days</td>
                </tr>
                <tr>
                  <th scope="row" className="bia-downtime-table td bia-downtime-table-bold">99%</th>
                  <td className="bia-downtime-table td">&quot;two nines&quot;</td>
                  <td className="bia-downtime-table td">14.4 minutes</td>
                  <td className="bia-downtime-table td">1.68 hours</td>
                  <td className="bia-downtime-table td">7.3 hours</td>
                  <td className="bia-downtime-table td">3.65 days</td>
                </tr>
                <tr className="bia-downtime-table-row-alt">
                  <th scope="row" className="bia-downtime-table td bia-downtime-table-bold">99.9%</th>
                  <td className="bia-downtime-table td">&quot;three nines&quot;</td>
                  <td className="bia-downtime-table td">1.44 minutes</td>
                  <td className="bia-downtime-table td">10.08 minutes</td>
                  <td className="bia-downtime-table td">43.8 minutes</td>
                  <td className="bia-downtime-table td">8.76 hours</td>
                </tr>
                <tr>
                  <th scope="row" className="bia-downtime-table td bia-downtime-table-bold">99.95%</th>
                  <td className="bia-downtime-table td">&quot;three nines five&quot;</td>
                  <td className="bia-downtime-table td">43.2 seconds</td>
                  <td className="bia-downtime-table td">5.04 minutes</td>
                  <td className="bia-downtime-table td">21.9 minutes</td>
                  <td className="bia-downtime-table td">4.38 hours</td>
                </tr>
              </tbody>
            </table>
          </div>

          <p><i>Note: Availability SLOs (and SLAs) should explicitly define the measurement window; the period during which service availability is tracked, along with the reset cadence for the metric. This is often missing in Availability SLOs and SLAs.</i></p>
          <p>Specify whether planned downtime is counted and document any other exclusions separately.</p>
          
          <div className="bia-guidance-container">
            <div
              className="bia-guidance-toggle"
              onClick={() => setShowImplementationGuidance(!showImplementationGuidance)}
            >
              <h3 className="bia-guidance-title">
                Illustrative Technical Implementation Strategies
              </h3>
              <span className="bia-guidance-toggle-icon">
                {showImplementationGuidance ? "−" : "+"}
              </span>
            </div>

            {showImplementationGuidance && (
              <div className="bia-guidance-content">
                <p>These are illustrative options, not prescriptions for a particular availability target, RTO or RPO. Choose and test a design against scenarios, dependencies, service levels, data consistency, cost and recovery evidence.</p>

                <p><i><b>Important:</b> The technical solutions and strategies outlined below are subject to organisational budget constraints and resource availability. 
                Some business objectives may not be technically or economically achievable within current budget allocations. 
                It is essential to align SLA requirements with realistic budget expectations and consider phased implementation approaches where immediate full compliance may not be feasible.</i></p>

                <h4>Implementation Strategy Details:</h4>

                <p><b>Basic Backup & Restore:</b></p>
                <ul>
                  <li>Scheduled backups to local/cloud storage</li>
                  <li>Manual restoration procedures with documented runbooks</li>
                  <li>Single application instance with minimal redundancy</li>
                  <li>Cost-effective for non-critical systems</li>
                </ul>

                <p><b>Cold Standby:</b></p>
                <ul>
                  <li>Pre-configured standby environment (powered off)</li>
                  <li>Regular backup testing and validation</li>
                  <li>Automated deployment scripts and infrastructure as code</li>
                  <li>Designated DR site with spare capacity</li>
                </ul>

                <p><b>Warm Standby:</b></p>
                <ul>
                  <li>Secondary system running with periodic data synchronisation</li>
                  <li>Load balancer for traffic distribution and health checks</li>
                  <li>Automated failover with manual confirmation</li>
                  <li>Database clustering or replication lag acceptable</li>
                </ul>

                <p><b>Hot Standby:</b></p>
                <ul>
                  <li>Active-passive or active-active cluster configuration</li>
                  <li>Real-time or near-real-time data replication</li>
                  <li>Automatic failover without human intervention</li>
                  <li>Shared storage or synchronous database replication</li>
                  <li>Network redundancy and multiple connection paths</li>
                </ul>

                <p><b>Cross-Site Failover:</b></p>
                <ul>
                  <li>Geographically distributed deployment across data centres</li>
                  <li>Synchronous replication can reduce data loss for covered failures, subject to design and tested behaviour</li>
                  <li>Advanced monitoring and automated health checks</li>
                  <li>Network-level redundancy and carrier diversity</li>
                  <li>Coordinated failover orchestration</li>
                </ul>

                <p><b>Regional Failover:</b></p>
                <ul>
                  <li>Multi-region deployment with global load balancing</li>
                  <li>Consensus-based systems (Raft, PBFT) for consistency</li>
                  <li>Chaos engineering and fault injection testing</li>
                  <li>Advanced telemetry and predictive monitoring</li>
                  <li>Automated remediation and self-healing capabilities</li>
                </ul>

                <h4>Key Implementation Considerations:</h4>

                <p><b>Data Consistency:</b> Under a network partition, distributed systems may face trade-offs between CAP consistency and CAP availability. CAP availability is not the same measure as operational uptime; choose consistency and availability objectives for the relevant scenarios.</p>

                <p><b>Testing and Validation:</b> Regular disaster recovery testing is critical. Higher SLA targets require more frequent and comprehensive testing scenarios.</p>

                <p><b>Monitoring and Observability:</b> Implement comprehensive monitoring, alerting, and observability solutions proportional to your SLA requirements.</p>

                <p><b>Cost Optimisation:</b> Balance business requirements with infrastructure costs. Consider hybrid approaches where different components have different availability requirements.</p>

                <p><b>Vendor Selection:</b> Cloud providers offer various SLA guarantees. Ensure vendor commitments align with your business requirements and include appropriate penalty clauses.</p>

                <h4>System Availability Calculations:</h4>

                <p><b>Component Dependency Models:</b></p>
                <ul>
                  <li><b>Serial Dependencies (Chain):</b> Overall availability = <code>A₁ × A₂ × A₃ × ... × Aₙ</code> (where A is availability of each component)</li>
                  <li><b>Parallel Redundancy:</b> Overall availability = <code>1 - ((1 - A₁) × (1 - A₂) × ... × (1 - Aₙ))</code> for redundant components</li>
                  <li><b>Mixed Architecture:</b> Combination of serial and parallel calculations based on system design</li>
                </ul>

                <p><b>Practical Examples:</b></p>
                <ul>
                  <li><b>Single Path System:</b> Web server (99.9%) → Database (99.9%) → Storage (99.9%) = 99.7% overall availability</li>
                  <li><b>Load Balanced Web Tier:</b> Two web servers (99.9% each) in parallel = 99.9999% web tier availability</li>
                  <li><b>Complete System:</b> Redundant web tier (99.9999%) → Single database (99.9%) = 99.8999% overall</li>
                  <li><b>Full Redundancy:</b> Redundancy can improve availability, but shared dependencies and failover behaviour limit the result</li>
                </ul>

                <p><b>Key Considerations:</b></p>
                <ul>
                  <li><b>Weakest Link:</b> Non-redundant components become the limiting factor for overall system availability</li>
                  <li><b>Shared Dependencies:</b> Common infrastructure (power, network, storage) can negate redundancy benefits</li>
                  <li><b>Failover Time:</b> Detection and switchover time affects actual experienced availability</li>
                  <li><b>Maintenance Windows:</b> Redundancy can enable maintenance without service impact when the design and procedures support it</li>
                  <li><b>Cost vs Benefit:</b> Evaluate the cost and benefit of each design against the requirements and observed risks</li>
                </ul>

                <p><i><b>Note:</b> These calculations assume independent failures and perfect failover mechanisms. Real-world scenarios may include correlated failures, partial degradation, and cascading failures that can significantly impact actual availability.</i></p>

                <h4>Software Deployment and Patching Considerations:</h4>

                <p><b>Example deployment strategies:</b></p>
                <ul>
                  <li>Scheduled deployment windows and documented rollback</li>
                  <li>Blue-green or rolling deployments, canaries and feature flags</li>
                  <li>Automated rollback and, where justified, multi-region deployment orchestration</li>
                </ul>

                <p><b>Patching and Security Updates:</b></p>
                <ul>
                  <li><b>Critical Security Patches:</b> Must be deployable within emergency change windows regardless of SLA tier</li>
                  <li><b>Regular Updates:</b> Higher SLA tiers require automated testing pipelines and staged deployment processes</li>
                  <li><b>Operating System Patches:</b> Container-based deployments enable immutable patching strategies</li>
                  <li><b>Database Schema Changes:</b> Require backward-compatible migrations and online schema change tools for high SLA environments</li>
                </ul>

                <h4>Risk Mitigation: Backups vs Replication Strategies:</h4>

                <p><b>Backup Strategies - Protection Against:</b></p>
                <ul>
                  <li><b>Data Corruption:</b> Logical corruption, application bugs writing bad data, ransomware attacks</li>
                  <li><b>Human Error:</b> Accidental deletions, incorrect data modifications, configuration mistakes</li>
                  <li><b>Long-term Data Retention:</b> Compliance requirements, historical analysis, audit trails</li>
                  <li><b>Point-in-time Recovery:</b> Restore to a supported recovery point before an incident, within retention and technology limits</li>
                  <li><b>Cross-region Disasters:</b> Geographic diversification of backup storage locations</li>
                </ul>

                <p><b>Replication Strategies - Protection Against:</b></p>
                <ul>
                  <li><b>Hardware Failures:</b> Server crashes, disk failures, network outages, power failures</li>
                  <li><b>Site-level Disasters:</b> Fire, flood, earthquake, facility-wide power loss</li>
                  <li><b>Planned Maintenance:</b> Depending on design, updates and hardware or facility maintenance may cause less interruption</li>
                  <li><b>Performance Scaling:</b> Read replicas for load distribution, geographic performance optimisation</li>
                  <li><b>High Availability:</b> Failover can reduce interruption, subject to detection, orchestration and testing</li>
                </ul>

                <p><b>Combined Strategy Considerations:</b></p>
                <ul>
                  <li><b>Replication ≠ Backup:</b> Replication can propagate corruption; backups provide point-in-time recovery</li>
                  <li><b>3-2-1 Rule:</b> 3 copies of data, 2 different media types, 1 offsite location</li>
                  <li><b>Recovery Testing:</b> Both backup restoration and failover procedures must be regularly tested</li>
                  <li><b>RTO and RPO:</b> Both replication and backup design affect recovery time and data loss; validate both against each scenario</li>
                  <li><b>Cost Implications:</b> Replication requires ongoing infrastructure costs; backups have storage and testing costs</li>
                </ul>

                <p><b>Risk Scenarios Requiring Different Approaches:</b></p>
                <ul>
                  <li><b>Malicious Insider Attack:</b> Requires offline, immutable backups with access controls</li>
                  <li><b>Application Logic Bugs:</b> Need point-in-time backups before corruption propagates to replicas</li>
                  <li><b>Natural Disasters:</b> Geographic replication and geographically separated backups can support recovery; validate failover and restoration times</li>
                  <li><b>Compliance Violations:</b> Backups support data forensics and regulatory investigation requirements</li>
                  <li><b>Vendor Lock-in:</b> Platform-agnostic backup formats enable migration strategies</li>
                </ul>

                <p><i>Note: These are general guidelines. Specific implementations should be tailored to your technology stack, compliance requirements, and business constraints. Consider engaging with solution architects and reliability engineers for detailed system design.</i></p>
              </div>
            )}
          </div>

          <p><b>Dependencies and Obligations:</b></p>
          <p>Identify and document the dependencies and obligations related to the business processes. These may contribute towards planning and executing effective business continuity strategies and the recovery from any process disruptions.</p>
          
          <p>It is important to regularly review and update the NFRs to ensure that they remain relevant and effective in addressing the evolving business landscape.</p>

          <p><b>Disclaimer:</b> The information provided here is for general informational purposes only and will require adaptation for specific businesses and maturity capabilities and is not intended as legal advice. 
            Please consult with a qualified legal professional for specific legal advice tailored to your situation.</p>
          <hr />
        </div>
      </details>
      {showBackToTop && (
        <button
          type="button"
          onClick={scrollToTop}
          className="bia-back-to-top-button bia-back-to-top-floating"
          title="Back to top of page"
          aria-label="Back to top"
        >
          ↑
        </button>
      )}
    </>
  );
};

export default BIAIntro;
