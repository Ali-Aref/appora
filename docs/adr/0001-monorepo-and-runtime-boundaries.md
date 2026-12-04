# ADR-0001 — Monorepo and runtime boundaries

- Status: Accepted for Sprint 01
- Date: 2026-12-04
- Deciders: Appora engineering
- Supersedes: none

## Context

Appora needs a browser-based editor, a server layer for persistence and authorization, and a long-running renderer that can run headless Chromium and, later, BullMQ jobs. The implementation plan recommends a pnpm/Turborepo monorepo, a single Next.js App Router application plus one worker process, and no separate backend service.

The repository started empty except for the implementation plan. Sprint 01 must establish boundaries before any product data exists.

## Decision

1. Use **pnpm workspaces + Turborepo**. pnpm is mandatory; npm and yarn are unsupported. The lockfile is committed and CI installs with `--frozen-lockfile`.
2. Ship **one Next.js App Router fullstack application** in `apps/web`. Route Handlers and Server Actions own authentication, authorization, validation, persistence and job enqueueing.
3. Ship **one long-running worker** in `apps/worker`. It has no public HTTP API. It owns BullMQ consumption, headless Chromium rendering and (later) ZIP packaging.
4. Put shared contracts in workspace packages. Sprint 01 creates only packages with an owner:
   - `@appora/design-document` — versioned document schema, migrations, traversal helpers.
   - `@appora/editor-core` — commands and undo/redo history.
   - `@appora/renderer` — shared Canvas 2D rendering implementation.
   - `@appora/device-library` — original vector device geometry.
   - `@appora/ui` — design system.
   - `@appora/test-fixtures` — synthetic captures and fixture documents.
5. Use **TypeScript strict mode** across apps and packages, with `noUncheckedIndexedAccess`. Type checking runs with `tsc --noEmit` per workspace.
6. Route groups in the web app are explicit: `(public)`, `(auth)`, `(workspace)`, `(studio)`, `(admin)`. Access rules will live in server-only modules and be enforced in layouts, actions and route handlers, not only in middleware.
7. Do not add empty future packages. `contracts`, `database`, `layout-engine`, `store-specifications`, localization, export-engine and template-engine are created when their owning sprint needs them.

## Consequences

- A clean checkout has one install command and one dev command.
- Browser and worker can share packages without a build step during development; Next transpiles the workspace packages.
- Production deployment requires two processes (web and worker) and external PostgreSQL/Redis/S3-compatible services. The worker must not be deployed as a serverless function.
- pnpm's strict node_modules layout surfaces undeclared dependencies early.

## Verification

- `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build` in CI.
- Worker CLI can render without the web server or Redis.
