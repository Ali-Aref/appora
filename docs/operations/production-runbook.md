# Production runbook — Appora v1.0

This runbook covers the supported production topology, deployment gates, monitoring,
rollback and incident handling. It is a living document: update it in the same pull
request as any topology or configuration change.

## Topology

| Component     | Responsibility                                                                                                                                                                 | Required in production           |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------- |
| `apps/web`    | Next.js App Router (public site, auth, workspace, studio, admin, Route Handlers). Never renders Chromium exports.                                                              | Yes                              |
| `apps/worker` | BullMQ consumer, headless Chromium renderer, Sharp validation and deterministic ZIP assembly. No public HTTP listener.                                                         | Yes for asynchronous exports     |
| PostgreSQL    | Identity, workspaces, releases, revisions, export jobs, audit, AI consent/usage.                                                                                               | Yes                              |
| Redis         | BullMQ queues and worker locks.                                                                                                                                                | Yes when worker queue mode is on |
| Object store  | Private capture, thumbnail, font and export objects. The current adapter is a private local filesystem; use a shared volume or replace it with S3 before scaling horizontally. | Yes                              |
| CDN / TLS     | Public static assets and TLS termination. Set `APP_URL` to the public origin and forward `X-Forwarded-Host`.                                                                   | Yes                              |

The local fallback (`PGlite` + detached export runner + private `.data`) is a
development and single-user mode. It is intentionally not the production topology.

## Required environment

Copy `.env.example` and set at least:

```dotenv
NODE_ENV=production
APP_URL=https://appora.example.com
AUTH_SECRET=<openssl rand -base64 48>
AUTH_TRUST_HOST=true
DATABASE_URL=postgresql://...
REDIS_URL=redis://...
S3_BUCKET=...                    # or mount shared private storage
APPORA_DATA_DIR=/var/lib/appora  # shared by web and worker when using local storage
AI_PROVIDER=local                # or openai-compatible + AI_BASE_URL/AI_API_KEY
AI_REQUIRE_CONSENT=true
PUBLISHING_ENABLED=false         # keep store publishing off until the live gate is approved
PUBLISH_MODE=mock                # mock by default; live requires the per-store flags below
APPORA_PUBLISH_ENCRYPTION_KEY=<32-byte base64 or 64 hex characters>
# APPLE_PUBLISH_ENABLED=true     # only after authorized Apple test-account verification
# GOOGLE_PUBLISH_ENABLED=true    # only after authorized Play test-account verification
```

OpenAI-compatible providers are optional. With `AI_PROVIDER=local` no project data
leaves the deployment and no provider key is required. Core editing, translation,
local-only projects and export never depend on AI.

Store publishing is optional and mock-only by default. Live Apple/Google adapters stay
disabled until an authorized test account, scopes and remote console verification are
recorded in the release ticket. Keep `APPORA_PUBLISH_ENCRYPTION_KEY` in the secret
manager; losing it makes existing encrypted connections unusable and requires
reconnecting them. Publish jobs are durable in PostgreSQL and executed by the Next.js
process with a lease; a multi-instance deployment should move the runner to the
long-lived worker before enabling live publishing.

## Release procedure

1. Freeze changes and run `pnpm lint`, `pnpm typecheck`, `pnpm test` and the full
   Playwright suite against a staging build.
2. Build the web workspace (`pnpm --filter @appora/web build`) and the worker image.
3. Back up PostgreSQL and the private object store (`pnpm backup`). Record the archive
   path and checksum in the release ticket.
4. Apply migrations by starting the web process once. Migrations are additive and
   forward-only; never edit a shipped migration.
5. Start one worker and confirm `pnpm deps:logs` / worker logs show both queues.
6. Smoke test `/api/health`, sign-in, one template instantiation, one export, one
   local-only export, `/admin/diagnostics` and the AI consent panel.
7. Shift traffic. Keep the previous release available for at least one rollback window.

## Health and monitoring

- `GET /api/health` returns `200` only when the database and private storage paths are
  readable. It returns `503` with `checks.database` / `checks.storage` otherwise.
- `GET /api/v1/admin/queues` (platform admin) returns queue mode, counts and the oldest
  queued job. Alert when `processing` jobs stall for more than the render timeout or
  when `failed` grows for several minutes.
- `GET /api/v1/admin/ai` returns provider status and aggregated usage. AI failures are
  logged but never block manual work.
