// OHP Module — Training & Compliance
import { ROLES } from "../auth/permissions.js";

export const complianceModule = {
  name: "compliance",
  version: "1.0",
  label: "Compliance",
  icon: "✅",
  entities: ["compliance_records"],
  actions: ["LOG_TRAINING", "UPDATE_COMPLIANCE", "COMPLIANCE_ALERT"],
  rules: [
    {
      id: "training_overdue",
      name: "Training overdue",
      priority: "high",
      condition: { type: "DATE_OVERDUE", field: "expiry_date" },
      action: { type: "CREATE_ALERT", payload: { severity: "warning", message: "Mandatory training item overdue", module: "compliance" } }
    },
    {
      id: "compliance_critical",
      name: "Critical compliance gap",
      priority: "critical",
      condition: { type: "EQUALS", field: "category", value: "safety_critical" },
      action: { type: "CREATE_ALERT", payload: { severity: "critical", message: "Safety-critical compliance gap identified", module: "compliance" } }
    }
  ],
  ui_blocks: [
    { id: "compliance_list",  type: "list",  dataSource: "compliance_records", permissions: ["employee", "oh_clinician", "hr_manager", "site_manager", "system_admin"] },
    { id: "compliance_chart", type: "chart", dataSource: "compliance_records", permissions: ["oh_clinician", "hr_manager", "system_admin"] }
  ],
  permissions: {
    read:  [ROLES.EMPLOYEE, ROLES.OH_CLINICIAN, ROLES.HR_MANAGER, ROLES.SITE_MANAGER, ROLES.SYSTEM_ADMIN],
    write: [ROLES.OH_CLINICIAN, ROLES.HR_MANAGER, ROLES.SYSTEM_ADMIN],
    blockedActions: []
  },
  config: {
    categories: ["safety_critical", "health_surveillance", "manual_handling", "fire_safety", "first_aid", "display_screen"],
    statuses: ["compliant", "due_soon", "overdue", "non_compliant", "exempt"]
  }
};
