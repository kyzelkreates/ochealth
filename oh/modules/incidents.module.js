// OHP Module — Incidents & Near Misses
import { ROLES } from "../auth/permissions.js";

export const incidentsModule = {
  name: "incidents",
  version: "1.0",
  label: "Incidents",
  icon: "⚠️",
  entities: ["incidents"],
  actions: ["REPORT_INCIDENT", "UPDATE_INCIDENT", "CLOSE_INCIDENT", "ESCALATE_INCIDENT"],
  rules: [
    {
      id: "serious_incident_alert",
      name: "Serious incident alert",
      priority: "critical",
      condition: { type: "EQUALS", field: "severity", value: "serious" },
      action: { type: "CREATE_ALERT", payload: { severity: "critical", message: "Serious incident reported — immediate review required", module: "incidents" } }
    },
    {
      id: "near_miss_alert",
      name: "Near miss alert",
      priority: "normal",
      condition: { type: "EQUALS", field: "type", value: "near_miss" },
      action: { type: "CREATE_ALERT", payload: { severity: "info", message: "Near miss incident reported", module: "incidents" } }
    }
  ],
  ui_blocks: [
    { id: "incidents_list",     type: "list",     dataSource: "incidents", permissions: ["employee", "oh_clinician", "hr_manager", "site_manager", "system_admin"] },
    { id: "incidents_timeline", type: "timeline", dataSource: "incidents", permissions: ["oh_clinician", "hr_manager", "site_manager", "system_admin"] },
    { id: "incidents_chart",    type: "chart",    dataSource: "incidents", permissions: ["oh_clinician", "hr_manager", "site_manager", "system_admin"] }
  ],
  permissions: {
    read:  [ROLES.EMPLOYEE, ROLES.OH_CLINICIAN, ROLES.HR_MANAGER, ROLES.SITE_MANAGER, ROLES.SYSTEM_ADMIN],
    write: [ROLES.EMPLOYEE, ROLES.OH_CLINICIAN, ROLES.HR_MANAGER, ROLES.SITE_MANAGER, ROLES.SYSTEM_ADMIN],
    blockedActions: []
  },
  config: {
    types: ["injury", "near_miss", "workplace_concern", "dangerous_occurrence"],
    severities: ["minor", "moderate", "serious", "critical"]
  }
};
