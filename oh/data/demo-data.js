// OHP Demo Data Generator
// Creates 500 employees across 15 departments and 5 sites with full historical data.
// Run once: generateAllDemoData()

import { storage, SSOT_KEYS } from "../core/storage.js";

// ─────────────────────────────────────────────
// REFERENCE DATA
// ─────────────────────────────────────────────

export const SITES = [
  { id: "site_001", name: "Northern Distribution Hub",   location: "Leeds",      type: "logistics" },
  { id: "site_002", name: "Southern Manufacturing Plant",location: "Birmingham", type: "manufacturing" },
  { id: "site_003", name: "Head Office",                 location: "London",     type: "office" },
  { id: "site_004", name: "East Midlands Depot",         location: "Nottingham", type: "logistics" },
  { id: "site_005", name: "Welsh Operations Centre",     location: "Cardiff",    type: "operations" }
];

export const DEPARTMENTS = [
  { id: "dept_001", name: "Warehouse Operations",     site_id: "site_001", risk_category: "high" },
  { id: "dept_002", name: "Fleet & Transport",         site_id: "site_001", risk_category: "high" },
  { id: "dept_003", name: "Assembly Line A",           site_id: "site_002", risk_category: "high" },
  { id: "dept_004", name: "Assembly Line B",           site_id: "site_002", risk_category: "high" },
  { id: "dept_005", name: "Quality Control",           site_id: "site_002", risk_category: "medium" },
  { id: "dept_006", name: "Human Resources",           site_id: "site_003", risk_category: "low" },
  { id: "dept_007", name: "Finance & Payroll",         site_id: "site_003", risk_category: "low" },
  { id: "dept_008", name: "IT & Digital",              site_id: "site_003", risk_category: "low" },
  { id: "dept_009", name: "Senior Leadership",         site_id: "site_003", risk_category: "medium" },
  { id: "dept_010", name: "Customer Services",         site_id: "site_003", risk_category: "medium" },
  { id: "dept_011", name: "Depot Operations",          site_id: "site_004", risk_category: "high" },
  { id: "dept_012", name: "Loading & Unloading",       site_id: "site_004", risk_category: "high" },
  { id: "dept_013", name: "Plant Maintenance",         site_id: "site_005", risk_category: "high" },
  { id: "dept_014", name: "Safety & Compliance",       site_id: "site_005", risk_category: "medium" },
  { id: "dept_015", name: "Administration",            site_id: "site_005", risk_category: "low" }
];

const FIRST_NAMES = ["James","Sarah","Mohammed","Emma","David","Priya","Thomas","Jessica","Robert","Lucy",
  "Michael","Hannah","Daniel","Sophie","Chris","Rebecca","Matthew","Lauren","Andrew","Rachel",
  "John","Amy","Mark","Catherine","Paul","Claire","Steven","Natalie","Kevin","Victoria",
  "Jason","Melissa","Ryan","Helen","Adam","Samantha","Nathan","Laura","Aaron","Charlotte",
  "Ben","Emily","Liam","Olivia","Noah","Amelia","Ethan","Isla","George","Mia"];

const LAST_NAMES = ["Smith","Johnson","Williams","Brown","Jones","Garcia","Miller","Davis","Wilson","Taylor",
  "Anderson","Thomas","Jackson","White","Harris","Martin","Thompson","Young","Lewis","Walker",
  "Hall","Allen","Wright","King","Scott","Green","Baker","Adams","Nelson","Carter",
  "Mitchell","Perez","Roberts","Turner","Phillips","Campbell","Parker","Evans","Collins","Edwards"];

const JOB_TITLES = {
  "high":   ["Warehouse Operative","Forklift Driver","Assembly Technician","Maintenance Engineer",
              "Depot Operative","Loading Operative","Transport Driver","Machine Operator"],
  "medium": ["Team Leader","Supervisor","Quality Inspector","Safety Officer","Senior Operative"],
  "low":    ["HR Advisor","Finance Analyst","IT Support","Customer Service Advisor","Administrator","Project Manager"]
};

