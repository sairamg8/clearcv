# ClearCV

[![CI](https://github.com/sairamg8/clearcv/actions/workflows/ci.yml/badge.svg)](https://github.com/sairamg8/clearcv/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![React 19](https://img.shields.io/badge/React-19-61dafb?logo=react&logoColor=white)
![Vite 8](https://img.shields.io/badge/Vite-8-646cff?logo=vite&logoColor=white)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8?logo=tailwindcss&logoColor=white)

**ClearCV** is a free, open-source, local-first **ATS-friendly résumé and cover letter builder** with a live WYSIWYG PDF preview, **Workday and SmartRecruiters verified exports**, an ATS keyword checker, a job application tracker, and Kanban boards.

Your data stays in your browser by default — no account, no paywall, and no server required. Add optional Firebase config to enable Google Sign-In and cross-device cloud sync.

> **Architecture & Internals:** Start at [`docs/knowledge/INDEX.md`](docs/knowledge/INDEX.md)  
> **Live ATS Parsing Research:** [`docs/ats/live-portal-results.md`](docs/ats/live-portal-results.md)

---

## Key Features

- **9 résumé templates** — Classic, Modern, Minimal, Executive, Sidebar (with a single-column *ATS-safe* layout), Timeline, Banner, Academic, and Compact — plus 5 starter résumés (software engineer, product manager, data scientist, academic CV, compact leader).
- **What you see is the exported PDF** — the live preview paints the real `@react-pdf/renderer` A4 / US Letter PDF via `pdfjs-dist`.
- **ATS-verified application copies** — dedicated PDF and Word (`.docx`) export layouts tested against real parsers (Workday, SmartRecruiters, Lever, Ashby). See [`docs/ats/live-portal-results.md`](docs/ats/live-portal-results.md).
- **Multi-format export & import** — PDF, Word (`.docx`), Markdown, ATS plain text, [JSON Resume](https://jsonresume.org), and full backup JSON; imports backup JSON, JSON Resume, PDF, Word, Markdown, or plain text.
- **Design system** — accent/text colours, 13 built-in fonts plus any Google Font, heading styles, header spacing, margins, spacing presets, date formats, contact icons, photo shape/size, and per-section layout controls.
- **Cover letters** — share your résumé's design, with a built-in rule-based draft generator.
- **ATS checker & STAR bullet optimizer** — scores what the PDF prints, matches job-description keywords, and suggests stronger action verbs (rule-based, no external AI API required).
- **Job application tracker** — Kanban and List views, interview dates, deadlines, follow-ups, tasks, notes, status history, JSON import/export, and CSV export.
- **Project boards** — Kanban/Scrum boards with backlog, sprints, labels, calendar, timeline, and a "Your work" view.
- **Offline-first & public links** — installs cleanly with an offline app-shell service worker, drag-and-drop section reordering, and optional read-only public résumé links (`#/r/<id>`).

---

## Tech Stack

| Layer | Library |
|---|---|
| UI Framework | React 19 + Vite 8 |
| Styling | Tailwind CSS v4 |
| Routing | React Router v7 (`HashRouter`) |
| PDF Engine | `@react-pdf/renderer` (export & preview), `pdfjs-dist` (canvas painting) |
| Word Export | `docx` |
| Drag & Drop | `dnd-kit` |
| Auth & Sync (optional) | Firebase v12 (Auth + Firestore) |
| Icons | `lucide-react` |
| Linting | `oxlint` |
| Tests | `node:test` (PDF & unit suites), Playwright, Cypress |

---

## Quick Start

ClearCV uses **Yarn 4** through Corepack (**Node 22+**).

```bash
git clone https://github.com/sairamg8/clearcv.git
cd clearcv
corepack enable
yarn install
yarn dev
```

Open [http://localhost:5173](http://localhost:5173).

No `.env` is needed: without Firebase configured, ClearCV runs completely offline using `localStorage` and hides Google Sign-In in production builds. See [`.env.example`](.env.example) for every supported variable.

---

## Optional: Firebase Cloud Sync

1. Create a project in [Firebase Console](https://console.firebase.google.com) (e.g. `clearcv`).
2. Enable **Authentication → Sign-in method → Google**.
3. Create **Firestore Database** in production mode and paste [`firestore.rules`](firestore.rules) under **Rules**, then **Publish**.
4. Register a Web app (e.g. `clearcv-web`) and copy the config values into `.env.local` (git-ignored):

```env
VITE_FIREBASE_API_KEY=<your-api-key>
VITE_FIREBASE_AUTH_DOMAIN=<your-project>.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=<your-project-id>
VITE_FIREBASE_STORAGE_BUCKET=<your-project>.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=<your-sender-id>
VITE_FIREBASE_APP_ID=<your-app-id>
```

Optional deployment variables:

| Variable | Purpose | Default |
|---|---|---|
| `VITE_DEMO_ACCOUNTS` | Comma-separated emails allowed to keep original résumés across resets | none |
| `VITE_CONTACT_EMAIL` | Contact email shown on Terms and Privacy pages | none |
| `VITE_DEV_USER_EMAIL`, `VITE_DEV_USER_NAME`, `VITE_DEV_USER_UID` | Stand-in account used by `yarn dev` when Firebase is unset | `dev@example.com`, `Dev User`, `dev_user` |

---

## Privacy & Security

- **Without an account:** All résumés, jobs, boards, and custom fonts live strictly in your browser's `localStorage`. Nothing leaves your device except font file fetches when you choose a non-bundled font.
- **With Google Sign-In:** Data syncs to your own Firebase Firestore path (`users/{uid}/**`). Only you can read or write it. Published share links (`public/{shareId}`) expose only the rendered snapshot fields you explicitly choose to publish.
- **Strict CSP & security headers:** Configured in [`public/_headers`](public/_headers) and enforced by tests.
- **Full policy:** Open `#/privacy` in the app or inspect [`src/pages/PrivacyPage.jsx`](src/pages/PrivacyPage.jsx).

---

## Project Structure

```text
clearcv/
├── src/
│   ├── main.jsx          # StrictMode + HashRouter
│   ├── App.jsx           # Résumé store, auth, cloud sync
│   ├── AppRoutes.jsx     # Lazy-loaded routes
│   ├── pages/            # Dashboard, Editor, JobTracker, Boards, Legal, PublicResume
│   ├── components/       # Editor panels, PdfPreview, export/import menus, UI kit
│   ├── hooks/            # Stores, auth, sync, exports, keyboard shortcuts
│   ├── templates/pdf/    # 9 react-pdf templates, cover letter, shared blocks
│   ├── constants/        # Templates, layout presets, jobs, boards, spacing
│   └── utils/            # Exporters, importers, ATS checker, sync engine, Firebase
├── tests/
│   ├── pdf/              # node:test PDF rendering & component suites
│   ├── unit/             # node:test pure module suites
│   ├── playwright/       # Browser preview/export specs
│   └── fixtures/         # Fictional sample résumés
├── cypress/              # End-to-end specs
├── docs/
│   ├── ats/              # Anonymized live ATS parsing results
│   └── knowledge/        # Architecture & module guides
├── public/               # Icons, headers, robots.txt, service worker
├── firestore.rules       # Firestore security rules
└── wrangler.jsonc        # Cloudflare Workers static-assets deploy config
```

---

## Routes

| Path | Description |
|---|---|
| `#/` | Dashboard — manage, duplicate, import, and export résumés |
| `#/new` | Browse templates rendered with your own content |
| `#/resume/:id` | Résumé editor (`?tab=coverletter` opens the cover letter) |
| `#/jobs` | Job tracker — Kanban and List views |
| `#/jobs/new`, `#/jobs/:id`, `#/jobs/:id/edit` | Add, view, and edit job applications |
| `#/boards`, `#/boards/:id` | Project boards (Kanban / Scrum) |
| `#/boards/:id/backlog`, `#/boards/:id/settings` | Backlog and board settings |
| `#/work` | "Your work" across every board |
| `#/r/:shareId` | Read-only shared résumé page |
| `#/terms`, `#/privacy` | Terms and Privacy Policy |

---

## Scripts & Tests

```bash
yarn dev          # Start Vite dev server
yarn build        # Production build to dist/
yarn preview      # Serve dist/ locally
yarn lint         # Run oxlint across src, tests, and cypress
yarn test         # Run PDF and unit test suites (node:test)
yarn test:pdf     # Run PDF suites only
yarn test:unit    # Run unit suites only
yarn test:pw      # Build and run Playwright specs
yarn test:e2e     # E2E build and run Cypress specs
```

PDF suites verify extracted text using Poppler and MuPDF (`poppler-utils` and `mupdf-tools` on Debian/Ubuntu). Every push to `master` runs the full sharded suite, lint, build, Playwright, and Cypress via [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

---

## Contributing

Bug reports, template ideas, and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT License — see [LICENSE](LICENSE).

---

*Built by Sairam Gudiputi · [sairamgudiputi8@gmail.com](mailto:sairamgudiputi8@gmail.com)*
