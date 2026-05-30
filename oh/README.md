# OccHealth Pro — Occupational Health Platform

Converted from BCO Core (Brandable Control OS) v1.0 — Run 10.

## Architecture

All BCO Core architecture layers preserved intact:

| Layer | BCO Original | OHP Conversion |
|---|---|---|
| Storage / SSOT | `bco/core/storage.js` | `oh/core/storage.js` — OH-domain keys |
| Event System | `bco/core/events.js` | Preserved unchanged |
| Action Engine | `bco/core/actions.js` | Preserved unchanged |
| Rule Engine | `bco/core/rules.js` | Preserved unchanged |
| Module System | `bco/core/modules.js` | Preserved unchanged |
| AI Risk Engine | `bco/ai/risk.js` | `oh/ai/risk.js` — fatigue/stress/absence weights |
| AI Insight Engine | `bco/ai/insight-engine.js` | `oh/ai/insight-engine.js` — OH analysis |
| Dashboard Engine | `bco/ui/dashboard.js` | `oh/ui/dashboard.js` — OH panels |
| Dashboard CSS | `bco/ui/dashboard.css` | `oh/ui/dashboard.css` — enterprise OH theme |
| Governance | `bco/governance/` | Preserved unchanged |
| SaaS / Tenancy | `bco/saas/` | Preserved unchanged |
| Auth / Roles | `bco/auth/permissions.js` | `oh/auth/permissions.js` — OH roles |
| PWA | `bco/pwa/` | `oh/pwa/` — OHP manifest |

## New Layers Added

- `oh/modules/checkin.module.js` — Daily Wellbeing Check-In
- `oh/modules/cases.module.js` — Case Management
- `oh/modules/incidents.module.js` — Incidents & Near Misses
- `oh/modules/rtw.module.js` — Return To Work
- `oh/modules/compliance.module.js` — Training & Compliance
- `oh/modules/absences.module.js` — Absence Tracking
- `oh/modules/support.module.js` — Support Requests
- `oh/reports/reports-engine.js` — 9 OH report types
- `oh/data/demo-data.js` — 500 employees, 15 depts, 5 sites

## Roles

| Role | Access |
|---|---|
| `system_admin` | Full platform access |
| `oh_clinician` | Clinical dashboard, cases, AI analysis, reports |
| `hr_manager` | Absence, compliance, RTW, workforce |
| `site_manager` | Site safety, incidents, site compliance |
| `employee` | Daily check-in, personal dashboard, support |

## Data Model

- **Employees**: 500 records across 15 departments and 5 sites
- **Check-Ins**: Daily wellbeing records (fatigue, stress, sleep, wellbeing, physical discomfort — scored 1–10)
- **Cases**: OH case management with types, priorities, clinician assignment
- **Incidents**: Injury, near miss, workplace concern, dangerous occurrence
- **Absences**: Reasons, duration, Bradford Factor, RTW status
- **Compliance**: Training records with expiry, categories, status
- **RTW Plans**: Phased return management
- **Support Requests**: Employee-submitted support with priority routing
- **Alerts**: Risk-engine-generated alerts (RAG: Red / Amber / Green)

## Risk Engine

Scores employees 0–100 across:
- Fatigue score (avg > 7 triggers)
- Stress score (avg > 7 triggers)
- Sleep quality (avg < 5 triggers)
- Wellbeing trend (declining triggers)
- Repeated incidents (3+ in 30 days)
- Absence pattern (3+ in 60 days)
- Compliance failures
- Data anomalies

**RAG Bands:** Green (0–39) · Amber (40–69) · Red (70–100)

## Reports

1. OH Overview Report
2. Employee Wellbeing Report
3. Fatigue Analysis Report
4. Workplace Stress Report
5. Absence Management Report
6. Training & Compliance Report
7. Return-to-Work Report
8. Site Safety Report
9. OH Cases Report

## AI Analysis

All AI analysis is advisory only. No medical diagnoses. No clinical claims.
All outputs require review by a qualified occupational health clinician.

## Deployment

### Vercel
```bash
vercel --prod
```

### Netlify
Drag-and-drop the `oh_platform/` folder into Netlify Deploy.

### Local
```bash
npx serve .
# Open http://localhost:3000
```

## Disclaimer

This platform is a management and administrative tool. It does not constitute medical software. All health insights are algorithmic and advisory. Clinical decisions must be made by qualified occupational health professionals.