// ─────────────────────────────────────────────
// HELPER UTILITIES
// ─────────────────────────────────────────────

function rand(min, max)       { return Math.floor(Math.random() * (max - min + 1)) + min; }
function randFloat(min, max)  { return Math.round((Math.random() * (max - min) + min) * 10) / 10; }
function pick(arr)            { return arr[Math.floor(Math.random() * arr.length)]; }
function uuid()               { return "ohp_" + Math.random().toString(36).substr(2, 9); }

function dateOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().split("T")[0];
}

// ─────────────────────────────────────────────
// EMPLOYEE GENERATOR
// ─────────────────────────────────────────────

export function generateEmployees(count = 500) {
  const employees = [];
  const deptDistribution = [];

  // Distribute employees roughly evenly across departments
  DEPARTMENTS.forEach(d => {
    const baseCount = Math.floor(count / DEPARTMENTS.length);
    deptDistribution.push({ dept: d, count: baseCount });
  });

  // Top up to exactly count
  let assigned = deptDistribution.reduce((s, d) => s + d.count, 0);
  let idx = 0;
  while (assigned < count) {
    deptDistribution[idx % DEPARTMENTS.length].count++;
    assigned++;
    idx++;
  }

  let empNum = 1000;
  deptDistribution.forEach(({ dept }) => {
    const titles = JOB_TITLES[dept.risk_category] || JOB_TITLES["low"];
    const siteId = dept.site_id;

    for (let i = 0; i < Math.floor(count / DEPARTMENTS.length); i++) {
      empNum++;
      const fn = pick(FIRST_NAMES);
      const ln = pick(LAST_NAMES);
      employees.push({
        id:            "emp_" + empNum,
        employee_number: `EMP${empNum}`,
        first_name:    fn,
        last_name:     ln,
        full_name:     `${fn} ${ln}`,
        email:         `${fn.toLowerCase()}.${ln.toLowerCase()}${empNum}@company.com`,
        job_title:     pick(titles),
        department_id: dept.id,
        site_id:       siteId,
        start_date:    dateOffset(rand(90, 1800)),
        status:        Math.random() > 0.05 ? "active" : "absent",
        risk_category: dept.risk_category,
        created_date:  new Date().toISOString()
      });
    }
  });

  return employees.slice(0, count);
}

// ─────────────────────────────────────────────
// CHECK-IN GENERATOR
// ─────────────────────────────────────────────

export function generateCheckins(employees) {
  const checkins = [];
  employees.forEach(emp => {
    const days  = rand(30, 90);
    const risk  = emp.risk_category;

    for (let i = 0; i < days; i++) {
      if (Math.random() > 0.15) { // ~85% check-in rate
        const fatigueBase  = risk === "high" ? rand(4, 10) : rand(2, 7);
        const stressBase   = risk === "high" ? rand(3, 9)  : rand(2, 7);
        const sleepBase    = risk === "high" ? rand(4, 9)  : rand(5, 10);
        const wellbeing    = rand(3, 10);

        checkins.push({
          id:                 uuid(),
          employee_id:        emp.id,
          date:               dateOffset(i),
          fatigue_score:      fatigueBase,
          stress_score:       stressBase,
          sleep_quality:      sleepBase,
          wellbeing_score:    wellbeing,
          physical_discomfort:rand(1, 6),
          notes:              Math.random() > 0.8 ? pick(["Feeling tired today", "Good day", "Sore back", "Stressed with deadlines", "Struggling to focus", ""]) : "",
          created_date:       new Date().toISOString()
        });
      }
    }
  });
  return checkins;
}

// ─────────────────────────────────────────────
// INCIDENT GENERATOR
// ─────────────────────────────────────────────

