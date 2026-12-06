# Sprint 13 Review — App Store Connect and Google Play publishing

- **Status:** Implementation complete in mock mode; live provider verification and Gate M5 remain blocked
- **Build / commit / release tag:** implementation commit on `dev`; tag `sprint-13` after acceptance
- **Start command:** `pnpm install && pnpm dev`; publishing defaults to `PUBLISH_MODE=mock`.
  Live mode additionally requires `APPLE_PUBLISH_ENABLED=true` or `GOOGLE_PUBLISH_ENABLED=true`
  plus `APPORA_PUBLISH_ENCRYPTION_KEY` and authorized store credentials.
- **Demo project:** any `Ledger Finance` project with a completed export, plus a mock store
  connection and a mapped app.
- **Migration:** database v7 adds `store_connections`, `store_connection_apps`,
  `store_listing_cache`, `publish_jobs` and `publish_targets`.

## Completed tasks

- [x] **S13-01 — Current API verification and ADR.** `docs/adr/0016-sprint-13-store-publishing.md`
      records the current Apple App Store Connect JSON:API screenshot flow (ES256 JWT, screenshot sets,
      upload operations, MD5 checksum, processing state, display types, ordering limitation) and the
      Google Android Publisher v3 edit lifecycle (service-account OAuth, edit/upload/deleteall/commit,
      image types, BCP-47 languages, 429 backoff). It also records the explicit
      `changesNotSentForReview` / `ERROR_IF_IN_REVIEW` commit guards and that Android Publisher has no
      app-list endpoint. Live-account assumptions remain marked as unverified.
- [x] **S13-02 — Connections and encrypted credentials.** Server-only AES-256-GCM envelopes with
      key versions, rotation, revocation that clears key material, verification, least-privilege
      workspace roles, provider scopes, and audit events. API responses expose only an account label
      and a non-reversible fingerprint. Private keys never reach client components, API JSON, logs or
      project exports.
- [x] **S13-03 — App/listing selection and inventory.** Local apps map to remote apps; Apple apps
      and versions are listed through the API, while Google uses an explicit package name and lists
      BCP-47 listings from an edit. Remote device/locale inventory is refreshed and cached with a TTL.
      Destination validation rejects missing mappings, revoked connections, mismatched workspaces/apps
      and unsupported targets.
- [x] **S13-04 — Publish review screen.** Shows app, store, platform, device group, locale, exact
      screenshot order, additions/replacements/deletions, merge vs replace, immutable export revision,
      warnings, blockers and a plan hash. External changes require explicit confirmation and a matching
      reviewed hash.
- [x] **S13-05 — Apple adapter.** JWT authentication, screenshot-set inventory, upload reservation,
      signed upload operations, MD5 checksum confirmation, processing-state polling and 429 backoff.
      Only screenshot resources are mutated; no review submission or version release is called.
- [x] **S13-06 — Google adapter.** Service-account token exchange, edit create/list/upload/deleteall/
      commit, BCP-47 listing images, uncommitted-edit discard on failure, and commit guards that avoid
      cancelling or submitting an existing Play review.
- [x] **S13-07 — Durable publish jobs.** Next.js services enqueue a job; a lease-based runner
      processes it asynchronously with per-target status, progress, SHA-256 export verification,
      rate-limit backoff, partial-failure reporting, persisted resulting inventory, stale-job recovery
      and safe manual retry that re-reads and re-reviews the listing. UI copy states when remote
      rollback is impossible.
- [x] **S13-08 — Minimal remote scope.** Publish operations only touch reviewed screenshot/listing
      image resources. No app-review submission, version release, rollout or metadata-text change exists
      in the adapters. Manual ZIP export still works with publishing disabled.

## Manual demo

1. Open **Publishing** in the workspace navigation. Add a mock App Store Connect or Google Play
   connection; verify it and confirm the account label appears.
2. Map a local app to a remote app. For Google, enter the Play package name explicitly.
3. Choose a project and a completed export, then select a listing, device target, locale(s) and
   merge or replace.
