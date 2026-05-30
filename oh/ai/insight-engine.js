// OHP AI — Health Insight Engine
// Master orchestrator for occupational health AI analysis.
// Coordinates risk scoring, pattern detection, recommendations.
// Read-only. All output is advisory. No diagnoses. No medical claims.

import { storage, SSOT_KEYS, rawLog } from "../core/storage.js";
import { calculateRiskScore } from "./risk.js";

// ─────────────────────────────────────────────
// EMPLOYEE INSIGHT GENERATOR
// ─────────────────────────────────────────────

export function generateEmployeeInsight(employeeId) {
  const checkins   = (storage.get(SSOT_KEYS.CHECKINS)  || []).filter(c => c.employee_id === employeeId);
  const incidents  = (storage.get(SSOT_KEYS.INCIDENTS) || []).filter(i => i.employee_id === employeeId);
  const absences   = (storage.get(SSOT_KEYS.ABSENCES)  || []).filter(a => a.employee_id === employeeId);
  const compliance = (storage.get(SSOT_KEYS.COMPLIANCE)|| []).filter(c => c.employee_id === employeeId);

  if (checkins.length === 0) {
    return _emptyEmployeeReport(employeeId);
  }

  const recent = checkins.slice(-14); // last 14 check-ins
  const now    = new Date();
  const d30    = new Date(now - 30 * 86400000);
  const d60    = new Date(now - 60 * 86400000);

  const patterns = {
    sampleSize: checkins.length,
    fatigue:    { avg: _avg(recent, "fatigue_score") },
    stress:     { avg: _avg(recent, "stress_score") },
    sleep:      { avg: _avg(recent, "sleep_quality") },
    wellbeing:  { avg: _avg(recent, "wellbeing_score"), trending: _trend(recent, "wellbeing_score") },
    incidents:  { count30d: incidents.filter(i => new Date(i.date) >= d30).length },
    absences:   { count60d: absences.filter(a => new Date(a.start_date) >= d60).length },
    compliance: { failed: compliance.filter(c => c.status === "non_compliant").length },
    anomalies:  _detectAnomalies(recent)
  };

  const riskResult = calculateRiskScore(patterns);

  return {
    employee_id:  employeeId,
    analysed_at:  new Date().toISOString(),
    sampleSize:   checkins.length,
    patterns,
    riskScore:    riskResult.score,
    riskResult,
    summary:      _buildSummary(patterns, riskResult),
    insights:     _buildInsights(patterns, riskResult),
    suggestions:  _buildSuggestions(patterns, riskResult)
  };
}

// ─────────────────────────────────────────────
// DEPARTMENT ANALYSIS
// ─────────────────────────────────────────────

export function generateDepartmentInsight(departmentId) {
  const employees = (storage.get(SSOT_KEYS.EMPLOYEES) || [])
    .filter(e => e.department_id === departmentId);
  
  if (!employees.length) return { department_id: departmentId, employees: 0, avgRisk: 0, ragLevel: "green", insights: [] };

  const reports = employees.map(e => generateEmployeeInsight(e.id));
  const avgRisk = Math.round(reports.reduce((s, r) => s + r.riskScore, 0) / reports.length);
  const red     = reports.filter(r => r.riskResult.severity === "red").length;
  const amber   = reports.filter(r => r.riskResult.severity === "amber").length;

  return {
    department_id: departmentId,
    employees:     employees.length,
    avgRisk,
    ragLevel:      avgRisk >= 70 ? "red" : avgRisk >= 40 ? "amber" : "green",
    highRisk:      red,
    medRisk:       amber,
    lowRisk:       reports.length - red - amber,
    insights: [
      `${employees.length} employees analysed across ${reports.length} profiles`,
      `Average risk score: ${avgRisk}/100`,
      red > 0 ? `⚠️ ${red} employee(s) at HIGH RISK — immediate review recommended` : null,
      amber > 0 ? `${amber} employee(s) at MODERATE RISK — monitoring advised` : null
    ].filter(Boolean)
  };
}

// ─────────────────────────────────────────────
// FULL PLATFORM ANALYSIS
// ─────────────────────────────────────────────

