// OHP Module — Return To Work
import { ROLES } from "../auth/permissions.js";

export const rtwModule = {
  name: "rtw",
  version: "1.0",
  label: "Return To Work",
  icon: "🏥",
  entities: ["rtw_plans"],
  actions: ["CREATE_RTW_PLAN", "UPDATE_RTW_PLAN", "COMPLETE_RTW", "RTW_MILESTONE"],
  rules: [
    {
      id: "rtw_overdue",
      name: "RTW plan overdue",
      priority: "high",
      condition: { type: "DATE_OVERDUE", field: "target_return_date" },
      action: { type: "CREATE_ALERT", payload: { severity: "warning", message: "Return-to-work target date passed", module: "rtw" } }
    }
  ],
  ui_blocks: [
    { id: "rtw_list",     type: "list",     dataSource: "rtw_plans", permissions: ["oh_clinician", "hr_manager", "system_admin"] },
    { id: "rtw_timeline", type: "timeline", dataSource: "rtw_plans", permissions: ["oh_clinician", "hr_manager", "system_admin"] }
  ],
  permissions: {
    read:  [ROLES.EMPLOYEE, ROLES.OH_CLINICIAN, ROLES.HR_MANAGER, ROLES.SYSTEM_ADMIN],
    write: [ROLES.OH_CLINICIAN, ROLES.HR_MANAGER, ROLES.SYSTEM_ADMIN],
    blockedActions: []
  },
  config: {
    phases: ["initial_assessment", "phased_return", "restricted_duties", "full_return"],
    statuses: ["planned", "active", "completed", "paused", "cancelled"]
  }
};
