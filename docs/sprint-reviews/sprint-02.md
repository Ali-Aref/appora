# Sprint 02 Review — Authentication, workspaces, apps and first persisted export

- **Status:** Ready for review
- **Build / commit / release tag:** implementation commit on `dev` (tag `sprint-02` only after product-owner acceptance)
- **Staging URL or local start command:** `pnpm install && pnpm dev` → http://localhost:3000
- **Database migration and seed instructions:** automatic. With no `DATABASE_URL`, PGlite creates `.data/pglite` and applies `packages/database` migrations on first request. Set `DATABASE_URL` to use PostgreSQL. New projects receive one labelled starter capture; there is no other seed data.
- **Demo project / fixture:** create an account through `/sign-up`; the polished quick-start creates an app, a persisted project and a starter layout. Synthetic PNG/JPEG captures remain in `@appora/test-fixtures`.

## Completed tasks

- [x] **S02-01** — Auth.js v5 credentials authentication, sign-in, sign-up, sign-out, JWT sessions, protected dashboard redirects and reviewable account-recovery boundary. See `apps/web/lib/auth.ts`, `apps/web/app/(auth)`, `apps/web/proxy.ts`.
- [x] **S02-02** — Server-only authorization/data-access layer, workspace ownership, app and project create/list/rename/duplicate/delete, initial release and starter revision via Route Handlers and Server Actions. See `apps/web/lib/server`, `apps/web/app/api/v1`, `apps/web/app/(workspace)/dashboard/actions.ts`.
- [x] **S02-03** — Polished dashboard, apps, app detail, projects, project detail and assets pages with Server Component reads, client interaction, search, empty states and quick start. See `apps/web/app/(workspace)/dashboard`.
- [x] **S02-04** — Drag/drop and file-picker uploads for PNG/JPEG, signature and dimension validation, thumbnails, metadata stripping and safe limits. See `components/workspace/asset-uploader.tsx`, `lib/server/services/assets.ts`.
- [x] **S02-05** — Authorized private upload route, opaque asset IDs, membership-checked content/thumbnail routes, ownership and deletion policy including referenced-asset protection.
- [x] **S02-06** — One editable persisted starter layout with gradient background, headline, subtitle, phone frame and capture slot. See `lib/server/starter-document.ts`.
- [x] **S02-07** — Debounced autosave with explicit save state, manual save, optimistic revision conflict handling, reload-latest action and exact-size client PNG export/download. See `lib/studio/store.ts`, `components/studio/studio-topbar.tsx`.

## Manual demo

1. Run `pnpm install && pnpm dev`. Open `/sign-up`, create an account with a 10+ character password including a letter and number. Expected: redirect to a private workspace dashboard showing your name and email.
2. Click **New app**, create “Atlas” (Productivity / iOS). Expected: app detail page with an empty project state.
3. Click **New project**, create “Launch”. Expected: project detail page with a starter layout, revision 0 and a labelled starter capture.
4. Click **Open studio**. Expected: 1290 × 2796 canvas renders with headline, phone frame and starter capture.
5. Select **Headline**, change the copy. Wait for **Saved**. Click the explicit save icon. Expected: saved state, revision increments, no console error.
6. Open **Assets** in the left rail, upload a real PNG or JPEG capture. Expected: capture validates, thumbnail appears, selected phone frame and capture slot update, autosave transitions to **Saved**.
7. Choose **Export → Download PNG (exact size)**. Expected: a 1290 × 2796 PNG downloads and contains real capture pixels.
8. Refresh the page. Expected: the same capture and headline reopen from the latest persisted revision.
9. Open `/dashboard/assets`. Expected: private thumbnails, starter label, delete button, and a useful error if deleting a referenced capture.
10. Open `/dashboard` in a private window without signing in. Expected: `/sign-in` redirect. Sign in and verify another workspace cannot be read by substituting project, release or asset IDs.

## Acceptance results

| Test | Result | Evidence / Notes |
| --- | --- | --- |
| Sign in, create app/project, upload capture, edit headline, export non-empty PNG | Pass | Playwright `workspace.spec.ts` covers the full flow; exported PNG decoded at 1290 × 2796 with non-zero pixels. |
| Refresh/sign in again and reopen saved project with capture and edits intact | Pass | Playwright reloads the project studio and asserts the edited headline and rendered capture. |
| Cross-workspace read/mutate/download denied across resources | Pass | Playwright creates two workspaces and asserts 404 for project, release document, asset metadata, content and thumbnail. |
| Malformed/oversized upload rejected; retry does not corrupt project | Pass | Malformed signature returns 400 with a PNG/JPEG message; the uploader keeps the file for retry and only mutates the document after success. Oversized files are rejected before upload and by the server limit. |
| Stale revision cannot overwrite newer revision; unsaved/error states visible | Pass | Playwright sends a stale `baseRevision` and receives 409 `CONFLICT`; the store renders conflict/error banners and a reload action. |
| Authorization checks shared by Route Handlers and Server Actions | Pass | All mutations call the same server-only services; no per-route ownership duplication. |
| Exact output dimensions and deterministic export | Pass | Starter artboard is 1290 × 2796; client export uses the shared renderer at scale 1. |

## Automated verification

- **Type-check:** pass, 10/10 workspaces (`turbo run typecheck --concurrency=2`).
- **Lint:** pass, 10/10 workspaces.
- **Unit/integration tests:** 72 tests pass (contracts 5, database 3, design-document 10, editor-core 15, device-library 5, renderer 16, test-fixtures 6, web 5, worker 7).
- **E2E tests:** 19 Playwright tests pass locally (public shell, design system, renderer labs, studio demo, browser/worker parity, workspace vertical slice and authorization). Local Chromium required extracted system libraries and a Fontconfig file because this Arch host has no browser dependencies installed.
- **Build:** full Turborepo build passes; `next build` produces 35 routes including auth, v1 APIs, dashboard and project studio. A production `next start` smoke test repeated the account → upload → edit → export flow successfully.
- **Visual regression:** goldens regenerated with Chrome for Testing 159.0.8154.6; browser/worker same-run parity remains exact and committed goldens match.
- **Database:** migrations are idempotent and covered by an in-memory PGlite test.

## Known issues and external blockers

- **Credentials are a development identity path.** Production OIDC, account recovery and production secrets are not configured. Severity: medium for public launch; not a Sprint 02 demo blocker.
- **Local filesystem storage.** Web and worker must share bytes in production; an S3-compatible private adapter and signed URLs remain Sprint 07/deployment work.
- **Single-process PGlite.** Multi-instance deployments must set `DATABASE_URL`; PGlite is local/CI only.
- **No thumbnail preview in the dashboard project list.** The project detail page and asset library show thumbnails; the list remains text-first.
- **Export runs in the browser.** Worker batch export, ZIP packaging and store validation are Sprint 07. Sprint 02 exports one artboard PNG at exact size.
- **Local Chromium environment.** This host lacked `libatk`/Fontconfig; verification used extracted packages under `/tmp/opencode/chromedeps` and `FONTCONFIG_FILE`. CI installs Playwright with dependencies and does not need this workaround.
- **CI not executed in this session.** Workflow is committed; all commands were run locally.

## Decisions and scope changes

- ADR-0005 records Drizzle + PostgreSQL/PGlite, Auth.js credentials for local identity, private local storage and optimistic revision handling.
- Starter content is limited to one generated, labelled capture per new project; no fake customer data or hardcoded success responses.
- No subscriptions, pricing, billing or payment code was added.

## Review decision

- [ ] Demo reviewed
- [ ] Acceptance criteria met
- [ ] Approved to start the next sprint