export function runFullAnalysis() {
  const employees    = storage.get(SSOT_KEYS.EMPLOYEES)   || [];
  const departments  = storage.get(SSOT_KEYS.DEPARTMENTS) || [];
  const checkins     = storage.get(SSOT_KEYS.CHECKINS)    || [];
  const incidents    = storage.get(SSOT_KEYS.INCIDENTS)   || [];
  const absences     = storage.get(SSOT_KEYS.ABSENCES)    || [];
  const compliance   = storage.get(SSOT_KEYS.COMPLIANCE)  || [];

  const employeeReports   = employees.map(e => generateEmployeeInsight(e.id));
  const departmentReports = departments.map(d => generateDepartmentInsight(d.id));

  const totalRisk   = employeeReports.reduce((s, r) => s + r.riskScore, 0);
  const avgRisk     = employees.length ? Math.round(totalRisk / employees.length) : 0;
  const redCount    = employeeReports.filter(r => r.riskResult?.severity === "red").length;
  const amberCount  = employeeReports.filter(r => r.riskResult?.severity === "amber").length;

  const now = new Date();
  const d30 = new Date(now - 30 * 86400000);
  const recentCheckins  = checkins.filter(c => new Date(c.date) >= d30);
  const recentIncidents = incidents.filter(i => new Date(i.date) >= d30);
  const recentAbsences  = absences.filter(a => new Date(a.start_date) >= d30);

  const result = {
    generatedAt:       new Date().toISOString(),
    totalEmployees:    employees.length,
    avgPlatformRisk:   avgRisk,
    platformRagLevel:  avgRisk >= 70 ? "red" : avgRisk >= 40 ? "amber" : "green",
    highRiskCount:     redCount,
    moderateRiskCount: amberCount,
    lowRiskCount:      employees.length - redCount - amberCount,
    recentCheckins:    recentCheckins.length,
    recentIncidents:   recentIncidents.length,
    recentAbsences:    recentAbsences.length,
    complianceRate:    _calcComplianceRate(compliance),
    departmentReports,
    topRiskEmployees:  employeeReports.sort((a,b) => b.riskScore - a.riskScore).slice(0, 10),
    platformInsights:  _buildPlatformInsights({
      avgRisk, redCount, amberCount, employees, recentIncidents,
      recentAbsences, compliance
    })
  };

  rawLog("AI_FULL_ANALYSIS_RUN", {
    totalEmployees: employees.length,
    highRisk: redCount,
    avgRisk
  }, "AI");

  return result;
}

// ─────────────────────────────────────────────
// FATIGUE ANALYSIS
// ─────────────────────────────────────────────

export function generateFatigueAnalysis() {
  const checkins  = storage.get(SSOT_KEYS.CHECKINS) || [];
  const employees = storage.get(SSOT_KEYS.EMPLOYEES) || [];

  const highFatigue = checkins.filter(c => c.fatigue_score >= 7);
  const avgFatigue  = _avg(checkins, "fatigue_score");

  const byEmployee = {};
  highFatigue.forEach(c => {
    if (!byEmployee[c.employee_id]) byEmployee[c.employee_id] = 0;
    byEmployee[c.employee_id]++;
  });

  const chronic = Object.entries(byEmployee)
    .filter(([, count]) => count >= 3)
    .map(([id, count]) => ({ employee_id: id, high_fatigue_days: count }))
    .sort((a, b) => b.high_fatigue_days - a.high_fatigue_days);

  return {
    generatedAt:     new Date().toISOString(),
    avgFatigueScore: avgFatigue,
    highFatigueRate: checkins.length ? Math.round((highFatigue.length / checkins.length) * 100) : 0,
    chronicCases:    chronic.length,
    topChronic:      chronic.slice(0, 10),
    insights: [
      `Platform average fatigue score: ${avgFatigue}/10`,
      `${highFatigue.length} check-ins recorded high fatigue (≥7)`,
      chronic.length > 0 ? `${chronic.length} employee(s) showing chronic fatigue pattern` : "No chronic fatigue patterns detected"
    ]
  };
}

// ─────────────────────────────────────────────
// STRESS ANALYSIS
// ─────────────────────────────────────────────

export function generateStressAnalysis() {
  const checkins = storage.get(SSOT_KEYS.CHECKINS) || [];
  const highStress = checkins.filter(c => c.stress_score >= 7);
  const avgStress  = _avg(checkins, "stress_score");

  const byEmployee = {};
  highStress.forEach(c => {
    if (!byEmployee[c.employee_id]) byEmployee[c.employee_id] = 0;
    byEmployee[c.employee_id]++;
  });

  const chronic = Object.entries(byEmployee)
    .filter(([, count]) => count >= 3)
    .map(([id, count]) => ({ employee_id: id, high_stress_days: count }))
    .sort((a, b) => b.high_stress_days - a.high_stress_days);

  return {
    generatedAt:    new Date().toISOString(),
    avgStressScore: avgStress,
    highStressRate: checkins.length ? Math.round((highStress.length / checkins.length) * 100) : 0,
    chronicCases:   chronic.length,
    topChronic:     chronic.slice(0, 10),
    insights: [
      `Platform average stress score: ${avgStress}/10`,
      `${highStress.length} check-ins recorded high stress (≥7)`,
      chronic.length > 0 ? `${chronic.length} employee(s) showing chronic stress pattern` : "No chronic stress patterns detected"
    ]
  };
}

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────

function _avg(arr, field) {
  if (!arr.length) return 0;
  return Math.round((arr.reduce((s, r) => s + (r[field] ?? 0), 0) / arr.length) * 10) / 10;
}

