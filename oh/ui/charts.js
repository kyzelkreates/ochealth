// OHP Charts — Chart.js integration layer
// Renders live data charts across all dashboard views.
// Call initCharts(container) after any view renders.

export function initCharts(container) {
  if (typeof Chart === "undefined") return; // Chart.js not loaded yet

  container.querySelectorAll("[data-chart]").forEach(canvas => {
    const type    = canvas.dataset.chart;
    const rawData = canvas.dataset.values ? JSON.parse(canvas.dataset.values) : [];
    const labels  = canvas.dataset.labels ? JSON.parse(canvas.dataset.labels) : [];
    const color   = canvas.dataset.color  || "#1a56db";

    if (!rawData.length) return;

    new Chart(canvas, {
      type: type === "bar" ? "bar" : type === "doughnut" ? "doughnut" : "line",
      data: {
        labels,
        datasets: [{
          label:           canvas.dataset.label || "",
          data:            rawData,
          backgroundColor: type === "line"
            ? hexToRgba(color, 0.12)
            : type === "doughnut"
            ? ["#38a169","#dd6b20","#e53e3e","#3182ce","#805ad5"]
            : hexToRgba(color, 0.8),
          borderColor:     type === "doughnut" ? "#fff" : color,
          borderWidth:     type === "doughnut" ? 2 : 2,
          fill:            type === "line",
          tension:         0.4,
          pointRadius:     3,
          pointHoverRadius:5
        }]
      },
      options: {
        responsive:        true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: type === "doughnut" },
          tooltip: { mode: "index", intersect: false }
        },
        scales: type === "doughnut" ? {} : {
          x: { grid: { display: false }, ticks: { font: { size: 11 }, color: "#718096" } },
          y: { beginAtZero: true, grid: { color: "#f0f4f8" }, ticks: { font: { size: 11 }, color: "#718096" } }
        }
      }
    });
  });
}

// ─────────────────────────────────────────────
// CHART DATA BUILDERS
// ─────────────────────────────────────────────

export function buildCheckinTrendData(checkins, field, days = 30) {
  const result = {};
  const cutoff = new Date(Date.now() - days * 86400000);

  checkins
    .filter(c => new Date(c.date) >= cutoff)
    .forEach(c => {
      if (!result[c.date]) result[c.date] = { total: 0, count: 0 };
      result[c.date].total += (c[field] || 0);
      result[c.date].count++;
    });

  const sorted = Object.keys(result).sort();
  return {
    labels: sorted.map(d => _shortDate(d)),
    values: sorted.map(d => Math.round(result[d].total / result[d].count * 10) / 10)
  };
}

export function buildIncidentTypeData(incidents) {
  const types = { injury: 0, near_miss: 0, workplace_concern: 0, dangerous_occurrence: 0 };
  incidents.forEach(i => { if (types[i.type] !== undefined) types[i.type]++; });
  return {
    labels: ["Injuries", "Near Misses", "WP Concerns", "Dangerous Occ."],
    values: Object.values(types)
  };
}

export function buildAbsenceReasonData(absences) {
  const reasons = {};
  absences.forEach(a => {
    const r = a.reason || "other";
    reasons[r] = (reasons[r] || 0) + 1;
  });
  return {
    labels: Object.keys(reasons).map(r => r.replace(/_/g," ")),
    values: Object.values(reasons)
  };
}

export function buildComplianceStatusData(compliance) {
  return {
    labels: ["Compliant","Due Soon","Non-Compliant"],
    values: [
      compliance.filter(c => c.status === "compliant").length,
      compliance.filter(c => c.status === "due_soon").length,
      compliance.filter(c => c.status === "non_compliant").length
    ]
  };
}

export function buildDeptRiskData(departments, employeeReports) {
  return {
    labels: departments.slice(0,10).map(d => d.name.split(" ").slice(0,2).join(" ")),
    values: departments.slice(0,10).map(d => {
      const deptReports = employeeReports.filter(r => r.department_id === d.id);
      if (!deptReports.length) return 0;
      return Math.round(deptReports.reduce((s,r) => s + r.riskScore, 0) / deptReports.length);
    })
  };
}

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────

function hexToRgba(hex, alpha) {
  const r = parseInt(hex.slice(1,3),16);
  const g = parseInt(hex.slice(3,5),16);
  const b = parseInt(hex.slice(5,7),16);
  return `rgba(${r},${g},${b},${alpha})`;
}

function _shortDate(d) {
  const date = new Date(d);
  return date.toLocaleDateString("en-GB", { day:"numeric", month:"short" });
}
