// OHP Dashboard Engine
// Composes the full occupational health three-panel UI.
// Reuses BCO dashboard architecture — converted for OH domain.

import { storage, SSOT_KEYS } from "../core/storage.js";
import { runFullAnalysis, generateFatigueAnalysis, generateStressAnalysis } from "../ai/insight-engine.js";
import { generateReport, REPORT_TYPES } from "../reports/reports-engine.js";

// ─────────────────────────────────────────────
// DASHBOARD STATE
// ─────────────────────────────────────────────

let _currentView   = "overview";
let _currentRole   = "oh_clinician";
let _currentUser   = null;
let _mountEl       = null;

// ─────────────────────────────────────────────
// MOUNT
// ─────────────────────────────────────────────

export function mountDashboard(mountEl, userRole = "oh_clinician", user = null) {
  if (!mountEl) throw new Error("[OHP Dashboard] Mount element not found");
  _mountEl     = mountEl;
  _currentRole = userRole;
  _currentUser = user;

  mountEl.className = "ohp-app";
  mountEl.innerHTML = "";
  mountEl.appendChild(_buildNav(userRole));

  const main = document.createElement("div");
  main.className = "ohp-main";
  main.appendChild(_buildHeader(userRole, user));

  const content = document.createElement("div");
  content.className = "ohp-content";
  content.id        = "ohp-content";
  main.appendChild(content);
  mountEl.appendChild(main);

  _loadView("overview", content);
}

// ─────────────────────────────────────────────
// NAVIGATION
// ─────────────────────────────────────────────

function _buildNav(role) {
  const nav = document.createElement("nav");
  nav.className = "ohp-nav";

  nav.innerHTML = `
    <div class="ohp-nav-logo">
      <div class="ohp-nav-logo-icon">🩺</div>
      <div>
        <div class="ohp-nav-logo-text">OccHealth Pro</div>
        <div class="ohp-nav-logo-sub">Occupational Health Platform</div>
      </div>
    </div>`;

  const navItems = _getNavItems(role);
  navItems.forEach(section => {
    const sec = document.createElement("div");
    sec.className = "ohp-nav-section";
    sec.innerHTML = `<div class="ohp-nav-section-label">${section.label}</div>`;
    section.items.forEach(item => {
      const a = document.createElement("a");
      a.className = `ohp-nav-item${item.id === _currentView ? " active" : ""}`;
      a.innerHTML = `<span class="icon">${item.icon}</span>${item.label}${item.badge ? `<span class="ohp-nav-badge ${item.badgeColor || ""}">${item.badge}</span>` : ""}`;
      a.addEventListener("click", (e) => {
        e.preventDefault();
        nav.querySelectorAll(".ohp-nav-item").forEach(el => el.classList.remove("active"));
        a.classList.add("active");
        _currentView = item.id;
        _loadView(item.id, document.getElementById("ohp-content"));
      });
      sec.appendChild(a);
    });
    nav.appendChild(sec);
  });

  return nav;
}

function _getNavItems(role) {
  const alerts = (storage.get(SSOT_KEYS.ALERTS) || []).filter(a => a.status === "active");
  const redAlerts = alerts.filter(a => a.severity === "critical").length;
  const cases = (storage.get(SSOT_KEYS.CASES) || []).filter(c => c.status !== "closed").length;

  if (role === "employee") {
    return [
      { label: "My Health", items: [
        { id: "overview",   icon: "🏠", label: "Dashboard" },
        { id: "checkin",    icon: "🩺", label: "Daily Check-In" },
        { id: "my_cases",   icon: "📋", label: "My Cases" },
        { id: "incidents",  icon: "⚠️", label: "Report Incident" },
        { id: "rtw",        icon: "🏥", label: "Return To Work" },
        { id: "support",    icon: "💬", label: "Support Requests" },
        { id: "compliance", icon: "✅", label: "My Compliance" },
        { id: "profile",    icon: "👤", label: "Profile" }
      ]}
    ];
  }

  const adminItems = [
    { label: "Overview", items: [
      { id: "overview",     icon: "📊", label: "Dashboard",       badge: redAlerts > 0 ? redAlerts : null },
      { id: "alerts",       icon: "🚨", label: "Alerts",          badge: alerts.length, badgeColor: redAlerts > 0 ? "" : "amber" },
      { id: "ai_analysis",  icon: "🤖", label: "AI Analysis" }
    ]},
    { label: "Workforce", items: [
      { id: "employees",    icon: "👥", label: "Employees" },
      { id: "departments",  icon: "🏢", label: "Departments" },
      { id: "sites",        icon: "📍", label: "Sites" }
    ]},
    { label: "Clinical", items: [
      { id: "cases",        icon: "📋", label: "Cases",           badge: cases > 0 ? cases : null, badgeColor: "amber" },
      { id: "checkins",     icon: "🩺", label: "Check-In Data" },
      { id: "incidents",    icon: "⚠️", label: "Incidents" },
      { id: "absences",     icon: "📅", label: "Absences" },
      { id: "rtw",          icon: "🏥", label: "Return To Work" },
      { id: "support",      icon: "💬", label: "Support Requests" }
    ]},
    { label: "Compliance", items: [
      { id: "compliance",   icon: "✅", label: "Training & Compliance" },
      { id: "interventions",icon: "💊", label: "Interventions" }
    ]},
    { label: "Reports", items: [
      { id: "reports",      icon: "📈", label: "Reports" }
    ]}
  ];

  return adminItems;
}

// ─────────────────────────────────────────────
// HEADER
// ─────────────────────────────────────────────

function _buildHeader(role, user) {
  const header = document.createElement("header");
  header.className = "ohp-header";
  const roleLabels = {
    system_admin: "System Administrator",
    oh_clinician: "OH Clinician",
    hr_manager: "HR Manager",
    site_manager: "Site Manager",
    employee: "Employee"
  };
  const now = new Date().toLocaleDateString("en-GB", { weekday:"long", day:"numeric", month:"long", year:"numeric" });
  header.innerHTML = `
    <div>
      <div class="ohp-header-title">${_getPageTitle("overview")}</div>
      <div class="ohp-header-sub">${now} · ${roleLabels[role] || role}</div>
    </div>
    <div class="ohp-header-actions">
      <div class="ohp-notif-btn">🔔<span class="badge" id="ohp-notif-count">0</span></div>
      <div class="ohp-avatar">${user ? user.charAt(0).toUpperCase() : roleLabels[role].charAt(0)}</div>
    </div>`;
  _updateNotifBadge(header);
  return header;
}

function _updateNotifBadge(header) {
  const alerts  = (storage.get(SSOT_KEYS.ALERTS) || []).filter(a => a.status === "active");
  const badge   = header.querySelector("#ohp-notif-count");
  if (badge) badge.textContent = alerts.length;
}

function _getPageTitle(view) {
  const titles = {
    overview: "Occupational Health Overview", alerts: "Health Alerts",
    ai_analysis: "AI Health Analysis", employees: "Employees",
    departments: "Departments", sites: "Sites", cases: "Case Management",
    checkins: "Check-In Data", incidents: "Incidents & Near Misses",
    absences: "Absence Management", rtw: "Return To Work",
    support: "Support Requests", compliance: "Training & Compliance",
    interventions: "Interventions", reports: "Reports",
    checkin: "Daily Check-In", my_cases: "My Cases", profile: "My Profile"
  };
  return titles[view] || "OccHealth Pro";
}

// ─────────────────────────────────────────────
// VIEW LOADER
// ─────────────────────────────────────────────

