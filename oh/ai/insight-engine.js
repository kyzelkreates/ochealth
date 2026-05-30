// OHP AI — Health Insight Engine (v1.1 — performance optimised)
// Runs employee, department and platform-level analysis.
// Advisory only. No medical claims.

import { storage, SSOT_KEYS, rawLog } from "../core/storage.js";
import { calculateRiskScore } from "./risk.js";

// ─────────────────────────────────────────────
// EMPLOYEE INSIGHT
// ─────────────────────────────────────────────

export function generateEmployeeInsight(employeeId) {
  const checkins   = (storage.get(SSOT_KEYS.CHECKINS)   || []).filter(c => c.employee_id === employeeId);
  const incidents  = (storage.get(SSOT_KEYS.INCIDENTS)  || []).filter(i => i.employee_id === employeeId);
  const absences   = (storage.get(SSOT_KEYS.ABSENCES)   || []).filter(a => a.employee_id === employeeId);
  const compliance = (storage.get(SSOT_KEYS.COMPLIANCE) || []).filter(c => c.employee_id === employeeId);

  if (!checkins.length) return _emptyEmployeeReport(employeeId);

  const recent = checkins.slice(-14);
  const now    = Date.now();
  const d30    = now - 30 * 86400000;
  const d60    = now - 60 * 86400000;

  const patterns = {
    sampleSize: checkins.length,
    fatigue:    { avg: _avg(recent, "fatigue_score") },
    stress:     { avg: _avg(recent, "stress_score") },
    sleep:      { avg: _avg(recent, "sleep_quality") },
    wellbeing:  { avg: _avg(recent, "wellbeing_score"), trending: _trend(recent, "wellbeing_score") },
    incidents:  { count30d: incidents.filter(i => new Date(i.date).getTime() >= d30).length },
    absences:   { count60d: absences.filter(a => new Date(a.start_date).getTime() >= d60).length },
    compliance: { failed: compliance.filter(c => c.status === "non_compliant").length },
    anomalies:  _detectAnomalies(recent)
  };

  const riskResult = calculateRiskScore(patterns);

  return {
    employee_id: employeeId,
    analysed_at: new Date().toISOString(),
    sampleSize:  checkins.length,
    patterns,
    riskScore:   riskResult.score,
    riskResult,
    summary:     _buildSummary(patterns, riskResult),
    insights:    _buildInsights(patterns, riskResult),
    suggestions: _buildSuggestions(patterns, riskResult)
  };
}

// ─────────────────────────────────────────────
// DEPARTMENT ANALYSIS
// ─────────────────────────────────────────────

export function generateDepartmentInsight(departmentId) {
  const employees = (storage.get(SSOT_KEYS.EMPLOYEES) || []).filter(e => e.department_id === departmentId);
  if (!employees.length) return { department_id: departmentId, employees: 0, avgRisk: 0, ragLevel: "green", insights: [], highRisk: 0, medRisk: 0, lowRisk: 0 };

  // For large departments, sample up to 30 employees for speed
  const sample  = employees.length > 30 ? _sample(employees, 30) : employees;
  const reports = sample.map(e => generateEmployeeInsight(e.id));
  const avgRisk = Math.round(reports.reduce((s,r) => s + r.riskScore, 0) / reports.length);
  const red     = reports.filter(r => r.riskResult.severity === "red").length;
  const amber   = reports.filter(r => r.riskResult.severity === "amber").length;

  return {
    department_id: departmentId,
    employees:     employees.length,
    avgRisk,
    ragLevel:      avgRisk >= 70 ? "red" : avgRisk >= 40 ? "amber" : "green",
    highRisk:      Math.round(red * employees.length / sample.length),
    medRisk:       Math.round(amber * employees.length / sample.length),
    lowRisk:       employees.length - Math.round(red * employees.length / sample.length) - Math.round(amber * employees.length / sample.length),
    insights:      [`${employees.length} employees`, `Avg risk: ${avgRisk}/100`,
      red > 0 ? `${red} sampled at HIGH RISK` : null].filter(Boolean)
  };
}

// ─────────────────────────────────────────────
// FULL PLATFORM ANALYSIS
// ─────────────────────────────────────────────

