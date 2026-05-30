// OHP Reports Engine
// Generates all occupational health reports.
// Reuses base BCO report architecture — converted for OH domain.
// Pure data functions — output structured report objects.

import { storage, SSOT_KEYS } from "../core/storage.js";
import { generateFatigueAnalysis, generateStressAnalysis, runFullAnalysis } from "../ai/insight-engine.js";

// ─────────────────────────────────────────────
// REPORT TYPES
// ─────────────────────────────────────────────

export const REPORT_TYPES = {
  OH_OVERVIEW:       "oh_overview",
  EMPLOYEE_WELLBEING:"employee_wellbeing",
  DEPARTMENT:        "department_wellbeing",
  FATIGUE:           "fatigue",
  STRESS:            "stress",
  ABSENCE:           "absence",
  COMPLIANCE:        "compliance",
  RTW:               "return_to_work",
  SITE_SAFETY:       "site_safety",
  CASES:             "cases"
};

// ─────────────────────────────────────────────
// REPORT DISPATCHER
// ─────────────────────────────────────────────

export function generateReport(type, filters = {}) {
  switch (type) {
    case REPORT_TYPES.OH_OVERVIEW:        return generateOHOverviewReport(filters);
    case REPORT_TYPES.EMPLOYEE_WELLBEING: return generateWellbeingReport(filters);
    case REPORT_TYPES.FATIGUE:            return generateFatigueReport(filters);
    case REPORT_TYPES.STRESS:             return generateStressReport(filters);
    case REPORT_TYPES.ABSENCE:            return generateAbsenceReport(filters);
    case REPORT_TYPES.COMPLIANCE:         return generateComplianceReport(filters);
    case REPORT_TYPES.RTW:                return generateRTWReport(filters);
    case REPORT_TYPES.SITE_SAFETY:        return generateSiteSafetyReport(filters);
    case REPORT_TYPES.CASES:              return generateCasesReport(filters);
    default:                              return generateOHOverviewReport(filters);
  }
}

// ─────────────────────────────────────────────
// OH OVERVIEW REPORT
// ─────────────────────────────────────────────

export function generateOHOverviewReport(filters = {}) {
  const analysis   = runFullAnalysis();
  const checkins   = storage.get(SSOT_KEYS.CHECKINS)  || [];
  const incidents  = storage.get(SSOT_KEYS.INCIDENTS) || [];
  const absences   = storage.get(SSOT_KEYS.ABSENCES)  || [];
  const compliance = storage.get(SSOT_KEYS.COMPLIANCE)|| [];
  const cases      = storage.get(SSOT_KEYS.CASES)     || [];

  const complianceRate = compliance.length
    ? Math.round((compliance.filter(c => c.status === "compliant").length / compliance.length) * 100)
    : 100;

  return {
    type:          REPORT_TYPES.OH_OVERVIEW,
    title:         "Occupational Health Platform Overview Report",
    generatedAt:   new Date().toISOString(),
    period:        _period(),
    summary: {
      totalEmployees:    analysis.totalEmployees,
      activeCases:       cases.filter(c => c.status !== "closed").length,
      highRiskEmployees: analysis.highRiskCount,
      avgRiskScore:      analysis.avgPlatformRisk,
      platformRagLevel:  analysis.platformRagLevel,
      complianceRate,
      totalCheckins:     checkins.length,
      totalIncidents:    incidents.length,
      totalAbsences:     absences.length
    },
    riskBreakdown: {
      red:   analysis.highRiskCount,
      amber: analysis.moderateRiskCount,
      green: analysis.lowRiskCount
    },
    departmentReports: analysis.departmentReports,
    insights:          analysis.platformInsights,
    disclaimer:        "This report is for occupational health management purposes only. It does not constitute medical advice or diagnosis."
  };
}

// ─────────────────────────────────────────────
// WELLBEING REPORT
// ─────────────────────────────────────────────

export function generateWellbeingReport(filters = {}) {
  const checkins  = _applyFilters(storage.get(SSOT_KEYS.CHECKINS) || [], filters);
  const employees = storage.get(SSOT_KEYS.EMPLOYEES) || [];

  const avgWellbeing = _avg(checkins, "wellbeing_score");
  const avgFatigue   = _avg(checkins, "fatigue_score");
  const avgStress    = _avg(checkins, "stress_score");
  const avgSleep     = _avg(checkins, "sleep_quality");

  return {
    type:        REPORT_TYPES.EMPLOYEE_WELLBEING,
    title:       "Employee Wellbeing Report",
    generatedAt: new Date().toISOString(),
    period:      _period(),
    totalRecords:checkins.length,
    summary: {
      avgWellbeing, avgFatigue, avgStress, avgSleep,
      wellbeingRating: avgWellbeing >= 7 ? "Good" : avgWellbeing >= 5 ? "Fair" : "Poor",
      participationRate: employees.length ? Math.round((new Set(checkins.map(c => c.employee_id)).size / employees.length) * 100) : 0
    },
    trends: {
      wellbeing: _calcTrend(checkins, "wellbeing_score"),
      fatigue:   _calcTrend(checkins, "fatigue_score"),
      stress:    _calcTrend(checkins, "stress_score"),
      sleep:     _calcTrend(checkins, "sleep_quality")
    },
    disclaimer: "This report is for occupational health management purposes only. No individual employee data is identifiable in aggregate views."
  };
}