function _loadView(view, container) {
  container.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:200px"><div class="ohp-spinner"></div></div>`;
  setTimeout(() => {
    try {
      switch (view) {
        case "overview":      container.innerHTML = _renderOverview();      break;
        case "alerts":        container.innerHTML = _renderAlerts();        break;
        case "ai_analysis":   container.innerHTML = _renderAIAnalysis();    break;
        case "employees":     container.innerHTML = _renderEmployees();     break;
        case "departments":   container.innerHTML = _renderDepartments();   break;
        case "sites":         container.innerHTML = _renderSites();         break;
        case "cases":         container.innerHTML = _renderCases();         break;
        case "checkins":      container.innerHTML = _renderCheckins();      break;
        case "incidents":     container.innerHTML = _renderIncidents();     break;
        case "absences":      container.innerHTML = _renderAbsences();      break;
        case "rtw":           container.innerHTML = _renderRTW();           break;
        case "support":       container.innerHTML = _renderSupport();       break;
        case "compliance":    container.innerHTML = _renderCompliance();    break;
        case "reports":       container.innerHTML = _renderReports();       break;
        case "checkin":       container.innerHTML = _renderCheckinForm();   break;
        default:              container.innerHTML = _renderOverview();
      }
      _bindCharts(container);
    } catch(e) {
      container.innerHTML = `<div class="ohp-card"><p style="color:var(--red)">Error loading view: ${e.message}</p></div>`;
      console.error(e);
    }
  }, 120);
}

// ─────────────────────────────────────────────
// OVERVIEW DASHBOARD
// ─────────────────────────────────────────────

function _renderOverview() {
  const employees  = storage.get(SSOT_KEYS.EMPLOYEES)  || [];
  const cases      = storage.get(SSOT_KEYS.CASES)       || [];
  const alerts     = storage.get(SSOT_KEYS.ALERTS)      || [];
  const checkins   = storage.get(SSOT_KEYS.CHECKINS)    || [];
  const incidents  = storage.get(SSOT_KEYS.INCIDENTS)   || [];
  const absences   = storage.get(SSOT_KEYS.ABSENCES)    || [];
  const compliance = storage.get(SSOT_KEYS.COMPLIANCE)  || [];
  const rtw        = storage.get(SSOT_KEYS.RTW)         || [];
  const support    = storage.get(SSOT_KEYS.SUPPORT)     || [];

  const activeCases    = cases.filter(c => c.status !== "closed");
  const activeAlerts   = alerts.filter(a => a.status === "active");
  const redAlerts      = activeAlerts.filter(a => a.severity === "critical");
  const amberAlerts    = activeAlerts.filter(a => a.severity === "warning");
  const currentAbsent  = absences.filter(a => a.return_status === "active");
  const activeRTW      = rtw.filter(r => r.status === "active");
  const openSupport    = support.filter(s => s.status === "open");
  const compRate       = compliance.length ? Math.round((compliance.filter(c => c.status === "compliant").length / compliance.length) * 100) : 100;
  const urgentSupport  = support.filter(s => s.priority === "urgent" && s.status === "open");

  const recentAlerts = activeAlerts.slice(0, 6);
  const recentCases  = activeCases.slice(0, 8);

  return `
    <div class="ohp-metrics">
      <div class="ohp-metric rag-${redAlerts.length > 0 ? "red" : amberAlerts.length > 0 ? "amber" : "green"}">
        <div class="ohp-metric-icon">👥</div>
        <div class="ohp-metric-val">${employees.length.toLocaleString()}</div>
        <div class="ohp-metric-label">Total Employees</div>
        <div class="ohp-metric-change flat">${employees.filter(e=>e.status==="active").length} active</div>
      </div>
      <div class="ohp-metric rag-${activeCases.length > 20 ? "amber" : "green"}">
        <div class="ohp-metric-icon">📋</div>
        <div class="ohp-metric-val">${activeCases.length}</div>
        <div class="ohp-metric-label">Active Cases</div>
        <div class="ohp-metric-change ${activeCases.filter(c=>c.priority==="urgent").length > 0 ? "down" : "flat"}">${activeCases.filter(c=>c.priority==="urgent").length} urgent</div>
      </div>
      <div class="ohp-metric rag-${redAlerts.length > 0 ? "red" : amberAlerts.length > 0 ? "amber" : "green"}">
        <div class="ohp-metric-icon">🚨</div>
        <div class="ohp-metric-val">${activeAlerts.length}</div>
        <div class="ohp-metric-label">Active Alerts</div>
        <div class="ohp-metric-change ${redAlerts.length > 0 ? "down" : "flat"}">${redAlerts.length} critical</div>
      </div>
      <div class="ohp-metric rag-${currentAbsent.length > 30 ? "red" : currentAbsent.length > 15 ? "amber" : "green"}">
        <div class="ohp-metric-icon">📅</div>
        <div class="ohp-metric-val">${currentAbsent.length}</div>
        <div class="ohp-metric-label">Currently Absent</div>
        <div class="ohp-metric-change flat">${activeRTW.length} on RTW plan</div>
      </div>
      <div class="ohp-metric rag-${incidents.filter(i=>i.severity==="serious").length > 0 ? "red" : "green"}">
        <div class="ohp-metric-icon">⚠️</div>
        <div class="ohp-metric-val">${incidents.length}</div>
        <div class="ohp-metric-label">Total Incidents</div>
        <div class="ohp-metric-change ${incidents.filter(i=>i.severity==="serious").length > 0 ? "down" : "flat"}">${incidents.filter(i=>i.severity==="serious").length} serious</div>
      </div>
      <div class="ohp-metric rag-${compRate < 70 ? "red" : compRate < 85 ? "amber" : "green"}">
        <div class="ohp-metric-icon">✅</div>
        <div class="ohp-metric-val">${compRate}%</div>
        <div class="ohp-metric-label">Compliance Rate</div>
        <div class="ohp-metric-change ${compRate < 80 ? "down" : "up"}">${compliance.filter(c=>c.status==="non_compliant").length} overdue</div>
      </div>
      <div class="ohp-metric rag-${urgentSupport.length > 0 ? "red" : openSupport.length > 10 ? "amber" : "green"}">
        <div class="ohp-metric-icon">💬</div>
        <div class="ohp-metric-val">${openSupport.length}</div>
        <div class="ohp-metric-label">Open Support Requests</div>
        <div class="ohp-metric-change ${urgentSupport.length > 0 ? "down" : "flat"}">${urgentSupport.length} urgent</div>
      </div>
      <div class="ohp-metric rag-green">
        <div class="ohp-metric-icon">🩺</div>
        <div class="ohp-metric-val">${checkins.length.toLocaleString()}</div>
        <div class="ohp-metric-label">Total Check-Ins</div>
        <div class="ohp-metric-change flat">${new Set(checkins.map(c=>c.employee_id)).size} employees</div>
      </div>
    </div>

    <div class="ohp-grid-2" style="margin-bottom:1rem">
      <div class="ohp-card">
        <div class="ohp-card-header">
          <div>
            <div class="ohp-card-title">🚨 Active Alerts</div>
            <div class="ohp-card-subtitle">${activeAlerts.length} requiring attention</div>
          </div>
          <span class="rag ${redAlerts.length > 0 ? "red" : amberAlerts.length > 0 ? "amber" : "green"}">${redAlerts.length > 0 ? "HIGH RISK" : amberAlerts.length > 0 ? "MODERATE" : "ALL CLEAR"}</span>
        </div>
        <div class="ohp-alerts">
          ${recentAlerts.length ? recentAlerts.map(a => `
            <div class="ohp-alert ${a.severity === "critical" ? "critical" : a.severity === "warning" ? "warning" : "info"}">
              <div class="ohp-alert-icon">${a.severity === "critical" ? "🔴" : a.severity === "warning" ? "🟠" : "🔵"}</div>
              <div>
                <div class="ohp-alert-title">${_alertTitle(a.type)}</div>
                <div class="ohp-alert-desc">${a.message}</div>
                <div class="ohp-alert-time">${a.generated_at}</div>
              </div>
            </div>`).join("") : '<div class="ohp-empty"><div class="ohp-empty-icon">✅</div><p>No active alerts</p></div>'}
        </div>
      </div>

      <div class="ohp-card">
        <div class="ohp-card-header">
          <div>
            <div class="ohp-card-title">📋 Open Cases</div>
            <div class="ohp-card-subtitle">${activeCases.length} active occupational health cases</div>
          </div>
        </div>
        <div class="ohp-table-wrap">
          <table class="ohp-table">
            <thead><tr><th>Employee</th><th>Type</th><th>Priority</th><th>Status</th></tr></thead>
            <tbody>
              ${recentCases.map(c => {
                const emp = (employees || []).find(e => e.id === c.employee_id);
                return `<tr>
                  <td><div class="emp-name">${emp ? emp.full_name : c.employee_id}</div><div class="emp-dept">${emp ? emp.job_title : ""}</div></td>
                  <td>${_caseTypeLabel(c.case_type)}</td>
                  <td><span class="badge-status ${c.priority === "urgent" ? "urgent" : "open"}">${c.priority}</span></td>
                  <td><span class="badge-status ${c.status === "open" ? "open" : "active"}">${c.status.replace(/_/g," ")}</span></td>
                </tr>`;
              }).join("") || '<tr><td colspan="4" style="text-align:center;color:var(--text-muted)">No open cases</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="ohp-grid-3">
      <div class="ohp-card">
        <div class="ohp-card-title">📊 Compliance Overview</div>
        <div style="margin-top:1rem">
          ${_complianceBar("Compliant", compliance.filter(c=>c.status==="compliant").length, compliance.length, "green")}
          ${_complianceBar("Due Soon",  compliance.filter(c=>c.status==="due_soon").length,  compliance.length, "amber")}
          ${_complianceBar("Overdue",   compliance.filter(c=>c.status==="non_compliant").length, compliance.length, "red")}
        </div>
        <div style="margin-top:1rem;font-size:.75rem;color:var(--text-muted)">Overall: <strong style="color:var(--text)">${compRate}%</strong> compliant</div>
      </div>

      <div class="ohp-card">
        <div class="ohp-card-title">🏥 Return To Work</div>
        <div style="margin-top:1rem">
          ${_complianceBar("Active Plans",    rtw.filter(r=>r.status==="active").length,    rtw.length, "accent")}
          ${_complianceBar("Completed",       rtw.filter(r=>r.status==="completed").length, rtw.length, "green")}
          ${_complianceBar("Overdue",         rtw.filter(r=>{
            if(!r.target_return_date) return false;
            return new Date(r.target_return_date) < new Date() && r.status !== "completed";
          }).length, rtw.length, "red")}
        </div>
        <div style="margin-top:1rem;font-size:.75rem;color:var(--text-muted)">Total plans: <strong style="color:var(--text)">${rtw.length}</strong></div>
      </div>

      <div class="ohp-card">
        <div class="ohp-card-title">⚠️ Incidents by Type</div>
        <div style="margin-top:1rem">
          ${_complianceBar("Injuries",        incidents.filter(i=>i.type==="injury").length, incidents.length, "red")}
          ${_complianceBar("Near Misses",     incidents.filter(i=>i.type==="near_miss").length, incidents.length, "amber")}
          ${_complianceBar("WP Concerns",     incidents.filter(i=>i.type==="workplace_concern").length, incidents.length, "accent")}
        </div>
        <div style="margin-top:1rem;font-size:.75rem;color:var(--text-muted)">RIDDOR reportable: <strong style="color:var(--red)">${incidents.filter(i=>i.riddor_reportable).length}</strong></div>
      </div>
    </div>`;
}

