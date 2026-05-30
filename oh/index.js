// OHP — Occupational Health Platform: Master Entry Point
// Converted from BCO Core. Preserves all architecture layers.

export * from "./core/index.js";
export * from "./auth/permissions.js";
export * from "./ai/risk.js";
export * from "./ai/insight-engine.js";
export * from "./reports/reports-engine.js";
export * from "./ui/dashboard.js";
export * from "./data/demo-data.js";

// Module registry exports
export { checkinModule }    from "./modules/checkin.module.js";
export { casesModule }      from "./modules/cases.module.js";
export { incidentsModule }  from "./modules/incidents.module.js";
export { rtwModule }        from "./modules/rtw.module.js";
export { complianceModule } from "./modules/compliance.module.js";
export { absencesModule }   from "./modules/absences.module.js";
export { supportModule }    from "./modules/support.module.js";

// Platform identity
export const OHP_VERSION = "1.0.0";
export const OHP_NAME    = "OccHealth Pro — Occupational Health Platform";
