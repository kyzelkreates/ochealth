// OHP Dashboard Engine — v1.1 (fully wired)
// All bugs fixed: Chart.js integration, nav wiring, view loading, global handlers.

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
let _initChartsFn  = null;   // Chart.js init callback — wired from index.html

// ─────────────────────────────────────────────
// MOUNT  (signature: mountEl, userRole, user, initChartsFn)
// ─────────────────────────────────────────────

export function mountDashboard(mountEl, userRole = "oh_clinician", user = null, initChartsFn = null) {
  if (!mountEl) throw new Error("[OHP Dashboard] Mount element not found");
  _mountEl      = mountEl;
  _currentRole  = userRole;
  _currentUser  = user;
  _initChartsFn = initChartsFn;
  _currentView  = "overview";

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
      const a = document.createElement("div");
      a.className = `ohp-nav-item${item.id === _currentView ? " active" : ""}`;
      a.dataset.view = item.id;
      a.innerHTML = `<span class="icon">${item.icon}</span>${item.label}${item.badge ? `<span class="ohp-nav-badge ${item.badgeColor || ""}">${item.badge}</span>` : ""}`;
      a.addEventListener("click", () => {
        nav.querySelectorAll(".ohp-nav-item").forEach(el => el.classList.remove("active"));
        a.classList.add("active");
        _currentView = item.id;
        const contentEl = document.getElementById("ohp-content");
        if (contentEl) _loadView(item.id, contentEl);
      });
      sec.appendChild(a);
    });
    nav.appendChild(sec);
  });

  return nav;
}

function _getNavItems(role) {
  const alerts    = (storage.get(SSOT_KEYS.ALERTS) || []).filter(a => a.status === "active");
  const redAlerts = alerts.filter(a => a.severity === "critical").length;
  const openCases = (storage.get(SSOT_KEYS.CASES) || []).filter(c => c.status !== "closed").length;

  if (role === "employee") {
    return [{ label: "My Health", items: [
      { id: "checkin",    icon: "🩺", label: "Daily Check-In" },
      { id: "my_cases",   icon: "📋", label: "My Cases" },
      { id: "incidents",  icon: "⚠️", label: "Report Incident" },
      { id: "support",    icon: "💬", label: "Support Requests" },
      { id: "compliance", icon: "✅", label: "My Compliance" },
    ]}];
  }

  return [
    { label: "Overview", items: [
      { id: "overview",     icon: "📊", label: "Dashboard",       badge: redAlerts > 0 ? redAlerts : null },
      { id: "alerts",       icon: "🚨", label: "Alerts",          badge: alerts.length > 0 ? alerts.length : null, badgeColor: redAlerts > 0 ? "" : "amber" },
      { id: "ai_analysis",  icon: "🤖", label: "AI Analysis" }
    ]},
    { label: "Workforce", items: [
      { id: "employees",    icon: "👥", label: "Employees" },
      { id: "departments",  icon: "🏢", label: "Departments" },
      { id: "sites",        icon: "📍", label: "Sites" }
    ]},
    { label: "Clinical", items: [
      { id: "cases",        icon: "📋", label: "Cases", badge: openCases > 0 ? openCases : null, badgeColor: "amber" },
      { id: "checkins",     icon: "🩺", label: "Check-In Data" },
      { id: "incidents",    icon: "⚠️", label: "Incidents" },
      { id: "absences",     icon: "📅", label: "Absences" },
      { id: "rtw",          icon: "🏥", label: "Return To Work" },
      { id: "support",      icon: "💬", label: "Support Requests" }
    ]},
    { label: "Compliance", items: [
      { id: "compliance",   icon: "✅", label: "Training & Compliance" }
    ]},
    { label: "Reports", items: [
      { id: "reports",      icon: "📈", label: "Reports" }
    ]}
  ];
}

// ─────────────────────────────────────────────
// HEADER
// ─────────────────────────────────────────────

function _buildHeader(role, user) {
  const header = document.createElement("header");
  header.className = "ohp-header";
  const roleLabels = {
    system_admin:"System Administrator", oh_clinician:"OH Clinician",
    hr_manager:"HR Manager", site_manager:"Site Manager", employee:"Employee"
  };
  const now = new Date().toLocaleDateString("en-GB", { weekday:"long", day:"numeric", month:"long", year:"numeric" });
  const activeAlerts = (storage.get(SSOT_KEYS.ALERTS) || []).filter(a => a.status === "active").length;
  const avatarLabel  = (user || roleLabels[role] || "U").replace(/_/g," ");

  header.innerHTML = `
    <div>
      <div class="ohp-header-title" id="ohp-page-title">Occupational Health Overview</div>
      <div class="ohp-header-sub">${now} · ${roleLabels[role] || role}</div>
    </div>
    <div class="ohp-header-actions">
      <div class="ohp-notif-btn" title="Active alerts">🔔<span class="badge" id="ohp-notif-count">${activeAlerts}</span></div>
      <div class="ohp-avatar" title="${avatarLabel}">${avatarLabel.charAt(0).toUpperCase()}</div>
    </div>`;
  return header;
}

// ─────────────────────────────────────────────
// VIEW LOADER
// ─────────────────────────────────────────────

const PAGE_TITLES = {
  overview:"Occupational Health Overview", alerts:"Health Alerts",
  ai_analysis:"AI Health Analysis", employees:"Employees",
  departments:"Departments", sites:"Sites", cases:"Case Management",
  checkins:"Check-In Data", incidents:"Incidents & Near Misses",
  absences:"Absence Management", rtw:"Return To Work",
  support:"Support Requests", compliance:"Training & Compliance",
  reports:"Reports", checkin:"Daily Check-In",
  my_cases:"My Cases"
};

function _loadView(view, container) {
  // Update header title
  const titleEl = document.getElementById("ohp-page-title");
  if (titleEl) titleEl.textContent = PAGE_TITLES[view] || "OccHealth Pro";

  container.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:200px"><div class="ohp-spinner"></div></div>`;

  setTimeout(() => {
    try {
      let html = "";
      switch (view) {
        case "overview":     html = _renderOverview();     break;
        case "alerts":       html = _renderAlerts();       break;
        case "ai_analysis":  html = _renderAIAnalysis();   break;
        case "employees":    html = _renderEmployees();    break;
        case "departments":  html = _renderDepartments();  break;
        case "sites":        html = _renderSites();        break;
        case "cases":        html = _renderCases();        break;
        case "checkins":     html = _renderCheckins();     break;
        case "incidents":    html = _renderIncidents();    break;
        case "absences":     html = _renderAbsences();     break;
        case "rtw":          html = _renderRTW();          break;
        case "support":      html = _renderSupport();      break;
        case "compliance":   html = _renderCompliance();   break;
        case "reports":      html = _renderReports();      break;
        case "checkin":      html = _renderCheckinForm();  break;
        case "my_cases":     html = _renderMyCases();      break;
        default:             html = _renderOverview();
      }
      container.innerHTML = html;
      _initCharts(container);
      _bindSearch(container);
    } catch(err) {
      container.innerHTML = `
        <div class="ohp-card" style="border-left:4px solid var(--red)">
          <div style="color:var(--red);font-weight:700;margin-bottom:.5rem">⚠️ Error loading view</div>
          <div style="font-size:.85rem;color:var(--text-muted)">${err.message}</div>
          <pre style="margin-top:.5rem;font-size:.75rem;color:var(--text-muted);overflow:auto">${err.stack || ""}</pre>
        </div>`;
      console.error("[OHP]", err);
    }
  }, 80);
}