// ─────────────────────────────────────────────
// FATIGUE REPORT
// ─────────────────────────────────────────────

export function generateFatigueReport(filters = {}) {
  const analysis = generateFatigueAnalysis();
  const checkins = _applyFilters(storage.get(SSOT_KEYS.CHECKINS) || [], filters);

  return {
    type:        REPORT_TYPES.FATIGUE,
    title:       "Fatigue Analysis Report",
    generatedAt: new Date().toISOString(),
    period:      _period(),
    summary: {
      avgFatigueScore:    analysis.avgFatigueScore,
      highFatigueRate:    analysis.highFatigueRate,
      chronicCases:       analysis.chronicCases,
      totalRecordsAnalysed: checkins.length
    },
    insights:     analysis.insights,
    topChronic:   analysis.topChronic.slice(0, 10),
    recommendations: [
      "Review shift patterns for high-fatigue departments",
      "Enforce mandatory rest periods between shifts",
      "Implement fatigue risk assessment for safety-critical roles",
      "Consider occupational health referral for chronic fatigue cases"
    ],
    disclaimer: "Fatigue scores are self-reported and advisory only. They do not constitute medical fitness-for-work assessments."
  };
}

// ─────────────────────────────────────────────
// STRESS REPORT
// ─────────────────────────────────────────────

export function generateStressReport(filters = {}) {
  const analysis = generateStressAnalysis();
  return {
    type:        REPORT_TYPES.STRESS,
    title:       "Workplace Stress Analysis Report",
    generatedAt: new Date().toISOString(),
    period:      _period(),
    summary: {
      avgStressScore:   analysis.avgStressScore,
      highStressRate:   analysis.highStressRate,
      chronicCases:     analysis.chronicCases
    },
    insights:    analysis.insights,
    topChronic:  analysis.topChronic.slice(0, 10),
    recommendations: [
      "Refer high-risk employees to Employee Assistance Programme (EAP)",
      "Review workload distribution within affected departments",
      "Conduct stress risk assessments for high-risk teams",
      "Implement regular management check-in conversations"
    ],
    disclaimer: "Stress data is self-reported and confidential. This report presents aggregate trends only."
  };
}

// ─────────────────────────────────────────────
// ABSENCE REPORT
// ─────────────────────────────────────────────

export function generateAbsenceReport(filters = {}) {
  const absences  = _applyFilters(storage.get(SSOT_KEYS.ABSENCES)  || [], filters);
  const employees = storage.get(SSOT_KEYS.EMPLOYEES) || [];

  const byReason  = _groupBy(absences, "reason");
  const longTerm  = absences.filter(a => a.duration_days >= 28);
  const active    = absences.filter(a => a.return_status === "active");
  const avgDuration = absences.length ? Math.round(absences.reduce((s, a) => s + a.duration_days, 0) / absences.length) : 0;

  return {
    type:        REPORT_TYPES.ABSENCE,
    title:       "Absence Management Report",
    generatedAt: new Date().toISOString(),
    period:      _period(),
    summary: {
      totalAbsenceEpisodes: absences.length,
      currentlyAbsent:      active.length,
      longTermCases:        longTerm.length,
      avgDurationDays:      avgDuration,
      absenceRate:          employees.length ? Math.round((active.length / employees.length) * 100) : 0
    },
    byReason,
    longTermCases: longTerm.slice(0, 20),
    disclaimer: "Absence data is for workforce management purposes only."
  };
}

// ─────────────────────────────────────────────
// COMPLIANCE REPORT
// ─────────────────────────────────────────────

export function generateComplianceReport(filters = {}) {
  const compliance = _applyFilters(storage.get(SSOT_KEYS.COMPLIANCE) || [], filters);
  const byCategory = _groupBy(compliance, "category");
  const byStatus   = _groupBy(compliance, "status");
  const rate       = compliance.length ? Math.round((compliance.filter(c => c.status === "compliant").length / compliance.length) * 100) : 100;

  return {
    type:        REPORT_TYPES.COMPLIANCE,
    title:       "Training & Compliance Report",
    generatedAt: new Date().toISOString(),
    period:      _period(),
    summary: {
      totalRecords:    compliance.length,
      compliantCount:  compliance.filter(c => c.status === "compliant").length,
      nonCompliant:    compliance.filter(c => c.status === "non_compliant").length,
      dueSoon:         compliance.filter(c => c.status === "due_soon").length,
      overallRate:     rate,
      ragLevel:        rate >= 90 ? "green" : rate >= 70 ? "amber" : "red"
    },
    byCategory,
    byStatus,
    gaps: compliance.filter(c => c.status === "non_compliant").slice(0, 20),
    disclaimer: "Compliance data should be reviewed alongside HR records. This report is auto-generated."
  };
}

