# AcadiaSphere

**An AI-powered, integrated student and campus management platform** (Bengal Institute of Technology final-year project).

AcadiaSphere is a Turborepo monorepo combining a role-aware Next.js frontend with Express API, BullMQ worker, and Python FastAPI ML services.

---

## Current Project Status

> **Active Development:** The repository currently provides the **frontend UI** (with real **Better Auth + RBAC** wiring and `TODO: <>` stubs on unimplemented domain features) alongside the **Express Auth/Permissions API** and **runnable shells** for worker and ML services:

| App / Package | Name | Status | Details |
| --- | --- | --- | --- |
| `apps/web` | `web` | **Eval 1 UI ready** | Better Auth React client, `AppShell`, 4 role dashboards, live Tier A pages (`/[role]/users`, `/[role]/structure`, `/[role]/students`, `/[role]/audit`, `/[role]/profile`), and mock-data UI (`TODO:` stubs) for all remaining sidebar routes (0 dead links) |
| `apps/api` | `@acadia/api` | **Auth & Tier A ready** | Express 5 server on `:4000` with Better Auth (`/api/auth/*`), `/api/v1/me`, `/api/v1/users`, `/api/v1/departments`, `/courses`, `/subjects`, `/academic-sessions`, `/enrollments`, `/faculty-assignments`, `/students`, `/admin/audit`, and `/api/v1/health/ready` |
| `apps/worker` | `@acadia/worker` | **Initial shell** | Node/TS entrypoint logging registered queue names (`TODO:` for BullMQ + Redis processors) |
| `apps/ml-service` | `@acadia/ml-service` | **Initial shell** | Python FastAPI app on `:8000` with `GET /health` (`TODO:` for extraction, clustering, forecast, and placement models) |
| `packages/config` | `@acadia/config` | **Ready** | Rate limits, AI defaults, attendance & grading constants |
| `packages/types` | `@acadia/types` | **Ready** | Shared domain enums, API envelope, and citation types |
| `packages/permissions` | `@acadia/permissions` | **Ready** | Role permissions, `NAV_ITEMS`, resource policies, and Better Auth `ac` / `acRoles` |
| `packages/validators` | `@acadia/validators` | **Ready** | Shared Zod input & query schemas |
| `packages/server-core` | `@acadia/server-core` | **Auth core ready** | Env validation, MongoDB/Mongoose models, Upstash Redis rate limiter, Mailer, and actor scope |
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

### Required Cloud / Backing Services (for Auth & API)
- **MongoDB Atlas** (`MONGODB_URI`) — primary database for Better Auth & `UserProfile`
- **Redis / Upstash** (`REDIS_URL`) — rate limiting & cache
- **Google OAuth** (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, optional) — set Authorized Redirect URI to `http://localhost:4000/api/auth/callback/google`
- **SMTP** (optional) — leave `SMTP_HOST` empty in dev to print verification/reset emails to the API console

### Future / Optional Services (for AI, Storage & ML Pipelines)
The following backing services will be required later when document, AI, and ML pipelines are wired:
- **Qdrant Cloud** — vector store for Academic Copilot & grievance clustering
- **Cloudflare R2** — S3-compatible object storage for uploaded documents
- **Ollama / LLM Provider** — local or cloud LLM & embeddings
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

### 2. Configure Environment & Bootstrap Admin
1. Copy `apps/api/.env.example` to `apps/api/.env` and fill in `MONGODB_URI`, `REDIS_URL`, `BETTER_AUTH_SECRET`, and optional `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`.
2. Copy `apps/web/.env.example` to `apps/web/.env.local`.
3. Bootstrap the initial `institution_admin` account:
   ```bash
   pnpm --filter @acadia/api seed:admin
   ```

### 3. Run API & Web Together
```bash
pnpm --filter @acadia/api dev
pnpm --filter web dev
```
Open <http://localhost:3000> in your browser:
- Sign in at `/login` with the bootstrapped `institution_admin` credentials (or Google OAuth).
- Visit `/admin/users` to create `student`, `faculty`, and `placement_officer` accounts.
- Role dashboards (`/student`, `/faculty`, `/admin`, `/officer`), `/[role]/profile`, `/[role]/users`, `/[role]/structure`, `/[role]/students`, and `/[role]/audit` enforce session + role permissions via Better Auth and MongoDB Atlas.
- All remaining sidebar pages (`documents`, `copilot`, `assessments`, `grievances`, `placement`, `twin`, `diagnostics`, `knowledge`, `settings`, `jobs`) render with sample data and `TODO:` action stubs so there are zero 404s across all 4 roles.

### 4. Run the Shell Worker & ML Services (Optional)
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