export function generateIncidents(employees) {
  const incidents  = [];
  const types      = ["injury","near_miss","workplace_concern","dangerous_occurrence"];
  const severities = ["minor","moderate","serious"];
  const locations  = ["Warehouse Floor","Loading Bay","Production Line","Office Area","Car Park","Canteen","Site Entrance"];
  const bodyParts  = ["back","shoulder","knee","hand","head","ankle","wrist"];
  const mechanisms = ["manual handling","slip/trip","struck by object","equipment fault","repetitive strain","fatigue-related"];

  employees.forEach(emp => {
    const count = emp.risk_category === "high" ? rand(0, 5) :
                  emp.risk_category === "medium" ? rand(0, 2) : rand(0, 1);
    for (let i = 0; i < count; i++) {
      incidents.push({
        id:             uuid(),
        employee_id:    emp.id,
        department_id:  emp.department_id,
        site_id:        emp.site_id,
        type:           pick(types),
        severity:       pick(severities),
        date:           dateOffset(rand(0, 180)),
        location:       pick(locations),
        body_part:      pick(bodyParts),
        mechanism:      pick(mechanisms),
        description:    "Incident recorded during normal work activities.",
        status:         pick(["open","under_investigation","closed"]),
        riddor_reportable: Math.random() > 0.9,
        created_date:   new Date().toISOString()
      });
    }
  });
  return incidents;
}

// ─────────────────────────────────────────────
// ABSENCE GENERATOR
// ─────────────────────────────────────────────

export function generateAbsences(employees) {
  const absences = [];
  const reasons  = ["illness","injury","mental_health","medical_appointment","other"];

  employees.forEach(emp => {
    const count = emp.risk_category === "high" ? rand(0, 4) : rand(0, 2);
    for (let i = 0; i < count; i++) {
      const start    = rand(1, 180);
      const duration = rand(1, 28);
      const end      = start - duration;
      absences.push({
        id:              uuid(),
        employee_id:     emp.id,
        department_id:   emp.department_id,
        site_id:         emp.site_id,
        reason:          pick(reasons),
        start_date:      dateOffset(start),
        end_date:        end > 0 ? dateOffset(end) : null,
        duration_days:   duration,
        bradford_score:  Math.round(Math.random() * 200),
        return_status:   end > 0 ? "returned" : "active",
        rtw_completed:   end > 0 && Math.random() > 0.5,
        created_date:    new Date().toISOString()
      });
    }
  });
  return absences;
}

// ─────────────────────────────────────────────
// COMPLIANCE GENERATOR
// ─────────────────────────────────────────────

export function generateCompliance(employees) {
  const records = [];
  const items = [
    { name: "Manual Handling Training",   category: "manual_handling",      renewal_months: 36 },
    { name: "Fire Safety Training",        category: "fire_safety",          renewal_months: 12 },
    { name: "Health & Safety Induction",   category: "safety_critical",      renewal_months: 24 },
    { name: "Display Screen Assessment",   category: "display_screen",       renewal_months: 24 },
    { name: "First Aid Awareness",         category: "first_aid",            renewal_months: 36 },
    { name: "Health Surveillance Review",  category: "health_surveillance",  renewal_months: 12 }
  ];

  employees.forEach(emp => {
    items.forEach(item => {
      const completed = dateOffset(rand(30, 400));
      const expiry    = new Date(completed);
      expiry.setMonth(expiry.getMonth() + item.renewal_months);
      const today     = new Date();
      const isExpired = expiry < today;
      const isDueSoon = !isExpired && expiry < new Date(today.getTime() + 30 * 86400000);

      records.push({
        id:             uuid(),
        employee_id:    emp.id,
        department_id:  emp.department_id,
        site_id:        emp.site_id,
        training_name:  item.name,
        category:       item.category,
        completed_date: completed,
        expiry_date:    expiry.toISOString().split("T")[0],
        status:         isExpired ? "non_compliant" : isDueSoon ? "due_soon" : "compliant",
        certificate_ref:uuid(),
        created_date:   new Date().toISOString()
      });
    });
  });
  return records;
}