function _trend(arr, field) {
  if (arr.length < 6) return "stable";
  const first = _avg(arr.slice(0, Math.floor(arr.length / 2)), field);
  const last  = _avg(arr.slice(Math.floor(arr.length / 2)), field);
  if (last < first - 0.5) return "down";
  if (last > first + 0.5) return "up";
  return "stable";
}

function _detectAnomalies(checkins) {
  if (checkins.length < 5) return [];
  const anomalies = [];
  const fatigueAvg = _avg(checkins, "fatigue_score");
  const stressAvg  = _avg(checkins, "stress_score");
  checkins.forEach(c => {
    if (c.fatigue_score > fatigueAvg + 2) anomalies.push({ type: "high_fatigue", date: c.date, value: c.fatigue_score });
    if (c.stress_score  > stressAvg  + 2) anomalies.push({ type: "high_stress",  date: c.date, value: c.stress_score });
  });
  return anomalies;
}

function _calcComplianceRate(compliance) {
  if (!compliance.length) return 100;
  const compliant = compliance.filter(c => c.status === "compliant").length;
  return Math.round((compliant / compliance.length) * 100);
}

function _buildSummary(patterns, riskResult) {
  const items = [];
  if (riskResult.severity === "red")   items.push("HIGH RISK: Immediate occupational health review recommended");
  if (riskResult.severity === "amber") items.push("MODERATE RISK: Enhanced monitoring and early intervention advised");
  if (riskResult.severity === "green") items.push("LOW RISK: No significant health concerns identified");
  if (patterns.fatigue?.avg > 7)  items.push(`Elevated fatigue levels detected (avg ${patterns.fatigue.avg}/10)`);
  if (patterns.stress?.avg  > 7)  items.push(`Elevated stress levels detected (avg ${patterns.stress.avg}/10)`);
  if (patterns.sleep?.avg   < 5)  items.push(`Poor sleep quality reported (avg ${patterns.sleep.avg}/10)`);
  return items;
}

function _buildInsights(patterns, riskResult) {
  const insights = [];
  insights.push({ type: "risk_level",  message: `Risk Score: ${riskResult.score}/100 — ${riskResult.severity.toUpperCase()}` });
  insights.push({ type: "data_points", message: `Based on ${patterns.sampleSize} check-in records` });
  if (patterns.incidents?.count30d >= 3) insights.push({ type: "incident_pattern", message: `${patterns.incidents.count30d} incidents reported in last 30 days` });
  if (patterns.absences?.count60d  >= 3) insights.push({ type: "absence_pattern",  message: `${patterns.absences.count60d} absence episodes in last 60 days` });
  if (patterns.compliance?.failed  >  0) insights.push({ type: "compliance",       message: `${patterns.compliance.failed} outstanding compliance item(s)` });
  return insights;
}

function _buildSuggestions(patterns, riskResult) {
  const suggestions = [];
  if (riskResult.severity === "red") {
    suggestions.push("Schedule immediate occupational health assessment");
    suggestions.push("Consider temporary workload reduction");
    suggestions.push("Notify line manager and HR for support planning");
  }
  if (patterns.fatigue?.avg > 7)  suggestions.push("Review working hours and rest periods");
  if (patterns.stress?.avg  > 7)  suggestions.push("Consider referral to employee assistance programme (EAP)");
  if (patterns.sleep?.avg   < 5)  suggestions.push("Provide sleep hygiene guidance and resources");
  if (patterns.absences?.count60d >= 3) suggestions.push("Initiate structured return-to-work planning");
  if (patterns.compliance?.failed >  0) suggestions.push("Schedule compliance training session");
  return suggestions;
}

function _buildPlatformInsights(data) {
  const insights = [];
  insights.push(`Platform health overview: ${data.avgRisk}/100 average risk score`);
  if (data.redCount > 0) insights.push(`${data.redCount} employee(s) require immediate OH intervention`);
  if (data.recentIncidents.length > 10) insights.push(`Elevated incident rate in last 30 days (${data.recentIncidents.length})`);
  if (data.recentAbsences.length > 20)  insights.push(`High absence volume in last 30 days (${data.recentAbsences.length})`);
  if (data.compliance < 80)              insights.push(`Compliance rate below target: ${data.compliance}% (target: 80%+)`);
  return insights;
}

function _emptyEmployeeReport(employeeId) {
  return {
    employee_id:  employeeId,
    analysed_at:  new Date().toISOString(),
    sampleSize:   0,
    patterns:     {},
    riskScore:    0,
    riskResult:   { score: 0, severity: "green", color: "#38a169", breakdown: {} },
    summary:      ["No check-in data available for analysis"],
    insights:     [{ type: "data_quality", message: "No check-in data recorded yet" }],
    suggestions:  ["Encourage employee to begin daily check-ins"]
  };
}
