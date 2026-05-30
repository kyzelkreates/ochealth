// OHP Module — Case Management
import { ROLES } from "../auth/permissions.js";

export const casesModule = {
  name: "cases",
  version: "1.0",
  label: "Case Management",
  icon: "📋",
  entities: ["cases"],
  actions: ["CREATE_CASE", "UPDATE_CASE", "CLOSE_CASE", "ESCALATE_CASE"],
  rules: [
    {
      id: "case_open_alert",
      name: "New case opened",
      priority: "normal",
      condition: { type: "STATUS_CHANGE", field: "status", value: "open" },
      action: { type: "CREATE_ALERT", payload: { severity: "info", message: "New occupational health case opened", module: "cases" } }
    },
    {
      id: "case_overdue_alert",
      name: "Case review overdue",
      priority: "high",
      condition: { type: "DATE_OVERDUE", field: "next_review_date" },
      action: { type: "CREATE_ALERT", payload: { severity: "warning", message: "Case review is overdue", module: "cases" } }
    }
  ],
  ui_blocks: [
    { id: "cases_list",     type: "list",     dataSource: "cases", permissions: ["oh_clinician", "hr_manager", "system_admin"] },
    { id: "cases_timeline", type: "timeline", dataSource: "cases", permissions: ["oh_clinician", "hr_manager", "system_admin"] }
  ],
  permissions: {
    read:  [ROLES.OH_CLINICIAN, ROLES.HR_MANAGER, ROLES.SYSTEM_ADMIN],
    write: [ROLES.OH_CLINICIAN, ROLES.SYSTEM_ADMIN],
    blockedActions: []
  },
  config: {
    statuses: ["open", "under_review", "intervention_planned", "intervention_active", "closed", "escalated"]
  }
};
