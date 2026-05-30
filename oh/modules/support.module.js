// OHP Module — Support Requests
import { ROLES } from "../auth/permissions.js";

export const supportModule = {
  name: "support",
  version: "1.0",
  label: "Support Requests",
  icon: "💬",
  entities: ["support_requests"],
  actions: ["CREATE_SUPPORT_REQUEST", "ASSIGN_SUPPORT", "RESOLVE_SUPPORT"],
  rules: [
    {
      id: "urgent_support",
      name: "Urgent support request",
      priority: "critical",
      condition: { type: "EQUALS", field: "priority", value: "urgent" },
      action: { type: "CREATE_ALERT", payload: { severity: "critical", message: "Urgent employee support request submitted", module: "support" } }
    }
  ],
  ui_blocks: [
    { id: "support_list", type: "list", dataSource: "support_requests", permissions: ["employee", "oh_clinician", "hr_manager", "system_admin"] }
  ],
  permissions: {
    read:  [ROLES.EMPLOYEE, ROLES.OH_CLINICIAN, ROLES.HR_MANAGER, ROLES.SYSTEM_ADMIN],
    write: [ROLES.EMPLOYEE, ROLES.OH_CLINICIAN, ROLES.HR_MANAGER, ROLES.SYSTEM_ADMIN],
    blockedActions: []
  },
  config: {
    categories: ["mental_health", "physical_health", "workplace_concern", "bullying_harassment", "workload", "other"],
    priorities: ["routine", "standard", "urgent", "emergency"]
  }
};