// ─────────────────────────────────────────────
// RTW GENERATOR
// ─────────────────────────────────────────────

export function generateRTWPlans(employees, absences) {
  const plans   = [];
  const phases  = ["initial_assessment","phased_return","restricted_duties","full_return"];
  const statuses = ["planned","active","completed","paused"];

  const longAbsences = absences.filter(a => a.duration_days >= 7);

  longAbsences.slice(0, 60).forEach(absence => {
    const emp = employees.find(e => e.id === absence.employee_id);
    if (!emp) return;

    plans.push({
      id:                uuid(),
      employee_id:       emp.id,
      absence_id:        absence.id,
      department_id:     emp.department_id,
      site_id:           emp.site_id,
      plan_date:         absence.start_date,
      target_return_date:dateOffset(rand(-14, 30)),
      current_phase:     pick(phases),
      status:            pick(statuses),
      oh_clinician_id:   pick(["clinician_001","clinician_002","clinician_003","clinician_004","clinician_005"]),
      notes:             "Return-to-work plan initiated following extended absence.",
      accommodations:    pick(["Reduced hours","No heavy lifting","Desk-based duties only","Phased return",""]),
      created_date:      new Date().toISOString()
    });
  });
  return plans;
}

// ─────────────────────────────────────────────
// CASES GENERATOR
// ─────────────────────────────────────────────

export function generateCases(employees) {
  const cases  = [];
  const types  = ["musculoskeletal","mental_health","respiratory","cardiovascular","dermatological","stress_related","occupational_disease"];
  const statuses = ["open","under_review","intervention_planned","intervention_active","closed"];

  employees
    .filter(e => e.risk_category === "high" || Math.random() > 0.85)
    .slice(0, 80)
    .forEach(emp => {
      cases.push({
        id:             uuid(),
        employee_id:    emp.id,
        department_id:  emp.department_id,
        site_id:        emp.site_id,
        case_type:      pick(types),
        opened_date:    dateOffset(rand(1, 180)),
        status:         pick(statuses),
        priority:       pick(["routine","standard","urgent"]),
        oh_clinician_id:pick(["clinician_001","clinician_002","clinician_003","clinician_004","clinician_005"]),
        next_review_date:dateOffset(rand(-7, 60)),
        summary:        "Occupational health case opened following referral.",
        interventions:  [],
        created_date:   new Date().toISOString()
      });
    });
  return cases;
}

// ─────────────────────────────────────────────
// SUPPORT REQUESTS GENERATOR
// ─────────────────────────────────────────────

export function generateSupportRequests(employees) {
  const requests = [];
  const categories = ["mental_health","physical_health","workplace_concern","workload","other"];
  const priorities = ["routine","standard","urgent"];

  employees
    .filter(() => Math.random() > 0.8)
    .slice(0, 100)
    .forEach(emp => {
      requests.push({
        id:           uuid(),
        employee_id:  emp.id,
        department_id:emp.department_id,
        site_id:      emp.site_id,
        category:     pick(categories),
        priority:     pick(priorities),
        subject:      "Request for occupational health support",
        description:  "Employee has requested support via the health platform.",
        status:       pick(["open","in_progress","resolved","closed"]),
        submitted_date:dateOffset(rand(0, 60)),
        assigned_to:  pick(["clinician_001","clinician_002","hr_001","hr_002","hr_003"]),
        created_date: new Date().toISOString()
      });
    });
  return requests;
}

// ─────────────────────────────────────────────
// ALERTS GENERATOR
// ─────────────────────────────────────────────

export function generateAlerts(employees) {
  const alerts    = [];
  const types     = ["high_fatigue","high_stress","incident_reported","absence_trigger",
                     "compliance_overdue","rtw_overdue","case_review_due"];
  const severities= ["info","warning","critical"];

  employees
    .filter(() => Math.random() > 0.75)
    .slice(0, 120)
    .forEach(emp => {
      alerts.push({
        id:          uuid(),
        employee_id: emp.id,
        department_id:emp.department_id,
        site_id:     emp.site_id,
        type:        pick(types),
        severity:    pick(severities),
        message:     "Automated health alert generated by risk engine",
        status:      pick(["active","acknowledged","dismissed"]),
        generated_at:dateOffset(rand(0, 30)),
        created_date:new Date().toISOString()
      });
    });
  return alerts;
}