// ─────────────────────────────────────────────
// ALERTS VIEW
// ─────────────────────────────────────────────

function _renderAlerts() {
  const alerts    = storage.get(SSOT_KEYS.ALERTS)    || [];
  const employees = storage.get(SSOT_KEYS.EMPLOYEES) || [];
  const active    = alerts.filter(a => a.status === "active");
  const critical  = active.filter(a => a.severity === "critical");
  const warning   = active.filter(a => a.severity === "warning");
  const info      = active.filter(a => a.severity === "info");

  return `
    <div class="ohp-metrics">
      <div class="ohp-metric rag-${critical.length > 0 ? "red" : "green"}">
        <div class="ohp-metric-icon">🔴</div><div class="ohp-metric-val">${critical.length}</div>
        <div class="ohp-metric-label">Critical Alerts</div>
      </div>
      <div class="ohp-metric rag-${warning.length > 0 ? "amber" : "green"}">
        <div class="ohp-metric-icon">🟠</div><div class="ohp-metric-val">${warning.length}</div>
        <div class="ohp-metric-label">Warning Alerts</div>
      </div>
      <div class="ohp-metric rag-green">
        <div class="ohp-metric-icon">🔵</div><div class="ohp-metric-val">${info.length}</div>
        <div class="ohp-metric-label">Info Alerts</div>
      </div>
      <div class="ohp-metric rag-green">
        <div class="ohp-metric-icon">✅</div><div class="ohp-metric-val">${alerts.filter(a=>a.status==="acknowledged").length}</div>
        <div class="ohp-metric-label">Acknowledged</div>
      </div>
    </div>
    <div class="ohp-card">
      <div class="ohp-card-header"><div class="ohp-card-title">All Active Alerts</div></div>
      <div class="ohp-table-wrap">
        <table class="ohp-table">
          <thead><tr><th>Severity</th><th>Type</th><th>Employee</th><th>Site</th><th>Message</th><th>Date</th><th>Status</th></tr></thead>
          <tbody>
            ${active.slice(0,50).map(a => {
              const emp = employees.find(e => e.id === a.employee_id);
              return `<tr>
                <td><span class="rag ${a.severity === "critical" ? "red" : a.severity === "warning" ? "amber" : "green"}">${a.severity}</span></td>
                <td>${_alertTitle(a.type)}</td>
                <td>${emp ? emp.full_name : a.employee_id || "—"}</td>
                <td>${_siteName(a.site_id)}</td>
                <td style="max-width:240px">${a.message}</td>
                <td>${a.generated_at}</td>
                <td><span class="badge-status open">${a.status}</span></td>
              </tr>`;
            }).join("") || '<tr><td colspan="7" style="text-align:center;color:var(--text-muted)">No active alerts</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>`;
}

// ─────────────────────────────────────────────
// AI ANALYSIS VIEW
// ─────────────────────────────────────────────

