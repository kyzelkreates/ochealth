// OHP Module — Daily Wellbeing Check-In
import { ROLES } from "../auth/permissions.js";

export const checkinModule = {
  name: "checkin",
  version: "1.0",
  label: "Daily Check-In",
  icon: "🩺",
  entities: ["checkins"],
  actions: ["LOG_CHECKIN", "UPDATE_CHECKIN"],
  rules: [
    {
      id: "high_fatigue_alert",
      name: "High fatigue alert",
      priority: "high",
      condition: { type: "THRESHOLD", field: "fatigue_score", value: 8 },
      action: { type: "CREATE_ALERT", payload: { severity: "warning", message: "High fatigue score recorded", module: "checkin" } }
    },
    {
      id: "high_stress_alert",
      name: "High stress alert",
      priority: "high",
      condition: { type: "THRESHOLD", field: "stress_score", value: 8 },
      action: { type: "CREATE_ALERT", payload: { severity: "warning", message: "High stress score recorded", module: "checkin" } }
    },
    {
      id: "low_wellbeing_alert",
      name: "Low wellbeing alert",
      priority: "high",
      condition: { type: "THRESHOLD_BELOW", field: "wellbeing_score", value: 4 },
      action: { type: "CREATE_ALERT", payload: { severity: "warning", message: "Low wellbeing score recorded", module: "checkin" } }
    }
  ],
  ui_blocks: [
    { id: "checkin_form",   type: "form",    dataSource: "checkins", permissions: ["employee", "oh_clinician", "hr_manager", "site_manager", "system_admin"] },
    { id: "checkin_chart",  type: "chart",   dataSource: "checkins", permissions: ["oh_clinician", "hr_manager", "site_manager", "system_admin"] },
    { id: "checkin_list",   type: "list",    dataSource: "checkins", permissions: ["oh_clinician", "hr_manager", "system_admin"] }
  ],
  permissions: {
    read:  [ROLES.EMPLOYEE, ROLES.OH_CLINICIAN, ROLES.HR_MANAGER, ROLES.SITE_MANAGER, ROLES.SYSTEM_ADMIN],
    write: [ROLES.EMPLOYEE, ROLES.OH_CLINICIAN, ROLES.HR_MANAGER, ROLES.SYSTEM_ADMIN],
    blockedActions: []
  },
  config: {
    scoreFields: ["fatigue_score", "stress_score", "sleep_quality", "wellbeing_score", "physical_discomfort"],
    scoreRange: { min: 1, max: 10 }
  }
};
