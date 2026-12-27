# ClearCV — Knowledge Base Index

> **Product goal:** Free, open-source resume, cover letter, and job tracker builder.  
> **Canonical product name:** **ClearCV** (`clearcv`)

---

## Start here

| Doc | What it covers |
|-----|----------------|
| [01-overview.md](01-overview.md) | Product vision, naming, stack, privacy model |
| [02-architecture.md](02-architecture.md) | App shell, routing, layering, data flow |
| [03-data-model.md](03-data-model.md) | Resume JSON shape, storage keys, versions |
| [04-features.md](04-features.md) | Feature inventory mapped to code |
| [05-state-auth-sync.md](05-state-auth-sync.md) | localStorage, Firebase Auth, Firestore sync |
| [06-templates-export.md](06-templates-export.md) | Templates, design system, PDF / Word / Markdown / ATS text / JSON |
| [07-job-tracker.md](07-job-tracker.md) | Job pipeline, statuses, interviews, local store |
| [08-testing.md](08-testing.md) | The node:test PDF and unit suites, Playwright, Cypress, CI |
| [09-file-map.md](09-file-map.md) | Directory map |
| [11-sync-versions.md](11-sync-versions.md) | The version counter in the jobs' and projects' sync: the four conflicts it closes, rollback safety |

## Related project files (outside this folder)

| Path | Role |
|------|------|
| [`README.md`](../../README.md) | User-facing setup + feature list |
| [`firestore.rules`](../../firestore.rules) | Production Firestore security rules |
| [`package.json`](../../package.json) | Scripts and dependencies |

## How to maintain this knowledge base

1. After architecture changes, update the relevant numbered doc so it matches `src/`.
2. `tests/unit/knowledge-docs.unit.mjs` verifies referenced `src/` and `tests/` paths exist.

## Quick mental model

```
Browser (HashRouter)
  ├── Dashboard          → list resumes, import a backup or JSON Resume file, enter job tracker
  ├── Editor             → resume / design / cover letter / ATS check tabs, export menu;
  │                        the preview is the exported PDF, painted by pdf.js
  ├── Job Tracker        → kanban/list + detail/form
  ├── Boards             → boards, backlog, board settings, "Your work"
  └── Terms / Privacy

State:
  Resumes → localStorage `cpwtcv_v1`  (+ optional Firestore users/{uid}/resumes)
  Jobs    → localStorage `cpwtcv_jobs_v1`  (+ optional Firestore users/{uid}/jobs)
  Boards  → localStorage `cpwtcv_boards_v2`  (+ optional Firestore users/{uid}/boards)
```