// ─────────────────────────────────────────────
// CHART INIT — wires Chart.js if available
// ─────────────────────────────────────────────

function _initCharts(container) {
  // Use the passed-in initChartsFn if available
  if (typeof _initChartsFn === "function") {
    try { _initChartsFn(container); } catch(e) { console.warn("[OHP Charts]", e.message); }
    return;
  }
  // Fallback: if Chart.js loaded globally, draw inline charts
  if (typeof Chart === "undefined") return;
  container.querySelectorAll("canvas[data-chart]").forEach(canvas => {
    try {
      const type   = canvas.dataset.chart;
      const values = JSON.parse(canvas.dataset.values || "[]");
      const labels = JSON.parse(canvas.dataset.labels || "[]");
      const color  = canvas.dataset.color || "#1a56db";
      if (!values.length) return;
      new Chart(canvas, {
        type: type === "doughnut" ? "doughnut" : type === "bar" ? "bar" : "line",
        data: {
          labels,
          datasets: [{
            label: canvas.dataset.label || "",
            data: values,
            backgroundColor: type === "doughnut"
              ? ["#38a169","#dd6b20","#e53e3e","#3182ce","#805ad5","#d97706"]
              : type === "line" ? color + "22" : color + "cc",
            borderColor: type === "doughnut" ? "#fff" : color,
            borderWidth: 2, fill: type === "line", tension: 0.4,
            pointRadius: 3, pointHoverRadius: 5
          }]
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: { legend: { display: type === "doughnut" }, tooltip: { mode: "index", intersect: false } },
          scales: type === "doughnut" ? {} : {
            x: { grid: { display: false }, ticks: { font: { size: 11 }, color: "#718096" } },
            y: { beginAtZero: true, grid: { color: "#f0f4f8" }, ticks: { font: { size: 11 }, color: "#718096" } }
          }
        }
      });
    } catch(e) { console.warn("[OHP Chart error]", e.message); }
  });
}

// ─────────────────────────────────────────────
// SEARCH BINDING
// ─────────────────────────────────────────────

function _bindSearch(container) {
  const searchInput = container.querySelector("#emp-search");
  const deptFilter  = container.querySelector("#dept-filter");
  const siteFilter  = container.querySelector("#site-filter");
  const table       = container.querySelector("#emp-table tbody");
  if (!searchInput || !table) return;

  function filterTable() {
    const q    = (searchInput.value || "").toLowerCase();
    const dept = deptFilter ? deptFilter.value : "";
    const site = siteFilter ? siteFilter.value : "";
    table.querySelectorAll("tr").forEach(row => {
      const text     = row.textContent.toLowerCase();
      const deptCell = row.dataset.dept || "";
      const siteCell = row.dataset.site || "";
      const match = text.includes(q)
        && (!dept || deptCell === dept)
        && (!site || siteCell === site);
      row.style.display = match ? "" : "none";
    });
  }
  searchInput.addEventListener("input", filterTable);
  if (deptFilter) deptFilter.addEventListener("change", filterTable);
  if (siteFilter) siteFilter.addEventListener("change", filterTable);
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

  const activeCases   = cases.filter(c => c.status !== "closed");
  const activeAlerts  = alerts.filter(a => a.status === "active");
  const redAlerts     = activeAlerts.filter(a => a.severity === "critical");
  const amberAlerts   = activeAlerts.filter(a => a.severity === "warning");
  const currentAbsent = absences.filter(a => a.return_status === "active");
  const activeRTW     = rtw.filter(r => r.status === "active");
  const openSupport   = support.filter(s => s.status === "open");
  const urgentSupport = support.filter(s => s.priority === "urgent" && s.status === "open");
  const compRate      = compliance.length ? Math.round((compliance.filter(c => c.status === "compliant").length / compliance.length) * 100) : 100;
  const seriousInc    = incidents.filter(i => i.severity === "serious");

  // Chart data — last 14 days checkin trend
  const trendData = _checkinTrend(checkins, 14);

  return `
    <div class="ohp-metrics">
      ${_metric("👥","Total Employees", employees.length, `${employees.filter(e=>e.status==="active").length} active`, "green")}
      ${_metric("📋","Active Cases", activeCases.length, `${activeCases.filter(c=>c.priority==="urgent").length} urgent`, activeCases.length > 30 ? "amber" : "green")}
      ${_metric("🚨","Active Alerts", activeAlerts.length, `${redAlerts.length} critical`, redAlerts.length > 0 ? "red" : amberAlerts.length > 0 ? "amber" : "green")}
      ${_metric("📅","Currently Absent", currentAbsent.length, `${activeRTW.length} on RTW plan`, currentAbsent.length > 30 ? "red" : "amber")}
      ${_metric("⚠️","Incidents", incidents.length, `${seriousInc.length} serious`, seriousInc.length > 0 ? "red" : "green")}
      ${_metric("✅","Compliance Rate", compRate + "%", `${compliance.filter(c=>c.status==="non_compliant").length} overdue`, compRate < 70 ? "red" : compRate < 85 ? "amber" : "green")}
      ${_metric("💬","Open Support", openSupport.length, `${urgentSupport.length} urgent`, urgentSupport.length > 0 ? "red" : "green")}
      ${_metric("🩺","Total Check-Ins", checkins.length.toLocaleString(), `${new Set(checkins.map(c=>c.employee_id)).size} employees`, "green")}
    </div>

    <div class="ohp-grid-2" style="margin-bottom:1rem">
      <div class="ohp-card">
        <div class="ohp-card-header">
          <div>
            <div class="ohp-card-title">📈 Wellbeing Trend — Last 14 Days</div>
            <div class="ohp-card-subtitle">Average wellbeing score across all check-ins</div>
          </div>
        </div>
        <div style="height:200px;position:relative">
          <canvas data-chart="line"
            data-values='${JSON.stringify(trendData.wellbeing)}'
            data-labels='${JSON.stringify(trendData.labels)}'
            data-color="#1a56db" data-label="Wellbeing Score" style="height:200px"></canvas>
        </div>
      </div>

      <div class="ohp-card">
        <div class="ohp-card-header">
          <div>
            <div class="ohp-card-title">🔴 Incident Types</div>
            <div class="ohp-card-subtitle">Distribution across ${incidents.length} total incidents</div>
          </div>
        </div>
        <div style="height:200px;position:relative">
          <canvas data-chart="doughnut"
            data-values='${JSON.stringify([
              incidents.filter(i=>i.type==="injury").length,
              incidents.filter(i=>i.type==="near_miss").length,
              incidents.filter(i=>i.type==="workplace_concern").length,
              incidents.filter(i=>i.type==="dangerous_occurrence").length
            ])}'
            data-labels='["Injuries","Near Misses","WP Concerns","Dangerous Occ."]'
            style="height:200px"></canvas>
        </div>
      </div>
    </div>

    <div class="ohp-grid-2" style="margin-bottom:1rem">
      <div class="ohp-card">
        <div class="ohp-card-header">
          <div class="ohp-card-title">🚨 Active Alerts</div>
          <div>
            <span class="rag ${redAlerts.length > 0 ? "red" : amberAlerts.length > 0 ? "amber" : "green"}">${redAlerts.length > 0 ? "HIGH RISK" : amberAlerts.length > 0 ? "MODERATE" : "ALL CLEAR"}</span>
          </div>
        </div>
        <div class="ohp-alerts">
          ${activeAlerts.length ? activeAlerts.slice(0,6).map(a => `
            <div class="ohp-alert ${a.severity === "critical" ? "critical" : a.severity === "warning" ? "warning" : "info"}">
              <div class="ohp-alert-icon">${a.severity === "critical" ? "🔴" : a.severity === "warning" ? "🟠" : "🔵"}</div>
              <div>
                <div class="ohp-alert-title">${_alertTitle(a.type)}</div>
                <div class="ohp-alert-desc">${a.message}</div>
                <div class="ohp-alert-time">${a.generated_at || ""}</div>
              </div>
            </div>`).join("") : '<div class="ohp-empty"><div class="ohp-empty-icon">✅</div><p>No active alerts</p></div>'}
        </div>
      </div>

      <div class="ohp-card">
        <div class="ohp-card-header">
          <div class="ohp-card-title">📋 Recent Open Cases</div>
        </div>
        <div class="ohp-table-wrap">
          <table class="ohp-table">
            <thead><tr><th>Employee</th><th>Type</th><th>Priority</th><th>Status</th></tr></thead>
            <tbody>
              ${activeCases.slice(0,8).map(c => {
                const emp = employees.find(e => e.id === c.employee_id);
                return `<tr>
                  <td><div class="emp-name">${emp ? emp.full_name : "Employee"}</div></td>
                  <td>${_caseTypeLabel(c.case_type)}</td>
                  <td><span class="badge-status ${c.priority === "urgent" ? "urgent" : "open"}">${c.priority}</span></td>
                  <td><span class="badge-status open">${(c.status||"").replace(/_/g," ")}</span></td>
                </tr>`;
              }).join("") || '<tr><td colspan="4" style="text-align:center;color:var(--text-muted)">No open cases</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <div class="ohp-grid-3">
      <div class="ohp-card">
        <div class="ohp-card-title">✅ Compliance Overview</div>
        <div style="margin-top:1rem">
          ${_bar("Compliant",      compliance.filter(c=>c.status==="compliant").length,     compliance.length, "green")}
          ${_bar("Due Soon",       compliance.filter(c=>c.status==="due_soon").length,       compliance.length, "amber")}
          ${_bar("Non-Compliant",  compliance.filter(c=>c.status==="non_compliant").length,  compliance.length, "red")}
        </div>
        <div style="margin-top:.75rem;font-size:.75rem;color:var(--text-muted)">Overall: <strong>${compRate}%</strong> compliant</div>
      </div>
      <div class="ohp-card">
        <div class="ohp-card-title">🏥 Return To Work</div>
        <div style="margin-top:1rem">
          ${_bar("Active Plans",  activeRTW.length,                                       rtw.length, "accent")}
          ${_bar("Completed",     rtw.filter(r=>r.status==="completed").length,            rtw.length, "green")}
          ${_bar("Overdue",       rtw.filter(r=>r.target_return_date && new Date(r.target_return_date) < new Date() && r.status !== "completed").length, rtw.length, "red")}
        </div>
        <div style="margin-top:.75rem;font-size:.75rem;color:var(--text-muted)">Total plans: <strong>${rtw.length}</strong></div>
      </div>
      <div class="ohp-card">
        <div class="ohp-card-title">📊 Absence by Reason</div>
        <div style="margin-top:1rem">
          ${_bar("Illness",       absences.filter(a=>a.reason==="illness").length,        absences.length, "red")}
          ${_bar("Injury",        absences.filter(a=>a.reason==="injury").length,         absences.length, "amber")}
          ${_bar("Mental Health", absences.filter(a=>a.reason==="mental_health").length,  absences.length, "accent")}
          ${_bar("Other",         absences.filter(a=>!["illness","injury","mental_health"].includes(a.reason)).length, absences.length, "green")}
        </div>
      </div>
    </div>`;
}