// ─────────────────────────────────────────────
// OH CLINICIANS & HR MANAGERS
// ─────────────────────────────────────────────

export const OH_CLINICIANS = [
  { id: "clinician_001", name: "Dr. Patricia Okafor",  role: "oh_clinician", sites: ["site_001","site_002"], speciality: "Occupational Medicine" },
  { id: "clinician_002", name: "Dr. Simon Hartley",    role: "oh_clinician", sites: ["site_003"],            speciality: "Occupational Medicine" },
  { id: "clinician_003", name: "Nurse Sarah Brennan",  role: "oh_clinician", sites: ["site_002","site_004"], speciality: "Occupational Nursing" },
  { id: "clinician_004", name: "Dr. Rahul Mehta",      role: "oh_clinician", sites: ["site_004","site_005"], speciality: "Occupational Medicine" },
  { id: "clinician_005", name: "Nurse Diane Carr",     role: "oh_clinician", sites: ["site_001","site_005"], speciality: "Occupational Nursing" }
];

export const HR_MANAGERS = [
  { id: "hr_001", name: "Jennifer Walsh",  role: "hr_manager", sites: ["site_001","site_002"] },
  { id: "hr_002", name: "Marcus Thompson", role: "hr_manager", sites: ["site_003"] },
  { id: "hr_003", name: "Anita Sharma",    role: "hr_manager", sites: ["site_004","site_005"] }
];

// ─────────────────────────────────────────────
// MASTER GENERATOR
// ─────────────────────────────────────────────

export function generateAllDemoData() {
  console.log("[OHP] Generating demo data...");

  const employees  = generateEmployees(500);
  const checkins   = generateCheckins(employees);
  const incidents  = generateIncidents(employees);
  const absences   = generateAbsences(employees);
  const compliance = generateCompliance(employees);
  const rtwPlans   = generateRTWPlans(employees, absences);
  const cases      = generateCases(employees);
  const support    = generateSupportRequests(employees);
  const alerts     = generateAlerts(employees);

  // Write to SSOT
  storage.set(SSOT_KEYS.SITES,       SITES);
  storage.set(SSOT_KEYS.DEPARTMENTS, DEPARTMENTS);
  storage.set(SSOT_KEYS.EMPLOYEES,   employees);
  storage.set(SSOT_KEYS.CHECKINS,    checkins);
  storage.set(SSOT_KEYS.INCIDENTS,   incidents);
  storage.set(SSOT_KEYS.ABSENCES,    absences);
  storage.set(SSOT_KEYS.COMPLIANCE,  compliance);
  storage.set(SSOT_KEYS.RTW,         rtwPlans);
  storage.set(SSOT_KEYS.CASES,       cases);
  storage.set(SSOT_KEYS.SUPPORT,     support);
  storage.set(SSOT_KEYS.ALERTS,      alerts);
  storage.set("ohp_clinicians",      OH_CLINICIANS);
  storage.set("ohp_hr_managers",     HR_MANAGERS);

  const summary = {
    employees:   employees.length,
    checkins:    checkins.length,
    incidents:   incidents.length,
    absences:    absences.length,
    compliance:  compliance.length,
    rtwPlans:    rtwPlans.length,
    cases:       cases.length,
    support:     support.length,
    alerts:      alerts.length,
    sites:       SITES.length,
    departments: DEPARTMENTS.length,
    clinicians:  OH_CLINICIANS.length,
    hrManagers:  HR_MANAGERS.length
  };

  console.log("[OHP] Demo data generated:", summary);
  return summary;
}
