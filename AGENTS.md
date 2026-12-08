<!-- BEGIN:turborepo-agent-rules -->

# This is NOT the Turborepo you know

Turborepo configuration, task behavior, and CLI commands can vary between installed versions and may differ from your training data. Resolve the `turbo` package from this file's directory or relevant workspace; in monorepos, it may not be visible from the repository root. For example, run `node -p "require.resolve('turbo/package.json')"` from a workspace that depends on `turbo`.

Read `docs/README.md` inside that installed package first, then read the relevant pages from its `docs/` directory before changing Turborepo configuration or commands. Heed deprecation notices. These bundled docs match the installed package version and are available without network access.

This block is written and re-added by `turbo` before repository-scoped commands when an AI agent is detected. In the Turborepo source repository, its template is defined in `crates/turborepo-cli/src/cli/agent_guidance.rs`. Removing the managed block while updates are enabled means a later qualifying invocation will add it again. Set `"agentGuidance": true` in the root `turbo.json` or `turbo.jsonc` to opt in; this does not remove an existing block. Keep the block committed with your work to avoid an uncommitted change on the next agent invocation.
<!-- END:turborepo-agent-rules -->

---

# AI Agent Notes & Maintenance Rules

1. **Keep Documentation & `.md` Files Updated on Every Change:**
   - Whenever you add, remove, or modify apps, packages, routes, environment variables, dependencies, or scripts, **update `README.md`**, **`AGENTS.md`**, and any relevant `docs/*.md` or package `README.md` files in the same task.
   - Ensure prerequisites (Node.js, pnpm, Python, backing services), setup commands, and test instructions in `README.md` always reflect the actual current state of the codebase.

2. **Maintain `TODO: <>` Markers Accurately:**
   - Use `TODO: <clear description>` comments for all unimplemented backend, auth, worker, or ML actions.
   - Remove `TODO:` markers once the corresponding real implementation is added.

3. **Codebase Conventions:**
   - **Never re-export `cn` from `@acadia/ui`** — import `{ cn }` directly from the `cn` package in both `packages/ui` and `apps/web`.
   - Follow the prototype's architecture (`TanStack Query`, `Zustand`, `Sonner`, `date-fns`, and route-colocated `app/[role]/_components/*`).
   - **`main` is protected:** Never commit directly to `main`; work on a `dev/*` or feature branch.
