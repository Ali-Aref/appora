# Sprint 11 Review — Production hardening, beta feedback and v1.0 launch gate

- **Status:** Implementation complete; launch gate pending external verification
- **Build / commit / release tag:** implementation commit on `dev`; tag `sprint-11` only after
  product-owner acceptance and the launch checklist is signed off
- **Staging URL or local start command:** `pnpm install && pnpm dev` (set `ADMIN_EMAILS` for admin)
- **Database migration:** v6 (AI consent/usage/decisions). Additive; applies automatically to
  PGlite and PostgreSQL. No seed required.
- **Demo fixture:** `packages/test-fixtures/assets/capture-phone-activity.png`,
  `capture-tablet-dashboard.png`, or the built-in `Ledger Finance` set.

## Completed tasks

- [x] **S11-01 — Regression coverage.** Added Sprint 11 Playwright coverage for health, security
      headers, cross-origin mutations, accessibility landmarks and unauthenticated admin APIs, on top
      of the existing account/app/template/editor/responsive/panorama/localization/export/release/local
      suites. The full suite still needs a host with Chromium system libraries.
- [x] **S11-02 — Security review and hardening.** Central same-origin checks for unsafe API
      methods (`proxy.ts` + `assertSameOrigin`), CSP/HSTS/COOP/CORP/permissions headers, rate limits
      for auth/uploads/exports/AI, existing workspace/role checks retained, admin support access still
      reasoned and audited, upload pixel/size/signature/SVG checks confirmed. Added production
      configuration warnings. Dependency and secret handling documented in the runbook.
- [x] **S11-03 — Worker and queue safety.** Export plans are bounded by file count and total pixels;
      per-user active-export and creation limits; worker wall-clock deadline, RSS budget, bounded
      attempts, concurrency and stalled-job logging; admin queue monitor and `/api/v1/admin/queues`.
- [x] **S11-04 — Performance baseline.** Documented reference workloads, commands, signals and
      targets in `docs/operations/performance-baseline.md`. Autosave debounce/coalescing and export
      reuse were already in place; measured numbers require the reference machine.
- [x] **S11-05 — Accessibility.** Global skip link/main landmark, visible focus, reduced motion,
      increased contrast, labelled AI/effects controls and a DOM layer-tree alternative to canvas-only
      editing. Remaining canvas pointer limitations are tracked in `docs/operations/accessibility.md`.
- [x] **S11-06 — Browser support.** Added runtime capability detection with a visible studio notice
      and documented Chrome/Edge/Firefox/Safari support and known differences.
- [x] **S11-07 — Production operations.** Production runbook, backup/restore scripts and drill
      procedure, health checks for database/storage, queue/AI monitoring endpoints, release checklist,
      incident/rollback/privacy guidance and deployment topology. Actual TLS/CDN/off-host backup
      provisioning is an operator step.
- [x] **S11-08 — User testing and template QA.** Usability test plan, measurements and template QA
      checklist are ready. Representative sessions were not possible in this environment.
- [x] **S11-09 — Store specification verification.** Documented local checks vs external store
      console checks. The official-source recheck and real listing uploads remain external.

## Manual demo

1. Start with `pnpm dev`; open `/api/health` and confirm `status: ok` plus database/storage checks.
2. Send a POST to an API route with a foreign `Origin`; confirm `403 CROSS_ORIGIN_REQUEST`.
3. Sign in, open a project, make an edit, refresh and recover the draft; confirm autosave conflict
   handling still works.
4. Start a multi-locale export; confirm file/pixel budgets and rate limits. Cancel one job and
   retry it; confirm no duplicate ZIP entries.
5. Open `/admin/diagnostics` as an admin; confirm queue mode/counts and AI provider status.
6. Run the backup script against a local data directory, restore into a rehearsal copy and check
   a project, capture and export.
7. Inspect the studio at 390 px width with a keyboard and reduced motion enabled.

## Acceptance results

| Launch blocker                                                                         | Result                | Evidence / Notes                                                                                                                                    |
| -------------------------------------------------------------------------------------- | --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| All critical E2E tests pass on supported browsers and prior gates remain satisfied     | Blocked externally    | Suites exist and pass individually where runnable; full browser matrix needs Chromium system libraries and external browsers.                       |
| No unresolved critical/high security defects or cross-workspace exposure               | Pass with review note | Same-origin checks, headers, rate limits, workspace authorisation and audit access are in place. No third-party penetration test was commissioned.  |
| No known data-loss bug in save, refresh, crash recovery, duplication or restore        | Pass                  | Existing autosave/draft/conflict/revision tests pass; no new save-path changes beyond hardening.                                                    |
| Exported images have exact dimensions/format/order/visual output                       | Pass locally          | Worker validates dimensions/format/alpha/byte limits and deterministic ordering; browser parity tests are present.                                  |
| Batch rendering recovers from worker failure without unbounded retries/corrupt outputs | Pass with review note | Deadline, attempts, cancellation and atomic result/zip writes are enforced; a live worker-kill drill still needs the reference host.                |
| Core workspace flows meet accessibility checks or limitations are tracked              | Pass with review note | Landmarks, focus, reduced motion, labels and layer-tree editing added; canvas freeform remains pointer-oriented and is documented.                  |
| Backups restored in rehearsal; rollback exercised                                      | Partial               | Local archive/restore drill passed on 2026-12-06 (see backup-restore log); PostgreSQL/S3 provider drill and production rollback are operator steps. |
| Representative usability test performed and five-minute target measured                | Blocked externally    | Plan is ready; no participants in this environment. Target remains unverified.                                                                      |
| No subscriptions, pricing or payment code                                              | Pass                  | No billing or payment dependency exists.                                                                                                            |

## Automated verification

- Type-check: pass for every workspace (run individually to avoid the host's memory limit).
- Lint: pass for web, worker, database and all affected packages.
- Unit/integration: design-document 18/18, ai-core 7/7, editor-core 54/54, renderer 27/27,
  database 4/4, export-core 13/13, web 34/34.
- Build: production Next.js build passes; new AI/admin/queue routes are listed.
- E2E and worker goldens/export tests: new Sprint 11 coverage added. Execution is blocked in this
  session because this host lacks Chromium system libraries (`libatk-1.0.so.0`, `libgbm`); the
  worker runner records these attempts as environment failures, not product regressions.

## Known issues and external blockers

See `docs/operations/known-issues.md`. Critical external blockers: browser-matrix execution,
production provider/TLS/backup provisioning, representative usability testing and store-console
acceptance.

## Review decision

- [ ] Demo reviewed
- [ ] Launch blockers verified on the reference environment
- [ ] Approved to tag v1.0 / start Sprint 12
