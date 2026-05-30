// OHP Auth — Role + Permission System
// Five occupational health roles. Platform-wide and tenant-scoped checks.

import { rawLog } from "../core/storage.js";

export const ROLES = {
  SYSTEM_ADMIN:   "system_admin",
  OH_CLINICIAN:   "oh_clinician",
  HR_MANAGER:     "hr_manager",
  SITE_MANAGER:   "site_manager",
  EMPLOYEE:       "employee"
};

const PERMISSION_MAP = {
  system_admin:  ["*"],
  oh_clinician:  ["read", "write", "manage_cases", "view_health_data",
                   "create_intervention", "manage_rtw", "create_report",
                   "view_all_employees", "dismiss_alert"],
  hr_manager:    ["read", "write", "view_all_employees", "manage_absence",
                   "view_compliance", "create_report", "manage_rtw",
                   "dismiss_alert"],
  site_manager:  ["read", "write", "view_site_employees", "view_incidents",
                   "create_incident", "view_compliance", "dismiss_alert"],
  employee:      ["read_own", "create_checkin", "create_incident",
                   "create_support_request", "view_own_case", "view_own_compliance"]
};

const ROLE_PRIORITY = {
  system_admin:  0,
  oh_clinician:  1,
  hr_manager:    2,
  site_manager:  3,
  employee:      4
};

export function checkPermission(role, action) {
  const perms = PERMISSION_MAP[role];
  if (!perms) return false;
  return perms.includes("*") || perms.includes(action);
}

export function assertPermission(role, action, context = "") {
  if (!checkPermission(role, action)) {
    const msg = `[OHP Auth] Role "${role}" denied action "${action}"${context ? ` (${context})` : ""}`;
    rawLog("AUTH_PERMISSION_DENIED", { role, action, context }, "AUTH");
    throw new Error(msg);
  }
  rawLog("AUTH_PERMISSION_GRANTED", { role, action }, "AUTH");
}

export function getPermissions(role) {
  return PERMISSION_MAP[role] || [];
}

export function isAtLeast(role, minimumRole) {
  const rp = ROLE_PRIORITY[role]        ?? 99;
  const mp = ROLE_PRIORITY[minimumRole] ?? 99;
  return rp <= mp;
}

export function higherRole(roleA, roleB) {
  return ROLE_PRIORITY[roleA] <= ROLE_PRIORITY[roleB] ? roleA : roleB;
}

export function canAccessModule(module, role) {
  return isAtLeast(role, ROLES.SYSTEM_ADMIN) || module.permissions?.read?.includes(role);
}

export function canWriteModule(module, role) {
  return isAtLeast(role, ROLES.SYSTEM_ADMIN) || module.permissions?.write?.includes(role);
}

export function assertTenantMembership(userId, tenant) {
  if (!tenant.users.includes(userId)) {
    rawLog("AUTH_TENANT_VIOLATION", { userId, tenant_id: tenant.tenant_id }, "AUTH");
    throw new Error(`[OHP Auth] User "${userId}" is not a member of tenant "${tenant.tenant_id}"`);
  }
}
