// OHP Core — SSOT State Engine (converted from BCO Run 3)
// All occupational health state reads/writes flow through here.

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

export const storage = {
  get(key)            { return StorageAdapter.get(key); },
  set(key, value)     { StorageAdapter.set(key, value); rawLog("STATE_WRITE", { key }); },
  update(key, fn)     { StorageAdapter.update(key, fn); rawLog("STATE_UPDATE", { key }); },
  delete(key)         { StorageAdapter.delete(key); rawLog("STATE_DELETE", { key }); },
  subscribe(key, cb)  { StorageAdapter.subscribe(key, cb); }
};

export function rawLog(type, payload, module = "CORE", source = "system") {
  const raw = JSON.parse(localStorage.getItem(SSOT_KEYS.LOGS) || "[]");
  raw.push({ id: crypto.randomUUID(), type, module, payload, source, timestamp: new Date().toISOString() });
  localStorage.setItem(SSOT_KEYS.LOGS, JSON.stringify(raw));
}