// ─────────────────────────────────────────────
// RTW REPORT
// ─────────────────────────────────────────────

export function generateRTWReport(filters = {}) {
  const plans     = _applyFilters(storage.get(SSOT_KEYS.RTW) || [], filters);
  const active    = plans.filter(p => p.status === "active");
  const completed = plans.filter(p => p.status === "completed");
  const overdue   = plans.filter(p => {
    if (!p.target_return_date) return false;
    return new Date(p.target_return_date) < new Date() && p.status !== "completed";
  });

  return {
    type:        REPORT_TYPES.RTW,
    title:       "Return-to-Work Report",
    generatedAt: new Date().toISOString(),
    period:      _period(),
    summary: {
      totalPlans:       plans.length,
      activePlans:      active.length,
      completedPlans:   completed.length,
      overduePlans:     overdue.length,
      successRate:      plans.length ? Math.round((completed.length / plans.length) * 100) : 0
    },
    activePlans: active.slice(0, 20),
    overdue:     overdue.slice(0, 10),
    disclaimer:  "Return-to-work plans are subject to medical clearance by qualified occupational health clinicians."
  };
}

// ─────────────────────────────────────────────
// SITE SAFETY REPORT
// ─────────────────────────────────────────────

export function generateSiteSafetyReport(filters = {}) {
  const incidents  = _applyFilters(storage.get(SSOT_KEYS.INCIDENTS)  || [], filters);
  const sites      = storage.get(SSOT_KEYS.SITES)      || [];
  const bySite     = _groupBy(incidents, "site_id");
  const byType     = _groupBy(incidents, "type");
  const bySeverity = _groupBy(incidents, "severity");
  const riddor     = incidents.filter(i => i.riddor_reportable);

  return {
    type:        REPORT_TYPES.SITE_SAFETY,
    title:       "Site Safety Report",
    generatedAt: new Date().toISOString(),
    period:      _period(),
    summary: {
      totalIncidents:    incidents.length,
      riddorReportable:  riddor.length,
      seriousIncidents:  incidents.filter(i => i.severity === "serious").length,
      nearMisses:        incidents.filter(i => i.type === "near_miss").length,
      openInvestigations:incidents.filter(i => i.status === "under_investigation").length
    },
    bySite,
    byType,
    bySeverity,
    recentSerious: incidents.filter(i => i.severity === "serious").slice(0, 10),
    disclaimer: "Incident data is for internal safety management purposes. RIDDOR-reportable incidents must be submitted to the relevant authority."
  };
}

// ─────────────────────────────────────────────
// CASES REPORT
// ─────────────────────────────────────────────

export function generateCasesReport(filters = {}) {
  const cases   = _applyFilters(storage.get(SSOT_KEYS.CASES) || [], filters);
  const byType  = _groupBy(cases, "case_type");
  const byStatus = _groupBy(cases, "status");
  const open    = cases.filter(c => c.status !== "closed");

  return {
    type:        REPORT_TYPES.CASES,
    title:       "Occupational Health Cases Report",
    generatedAt: new Date().toISOString(),
    period:      _period(),
    summary: {
      totalCases:   cases.length,
      openCases:    open.length,
      closedCases:  cases.filter(c => c.status === "closed").length,
      urgentCases:  cases.filter(c => c.priority === "urgent").length
    },
    byType,
    byStatus,
    openCases: open.slice(0, 20),
    disclaimer: "Case data is confidential and subject to occupational health governance protocols."
  };
}

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────

function _avg(arr, field) {
  if (!arr.length) return 0;
  return Math.round((arr.reduce((s, r) => s + (r[field] ?? 0), 0) / arr.length) * 10) / 10;
}

function _groupBy(arr, field) {
  const groups = {};
  arr.forEach(item => {
    const key = item[field] || "unknown";
    groups[key] = (groups[key] || 0) + 1;
  });
  return groups;
}

function _calcTrend(arr, field) {
  if (arr.length < 10) return "insufficient_data";
  const half  = Math.floor(arr.length / 2);
  const first = _avg(arr.slice(0, half), field);
  const last  = _avg(arr.slice(half), field);
  if (last < first - 0.3) return "declining";
  if (last > first + 0.3) return "improving";
  return "stable";
}

function _applyFilters(data, filters) {
  let result = data;
  if (filters.site_id)       result = result.filter(r => r.site_id === filters.site_id);
  if (filters.department_id) result = result.filter(r => r.department_id === filters.department_id);
  if (filters.employee_id)   result = result.filter(r => r.employee_id === filters.employee_id);
  if (filters.from_date)     result = result.filter(r => r.date >= filters.from_date || r.start_date >= filters.from_date || r.created_date >= filters.from_date);
  if (filters.to_date)       result = result.filter(r => r.date <= filters.to_date || r.start_date <= filters.to_date || r.created_date <= filters.to_date);
  return result;
}

function _period() {
  const to   = new Date();
  const from = new Date(to - 90 * 86400000);
  return {
    from: from.toISOString().split("T")[0],
    to:   to.toISOString().split("T")[0],
    label:"Last 90 days"
  };
}
