// OHP Core — SSOT State Engine
// Fixed: rawLog no longer called on every storage.set() to prevent localStorage overflow
// during bulk demo data seeding. Internal state writes are silent.

import { StorageAdapter } from "./storage-adapter.js";

export const SSOT_KEYS = {
  USERS:           "ohp_users",
  ROLES:           "ohp_roles",
  SESSIONS:        "ohp_sessions",
  EVENTS:          "ohp_events",
  ACTIONS:         "ohp_actions",
  ALERTS:          "ohp_alerts",
  MODULES:         "ohp_modules",
  LOGS:            "ohp_logs",
  EMPLOYEES:       "ohp_employees",
  CHECKINS:        "ohp_checkins",
  CASES:           "ohp_cases",
  INCIDENTS:       "ohp_incidents",
  ABSENCES:        "ohp_absences",
  RTW:             "ohp_rtw",
  COMPLIANCE:      "ohp_compliance",
  DEPARTMENTS:     "ohp_departments",
  SITES:           "ohp_sites",
  INTERVENTIONS:   "ohp_interventions",
  SUPPORT:         "ohp_support_requests"
};

// Internal set — no rawLog to avoid infinite churn during bulk writes
function _silentSet(key, value) {
  StorageAdapter.set(key, value);
}

export const storage = {
  get(key)           { return StorageAdapter.get(key); },
  set(key, value)    { _silentSet(key, value); },
  update(key, fn)    { StorageAdapter.update(key, fn); },
  delete(key)        { StorageAdapter.delete(key); },
  subscribe(key, cb) { return StorageAdapter.subscribe(key, cb); }
};

// rawLog — appends to audit log; called explicitly by subsystems, NOT by storage.set
export function rawLog(type, payload, module = "CORE", source = "system") {
  try {
    const raw = JSON.parse(localStorage.getItem(SSOT_KEYS.LOGS) || "[]");
    // Keep log bounded to last 500 entries to avoid localStorage overflow
    if (raw.length > 500) raw.splice(0, raw.length - 500);
    raw.push({ id: crypto.randomUUID(), type, module, payload, source, timestamp: new Date().toISOString() });
    localStorage.setItem(SSOT_KEYS.LOGS, JSON.stringify(raw));
  } catch(e) {
    // Silently swallow log errors — never let logging break the app
    console.warn("[OHP] rawLog overflow:", e.message);
  }
}