4. Load the review. Inspect order, additions/replacements/deletions, warnings, blockers and the
   immutable export revision. Change the scope and confirm the previous plan hash is no longer valid.
5. Confirm the publish. Watch per-target progress, then inspect the job status and refreshed
   inventory. Retry a failed mock job and confirm it re-reviews the listing first.
6. Revoke the connection and confirm verify/publish can no longer start. Confirm manual ZIP export
   remains available.

## Acceptance results

| Test                                                                                                                           | Result                  | Evidence / Notes                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------------------------------------ | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Connect an authorized test account and verify the selected destination app; invalid/expired credentials show actionable errors | Mock pass; live blocked | Mock verify/list/map flow is covered. Live keys/accounts were unavailable, so live verification is not claimed.                                                                                         |
| Publish a small set to an explicitly authorized test/non-production listing and verify order, device group and locale remotely | Blocked                 | Adapter and job flow pass mocked integration tests. Real console verification needs Apple/Google test accounts; the live flags stay off.                                                                |
| A publish cannot target an unreviewed app or locale, or overwrite assets outside the confirmed plan                            | Pass                    | Plan hash + explicit scope + destination/app mapping checks; only plan operations are sent to adapters. Replace mode is visibly destructive and never touches unrelated groups.                         |
| A rate-limit or partial upload failure is recoverable without silently duplicating or deleting unrelated remote assets         | Pass (mock)             | Bounded backoff/retry, partial target status, manual retry re-reads inventory and rebuilds the plan. Merge never deletes unrelated files; replace is limited to the reviewed group.                     |
| Revoked credentials and disconnected integrations cannot be used; secrets do not appear in UI, logs or exported project files  | Pass                    | Revocation clears the envelope; create/run reject revoked status; API test asserts no private key/ciphertext; AES-256-GCM envelopes are server-only.                                                    |
| Mocked integration tests cover success/failure; real authorized remote verification is required for the live launch gate       | Partial                 | Mock success, partial failure, rate limit, plan diff, hash stability and credential-free API responses are covered. Live gate is explicitly still open and the integrations remain disabled by default. |

## Automated verification

- Type-check: pass for every workspace, including the new `@appora/publish-core` package.
- Lint: pass for publish-core, database and web.
- Unit/integration: publish-core 8/8 (plan mapping, merge/replace diff, digest matching, blockers,
  stable hash, mock success, partial failure, rate limit); database 5/5 including migration v7 and
  encrypted connection/app-mapping storage; web 34/34; `@appora/publish-core` is wired into the
  workspace lockfile.
- Build: production Next.js build passes with the new `/dashboard/publishing` page, store-connection
  routes and publish-job routes.
- E2E: `e2e/sprint13.spec.ts` adds connection create/verify/revoke, secret non-exposure and
  unreviewed-plan rejection coverage. Execution is blocked on this host because Chromium system
  libraries are unavailable, matching the Sprint 12 environment limitation.

## Known issues and external blockers

- **Live integration launch gate:** no authorized Apple App Store Connect or Google Play test
  account was used. The real adapters are shipped disabled; `PUBLISH_MODE=live` plus the per-store
  flags are required. A real publish and console inspection are still required before claiming the
  live acceptance test.
- App Store Connect has no explicit screenshot sort field in this flow. Upload order is used and
  must be verified in the console after a live upload.
- Android Publisher has no supported app-list endpoint, so Google app mapping uses a manually
  entered package name.
- Replace mode deletes reviewed remote screenshots before re-uploading. Completed remote changes
  cannot be rolled back automatically.
- In-process async job execution is durable through database leases and stale-job recovery, but a
  multi-instance deployment should move the runner to the existing long-lived worker queue before
  enabling live publishing at scale.
- Mock mode proves the orchestration, plan and secret-handling paths only; it is not evidence of
  provider compatibility.

## Review decision

- [ ] Demo reviewed
- [ ] Mock acceptance approved
- [ ] Live Apple/Google accounts, permissions and console verification approved
- [ ] Approved to tag Sprint 13 / start Sprint 14