export function runFullAnalysis() {
  const employees   = storage.get(SSOT_KEYS.EMPLOYEES)   || [];
  const departments = storage.get(SSOT_KEYS.DEPARTMENTS) || [];
  const checkins    = storage.get(SSOT_KEYS.CHECKINS)    || [];
  const incidents   = storage.get(SSOT_KEYS.INCIDENTS)   || [];
  const absences    = storage.get(SSOT_KEYS.ABSENCES)    || [];
  const compliance  = storage.get(SSOT_KEYS.COMPLIANCE)  || [];

  // Sample employees for speed (max 100 for full analysis)
  const sample = employees.length > 100 ? _sample(employees, 100) : employees;
  const employeeReports = sample.map(e => generateEmployeeInsight(e.id));

  // Scale counts to full population
  const scale        = employees.length / (sample.length || 1);
  const redSample    = employeeReports.filter(r => r.riskResult.severity === "red").length;
  const amberSample  = employeeReports.filter(r => r.riskResult.severity === "amber").length;
  const avgRisk      = sample.length ? Math.round(employeeReports.reduce((s,r) => s + r.riskScore, 0) / sample.length) : 0;
  const highRiskCount    = Math.round(redSample   * scale);
  const moderateRiskCount= Math.round(amberSample * scale);
  const lowRiskCount     = employees.length - highRiskCount - moderateRiskCount;

  const departmentReports = departments.map(d => generateDepartmentInsight(d.id));
  const topRiskEmployees  = employeeReports.sort((a,b) => b.riskScore - a.riskScore).slice(0,10);

  const now = Date.now();
  const d30 = now - 30 * 86400000;
  const compRate = compliance.length ? Math.round((compliance.filter(c=>c.status==="compliant").length / compliance.length)*100) : 100;

  return {
    generatedAt:        new Date().toISOString(),
    totalEmployees:     employees.length,
    avgPlatformRisk:    avgRisk,
    platformRagLevel:   avgRisk >= 70 ? "red" : avgRisk >= 40 ? "amber" : "green",
    highRiskCount,
    moderateRiskCount,
    lowRiskCount,
    complianceRate:     compRate,
    departmentReports,
    topRiskEmployees,
    platformInsights:   _buildPlatformInsights({ avgRisk, highRiskCount, checkins, incidents, absences, compliance, compRate, d30 })
  };
}

// ─────────────────────────────────────────────
// FATIGUE ANALYSIS
// ─────────────────────────────────────────────

