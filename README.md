# AcadiaSphere

**An AI-powered, integrated student and campus management platform** (Bengal Institute of Technology final-year project).

AcadiaSphere is a Turborepo monorepo combining a role-aware Next.js frontend with Express API, BullMQ worker, and Python FastAPI ML services.

---

## Current Project Status

> **Active Development:** The repository currently provides the **frontend UI** (with mock data and `TODO: <>` stubs on actions) alongside **runnable initial shells** for the backend services:

| App / Package | Name | Status | Details |
| --- | --- | --- | --- |
| `apps/web` | `web` | **Frontend UI ready** | Auth pages, `AppShell`, 4 role dashboards (`/student`, `/faculty`, `/admin`, `/officer`), and `/[role]/profile` backed by TanStack Query + Zustand + mock data (`TODO:` on API/auth actions) |
| `apps/api` | `@acadia/api` | **Initial shell** | Minimal Express 5 server on `:4000` with `GET /api/v1/health` (`TODO:` for Better Auth, RBAC, Mongoose, and domain routes) |
| `apps/worker` | `@acadia/worker` | **Initial shell** | Node/TS entrypoint logging registered queue names (`TODO:` for BullMQ + Redis processors) |
| `apps/ml-service` | `@acadia/ml-service` | **Initial shell** | Python FastAPI app on `:8000` with `GET /health` (`TODO:` for extraction, clustering, forecast, and placement models) |
| `packages/types` | `@acadia/types` | **Ready** | Shared domain enums, API envelope, and citation types |
| `packages/permissions` | `@acadia/permissions` | **Ready** | Role permissions, `NAV_ITEMS`, and resource-level policy helpers |
| `packages/ui` | `@acadia/ui` | **Ready** | Design-system primitives, forms, Recharts wrappers, and Sonner toasts |

---

## Prerequisites & System Requirements

### Required Now (for Frontend UI & Shell Apps)

| Tool | Required Version | Notes |
| --- | --- | --- |
| **Node.js** | `>= 24` | Required by root `package.json` (`engines.node`) |
| **pnpm** | `12.4.2` | Enable via `corepack enable` or install globally (`npm i -g pnpm@12.4.2`) |
| **Python** | `3.11+` (`3.13` recommended) | Required only if running `apps/ml-service` |
| **Git** | Any recent version | Work on `dev/*` branches (`main` is protected) |

### Future / Optional Services (Not Required Yet)
The following backing services will be required later when backend, worker, and AI/ML pipelines replace the `TODO:` stubs:
- **MongoDB** (Atlas or local) — primary database for Express API & Better Auth
- **Redis** (Upstash or local) — BullMQ job queues & rate limiting
- **Qdrant** — vector store for Academic Copilot & grievance clustering
- **Ollama** (`qwen2.5:3b` and `nomic-embed-text`) — local LLM & embeddings
- **Tesseract OCR** — scanned PDF/image text extraction in `ml-service`

---

## Repository Layout

```text
FinalYearProject/
├── apps/
│   ├── web/            Next.js 16 (App Router) frontend (:3000)
│   ├── api/            Express 5 API shell (:4000)
│   ├── worker/         Background job worker shell
│   └── ml-service/     Python FastAPI ML service shell (:8000)
├── packages/
│   ├── types/          Shared TypeScript enums & API contracts
│   ├── permissions/    Role permissions & navigation definitions
│   └── ui/             Shared UI components (Tailwind v4, Recharts, Sonner)
├── package.json        Root Turborepo scripts & workspace config
├── pnpm-workspace.yaml Workspace package globs
├── turbo.json          Turborepo task pipeline
└── AGENTS.md           Turborepo & AI agent documentation rules
```

---

## Quick Start & How to Test

### 1. Install Node Dependencies
```bash
pnpm install
```

### 2. Run and Test the Web Frontend (`apps/web`)
Copy the example env file if you haven't already:
```bash
cp apps/web/.env.example apps/web/.env.local
```
Start the web dev server:
```bash
pnpm --filter web dev
```
Open <http://localhost:3000> in your browser and test the implemented routes:

- **Auth Pages** (submit buttons trigger `TODO:` toast notifications):
  - `/login` — Sign in UI
  - `/register` — Account registration UI & email verification preview
  - `/forgot-password` — Password reset request UI
  - `/reset-password` — Invalid/expired token state
  - `/reset-password?token=demo` — Choose new password form
- **Role Dashboards & Profile** (rendered with mock personas & sample analytics):
  - `/student` — Student Dashboard (`OrbitRings`, risks, practice/grievances/copilot stats, weakest topics)
  - `/faculty` — Faculty Dashboard (subject cards, drafts, assigned complaints)
  - `/admin` — Institution Admin Dashboard (institution stats, attention list, role & department breakdowns)
  - `/officer` — Placement Officer Dashboard (readiness bands, missing skills, department readiness)
  - `/student/profile` (or `/faculty/profile`, `/admin/profile`, `/officer/profile`) — Profile details & password form

> Note: Sidebar links to unimplemented sub-pages (e.g., `/student/twin`, `/student/documents`, `/admin/users`) will show the 404 page until those feature modules are added.

### 3. Run the Shell Backend Services (Optional)

- **API Shell (`:4000`):**
  ```bash
  cp apps/api/.env.example apps/api/.env
  pnpm --filter @acadia/api dev
  # Test: http://localhost:4000/api/v1/health
  ```
- **Worker Shell:**
  ```bash
  cp apps/worker/.env.example apps/worker/.env
  pnpm --filter @acadia/worker dev
  ```
- **ML Service Shell (`:8000`, requires Python 3.11+):**
  ```bash
  cp apps/ml-service/.env.example apps/ml-service/.env
  pnpm ml:install
  pnpm ml:dev
  # Test: http://localhost:8000/health
  ```

---

## Common Commands

| Command | Description |
| --- | --- |
| `pnpm install` | Install all Node workspace dependencies |
| `pnpm --filter web dev` | Run only the Next.js frontend on `:3000` |
| `pnpm dev` | Run all Node apps in parallel via Turborepo |
| `pnpm build` | Build all packages and Node apps |
| `pnpm typecheck` | Run TypeScript (`tsc --noEmit`) across all workspaces |
| `pnpm --filter web lint` | Run ESLint on `apps/web` |
| `pnpm ml:install` | Create `apps/ml-service/.venv` and install Python dependencies |
| `pnpm ml:dev` | Start the FastAPI ML service shell on `:8000` |
| `pnpm format` | Format `.ts`, `.tsx`, and `.md` files with Prettier |

---

## Git & Branching Workflow

- `main` is protected — **do not commit or push directly to `main`**.
- Create or switch to a personal/feature branch (e.g., `dev/<your-name>` or `feat/<feature-name>`) before committing changes.
