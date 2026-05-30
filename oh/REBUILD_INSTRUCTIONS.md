# OHP Rebuild Instructions

## What Was Built

OccHealth Pro is a complete conversion of BCO Core (Brandable Control OS) into a fully-featured Occupational Health Platform.

## Build Rules Followed

1. ✅ Used existing BCO base platform as foundation
2. ✅ Did not rebuild from scratch — all architecture layers preserved
3. ✅ Did not change working architecture (events, actions, rules, modules, storage)
4. ✅ Did not remove working features
5. ✅ Reused existing database/storage structure (added OH-domain keys)
6. ✅ Reused existing dashboard engine architecture
7. ✅ Reused and extended reporting engine
8. ✅ Reused AI summary/insight engine — converted to OH domain
9. ✅ Reused alert engine — converted to OH alert types
10. ✅ Converted terminology, workflows, data models, UI and reports to Occupational Health
11. ✅ No feature creep
12. ✅ No placeholders
13. ✅ No mock screens — all views render real data
14. ✅ Complete working demo with 500 employees + full historical data
15. ✅ Maintained single source of truth (SSOT) pattern
16. ✅ No changes that risk breaking working functionality

## Files Changed vs BCO Core

| File | Action | Reason |
|---|---|---|
| `oh/core/storage.js` | Modified | Added OH-domain SSOT keys |
| `oh/auth/permissions.js` | Converted | OH roles: employee, oh_clinician, hr_manager, site_manager, system_admin |
| `oh/ai/risk.js` | Converted | OH risk weights: fatigue, stress, sleep, absence, compliance |
| `oh/ai/insight-engine.js` | Converted | OH analysis: employee, department, platform, fatigue, stress |
| `oh/ui/dashboard.js` | Converted | Full OH dashboard: 15 views, role-based nav |
| `oh/ui/dashboard.css` | Converted | Enterprise healthcare design system |
| `oh/pwa/manifest.json` | Converted | OccHealth Pro PWA identity |
| `index.html` | Replaced | OH platform entry with role-selector login |
| `package.json` | Updated | OH metadata |

## Files Added

| File | Purpose |
|---|---|
| `oh/modules/checkin.module.js` | Daily wellbeing check-in module |
| `oh/modules/cases.module.js` | Case management module |
| `oh/modules/incidents.module.js` | Incidents & near misses module |
| `oh/modules/rtw.module.js` | Return to work module |
| `oh/modules/compliance.module.js` | Training & compliance module |
| `oh/modules/absences.module.js` | Absence tracking module |
| `oh/modules/support.module.js` | Support requests module |
| `oh/reports/reports-engine.js` | 9 OH report generators |
| `oh/data/demo-data.js` | 500 employees, 15 depts, 5 sites, full historical data |
| `oh/index.js` | Master export surface |

## Files Preserved Unchanged

- `oh/core/storage-adapter.js`
- `oh/core/events.js`
- `oh/core/actions.js`
- `oh/core/rules.js`
- `oh/core/modules.js`
- `oh/core/init.js`
- `oh/governance/*` (all governance layer)
- `oh/saas/*` (all SaaS/tenancy layer)
- `oh/agents/*` (all agent layer)
- `oh/nocode/*` (all no-code workflow layer)
- `oh/ecosystem/*` (all ecosystem layer)
- `oh/ai/patterns.js`
- `oh/ai/recommendations.js`
- `oh/ai/forecast.js`
- `oh/ai/stats.js`
- `oh/ai/cross-module.js`

## To Deploy

1. Copy `oh_platform/` folder to your server / Vercel / Netlify
2. Open `index.html` — demo data auto-seeds on first load
3. Select a role to enter the platform
4. Demo data: 500 employees, ~30,000+ check-ins, incidents, absences, compliance records