// ─────────────────────────────────────────────
// ALERTS VIEW
// ─────────────────────────────────────────────

function _renderAlerts() {
  const alerts    = storage.get(SSOT_KEYS.ALERTS)    || [];
  const employees = storage.get(SSOT_KEYS.EMPLOYEES) || [];
  const sites     = storage.get(SSOT_KEYS.SITES)     || [];
  const active    = alerts.filter(a => a.status === "active");
  const critical  = active.filter(a => a.severity === "critical");
  const warning   = active.filter(a => a.severity === "warning");
  const info      = active.filter(a => a.severity === "info");

  return `
    <div class="ohp-metrics">
      ${_metric("🔴","Critical", critical.length, "", critical.length > 0 ? "red" : "green")}
      ${_metric("🟠","Warning",  warning.length,  "", warning.length > 0 ? "amber" : "green")}
      ${_metric("🔵","Info",     info.length,     "", "green")}
      ${_metric("✅","Acknowledged", alerts.filter(a=>a.status==="acknowledged").length, "", "green")}
    </div>
    <div class="ohp-card">
      <div class="ohp-card-header"><div class="ohp-card-title">All Active Alerts</div></div>
      <div class="ohp-table-wrap">
        <table class="ohp-table">
          <thead><tr><th>Severity</th><th>Type</th><th>Employee</th><th>Site</th><th>Message</th><th>Date</th></tr></thead>
          <tbody>
            ${active.slice(0,60).map(a => {
              const emp  = employees.find(e => e.id === a.employee_id);
              const site = sites.find(s => s.id === a.site_id);
              return `<tr>
                <td><span class="rag ${a.severity === "critical" ? "red" : a.severity === "warning" ? "amber" : "green"}">${a.severity}</span></td>
                <td>${_alertTitle(a.type)}</td>
                <td>${emp ? emp.full_name : "—"}</td>
                <td>${site ? site.location : "—"}</td>
                <td style="max-width:220px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${a.message}</td>
                <td>${a.generated_at || "—"}</td>
              </tr>`;
            }).join("") || '<tr><td colspan="6" style="text-align:center;color:var(--text-muted)">No active alerts</td></tr>'}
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
      ℹ️ <strong>Advisory:</strong> AI analysis is for occupational health management purposes only. It does not constitute medical advice or clinical assessment.
    </div>

    <div class="ohp-metrics">
      ${_metric("🎯","Platform Risk", analysis.avgPlatformRisk + "/100", "", analysis.platformRagLevel)}
      ${_metric("🔴","High Risk",     analysis.highRiskCount, "employees", analysis.highRiskCount > 0 ? "red" : "green")}
      ${_metric("🟠","Moderate Risk", analysis.moderateRiskCount, "employees", analysis.moderateRiskCount > 20 ? "amber" : "green")}
      ${_metric("🟢","Low Risk",      analysis.lowRiskCount, "employees", "green")}
    </div>

    <div class="ohp-grid-2" style="margin-bottom:1rem">
      <div class="ohp-card">
        <div class="ohp-card-title">🤖 Platform Insights</div>
        <div style="margin-top:.75rem;display:flex;flex-direction:column;gap:.5rem">
          ${(analysis.platformInsights || []).map(i => `
            <div style="padding:.6rem;background:var(--surface-2);border-radius:var(--radius);font-size:.85rem">${i}</div>`).join("") || "<p style='color:var(--text-muted);font-size:.85rem'>No insights available yet</p>"}
        </div>
      </div>

      <div class="ohp-card">
        <div class="ohp-card-title">📊 Risk Distribution</div>
        <div style="height:200px;position:relative;margin-top:.75rem">
          <canvas data-chart="doughnut"
            data-values='${JSON.stringify([analysis.lowRiskCount, analysis.moderateRiskCount, analysis.highRiskCount])}'
            data-labels='["Low Risk","Moderate Risk","High Risk"]'
            style="height:200px"></canvas>
        </div>
      </div>
    </div>

    <div class="ohp-grid-2" style="margin-bottom:1rem">
      <div class="ohp-card">
        <div class="ohp-card-title">😴 Fatigue Analysis</div>
        <div style="margin-top:.75rem">
          <div style="font-size:2rem;font-weight:800;color:${fatigue.avgFatigueScore>=7?"var(--red)":fatigue.avgFatigueScore>=5?"var(--amber)":"var(--green)"}">${fatigue.avgFatigueScore}<span style="font-size:1rem;font-weight:400;color:var(--text-muted)">/10 avg</span></div>
          <div style="font-size:.8rem;color:var(--text-muted);margin:.5rem 0">${fatigue.highFatigueRate}% of check-ins recorded high fatigue · ${fatigue.chronicCases} chronic cases</div>
          ${fatigue.chronicCases > 0 ? `<div style="padding:.5rem .75rem;background:var(--red-bg);border-radius:var(--radius);font-size:.8rem;color:var(--red);font-weight:600">⚠️ ${fatigue.chronicCases} employee(s) showing chronic fatigue</div>` : ""}
        </div>
      </div>

      <div class="ohp-card">
        <div class="ohp-card-title">😟 Stress Analysis</div>
        <div style="margin-top:.75rem">
          <div style="font-size:2rem;font-weight:800;color:${stress.avgStressScore>=7?"var(--red)":stress.avgStressScore>=5?"var(--amber)":"var(--green)"}">${stress.avgStressScore}<span style="font-size:1rem;font-weight:400;color:var(--text-muted)">/10 avg</span></div>
          <div style="font-size:.8rem;color:var(--text-muted);margin:.5rem 0">${stress.highStressRate}% of check-ins recorded high stress · ${stress.chronicCases} chronic cases</div>
          ${stress.chronicCases > 0 ? `<div style="padding:.5rem .75rem;background:var(--amber-bg);border-radius:var(--radius);font-size:.8rem;color:var(--amber);font-weight:600">⚠️ ${stress.chronicCases} employee(s) showing chronic stress</div>` : ""}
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
                <td><strong>${dept ? dept.name : d.department_id}</strong></td>
                <td>${d.employees}</td>
                <td><strong>${d.avgRisk}</strong>/100</td>
                <td><span class="rag ${d.ragLevel}">${d.ragLevel.toUpperCase()}</span></td>
                <td style="color:var(--red);font-weight:600">${d.highRisk || 0}</td>
                <td style="color:var(--amber);font-weight:600">${d.medRisk || 0}</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>

    <div class="ohp-card" style="margin-top:1rem">
      <div class="ohp-card-title">🏆 Top Risk Employees</div>
      <div class="ohp-table-wrap" style="margin-top:.75rem">
        <table class="ohp-table">
          <thead><tr><th>Employee</th><th>Department</th><th>Risk Score</th><th>RAG</th><th>Key Factors</th></tr></thead>
          <tbody>
            ${(analysis.topRiskEmployees || []).slice(0,10).map(r => {
              const employees = storage.get(SSOT_KEYS.EMPLOYEES) || [];
              const depts     = storage.get(SSOT_KEYS.DEPARTMENTS) || [];
              const emp  = employees.find(e => e.id === r.employee_id);
              const dept = depts.find(d => d.id === emp?.department_id);
              const factors = Object.keys(r.riskResult?.breakdown || {}).slice(0,2).join(", ") || "multiple factors";
              return `<tr>
                <td><div class="emp-name">${emp ? emp.full_name : r.employee_id}</div></td>
                <td>${dept ? dept.name : "—"}</td>
                <td><strong>${r.riskScore}</strong>/100</td>
                <td><span class="rag ${r.riskResult?.severity || "green"}">${(r.riskResult?.severity || "green").toUpperCase()}</span></td>
                <td style="font-size:.75rem;color:var(--text-muted)">${factors}</td>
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
  const employees   = storage.get(SSOT_KEYS.EMPLOYEES)   || [];
  const departments = storage.get(SSOT_KEYS.DEPARTMENTS)  || [];
  const sites       = storage.get(SSOT_KEYS.SITES)        || [];

  return `
    <div class="ohp-metrics">
      ${_metric("👥","Total",      employees.length, "", "green")}
      ${_metric("✅","Active",     employees.filter(e=>e.status==="active").length, "", "green")}
      ${_metric("📅","Absent",     employees.filter(e=>e.status==="absent").length, "", "amber")}
      ${_metric("🔴","High Risk",  employees.filter(e=>e.risk_category==="high").length, "roles", "red")}
    </div>
    <div class="ohp-card">
      <div class="ohp-card-header">
        <div class="ohp-card-title">Employee Directory</div>
        <div class="ohp-search">
          <input type="text" id="emp-search" placeholder="Search name, number, title...">
          <select class="ohp-select" id="dept-filter">
            <option value="">All Departments</option>
            ${departments.map(d=>`<option value="${d.id}">${d.name}</option>`).join("")}
          </select>
          <select class="ohp-select" id="site-filter">
            <option value="">All Sites</option>
            ${sites.map(s=>`<option value="${s.id}">${s.name}</option>`).join("")}
          </select>
        </div>
      </div>
      <div class="ohp-table-wrap">
        <table class="ohp-table">
          <thead><tr><th>Name</th><th>Job Title</th><th>Department</th><th>Site</th><th>Status</th><th>Risk</th><th>Start Date</th></tr></thead>
          <tbody id="emp-table">
            ${employees.slice(0,150).map(e => {
              const dept = departments.find(d => d.id === e.department_id);
              const site = sites.find(s => s.id === e.site_id);
              return `<tr data-dept="${e.department_id}" data-site="${e.site_id}">
                <td><div class="emp-name">${e.full_name}</div><div class="emp-dept">${e.employee_number}</div></td>
                <td>${e.job_title}</td>
                <td>${dept ? dept.name : "—"}</td>
                <td>${site ? site.location : "—"}</td>
                <td><span class="badge-status ${e.status === "active" ? "active" : "warning"}">${e.status}</span></td>
                <td><span class="rag ${e.risk_category === "high" ? "red" : e.risk_category === "medium" ? "amber" : "green"}">${e.risk_category}</span></td>
                <td>${e.start_date}</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
      <div style="margin-top:.75rem;font-size:.75rem;color:var(--text-muted)">Showing first 150 of ${employees.length} employees · Use search to filter</div>
    </div>`;
}

// ─────────────────────────────────────────────
// DEPARTMENTS
// ─────────────────────────────────────────────

function _renderDepartments() {
  const departments = storage.get(SSOT_KEYS.DEPARTMENTS) || [];
  const employees   = storage.get(SSOT_KEYS.EMPLOYEES)   || [];
  const sites       = storage.get(SSOT_KEYS.SITES)       || [];
  const incidents   = storage.get(SSOT_KEYS.INCIDENTS)   || [];
  const absences    = storage.get(SSOT_KEYS.ABSENCES)    || [];

  return `
    <div class="ohp-card">
      <div class="ohp-card-header"><div class="ohp-card-title">Department Overview — ${departments.length} Departments</div></div>
      <div class="ohp-table-wrap">
        <table class="ohp-table">
          <thead><tr><th>Department</th><th>Site</th><th>Employees</th><th>Risk Category</th><th>Incidents</th><th>Active Absences</th></tr></thead>
          <tbody>
            ${departments.map(d => {
              const site     = sites.find(s => s.id === d.site_id);
              const empCount = employees.filter(e => e.department_id === d.id).length;
              const incCount = incidents.filter(i => i.department_id === d.id).length;
              const absCount = absences.filter(a => a.department_id === d.id && a.return_status === "active").length;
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
// SITES
// ─────────────────────────────────────────────

function _renderSites() {
  const sites     = storage.get(SSOT_KEYS.SITES)     || [];
  const employees = storage.get(SSOT_KEYS.EMPLOYEES) || [];
  const incidents = storage.get(SSOT_KEYS.INCIDENTS) || [];

  return `
    <div class="ohp-grid-2" style="margin-bottom:1rem">
      ${sites.map(s => {
        const empCount = employees.filter(e => e.site_id === s.id).length;
        const incCount = incidents.filter(i => i.site_id === s.id).length;
        const serious  = incidents.filter(i => i.site_id === s.id && i.severity === "serious").length;
        return `
          <div class="ohp-card">
            <div class="ohp-card-header">
              <div><div class="ohp-card-title">📍 ${s.name}</div><div class="ohp-card-subtitle">${s.location} · ${s.type}</div></div>
              <span class="rag ${serious > 0 ? "red" : incCount > 5 ? "amber" : "green"}">${serious > 0 ? "HIGH RISK" : incCount > 5 ? "MODERATE" : "LOW RISK"}</span>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:.75rem;margin-top:.5rem">
              <div style="text-align:center;padding:.75rem;background:var(--surface-2);border-radius:var(--radius)">
                <div style="font-size:1.5rem;font-weight:800">${empCount}</div>
                <div style="font-size:.75rem;color:var(--text-muted)">Employees</div>
              </div>
              <div style="text-align:center;padding:.75rem;background:var(--surface-2);border-radius:var(--radius)">
                <div style="font-size:1.5rem;font-weight:800;color:${serious>0?"var(--red)":"var(--text)"}">${incCount}</div>
                <div style="font-size:.75rem;color:var(--text-muted)">Incidents</div>
              </div>
            </div>
            ${serious > 0 ? `<div style="margin-top:.75rem;padding:.5rem;background:var(--red-bg);border-radius:var(--radius);font-size:.8rem;color:var(--red)">⚠️ ${serious} serious incident(s)</div>` : ""}
          </div>`;
      }).join("")}
    </div>`;
}

// ─────────────────────────────────────────────
// CASES
// ─────────────────────────────────────────────

function _renderCases() {
  const cases     = storage.get(SSOT_KEYS.CASES)     || [];
  const employees = storage.get(SSOT_KEYS.EMPLOYEES) || [];
  const open      = cases.filter(c => c.status !== "closed");

  return `
    <div class="ohp-metrics">
      ${_metric("📋","Total Cases",  cases.length, "", "green")}
      ${_metric("📂","Open",         open.length, "", open.length > 30 ? "amber" : "green")}
      ${_metric("🚨","Urgent",       cases.filter(c=>c.priority==="urgent"&&c.status!=="closed").length, "", cases.filter(c=>c.priority==="urgent"&&c.status!=="closed").length > 0 ? "red" : "green")}
      ${_metric("✅","Closed",       cases.filter(c=>c.status==="closed").length, "", "green")}
    </div>
    <div class="ohp-card">
      <div class="ohp-card-header"><div class="ohp-card-title">All Cases</div></div>
      <div class="ohp-table-wrap">
        <table class="ohp-table">
          <thead><tr><th>Employee</th><th>Type</th><th>Priority</th><th>Status</th><th>Opened</th><th>Next Review</th></tr></thead>
          <tbody>
            ${cases.slice(0,60).map(c => {
              const emp     = employees.find(e => e.id === c.employee_id);
              const overdue = c.next_review_date && new Date(c.next_review_date) < new Date() && c.status !== "closed";
              return `<tr>
                <td><div class="emp-name">${emp ? emp.full_name : "Employee"}</div><div class="emp-dept">${emp ? emp.job_title : ""}</div></td>
                <td>${_caseTypeLabel(c.case_type)}</td>
                <td><span class="badge-status ${c.priority === "urgent" ? "urgent" : "open"}">${c.priority}</span></td>
                <td><span class="badge-status ${c.status === "closed" ? "closed" : "open"}">${(c.status||"").replace(/_/g," ")}</span></td>
                <td>${c.opened_date || "—"}</td>
                <td style="color:${overdue?"var(--red)":"inherit"};font-weight:${overdue?"700":"400"}">${c.next_review_date || "—"}${overdue ? " ⚠️" : ""}</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

// ─────────────────────────────────────────────
// CHECK-INS
// ─────────────────────────────────────────────

function _renderCheckins() {
  const checkins  = storage.get(SSOT_KEYS.CHECKINS)  || [];
  const employees = storage.get(SSOT_KEYS.EMPLOYEES) || [];
  const avg = f => checkins.length ? Math.round(checkins.reduce((s,c)=>s+(c[f]||0),0)/checkins.length*10)/10 : 0;
  const trendData = _checkinTrend(checkins, 30);

  return `
    <div class="ohp-metrics">
      ${_metric("🩺","Total Check-Ins", checkins.length.toLocaleString(), "", "green")}
      ${_metric("😴","Avg Fatigue",     avg("fatigue_score")  + "/10", "", avg("fatigue_score")>=7?"red":avg("fatigue_score")>=5?"amber":"green")}
      ${_metric("😟","Avg Stress",      avg("stress_score")   + "/10", "", avg("stress_score")>=7?"red":avg("stress_score")>=5?"amber":"green")}
      ${_metric("💚","Avg Wellbeing",   avg("wellbeing_score")+ "/10", "", avg("wellbeing_score")<5?"red":avg("wellbeing_score")<7?"amber":"green")}
    </div>

    <div class="ohp-card" style="margin-bottom:1rem">
      <div class="ohp-card-title">📈 30-Day Score Trends</div>
      <div style="height:220px;position:relative;margin-top:.75rem">
        <canvas data-chart="line"
          data-values='${JSON.stringify(trendData.fatigue)}'
          data-labels='${JSON.stringify(trendData.labels)}'
          data-color="#e53e3e" data-label="Avg Fatigue" style="height:220px"></canvas>
      </div>
    </div>

    <div class="ohp-card">
      <div class="ohp-card-header"><div class="ohp-card-title">Recent Check-Ins</div></div>
      <div class="ohp-table-wrap">
        <table class="ohp-table">
          <thead><tr><th>Employee</th><th>Date</th><th>Fatigue</th><th>Stress</th><th>Sleep</th><th>Wellbeing</th></tr></thead>
          <tbody>
            ${checkins.slice(-80).reverse().map(c => {
              const emp = employees.find(e => e.id === c.employee_id);
              return `<tr>
                <td>${emp ? emp.full_name : c.employee_id}</td>
                <td>${c.date}</td>
                <td><span class="score-${c.fatigue_score}" style="font-weight:700">${c.fatigue_score}</span></td>
                <td><span class="score-${c.stress_score}"  style="font-weight:700">${c.stress_score}</span></td>
                <td>${c.sleep_quality}</td>
                <td><span class="score-${c.wellbeing_score}" style="font-weight:700">${c.wellbeing_score}</span></td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

// ─────────────────────────────────────────────
// INCIDENTS
// ─────────────────────────────────────────────

function _renderIncidents() {
  const incidents = storage.get(SSOT_KEYS.INCIDENTS) || [];
  const employees = storage.get(SSOT_KEYS.EMPLOYEES) || [];
  const sites     = storage.get(SSOT_KEYS.SITES)     || [];

  return `
    <div class="ohp-metrics">
      ${_metric("⚠️","Total Incidents", incidents.length, "", "green")}
      ${_metric("🔴","Serious",         incidents.filter(i=>i.severity==="serious").length, "", incidents.filter(i=>i.severity==="serious").length>0?"red":"green")}
      ${_metric("🟠","Near Misses",     incidents.filter(i=>i.type==="near_miss").length, "", "amber")}
      ${_metric("📋","RIDDOR",          incidents.filter(i=>i.riddor_reportable).length, "reportable", incidents.filter(i=>i.riddor_reportable).length>0?"red":"green")}
    </div>
    <div class="ohp-card">
      <div class="ohp-card-header"><div class="ohp-card-title">All Incidents</div></div>
      <div class="ohp-table-wrap">
        <table class="ohp-table">
          <thead><tr><th>Employee</th><th>Date</th><th>Type</th><th>Severity</th><th>Location</th><th>Site</th><th>Status</th><th>RIDDOR</th></tr></thead>
          <tbody>
            ${incidents.slice(0,60).map(i => {
              const emp  = employees.find(e => e.id === i.employee_id);
              const site = sites.find(s => s.id === i.site_id);
              return `<tr>
                <td>${emp ? emp.full_name : "—"}</td>
                <td>${i.date}</td>
                <td>${(i.type||"").replace(/_/g," ")}</td>
                <td><span class="rag ${i.severity==="serious"?"red":i.severity==="moderate"?"amber":"green"}">${i.severity}</span></td>
                <td>${i.location || "—"}</td>
                <td>${site ? site.location : "—"}</td>
                <td><span class="badge-status ${i.status==="closed"?"closed":"open"}">${i.status}</span></td>
                <td>${i.riddor_reportable ? '<span style="color:var(--red);font-weight:700">Yes</span>' : "No"}</td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

// ─────────────────────────────────────────────
// ABSENCES
// ─────────────────────────────────────────────

function _renderAbsences() {
  const absences  = storage.get(SSOT_KEYS.ABSENCES)  || [];
  const employees = storage.get(SSOT_KEYS.EMPLOYEES) || [];
  const active    = absences.filter(a => a.return_status === "active");
  const longTerm  = absences.filter(a => a.duration_days >= 28);

  return `
    <div class="ohp-metrics">
      ${_metric("📅","Total Absences",    absences.length, "", "green")}
      ${_metric("🏠","Currently Absent",  active.length, "", active.length>20?"amber":"green")}
      ${_metric("📆","Long-Term (28+)",   longTerm.length, "days", longTerm.length>5?"red":"green")}
      ${_metric("🔄","Returned",          absences.filter(a=>a.return_status==="returned").length, "", "green")}
    </div>
    <div class="ohp-card">
      <div class="ohp-card-header"><div class="ohp-card-title">Absence Records</div></div>
      <div class="ohp-table-wrap">
        <table class="ohp-table">
          <thead><tr><th>Employee</th><th>Reason</th><th>Start Date</th><th>Duration</th><th>Bradford Score</th><th>RTW Done</th><th>Status</th></tr></thead>
          <tbody>
            ${absences.slice(0,60).map(a => {
              const emp = employees.find(e => e.id === a.employee_id);
              return `<tr>
                <td>${emp ? emp.full_name : "—"}</td>
                <td>${(a.reason||"").replace(/_/g," ")}</td>
                <td>${a.start_date}</td>
                <td style="font-weight:700;color:${a.duration_days>=28?"var(--red)":"inherit"}">${a.duration_days}d</td>
                <td style="color:${a.bradford_score>100?"var(--red)":a.bradford_score>50?"var(--amber)":"inherit"}">${a.bradford_score}</td>
                <td>${a.rtw_completed ? "✅" : "—"}</td>
                <td><span class="badge-status ${a.return_status==="active"?"warning":"closed"}">${a.return_status}</span></td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

// ─────────────────────────────────────────────
// RTW
// ─────────────────────────────────────────────

function _renderRTW() {
  const rtw       = storage.get(SSOT_KEYS.RTW)       || [];
  const employees = storage.get(SSOT_KEYS.EMPLOYEES) || [];
  const active    = rtw.filter(r => r.status === "active");
  const overdue   = rtw.filter(r => r.target_return_date && new Date(r.target_return_date) < new Date() && r.status !== "completed");

  return `
    <div class="ohp-metrics">
      ${_metric("🏥","Total Plans",   rtw.length, "", "green")}
      ${_metric("▶️","Active",        active.length, "", active.length>15?"amber":"green")}
      ${_metric("⏰","Overdue",       overdue.length, "", overdue.length>0?"red":"green")}
      ${_metric("✅","Completed",     rtw.filter(r=>r.status==="completed").length, "", "green")}
    </div>
    <div class="ohp-card">
      <div class="ohp-card-header"><div class="ohp-card-title">Return-to-Work Plans</div></div>
      <div class="ohp-table-wrap">
        <table class="ohp-table">
          <thead><tr><th>Employee</th><th>Phase</th><th>Plan Date</th><th>Target Return</th><th>Accommodations</th><th>Status</th></tr></thead>
          <tbody>
            ${rtw.slice(0,60).map(r => {
              const emp      = employees.find(e => e.id === r.employee_id);
              const isOverdue= r.target_return_date && new Date(r.target_return_date) < new Date() && r.status !== "completed";
              return `<tr>
                <td>${emp ? emp.full_name : "—"}</td>
                <td>${(r.current_phase||"").replace(/_/g," ")}</td>
                <td>${r.plan_date || "—"}</td>
                <td style="color:${isOverdue?"var(--red)":"inherit"};font-weight:${isOverdue?"700":"400"}">${r.target_return_date||"—"}${isOverdue?" ⚠️":""}</td>
                <td style="font-size:.8rem">${r.accommodations || "—"}</td>
                <td><span class="badge-status ${r.status==="completed"?"active":r.status==="active"?"open":"closed"}">${r.status}</span></td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

// ─────────────────────────────────────────────
// SUPPORT REQUESTS
// ─────────────────────────────────────────────

function _renderSupport() {
  const support   = storage.get(SSOT_KEYS.SUPPORT)   || [];
  const employees = storage.get(SSOT_KEYS.EMPLOYEES) || [];
  const open      = support.filter(s => s.status === "open");
  const urgent    = support.filter(s => s.priority === "urgent" && !["resolved","closed"].includes(s.status));

  return `
    <div class="ohp-metrics">
      ${_metric("💬","Total Requests", support.length, "", "green")}
      ${_metric("📂","Open",           open.length, "", open.length>15?"amber":"green")}
      ${_metric("🚨","Urgent",         urgent.length, "", urgent.length>0?"red":"green")}
      ${_metric("✅","Resolved",       support.filter(s=>s.status==="resolved").length, "", "green")}
    </div>
    <div class="ohp-card">
      <div class="ohp-card-header"><div class="ohp-card-title">Support Requests</div></div>
      <div class="ohp-table-wrap">
        <table class="ohp-table">
          <thead><tr><th>Employee</th><th>Category</th><th>Priority</th><th>Submitted</th><th>Assigned To</th><th>Status</th></tr></thead>
          <tbody>
            ${support.slice(0,60).map(s => {
              const emp = employees.find(e => e.id === s.employee_id);
              return `<tr>
                <td>${emp ? emp.full_name : "—"}</td>
                <td>${(s.category||"").replace(/_/g," ")}</td>
                <td><span class="badge-status ${s.priority==="urgent"?"urgent":"open"}">${s.priority}</span></td>
                <td>${s.submitted_date || "—"}</td>
                <td>${s.assigned_to || "—"}</td>
                <td><span class="badge-status ${s.status==="resolved"?"active":s.status==="open"?"open":"closed"}">${s.status}</span></td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

// ─────────────────────────────────────────────
// COMPLIANCE
// ─────────────────────────────────────────────

function _renderCompliance() {
  const compliance = storage.get(SSOT_KEYS.COMPLIANCE) || [];
  const employees  = storage.get(SSOT_KEYS.EMPLOYEES)  || [];
  const rate = compliance.length ? Math.round((compliance.filter(c=>c.status==="compliant").length / compliance.length)*100) : 100;

  return `
    <div class="ohp-metrics">
      ${_metric("✅","Compliance Rate",  rate+"%", "", rate<70?"red":rate<85?"amber":"green")}
      ${_metric("🎓","Compliant",        compliance.filter(c=>c.status==="compliant").length, "", "green")}
      ${_metric("⏳","Due Soon",         compliance.filter(c=>c.status==="due_soon").length, "", "amber")}
      ${_metric("❌","Non-Compliant",    compliance.filter(c=>c.status==="non_compliant").length, "", "red")}
    </div>

    <div class="ohp-card" style="margin-bottom:1rem">
      <div class="ohp-card-title">📊 Compliance Status Distribution</div>
      <div style="height:200px;position:relative;margin-top:.75rem">
        <canvas data-chart="doughnut"
          data-values='${JSON.stringify([
            compliance.filter(c=>c.status==="compliant").length,
            compliance.filter(c=>c.status==="due_soon").length,
            compliance.filter(c=>c.status==="non_compliant").length
          ])}'
          data-labels='["Compliant","Due Soon","Non-Compliant"]'
          style="height:200px"></canvas>
      </div>
    </div>

    <div class="ohp-card">
      <div class="ohp-card-header"><div class="ohp-card-title">Non-Compliant & Due-Soon Records</div></div>
      <div class="ohp-table-wrap">
        <table class="ohp-table">
          <thead><tr><th>Employee</th><th>Training</th><th>Category</th><th>Completed</th><th>Expiry</th><th>Status</th></tr></thead>
          <tbody>
            ${compliance.filter(c=>c.status!=="compliant").slice(0,60).map(c => {
              const emp = employees.find(e => e.id === c.employee_id);
              return `<tr>
                <td>${emp ? emp.full_name : "—"}</td>
                <td>${c.training_name}</td>
                <td>${(c.category||"").replace(/_/g," ")}</td>
                <td>${c.completed_date}</td>
                <td style="color:${c.status==="non_compliant"?"var(--red)":c.status==="due_soon"?"var(--amber)":"inherit"}">${c.expiry_date}</td>
                <td><span class="badge-status ${c.status==="compliant"?"active":c.status==="due_soon"?"warning":"urgent"}">${(c.status||"").replace(/_/g," ")}</span></td>
              </tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>`;
}

// ─────────────────────────────────────────────
// REPORTS VIEW
// ─────────────────────────────────────────────

function _renderReports() {
  const reportDefs = [
    { type:"oh_overview",        icon:"📊", title:"OH Overview Report",         desc:"Full platform health overview with risk scores and metrics" },
    { type:"employee_wellbeing", icon:"💚", title:"Employee Wellbeing Report",   desc:"Aggregate wellbeing, fatigue, stress and sleep trends" },
    { type:"fatigue",            icon:"😴", title:"Fatigue Analysis Report",     desc:"Fatigue patterns, chronic cases and recommendations" },
    { type:"stress",             icon:"😟", title:"Workplace Stress Report",     desc:"Stress levels, chronic cases and EAP referral triggers" },
    { type:"absence",            icon:"📅", title:"Absence Management Report",  desc:"Absence episodes, long-term cases and Bradford Factor" },
    { type:"compliance",         icon:"✅", title:"Training & Compliance",       desc:"Compliance rates, gaps and overdue training items" },
    { type:"return_to_work",     icon:"🏥", title:"Return-to-Work Report",       desc:"RTW plans, progress and success rates" },
    { type:"site_safety",        icon:"⚠️", title:"Site Safety Report",          desc:"Incidents, near misses and RIDDOR-reportable events" },
    { type:"cases",              icon:"📋", title:"OH Cases Report",             desc:"Case types, status, priority and clinician allocation" }
  ];

  return `
    <div class="ohp-grid-3" style="margin-bottom:1.5rem">
      ${reportDefs.map(r => `
        <div class="ohp-card ohp-report-card" data-report-type="${r.type}" style="cursor:pointer;transition:box-shadow .15s" onmouseover="this.style.boxShadow='var(--shadow-lg)'" onmouseout="this.style.boxShadow='var(--shadow-sm)'">
          <div style="font-size:2rem;margin-bottom:.75rem">${r.icon}</div>
          <div class="ohp-card-title">${r.title}</div>
          <div class="ohp-card-subtitle" style="margin-top:.35rem">${r.desc}</div>
          <div style="margin-top:1rem">
            <button class="ohp-btn ohp-btn-secondary ohp-btn-sm" data-report-type="${r.type}">Generate →</button>
          </div>
        </div>`).join("")}
    </div>
    <div id="ohp-report-output"></div>`;
}

// ─────────────────────────────────────────────
// DAILY CHECK-IN FORM
// ─────────────────────────────────────────────

function _renderCheckinForm() {
  return `
    <div class="ohp-card" style="max-width:640px;margin:0 auto">
      <div class="ohp-card-header">
        <div>
          <div class="ohp-card-title">🩺 Daily Health Check-In</div>
          <div class="ohp-card-subtitle">Your responses are confidential and help support your wellbeing</div>
        </div>
      </div>
      <div id="checkin-form">
        ${_slider("fatigue_score",    "😴 Fatigue Level",      "Not tired","Extremely tired")}
        ${_slider("stress_score",     "😟 Stress Level",       "No stress","Extremely stressed")}
        ${_slider("sleep_quality",    "🌙 Sleep Quality",      "Very poor","Excellent")}
        ${_slider("wellbeing_score",  "💚 Overall Wellbeing",  "Very poor","Excellent")}
        ${_slider("physical_discomfort","💪 Physical Discomfort","Severe pain","No discomfort")}
        <div style="margin-top:1.25rem">
          <label style="display:block;font-size:.8rem;font-weight:600;margin-bottom:.4rem">📝 Notes (optional)</label>
          <textarea id="checkin-notes" style="width:100%;padding:.5rem .75rem;border:1px solid var(--border);border-radius:var(--radius);font-size:.85rem;height:80px;resize:vertical;background:var(--surface-2);color:var(--text);font-family:inherit"></textarea>
        </div>
        <div style="margin-top:1.25rem">
          <button id="checkin-submit-btn" class="ohp-btn ohp-btn-primary" style="width:100%">Submit Check-In ✓</button>
        </div>
      </div>
    </div>`;
}

function _renderMyCases() {
  const cases = storage.get(SSOT_KEYS.CASES) || [];
  return `
    <div class="ohp-card">
      <div class="ohp-card-title">📋 My Cases</div>
      <p style="color:var(--text-muted);font-size:.85rem;margin-top:.5rem">Your occupational health cases will appear here. Contact your OH clinician to open a case.</p>
      ${cases.length > 0 ? `<div class="ohp-table-wrap" style="margin-top:1rem">
        <table class="ohp-table"><thead><tr><th>Type</th><th>Status</th><th>Opened</th></tr></thead>
        <tbody>${cases.slice(0,5).map(c=>`<tr><td>${_caseTypeLabel(c.case_type)}</td><td>${c.status}</td><td>${c.opened_date||"—"}</td></tr>`).join("")}</tbody></table>
      </div>` : ""}
    </div>`;
}

// ─────────────────────────────────────────────
// EVENT DELEGATION — reports + check-in
// ─────────────────────────────────────────────

// Single delegated listener on document body — set once
let _delegationBound = false;

function _bindDelegation() {
  if (_delegationBound) return;
  _delegationBound = true;

  document.body.addEventListener("click", e => {
    // Report card / button click
    const reportEl = e.target.closest("[data-report-type]");
    if (reportEl) {
      const type = reportEl.dataset.reportType;
      if (type) _generateAndShowReport(type);
      return;
    }

    // Check-in submit button
    if (e.target.id === "checkin-submit-btn") {
      _submitCheckin();
      return;
    }
  });
}

function _generateAndShowReport(type) {
  const output = document.getElementById("ohp-report-output");
  if (!output) return;
  output.innerHTML = `<div style="display:flex;align-items:center;justify-content:center;height:100px"><div class="ohp-spinner"></div><span style="margin-left:.75rem;color:var(--text-muted)">Generating report...</span></div>`;
  setTimeout(() => {
    try {
      const report = generateReport(type);
      output.innerHTML = _renderReportCard(report);
      output.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch(e) {
      output.innerHTML = `<div class="ohp-card" style="border-left:4px solid var(--red);color:var(--red)">Error: ${e.message}</div>`;
      console.error("[OHP Report]", e);
    }
  }, 200);
}

function _renderReportCard(report) {
  const summary = report.summary || {};
  const rows = Object.entries(summary).map(([k,v]) =>
    `<tr><td style="font-weight:600;text-transform:capitalize;color:var(--text)">${k.replace(/_/g," ")}</td><td>${typeof v === "object" ? JSON.stringify(v) : v}</td></tr>`
  ).join("");

  const insightsList = (report.insights || report.recommendations || [])
    .map(i => `<li style="margin-bottom:.35rem">${i}</li>`).join("");

  return `
    <div class="ohp-card" style="border-top:3px solid var(--accent)">
      <div class="ohp-card-header">
        <div>
          <div class="ohp-card-title">${report.title}</div>
          <div class="ohp-card-subtitle">Generated ${new Date(report.generatedAt).toLocaleString("en-GB")} · ${report.period?.label || ""}</div>
        </div>
      </div>
      <div class="ohp-table-wrap" style="margin-bottom:1rem">
        <table class="ohp-table"><thead><tr><th>Metric</th><th>Value</th></tr></thead><tbody>${rows}</tbody></table>
      </div>
      ${insightsList ? `<div style="margin-bottom:1rem"><strong style="font-size:.85rem">Insights & Recommendations</strong><ul style="margin-top:.5rem;padding-left:1.25rem;font-size:.85rem;color:var(--text-muted);line-height:1.7">${insightsList}</ul></div>` : ""}
      ${report.disclaimer ? `<div style="padding:.6rem .75rem;background:var(--info-bg);border-radius:var(--radius);font-size:.75rem;color:var(--info)">${report.disclaimer}</div>` : ""}
    </div>`;
}

function _submitCheckin() {
  const get = id => parseInt(document.getElementById(id)?.value || 5);
  const newCheckin = {
    id: "ohp_" + Math.random().toString(36).substr(2,9),
    employee_id:        "current_user",
    date:               new Date().toISOString().split("T")[0],
    fatigue_score:      get("fatigue_score"),
    stress_score:       get("stress_score"),
    sleep_quality:      get("sleep_quality"),
    wellbeing_score:    get("wellbeing_score"),
    physical_discomfort:get("physical_discomfort"),
    notes:              document.getElementById("checkin-notes")?.value || "",
    created_date:       new Date().toISOString()
  };
  const checkins = storage.get(SSOT_KEYS.CHECKINS) || [];
  checkins.push(newCheckin);
  storage.set(SSOT_KEYS.CHECKINS, checkins);

  document.getElementById("checkin-form").innerHTML = `
    <div style="text-align:center;padding:2.5rem 1rem">
      <div style="font-size:3rem;margin-bottom:1rem">✅</div>
      <div style="font-size:1.1rem;font-weight:700;color:var(--green)">Check-In Submitted</div>
      <div style="color:var(--text-muted);margin-top:.5rem;font-size:.9rem">Thank you. Your response has been recorded confidentially.</div>
    </div>`;
}

// Bind delegation immediately at module load
_bindDelegation();

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────

function _metric(icon, label, value, sub, rag) {
  return `
    <div class="ohp-metric rag-${rag}">
      <div class="ohp-metric-icon">${icon}</div>
      <div class="ohp-metric-val">${value}</div>
      <div class="ohp-metric-label">${label}</div>
      ${sub ? `<div class="ohp-metric-change flat">${sub}</div>` : ""}
    </div>`;
}

function _bar(label, count, total, color) {
  const pct = total ? Math.round((count/total)*100) : 0;
  return `
    <div style="margin-bottom:.75rem">
      <div style="display:flex;justify-content:space-between;font-size:.8rem;margin-bottom:.3rem">
        <span>${label}</span><span><strong>${count}</strong> (${pct}%)</span>
      </div>
      <div class="ohp-progress-bar-wrap"><div class="ohp-progress-bar ${color}" style="width:${pct}%"></div></div>
    </div>`;
}

function _slider(id, label, minLabel, maxLabel) {
  return `
    <div style="margin-bottom:1.25rem">
      <label style="display:flex;justify-content:space-between;font-size:.8rem;font-weight:600;margin-bottom:.4rem">
        <span>${label}</span>
        <span id="${id}-val" style="font-weight:800;color:var(--accent)">5</span>
      </label>
      <input type="range" id="${id}" class="ohp-slider" min="1" max="10" value="5"
        oninput="document.getElementById('${id}-val').textContent=this.value">
      <div class="ohp-slider-labels"><span style="font-size:.7rem;color:var(--text-muted)">${minLabel}</span><span style="font-size:.7rem;color:var(--text-muted)">${maxLabel}</span></div>
    </div>`;
}

function _checkinTrend(checkins, days) {
  const result = {};
  const cutoff = new Date(Date.now() - days * 86400000);
  checkins.filter(c => new Date(c.date) >= cutoff).forEach(c => {
    if (!result[c.date]) result[c.date] = { f:0, s:0, w:0, n:0 };
    result[c.date].f += c.fatigue_score || 0;
    result[c.date].s += c.stress_score  || 0;
    result[c.date].w += c.wellbeing_score || 0;
    result[c.date].n++;
  });
  const sorted = Object.keys(result).sort().slice(-days);
  return {
    labels:    sorted.map(d => { const dt = new Date(d); return dt.toLocaleDateString("en-GB",{day:"numeric",month:"short"}); }),
    fatigue:   sorted.map(d => result[d].n ? Math.round(result[d].f/result[d].n*10)/10 : 0),
    stress:    sorted.map(d => result[d].n ? Math.round(result[d].s/result[d].n*10)/10 : 0),
    wellbeing: sorted.map(d => result[d].n ? Math.round(result[d].w/result[d].n*10)/10 : 0)
  };
}

function _alertTitle(type) {
  const m = { high_fatigue:"High Fatigue", high_stress:"High Stress", incident_reported:"Incident Reported",
    absence_trigger:"Absence Trigger", compliance_overdue:"Compliance Overdue",
    rtw_overdue:"RTW Overdue", case_review_due:"Case Review Due" };
  return m[type] || (type||"").replace(/_/g," ");
}

function _caseTypeLabel(type) {
  const m = { musculoskeletal:"Musculoskeletal", mental_health:"Mental Health",
    respiratory:"Respiratory", cardiovascular:"Cardiovascular",
    dermatological:"Dermatological", stress_related:"Stress Related",
    occupational_disease:"Occupational Disease" };
  return m[type] || (type||"").replace(/_/g," ");
}
