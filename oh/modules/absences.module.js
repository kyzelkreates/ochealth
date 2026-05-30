// OHP Module — Absence Tracking
import { ROLES } from "../auth/permissions.js";

export const absencesModule = {
  name: "absences",
  version: "1.0",
  label: "Absence Tracking",
  icon: "📅",
  entities: ["absences"],
  actions: ["LOG_ABSENCE", "UPDATE_ABSENCE", "RETURN_FROM_ABSENCE"],
  rules: [
    {
      id: "long_term_absence",
      name: "Long-term absence trigger",
      priority: "high",
      condition: { type: "THRESHOLD", field: "duration_days", value: 28 },
      action: { type: "CREATE_ALERT", payload: { severity: "warning", message: "Long-term absence threshold reached (28 days)", module: "absences" } }
    },
    {
      id: "bradford_factor_alert",
      name: "High Bradford Factor",
      priority: "high",
      condition: { type: "THRESHOLD", field: "bradford_score", value: 100 },
      action: { type: "CREATE_ALERT", payload: { severity: "warning", message: "High Bradford Factor score — absence pattern review recommended", module: "absences" } }
    }
  ],
  ui_blocks: [
    { id: "absences_list",  type: "list",  dataSource: "absences", permissions: ["oh_clinician", "hr_manager", "site_manager", "system_admin"] },
    { id: "absences_chart", type: "chart", dataSource: "absences", permissions: ["oh_clinician", "hr_manager", "system_admin"] }
  ],
  permissions: {
    read:  [ROLES.OH_CLINICIAN, ROLES.HR_MANAGER, ROLES.SITE_MANAGER, ROLES.SYSTEM_ADMIN],
    write: [ROLES.OH_CLINICIAN, ROLES.HR_MANAGER, ROLES.SYSTEM_ADMIN],
    blockedActions: []
  },
  config: {
    reasons: ["illness", "injury", "mental_health", "family_emergency", "medical_appointment", "other"],
    triggerThresholds: { longTerm: 28, bradfordAlert: 100 }
  }
};