export function generateFatigueAnalysis() {
  const checkins = storage.get(SSOT_KEYS.CHECKINS) || [];
  if (!checkins.length) return { generatedAt: new Date().toISOString(), avgFatigueScore: 0, highFatigueRate: 0, chronicCases: 0, topChronic: [], insights: ["No check-in data available"] };

  const highFatigue = checkins.filter(c => c.fatigue_score >= 7);
  const avgFatigue  = Math.round(_avg(checkins, "fatigue_score") * 10) / 10;

  const byEmployee = {};
  highFatigue.forEach(c => { byEmployee[c.employee_id] = (byEmployee[c.employee_id] || 0) + 1; });
  const chronic = Object.entries(byEmployee).filter(([,n]) => n >= 3)
    .map(([id, count]) => ({ employee_id: id, high_fatigue_days: count }))
    .sort((a,b) => b.high_fatigue_days - a.high_fatigue_days);

  return {
    generatedAt:     new Date().toISOString(),
    avgFatigueScore: avgFatigue,
    highFatigueRate: Math.round((highFatigue.length / checkins.length) * 100),
    chronicCases:    chronic.length,
    topChronic:      chronic.slice(0,10),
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
  if (!checkins.length) return { generatedAt: new Date().toISOString(), avgStressScore: 0, highStressRate: 0, chronicCases: 0, topChronic: [], insights: ["No check-in data available"] };

  const highStress = checkins.filter(c => c.stress_score >= 7);
  const avgStress  = Math.round(_avg(checkins, "stress_score") * 10) / 10;

  const byEmployee = {};
  highStress.forEach(c => { byEmployee[c.employee_id] = (byEmployee[c.employee_id] || 0) + 1; });
  const chronic = Object.entries(byEmployee).filter(([,n]) => n >= 3)
    .map(([id, count]) => ({ employee_id: id, high_stress_days: count }))
    .sort((a,b) => b.high_stress_days - a.high_stress_days);

  return {
    generatedAt:    new Date().toISOString(),
    avgStressScore: avgStress,
    highStressRate: Math.round((highStress.length / checkins.length) * 100),
    chronicCases:   chronic.length,
    topChronic:     chronic.slice(0,10),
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
  return arr.reduce((s,r) => s + (r[field] ?? 0), 0) / arr.length;
}

function _trend(arr, field) {
  if (arr.length < 6) return "stable";
  const half  = Math.floor(arr.length / 2);
  const first = _avg(arr.slice(0, half), field);
  const last  = _avg(arr.slice(half), field);
  if (last < first - 0.5) return "down";
  if (last > first + 0.5) return "up";
  return "stable";
}

function _detectAnomalies(checkins) {
  if (checkins.length < 5) return [];
  const fatigueAvg = _avg(checkins, "fatigue_score");
  const stressAvg  = _avg(checkins, "stress_score");
  return checkins.filter(c =>
    c.fatigue_score > fatigueAvg + 2 || c.stress_score > stressAvg + 2
  ).map(c => ({ type: c.fatigue_score > fatigueAvg + 2 ? "high_fatigue" : "high_stress", date: c.date }));
}

function _sample(arr, n) {
  if (arr.length <= n) return arr;
  const step   = Math.floor(arr.length / n);
  const result = [];
  for (let i = 0; i < arr.length && result.length < n; i += step) result.push(arr[i]);
  return result;
}

function _buildSummary(patterns, riskResult) {
  const items = [];
  if (riskResult.severity === "red")   items.push("HIGH RISK: Immediate OH review recommended");
  if (riskResult.severity === "amber") items.push("MODERATE RISK: Enhanced monitoring advised");
  if (riskResult.severity === "green") items.push("LOW RISK: No significant concerns identified");
  if (patterns.fatigue?.avg > 7)  items.push(`Elevated fatigue (avg ${Math.round(patterns.fatigue.avg*10)/10}/10)`);
  if (patterns.stress?.avg  > 7)  items.push(`Elevated stress (avg ${Math.round(patterns.stress.avg*10)/10}/10)`);
  if (patterns.sleep?.avg   < 5)  items.push(`Poor sleep quality (avg ${Math.round(patterns.sleep.avg*10)/10}/10)`);
  return items;
}

function _buildInsights(patterns, riskResult) {
  return [
    { type: "risk",   message: `Risk Score: ${riskResult.score}/100 — ${riskResult.severity.toUpperCase()}` },
    { type: "data",   message: `Based on ${patterns.sampleSize} check-in records` },
    patterns.incidents?.count30d >= 3 ? { type: "incidents", message: `${patterns.incidents.count30d} incidents in last 30 days` } : null,
    patterns.absences?.count60d  >= 3 ? { type: "absences",  message: `${patterns.absences.count60d} absences in last 60 days` }  : null,
    patterns.compliance?.failed  >  0 ? { type: "compliance",message: `${patterns.compliance.failed} overdue compliance item(s)` }: null
  ].filter(Boolean);
}

function _buildSuggestions(patterns, riskResult) {
  const s = [];
  if (riskResult.severity === "red") {
    s.push("Schedule immediate occupational health assessment");
    s.push("Consider temporary workload reduction");
  }
  if (patterns.fatigue?.avg > 7)  s.push("Review working hours and rest periods");
  if (patterns.stress?.avg  > 7)  s.push("Consider EAP referral");
  if (patterns.absences?.count60d >= 3) s.push("Initiate structured return-to-work planning");
  if (patterns.compliance?.failed >  0) s.push("Schedule compliance training");
  return s;
}

function _buildPlatformInsights({ avgRisk, highRiskCount, incidents, absences, compRate, d30 }) {
  const insights = [`Platform health: ${avgRisk}/100 average risk score`];
  if (highRiskCount > 0) insights.push(`${highRiskCount} employee(s) require immediate OH intervention`);
  const recentInc = (incidents || []).filter(i => new Date(i.date).getTime() >= d30).length;
  const recentAbs = (absences  || []).filter(a => new Date(a.start_date).getTime() >= d30).length;
  if (recentInc > 10) insights.push(`Elevated incident rate in last 30 days (${recentInc})`);
  if (recentAbs > 20) insights.push(`High absence volume in last 30 days (${recentAbs})`);
  if (compRate  < 80) insights.push(`Compliance rate below target: ${compRate}% (target: 80%+)`);
  return insights;
}

function _emptyEmployeeReport(employeeId) {
  return {
    employee_id: employeeId, analysed_at: new Date().toISOString(), sampleSize: 0,
    patterns: {}, riskScore: 0,
    riskResult: { score: 0, severity: "green", color: "#38a169", breakdown: {} },
    summary: ["No check-in data available"], insights: [], suggestions: ["Encourage daily check-ins"]
  };
}