function _renderAIAnalysis() {
  const analysis = runFullAnalysis();
  const fatigue  = generateFatigueAnalysis();
  const stress   = generateStressAnalysis();

  return `
    <div style="margin-bottom:1rem;padding:.75rem 1rem;background:var(--info-bg);border:1px solid var(--info-border);border-radius:var(--radius);font-size:.8rem;color:var(--info)">
      ℹ️ <strong>Advisory Notice:</strong> AI analysis is for occupational health management purposes only. It does not constitute medical advice, diagnosis, or clinical assessment. All outputs require review by a qualified occupational health clinician.
    </div>

    <div class="ohp-metrics">
      <div class="ohp-metric rag-${analysis.platformRagLevel}">
        <div class="ohp-metric-icon">🎯</div>
        <div class="ohp-metric-val">${analysis.avgPlatformRisk}/100</div>
        <div class="ohp-metric-label">Platform Risk Score</div>
        <div class="ohp-metric-change flat"><span class="rag ${analysis.platformRagLevel}">${analysis.platformRagLevel.toUpperCase()}</span></div>
      </div>
      <div class="ohp-metric rag-${analysis.highRiskCount > 0 ? "red" : "green"}">
        <div class="ohp-metric-icon">🔴</div>
        <div class="ohp-metric-val">${analysis.highRiskCount}</div>
        <div class="ohp-metric-label">High Risk Employees</div>
      </div>
      <div class="ohp-metric rag-${analysis.moderateRiskCount > 20 ? "amber" : "green"}">
        <div class="ohp-metric-icon">🟠</div>
        <div class="ohp-metric-val">${analysis.moderateRiskCount}</div>
        <div class="ohp-metric-label">Moderate Risk</div>
      </div>
      <div class="ohp-metric rag-green">
        <div class="ohp-metric-icon">🟢</div>
        <div class="ohp-metric-val">${analysis.lowRiskCount}</div>
        <div class="ohp-metric-label">Low Risk</div>
      </div>
    </div>

    <div class="ohp-grid-2" style="margin-bottom:1rem">
      <div class="ohp-card">
        <div class="ohp-card-title">🤖 Platform Insights</div>
        <div style="margin-top:.75rem;display:flex;flex-direction:column;gap:.5rem">
          ${analysis.platformInsights.map(i => `<div style="padding:.6rem;background:var(--surface-2);border-radius:var(--radius);font-size:.85rem">${i}</div>`).join("")}
        </div>
      </div>
      <div class="ohp-card">
        <div class="ohp-card-title">😴 Fatigue Analysis</div>
        <div style="margin-top:.75rem">
          <div class="ohp-metric" style="margin-bottom:.75rem;padding:.75rem">
            <div class="ohp-metric-val" style="color:${fatigue.avgFatigueScore >= 7 ? "var(--red)" : fatigue.avgFatigueScore >= 5 ? "var(--amber)" : "var(--green)"}">${fatigue.avgFatigueScore}<span style="font-size:1rem;font-weight:400">/10</span></div>
            <div class="ohp-metric-label">Avg Fatigue Score · ${fatigue.highFatigueRate}% high-fatigue rate</div>
          </div>
          <div style="display:flex;flex-direction:column;gap:.4rem">
            ${fatigue.insights.map(i => `<div style="font-size:.8rem;color:var(--text-muted)">${i}</div>`).join("")}
          </div>
          ${fatigue.chronicCases > 0 ? `<div style="margin-top:.75rem;padding:.5rem .75rem;background:var(--red-bg);border-radius:var(--radius);font-size:.8rem;color:var(--red);font-weight:600">⚠️ ${fatigue.chronicCases} employees showing chronic fatigue pattern</div>` : ""}
        </div>
      </div>
    </div>

    <div class="ohp-grid-2" style="margin-bottom:1rem">
      <div class="ohp-card">
        <div class="ohp-card-title">😟 Stress Analysis</div>
        <div style="margin-top:.75rem">
          <div class="ohp-metric" style="margin-bottom:.75rem;padding:.75rem">
            <div class="ohp-metric-val" style="color:${stress.avgStressScore >= 7 ? "var(--red)" : stress.avgStressScore >= 5 ? "var(--amber)" : "var(--green)"}">${stress.avgStressScore}<span style="font-size:1rem;font-weight:400">/10</span></div>
            <div class="ohp-metric-label">Avg Stress Score · ${stress.highStressRate}% high-stress rate</div>
          </div>
          <div style="display:flex;flex-direction:column;gap:.4rem">
            ${stress.insights.map(i => `<div style="font-size:.8rem;color:var(--text-muted)">${i}</div>`).join("")}
          </div>
        </div>
      </div>
      <div class="ohp-card">
        <div class="ohp-card-title">🏆 Top Risk Employees</div>
        <div class="ohp-table-wrap" style="margin-top:.75rem">
          <table class="ohp-table">
            <thead><tr><th>Employee</th><th>Risk Score</th><th>RAG</th></tr></thead>
            <tbody>
              ${analysis.topRiskEmployees.slice(0,8).map(r => {
                const employees = storage.get(SSOT_KEYS.EMPLOYEES) || [];
                const emp = employees.find(e => e.id === r.employee_id);
                return `<tr>
                  <td><div class="emp-name">${emp ? emp.full_name : r.employee_id}</div></td>
                  <td><strong>${r.riskScore}</strong>/100</td>
                  <td><span class="rag ${r.riskResult?.severity || "green"}">${(r.riskResult?.severity || "green").toUpperCase()}</span></td>
                </tr>`;
              }).join("")}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="ohp-card">
      <div class="ohp-card-title">🏢 Department Risk Summary</div>
      <div class="ohp-table-wrap" style="margin-top:.75rem">
        <table class="ohp-table">
          <thead><tr><th>Department</th><th>Employees</th><th>Avg Risk</th><th>RAG</th><th>High Risk</th><th>Moderate</th></tr></thead>
          <tbody>
            ${(analysis.departmentReports || []).map(d => {
              const depts = storage.get(SSOT_KEYS.DEPARTMENTS) || [];
              const dept  = depts.find(dep => dep.id === d.department_id);
              return `<tr>
                <td>${dept ? dept.name : d.department_id}</td>
                <td>${d.employees}</td>
                <td><strong>${d.avgRisk}</strong>/100</td>
                <td><span class="rag ${d.ragLevel}">${d.ragLevel.toUpperCase()}</span></td>
                <td style="color:var(--red)">${d.highRisk || 0}</td>
                <td style="color:var(--amber)">${d.medRisk || 0}</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

// ─────────────────────────────────────────────
// EMPLOYEES VIEW
// ─────────────────────────────────────────────

function _renderEmployees() {
  const employees  = storage.get(SSOT_KEYS.EMPLOYEES)  || [];
  const departments= storage.get(SSOT_KEYS.DEPARTMENTS) || [];
  const sites      = storage.get(SSOT_KEYS.SITES)       || [];

  return `
    <div class="ohp-metrics">
      <div class="ohp-metric rag-green"><div class="ohp-metric-icon">👥</div><div class="ohp-metric-val">${employees.length}</div><div class="ohp-metric-label">Total Employees</div></div>
      <div class="ohp-metric rag-green"><div class="ohp-metric-icon">✅</div><div class="ohp-metric-val">${employees.filter(e=>e.status==="active").length}</div><div class="ohp-metric-label">Active</div></div>
      <div class="ohp-metric rag-amber"><div class="ohp-metric-icon">📅</div><div class="ohp-metric-val">${employees.filter(e=>e.status==="absent").length}</div><div class="ohp-metric-label">Currently Absent</div></div>
      <div class="ohp-metric rag-red"><div class="ohp-metric-icon">🔴</div><div class="ohp-metric-val">${employees.filter(e=>e.risk_category==="high").length}</div><div class="ohp-metric-label">High-Risk Roles</div></div>
    </div>
    <div class="ohp-card">
      <div class="ohp-card-header">
        <div class="ohp-card-title">Employee Directory</div>
        <div class="ohp-search">
          <input type="text" placeholder="Search employees..." id="emp-search">
          <select class="ohp-select" id="dept-filter"><option value="">All Departments</option>${departments.map(d=>`<option value="${d.id}">${d.name}</option>`).join("")}</select>
          <select class="ohp-select" id="site-filter"><option value="">All Sites</option>${sites.map(s=>`<option value="${s.id}">${s.name}</option>`).join("")}</select>
        </div>
      </div>
      <div class="ohp-table-wrap">
        <table class="ohp-table" id="emp-table">
          <thead><tr><th>Name</th><th>Job Title</th><th>Department</th><th>Site</th><th>Status</th><th>Risk</th><th>Start Date</th></tr></thead>
          <tbody>
            ${employees.slice(0, 100).map(e => {
              const dept = departments.find(d => d.id === e.department_id);
              const site = sites.find(s => s.id === e.site_id);
              return `<tr>
                <td><div class="emp-name">${e.full_name}</div><div class="emp-dept">${e.employee_number}</div></td>
                <td>${e.job_title}</td>
                <td>${dept ? dept.name : "—"}</td>
                <td>${site ? site.name : "—"}</td>
                <td><span class="badge-status ${e.status === "active" ? "active" : "warning"}">${e.status}</span></td>
                <td><span class="rag ${e.risk_category === "high" ? "red" : e.risk_category === "medium" ? "amber" : "green"}">${e.risk_category}</span></td>
                <td>${e.start_date}</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
      <div style="margin-top:.75rem;font-size:.75rem;color:var(--text-muted)">Showing first 100 of ${employees.length} employees</div>
    </div>`;
}

// ─────────────────────────────────────────────
// DEPARTMENTS VIEW
// ─────────────────────────────────────────────

function _renderDepartments() {
  const departments = storage.get(SSOT_KEYS.DEPARTMENTS) || [];
  const employees   = storage.get(SSOT_KEYS.EMPLOYEES)   || [];
  const sites       = storage.get(SSOT_KEYS.SITES)        || [];
  const incidents   = storage.get(SSOT_KEYS.INCIDENTS)    || [];
  const absences    = storage.get(SSOT_KEYS.ABSENCES)     || [];

  return `
    <div class="ohp-card">
      <div class="ohp-card-header"><div class="ohp-card-title">Department Overview — ${departments.length} Departments</div></div>
      <div class="ohp-table-wrap">
        <table class="ohp-table">
          <thead><tr><th>Department</th><th>Site</th><th>Employees</th><th>Risk Category</th><th>Incidents</th><th>Absences</th></tr></thead>
          <tbody>
            ${departments.map(d => {
              const site = sites.find(s => s.id === d.site_id);
              const empCount = employees.filter(e => e.department_id === d.id).length;
              const incCount = incidents.filter(i => i.department_id === d.id).length;
              const absCount = absences.filter(a => a.department_id === d.id).length;
              return `<tr>
                <td><strong>${d.name}</strong></td>
                <td>${site ? site.name : "—"}</td>
                <td>${empCount}</td>
                <td><span class="rag ${d.risk_category === "high" ? "red" : d.risk_category === "medium" ? "amber" : "green"}">${d.risk_category}</span></td>
                <td>${incCount}</td>
                <td>${absCount}</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

// ─────────────────────────────────────────────
// SITES VIEW
// ─────────────────────────────────────────────

function _renderSites() {
  const sites      = storage.get(SSOT_KEYS.SITES)      || [];
  const employees  = storage.get(SSOT_KEYS.EMPLOYEES)  || [];
  const incidents  = storage.get(SSOT_KEYS.INCIDENTS)  || [];

  return `
    <div class="ohp-grid-2">
      ${sites.map(s => {
        const empCount = employees.filter(e => e.site_id === s.id).length;
        const incCount = incidents.filter(i => i.site_id === s.id).length;
        const serious  = incidents.filter(i => i.site_id === s.id && i.severity === "serious").length;
        return `
          <div class="ohp-card">
            <div class="ohp-card-header">
              <div>
                <div class="ohp-card-title">📍 ${s.name}</div>
                <div class="ohp-card-subtitle">${s.location} · ${s.type}</div>
              </div>
              <span class="rag ${serious > 0 ? "red" : incCount > 5 ? "amber" : "green"}">${serious > 0 ? "HIGH RISK" : incCount > 5 ? "MODERATE" : "LOW RISK"}</span>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:.75rem;margin-top:.5rem">
              <div style="text-align:center;padding:.75rem;background:var(--surface-2);border-radius:var(--radius)">
                <div style="font-size:1.5rem;font-weight:800">${empCount}</div>
                <div style="font-size:.75rem;color:var(--text-muted)">Employees</div>
              </div>
              <div style="text-align:center;padding:.75rem;background:var(--surface-2);border-radius:var(--radius)">
                <div style="font-size:1.5rem;font-weight:800;color:${serious > 0 ? "var(--red)" : "var(--text)"}">${incCount}</div>
                <div style="font-size:.75rem;color:var(--text-muted)">Incidents</div>
              </div>
            </div>
            ${serious > 0 ? `<div style="margin-top:.75rem;padding:.5rem;background:var(--red-bg);border-radius:var(--radius);font-size:.8rem;color:var(--red)">⚠️ ${serious} serious incident(s) recorded</div>` : ""}
          </div>`;
      }).join("")}
    </div>`;
}

// ─────────────────────────────────────────────
// CASES VIEW
// ─────────────────────────────────────────────

function _renderCases() {
  const cases     = storage.get(SSOT_KEYS.CASES)     || [];
  const employees = storage.get(SSOT_KEYS.EMPLOYEES) || [];
  const open      = cases.filter(c => c.status !== "closed");

  return `
    <div class="ohp-metrics">
      <div class="ohp-metric rag-green"><div class="ohp-metric-icon">📋</div><div class="ohp-metric-val">${cases.length}</div><div class="ohp-metric-label">Total Cases</div></div>
      <div class="ohp-metric rag-${open.length > 20 ? "amber" : "green"}"><div class="ohp-metric-icon">📂</div><div class="ohp-metric-val">${open.length}</div><div class="ohp-metric-label">Open Cases</div></div>
      <div class="ohp-metric rag-${cases.filter(c=>c.priority==="urgent").length > 0 ? "red" : "green"}"><div class="ohp-metric-icon">🚨</div><div class="ohp-metric-val">${cases.filter(c=>c.priority==="urgent" && c.status!=="closed").length}</div><div class="ohp-metric-label">Urgent</div></div>
      <div class="ohp-metric rag-green"><div class="ohp-metric-icon">✅</div><div class="ohp-metric-val">${cases.filter(c=>c.status==="closed").length}</div><div class="ohp-metric-label">Closed</div></div>
    </div>
    <div class="ohp-card">
      <div class="ohp-card-header"><div class="ohp-card-title">All Cases</div></div>
      <div class="ohp-table-wrap">
        <table class="ohp-table">
          <thead><tr><th>Employee</th><th>Case Type</th><th>Priority</th><th>Status</th><th>Opened</th><th>Next Review</th><th>Clinician</th></tr></thead>
          <tbody>
            ${cases.slice(0,50).map(c => {
              const emp = employees.find(e => e.id === c.employee_id);
              const overdue = c.next_review_date && new Date(c.next_review_date) < new Date() && c.status !== "closed";
              return `<tr>
                <td><div class="emp-name">${emp ? emp.full_name : c.employee_id}</div><div class="emp-dept">${emp ? emp.job_title : ""}</div></td>
                <td>${_caseTypeLabel(c.case_type)}</td>
                <td><span class="badge-status ${c.priority === "urgent" ? "urgent" : "open"}">${c.priority}</span></td>
                <td><span class="badge-status ${c.status === "closed" ? "closed" : "open"}">${c.status.replace(/_/g," ")}</span></td>
                <td>${c.opened_date}</td>
                <td style="color:${overdue ? "var(--red)" : "inherit"}">${c.next_review_date || "—"}${overdue ? " ⚠️" : ""}</td>
                <td>${c.oh_clinician_id}</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

// ─────────────────────────────────────────────
// CHECK-INS VIEW
// ─────────────────────────────────────────────

function _renderCheckins() {
  const checkins  = storage.get(SSOT_KEYS.CHECKINS)  || [];
  const employees = storage.get(SSOT_KEYS.EMPLOYEES) || [];
  const avg = f => checkins.length ? Math.round(checkins.reduce((s,c) => s + (c[f]||0), 0) / checkins.length * 10) / 10 : 0;

  return `
    <div class="ohp-metrics">
      <div class="ohp-metric rag-green"><div class="ohp-metric-icon">🩺</div><div class="ohp-metric-val">${checkins.length.toLocaleString()}</div><div class="ohp-metric-label">Total Check-Ins</div></div>
      <div class="ohp-metric rag-${avg("fatigue_score") >= 7 ? "red" : avg("fatigue_score") >= 5 ? "amber" : "green"}"><div class="ohp-metric-icon">😴</div><div class="ohp-metric-val">${avg("fatigue_score")}/10</div><div class="ohp-metric-label">Avg Fatigue Score</div></div>
      <div class="ohp-metric rag-${avg("stress_score") >= 7 ? "red" : avg("stress_score") >= 5 ? "amber" : "green"}"><div class="ohp-metric-icon">😟</div><div class="ohp-metric-val">${avg("stress_score")}/10</div><div class="ohp-metric-label">Avg Stress Score</div></div>
      <div class="ohp-metric rag-${avg("wellbeing_score") < 5 ? "red" : avg("wellbeing_score") < 7 ? "amber" : "green"}"><div class="ohp-metric-icon">💚</div><div class="ohp-metric-val">${avg("wellbeing_score")}/10</div><div class="ohp-metric-label">Avg Wellbeing</div></div>
    </div>
    <div class="ohp-card">
      <div class="ohp-card-header"><div class="ohp-card-title">Recent Check-Ins</div></div>
      <div class="ohp-table-wrap">
        <table class="ohp-table">
          <thead><tr><th>Employee</th><th>Date</th><th>Fatigue</th><th>Stress</th><th>Sleep</th><th>Wellbeing</th><th>Discomfort</th></tr></thead>
          <tbody>
            ${checkins.slice(-50).reverse().map(c => {
              const emp = employees.find(e => e.id === c.employee_id);
              return `<tr>
                <td>${emp ? emp.full_name : c.employee_id}</td>
                <td>${c.date}</td>
                <td><span class="score-${c.fatigue_score}" style="font-weight:700">${c.fatigue_score}</span>/10</td>
                <td><span class="score-${c.stress_score}"  style="font-weight:700">${c.stress_score}</span>/10</td>
                <td><span style="font-weight:700">${c.sleep_quality}</span>/10</td>
                <td><span class="score-${c.wellbeing_score}" style="font-weight:700">${c.wellbeing_score}</span>/10</td>
                <td>${c.physical_discomfort}/10</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

// ─────────────────────────────────────────────
// INCIDENTS VIEW
// ─────────────────────────────────────────────

function _renderIncidents() {
  const incidents = storage.get(SSOT_KEYS.INCIDENTS) || [];
  const employees = storage.get(SSOT_KEYS.EMPLOYEES) || [];
  const sites     = storage.get(SSOT_KEYS.SITES)     || [];

  return `
    <div class="ohp-metrics">
      <div class="ohp-metric rag-green"><div class="ohp-metric-icon">⚠️</div><div class="ohp-metric-val">${incidents.length}</div><div class="ohp-metric-label">Total Incidents</div></div>
      <div class="ohp-metric rag-${incidents.filter(i=>i.severity==="serious").length > 0 ? "red" : "green"}"><div class="ohp-metric-icon">🔴</div><div class="ohp-metric-val">${incidents.filter(i=>i.severity==="serious").length}</div><div class="ohp-metric-label">Serious</div></div>
      <div class="ohp-metric rag-amber"><div class="ohp-metric-icon">🟠</div><div class="ohp-metric-val">${incidents.filter(i=>i.type==="near_miss").length}</div><div class="ohp-metric-label">Near Misses</div></div>
      <div class="ohp-metric rag-${incidents.filter(i=>i.riddor_reportable).length > 0 ? "red" : "green"}"><div class="ohp-metric-icon">📋</div><div class="ohp-metric-val">${incidents.filter(i=>i.riddor_reportable).length}</div><div class="ohp-metric-label">RIDDOR Reportable</div></div>
    </div>
    <div class="ohp-card">
      <div class="ohp-card-header"><div class="ohp-card-title">All Incidents</div></div>
      <div class="ohp-table-wrap">
        <table class="ohp-table">
          <thead><tr><th>Employee</th><th>Date</th><th>Type</th><th>Severity</th><th>Location</th><th>Site</th><th>Status</th><th>RIDDOR</th></tr></thead>
          <tbody>
            ${incidents.slice(0,50).map(i => {
              const emp  = employees.find(e => e.id === i.employee_id);
              const site = sites.find(s => s.id === i.site_id);
              return `<tr>
                <td>${emp ? emp.full_name : i.employee_id}</td>
                <td>${i.date}</td>
                <td>${i.type.replace(/_/g," ")}</td>
                <td><span class="rag ${i.severity === "serious" ? "red" : i.severity === "moderate" ? "amber" : "green"}">${i.severity}</span></td>
                <td>${i.location || "—"}</td>
                <td>${site ? site.location : "—"}</td>
                <td><span class="badge-status ${i.status === "closed" ? "closed" : "open"}">${i.status}</span></td>
                <td>${i.riddor_reportable ? '<span style="color:var(--red);font-weight:700">Yes</span>' : "No"}</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

// ─────────────────────────────────────────────
// ABSENCES VIEW
// ─────────────────────────────────────────────

function _renderAbsences() {
  const absences  = storage.get(SSOT_KEYS.ABSENCES)  || [];
  const employees = storage.get(SSOT_KEYS.EMPLOYEES) || [];
  const active    = absences.filter(a => a.return_status === "active");
  const longTerm  = absences.filter(a => a.duration_days >= 28);

  return `
    <div class="ohp-metrics">
      <div class="ohp-metric rag-green"><div class="ohp-metric-icon">📅</div><div class="ohp-metric-val">${absences.length}</div><div class="ohp-metric-label">Total Absences</div></div>
      <div class="ohp-metric rag-${active.length > 20 ? "amber" : "green"}"><div class="ohp-metric-icon">🏠</div><div class="ohp-metric-val">${active.length}</div><div class="ohp-metric-label">Currently Absent</div></div>
      <div class="ohp-metric rag-${longTerm.length > 5 ? "red" : "green"}"><div class="ohp-metric-icon">📆</div><div class="ohp-metric-val">${longTerm.length}</div><div class="ohp-metric-label">Long-Term (28+ days)</div></div>
      <div class="ohp-metric rag-green"><div class="ohp-metric-icon">🔄</div><div class="ohp-metric-val">${absences.filter(a=>a.return_status==="returned").length}</div><div class="ohp-metric-label">Returned</div></div>
    </div>
    <div class="ohp-card">
      <div class="ohp-card-header"><div class="ohp-card-title">Absence Records</div></div>
      <div class="ohp-table-wrap">
        <table class="ohp-table">
          <thead><tr><th>Employee</th><th>Reason</th><th>Start Date</th><th>Duration (days)</th><th>Bradford Score</th><th>RTW Done</th><th>Status</th></tr></thead>
          <tbody>
            ${absences.slice(0,50).map(a => {
              const emp = employees.find(e => e.id === a.employee_id);
              return `<tr>
                <td>${emp ? emp.full_name : a.employee_id}</td>
                <td>${a.reason.replace(/_/g," ")}</td>
                <td>${a.start_date}</td>
                <td style="font-weight:700;color:${a.duration_days >= 28 ? "var(--red)" : "inherit"}">${a.duration_days}</td>
                <td style="color:${a.bradford_score > 100 ? "var(--red)" : a.bradford_score > 50 ? "var(--amber)" : "inherit"}">${a.bradford_score}</td>
                <td>${a.rtw_completed ? "✅" : "—"}</td>
                <td><span class="badge-status ${a.return_status === "active" ? "warning" : "closed"}">${a.return_status}</span></td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

// ─────────────────────────────────────────────
// RTW VIEW
// ─────────────────────────────────────────────

function _renderRTW() {
  const rtw       = storage.get(SSOT_KEYS.RTW)       || [];
  const employees = storage.get(SSOT_KEYS.EMPLOYEES) || [];
  const active    = rtw.filter(r => r.status === "active");
  const overdue   = rtw.filter(r => {
    if (!r.target_return_date) return false;
    return new Date(r.target_return_date) < new Date() && r.status !== "completed";
  });

  return `
    <div class="ohp-metrics">
      <div class="ohp-metric rag-green"><div class="ohp-metric-icon">🏥</div><div class="ohp-metric-val">${rtw.length}</div><div class="ohp-metric-label">Total RTW Plans</div></div>
      <div class="ohp-metric rag-${active.length > 15 ? "amber" : "green"}"><div class="ohp-metric-icon">▶️</div><div class="ohp-metric-val">${active.length}</div><div class="ohp-metric-label">Active Plans</div></div>
      <div class="ohp-metric rag-${overdue.length > 0 ? "red" : "green"}"><div class="ohp-metric-icon">⏰</div><div class="ohp-metric-val">${overdue.length}</div><div class="ohp-metric-label">Overdue</div></div>
      <div class="ohp-metric rag-green"><div class="ohp-metric-icon">✅</div><div class="ohp-metric-val">${rtw.filter(r=>r.status==="completed").length}</div><div class="ohp-metric-label">Completed</div></div>
    </div>
    <div class="ohp-card">
      <div class="ohp-card-header"><div class="ohp-card-title">Return-to-Work Plans</div></div>
      <div class="ohp-table-wrap">
        <table class="ohp-table">
          <thead><tr><th>Employee</th><th>Phase</th><th>Plan Date</th><th>Target Return</th><th>Accommodations</th><th>Status</th></tr></thead>
          <tbody>
            ${rtw.slice(0,50).map(r => {
              const emp = employees.find(e => e.id === r.employee_id);
              const isOverdue = r.target_return_date && new Date(r.target_return_date) < new Date() && r.status !== "completed";
              return `<tr>
                <td>${emp ? emp.full_name : r.employee_id}</td>
                <td>${r.current_phase.replace(/_/g," ")}</td>
                <td>${r.plan_date}</td>
                <td style="color:${isOverdue ? "var(--red)" : "inherit"};font-weight:${isOverdue ? "700" : "400"}">${r.target_return_date || "—"}${isOverdue ? " ⚠️" : ""}</td>
                <td>${r.accommodations || "—"}</td>
                <td><span class="badge-status ${r.status === "completed" ? "active" : r.status === "active" ? "open" : "closed"}">${r.status}</span></td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

// ─────────────────────────────────────────────
// SUPPORT REQUESTS VIEW
// ─────────────────────────────────────────────

function _renderSupport() {
  const support   = storage.get(SSOT_KEYS.SUPPORT)   || [];
  const employees = storage.get(SSOT_KEYS.EMPLOYEES) || [];
  const open      = support.filter(s => s.status === "open");
  const urgent    = support.filter(s => s.priority === "urgent" && s.status !== "resolved" && s.status !== "closed");

  return `
    <div class="ohp-metrics">
      <div class="ohp-metric rag-green"><div class="ohp-metric-icon">💬</div><div class="ohp-metric-val">${support.length}</div><div class="ohp-metric-label">Total Requests</div></div>
      <div class="ohp-metric rag-${open.length > 15 ? "amber" : "green"}"><div class="ohp-metric-icon">📂</div><div class="ohp-metric-val">${open.length}</div><div class="ohp-metric-label">Open</div></div>
      <div class="ohp-metric rag-${urgent.length > 0 ? "red" : "green"}"><div class="ohp-metric-icon">🚨</div><div class="ohp-metric-val">${urgent.length}</div><div class="ohp-metric-label">Urgent</div></div>
      <div class="ohp-metric rag-green"><div class="ohp-metric-icon">✅</div><div class="ohp-metric-val">${support.filter(s=>s.status==="resolved").length}</div><div class="ohp-metric-label">Resolved</div></div>
    </div>
    <div class="ohp-card">
      <div class="ohp-card-header"><div class="ohp-card-title">Support Requests</div></div>
      <div class="ohp-table-wrap">
        <table class="ohp-table">
          <thead><tr><th>Employee</th><th>Category</th><th>Priority</th><th>Submitted</th><th>Assigned To</th><th>Status</th></tr></thead>
          <tbody>
            ${support.slice(0,50).map(s => {
              const emp = employees.find(e => e.id === s.employee_id);
              return `<tr>
                <td>${emp ? emp.full_name : s.employee_id}</td>
                <td>${s.category.replace(/_/g," ")}</td>
                <td><span class="badge-status ${s.priority === "urgent" ? "urgent" : "open"}">${s.priority}</span></td>
                <td>${s.submitted_date}</td>
                <td>${s.assigned_to || "—"}</td>
                <td><span class="badge-status ${s.status === "resolved" ? "active" : s.status === "open" ? "open" : "closed"}">${s.status}</span></td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

// ─────────────────────────────────────────────
// COMPLIANCE VIEW
// ─────────────────────────────────────────────

function _renderCompliance() {
  const compliance = storage.get(SSOT_KEYS.COMPLIANCE) || [];
  const employees  = storage.get(SSOT_KEYS.EMPLOYEES)  || [];
  const rate = compliance.length ? Math.round((compliance.filter(c=>c.status==="compliant").length / compliance.length) * 100) : 100;

  return `
    <div class="ohp-metrics">
      <div class="ohp-metric rag-${rate < 70 ? "red" : rate < 85 ? "amber" : "green"}"><div class="ohp-metric-icon">✅</div><div class="ohp-metric-val">${rate}%</div><div class="ohp-metric-label">Overall Compliance</div></div>
      <div class="ohp-metric rag-green"><div class="ohp-metric-icon">🎓</div><div class="ohp-metric-val">${compliance.filter(c=>c.status==="compliant").length}</div><div class="ohp-metric-label">Compliant</div></div>
      <div class="ohp-metric rag-amber"><div class="ohp-metric-icon">⏳</div><div class="ohp-metric-val">${compliance.filter(c=>c.status==="due_soon").length}</div><div class="ohp-metric-label">Due Soon</div></div>
      <div class="ohp-metric rag-red"><div class="ohp-metric-icon">❌</div><div class="ohp-metric-val">${compliance.filter(c=>c.status==="non_compliant").length}</div><div class="ohp-metric-label">Non-Compliant</div></div>
    </div>
    <div class="ohp-card">
      <div class="ohp-card-header"><div class="ohp-card-title">Compliance Records</div></div>
      <div class="ohp-table-wrap">
        <table class="ohp-table">
          <thead><tr><th>Employee</th><th>Training</th><th>Category</th><th>Completed</th><th>Expiry</th><th>Status</th></tr></thead>
          <tbody>
            ${compliance.filter(c=>c.status!=="compliant").slice(0,50).map(c => {
              const emp = employees.find(e => e.id === c.employee_id);
              return `<tr>
                <td>${emp ? emp.full_name : c.employee_id}</td>
                <td>${c.training_name}</td>
                <td>${c.category.replace(/_/g," ")}</td>
                <td>${c.completed_date}</td>
                <td style="color:${c.status==="non_compliant" ? "var(--red)" : c.status==="due_soon" ? "var(--amber)" : "inherit"}">${c.expiry_date}</td>
                <td><span class="badge-status ${c.status === "compliant" ? "active" : c.status === "due_soon" ? "warning" : "urgent"}">${c.status.replace(/_/g," ")}</span></td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
      <div style="margin-top:.75rem;font-size:.75rem;color:var(--text-muted)">Showing non-compliant and due-soon records</div>
    </div>`;
}

// ─────────────────────────────────────────────
// REPORTS VIEW
// ─────────────────────────────────────────────

function _renderReports() {
  const reportDefs = [
    { type: REPORT_TYPES.OH_OVERVIEW,       icon:"📊", title:"OH Overview Report",          desc:"Full platform health overview with risk scores and metrics" },
    { type: REPORT_TYPES.EMPLOYEE_WELLBEING,icon:"💚", title:"Employee Wellbeing Report",    desc:"Aggregate wellbeing, fatigue, stress and sleep trends" },
    { type: REPORT_TYPES.FATIGUE,           icon:"😴", title:"Fatigue Analysis Report",      desc:"Fatigue patterns, chronic cases and recommendations" },
    { type: REPORT_TYPES.STRESS,            icon:"😟", title:"Workplace Stress Report",      desc:"Stress levels, chronic cases and EAP referral triggers" },
    { type: REPORT_TYPES.ABSENCE,           icon:"📅", title:"Absence Management Report",   desc:"Absence episodes, long-term cases and Bradford Factor" },
    { type: REPORT_TYPES.COMPLIANCE,        icon:"✅", title:"Training & Compliance Report", desc:"Compliance rates, gaps and overdue training items" },
    { type: REPORT_TYPES.RTW,               icon:"🏥", title:"Return-to-Work Report",        desc:"RTW plans, progress and success rates" },
    { type: REPORT_TYPES.SITE_SAFETY,       icon:"⚠️", title:"Site Safety Report",           desc:"Incidents, near misses and RIDDOR-reportable events by site" },
    { type: REPORT_TYPES.CASES,             icon:"📋", title:"OH Cases Report",              desc:"Case types, status, priority and clinician allocation" }
  ];

  return `
    <div class="ohp-grid-3">
      ${reportDefs.map(r => `
        <div class="ohp-card" style="cursor:pointer" onclick="window._ohpViewReport('${r.type}')">
          <div style="font-size:2rem;margin-bottom:.75rem">${r.icon}</div>
          <div class="ohp-card-title">${r.title}</div>
          <div class="ohp-card-subtitle" style="margin-top:.35rem">${r.desc}</div>
          <div style="margin-top:1rem"><button class="ohp-btn ohp-btn-secondary ohp-btn-sm">Generate Report →</button></div>
        </div>`).join("")}
    </div>
    <div id="ohp-report-output" style="margin-top:1.5rem"></div>`;
}

// ─────────────────────────────────────────────
// DAILY CHECK-IN FORM (Employee View)
// ─────────────────────────────────────────────

function _renderCheckinForm() {
  return `
    <div class="ohp-card" style="max-width:640px;margin:0 auto">
      <div class="ohp-card-header">
        <div>
          <div class="ohp-card-title">🩺 Daily Health Check-In</div>
          <div class="ohp-card-subtitle">Your responses are confidential and used to support your wellbeing</div>
        </div>
      </div>
      <div class="ohp-form" id="checkin-form">
        ${_scoreSlider("fatigue_score",   "😴 Fatigue Level",      "Not tired at all", "Extremely tired")}
        ${_scoreSlider("stress_score",    "😟 Stress Level",       "No stress",        "Extremely stressed")}
        ${_scoreSlider("sleep_quality",   "🌙 Sleep Quality",      "Very poor sleep",  "Excellent sleep")}
        ${_scoreSlider("wellbeing_score", "💚 Overall Wellbeing",  "Very poor",        "Excellent")}
        ${_scoreSlider("physical_discomfort","💪 Physical Discomfort","Severe pain",   "No discomfort")}
        <div class="ohp-form-group">
          <label>📝 Any notes? (optional)</label>
          <textarea id="checkin-notes" style="width:100%;padding:.5rem .75rem;border:1px solid var(--border);border-radius:var(--radius);font-size:.85rem;height:80px;resize:vertical;background:var(--surface-2);color:var(--text)"></textarea>
        </div>
        <button class="ohp-btn ohp-btn-primary" onclick="window._ohpSubmitCheckin()">Submit Check-In ✓</button>
      </div>
    </div>`;
}

function _scoreSlider(id, label, minLabel, maxLabel) {
  return `
    <div class="ohp-form-group">
      <label>${label} <span id="${id}-val" style="font-weight:800;font-size:1rem">5</span>/10</label>
      <input type="range" id="${id}" class="ohp-slider" min="1" max="10" value="5"
        oninput="document.getElementById('${id}-val').textContent=this.value">
      <div class="ohp-slider-labels"><span>${minLabel}</span><span>${maxLabel}</span></div>
    </div>`;
}

// ─────────────────────────────────────────────
// GLOBAL INTERACTIVITY
// ─────────────────────────────────────────────

window._ohpSubmitCheckin = function() {
  const checkins = storage.get(SSOT_KEYS.CHECKINS) || [];
  const newCheckin = {
    id: "ohp_" + Math.random().toString(36).substr(2,9),
    employee_id: "current_user",
    date: new Date().toISOString().split("T")[0],
    fatigue_score:      parseInt(document.getElementById("fatigue_score")?.value || 5),
    stress_score:       parseInt(document.getElementById("stress_score")?.value  || 5),
    sleep_quality:      parseInt(document.getElementById("sleep_quality")?.value || 5),
    wellbeing_score:    parseInt(document.getElementById("wellbeing_score")?.value || 5),
    physical_discomfort:parseInt(document.getElementById("physical_discomfort")?.value || 5),
    notes:              document.getElementById("checkin-notes")?.value || "",
    created_date:       new Date().toISOString()
  };
  checkins.push(newCheckin);
  storage.set(SSOT_KEYS.CHECKINS, checkins);
  document.getElementById("checkin-form").innerHTML = `
    <div style="text-align:center;padding:2rem">
      <div style="font-size:3rem;margin-bottom:1rem">✅</div>
      <div style="font-size:1.1rem;font-weight:700;color:var(--green)">Check-In Submitted</div>
      <div style="color:var(--text-muted);margin-top:.5rem">Thank you. Your response has been recorded.</div>
    </div>`;
};

window._ohpViewReport = function(type) {
  const output = document.getElementById("ohp-report-output");
  if (!output) return;
  output.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:120px"><div class="ohp-spinner"></div></div>`;
  setTimeout(() => {
    try {
      const report = generateReport(type);
      output.innerHTML = _renderReportCard(report);
    } catch(e) {
      output.innerHTML = `<div class="ohp-card" style="color:var(--red)">Error generating report: ${e.message}</div>`;
    }
  }, 200);
};

function _renderReportCard(report) {
  const summary = report.summary || {};
  const rows = Object.entries(summary).map(([k,v]) =>
    `<tr><td style="font-weight:600;text-transform:capitalize">${k.replace(/_/g," ")}</td><td>${typeof v === "object" ? JSON.stringify(v) : v}</td></tr>`
  ).join("");

  const insightsList = (report.insights || report.recommendations || [])
    .map(i => `<li style="margin-bottom:.35rem">${i}</li>`).join("");

  return `
    <div class="ohp-card">
      <div class="ohp-card-header">
        <div>
          <div class="ohp-card-title">${report.title}</div>
          <div class="ohp-card-subtitle">Generated: ${new Date(report.generatedAt).toLocaleString("en-GB")} · Period: ${report.period?.label}</div>
        </div>
      </div>
      <div class="ohp-table-wrap" style="margin-bottom:1rem">
        <table class="ohp-table"><thead><tr><th>Metric</th><th>Value</th></tr></thead><tbody>${rows}</tbody></table>
      </div>
      ${insightsList ? `<div><strong>Insights / Recommendations:</strong><ul style="margin-top:.5rem;padding-left:1.25rem;font-size:.85rem;color:var(--text-muted)">${insightsList}</ul></div>` : ""}
      ${report.disclaimer ? `<div style="margin-top:1rem;padding:.6rem .75rem;background:var(--info-bg);border-radius:var(--radius);font-size:.75rem;color:var(--info)">${report.disclaimer}</div>` : ""}
    </div>`;
}

// ─────────────────────────────────────────────
// CHART BINDING
// ─────────────────────────────────────────────

function _bindCharts(container) {
  // Charts use canvas elements — Chart.js can be injected here
  // Labels shown as placeholders until Chart.js is loaded
  container.querySelectorAll(".ohp-chart-canvas").forEach(canvas => {
    const ctx = canvas.getContext ? canvas.getContext("2d") : null;
    if (!ctx) return;
    ctx.fillStyle = "var(--surface-2)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#a0aec0";
    ctx.font = "13px Inter, system-ui";
    ctx.textAlign = "center";
    ctx.fillText("Chart — connect Chart.js for live visualisation", canvas.width/2, canvas.height/2);
  });
}

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────

function _complianceBar(label, count, total, color) {
  const pct = total ? Math.round((count / total) * 100) : 0;
  return `
    <div style="margin-bottom:.75rem">
      <div style="display:flex;justify-content:space-between;font-size:.8rem;margin-bottom:.3rem">
        <span>${label}</span><span><strong>${count}</strong> (${pct}%)</span>
      </div>
      <div class="ohp-progress-bar-wrap">
        <div class="ohp-progress-bar ${color}" style="width:${pct}%"></div>
      </div>
    </div>`;
}

function _alertTitle(type) {
  const map = {
    high_fatigue: "High Fatigue", high_stress: "High Stress",
    incident_reported: "Incident Reported", absence_trigger: "Absence Trigger",
    compliance_overdue: "Compliance Overdue", rtw_overdue: "RTW Overdue",
    case_review_due: "Case Review Due"
  };
  return map[type] || type?.replace(/_/g," ") || "Alert";
}

function _caseTypeLabel(type) {
  const map = {
    musculoskeletal:"Musculoskeletal", mental_health:"Mental Health",
    respiratory:"Respiratory", cardiovascular:"Cardiovascular",
    dermatological:"Dermatological", stress_related:"Stress Related",
    occupational_disease:"Occupational Disease"
  };
  return map[type] || type?.replace(/_/g," ") || "—";
}

function _siteName(siteId) {
  const sites = storage.get(SSOT_KEYS.SITES) || [];
  const s = sites.find(s => s.id === siteId);
  return s ? s.location : siteId || "—";
}