- Publishing: alert on `publish_jobs` stuck in `processing` past
  `APPORA_PUBLISH_PROCESSING_TIMEOUT_MS`, repeated `rate_limited` events, partial jobs
  and revoked-connection publish attempts in `audit_events`. Never log credential
  envelopes or provider private keys. Manual ZIP export must remain healthy regardless
  of connection or provider status.
- Export workers log completed/failed/stalled jobs with job ids. Keep logs for at least
  30 days and never log asset bytes, signed URLs or secrets.
- Add DNS/TLS expiry checks, uptime checks for `/api/health`, PostgreSQL connection
  saturation, Redis memory, worker RSS and export failure rate alerts.

## Rate limits and resource budgets

These are operational safety limits, not subscription tiers:

- Export creation: `APPORA_EXPORT_RATE_LIMIT` per user/workspace per minute and
  `APPORA_MAX_ACTIVE_EXPORTS_PER_USER` concurrent jobs.
- Uploads: `APPORA_UPLOAD_RATE_LIMIT` per user per hour; JSON bodies are capped by
  `APPORA_MAX_JSON_BYTES` and multipart uploads by `APPORA_MAX_UPLOAD_BYTES`.
- Auth: `APPORA_AUTH_RATE_LIMIT` per address/email per 15 minutes.
- AI: `APPORA_AI_RATE_LIMIT` per user/workspace/feature per hour.
- Export plan: `APPORA_MAX_EXPORT_FILES` files and `APPORA_MAX_EXPORT_PIXELS`.
- Worker: `APPORA_RENDER_CONCURRENCY`, `APPORA_EXPORT_MEMORY_MB`,
  `APPORA_EXPORT_JOB_TIMEOUT_MS`, `APPORA_EXPORT_MAX_ATTEMPTS`.

The in-process limiter is per instance. Put a gateway/proxy limit in front of multi-instance
deployments; a Redis-backed limiter can replace `lib/server/rate-limit.ts` without changing
call sites.

## Security baseline

- Every Route Handler and Server Action authorises the session and workspace. Admin pages
  use `requireAdmin`; APIs use `requireAdminApi`.
- Cookie-authenticated mutations are same-origin checked in `proxy.ts` and
  `assertSameOrigin`. Unknown/cross-site origins receive `403 CROSS_ORIGIN_REQUEST`.
- Security headers (CSP, HSTS in production, frame denial, COOP/CORP, permissions policy)
  are configured in `apps/web/next.config.ts`.
- Uploads accept real PNG/JPEG and conservative rasterised SVG only. Scripts, external
  references, entities and oversized pixel counts are rejected.
- Private capture bytes are served only through authorised routes. Admin support access
  requires a reason and appends an audit event.
- Secrets must come from the platform secret manager. Never commit `.env`, logs or export
  snapshots containing keys.
- Rotate `AUTH_SECRET` only with a planned session invalidation. Rotate provider keys and
  S3 credentials on a schedule and immediately after suspected exposure.

## Rollback

1. Stop sending new export jobs (scale worker consumers to zero if necessary).
2. Redeploy the previous web/worker image. Migrations are additive, so an older app can
   usually run against the newer schema. If not, restore the pre-release database backup.
3. Restore the private object store from the same backup set. Do not mix database and
   asset snapshots from different release points.
4. Invalidate caches/CDN for changed static assets.
5. Run the smoke test and confirm one old revision, one new revision and one ZIP download.

## Data deletion and privacy

- Deleting an asset is a soft delete; bytes and thumbnails remain until retention/privacy
  deletion removes them. Export outputs expire after 30 days and are pruned opportunistically.
- Workspace owners can delete local-only projects in the browser; those bytes never reached
  the server.
- Handle deletion requests by removing the workspace/project rows (cascade), private objects
  and derived exports, then recording the action in the support log. Do not leave unattached
  objects behind.
- AI consent is per workspace member. Revoking it stops new requests immediately; historical
  usage rows remain for billing/audit and contain no prompt text.

## Incident checklist

- Identify affected service, start time, release and whether private capture bytes were exposed.
- Preserve logs and audit events; do not paste capture contents or credentials into tickets.
- Revoke exposed credentials, rotate secrets and invalidate sessions if identity is affected.
- Disable the affected integration with a feature flag or by removing its credentials.
- Communicate scope and remediation to affected workspaces; document the exercise afterwards.
