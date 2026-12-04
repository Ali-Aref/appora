# ADR-0004 — Authentication, storage and server-only boundaries

- Status: Accepted for Sprint 01; implemented in Sprint 02 (see ADR-0005)
- Date: 2026-12-04
- Deciders: Appora engineering
- Supersedes: none

## Context

Sprint 01 must decide the authentication approach, the server/client boundary and the asset storage boundary before Sprint 02 adds real workspaces, uploads and revisions. The product handles private app captures; cross-workspace access and accidental bundling of server code are serious risks.

## Decision

### Authentication and sessions

- Use **Auth.js (NextAuth v5)** with JWT sessions for the web app.
- Production sign-in should use a managed OIDC provider. Account recovery is delegated to that provider.
- Local development and automated tests use a credentials provider with passwords hashed by bcrypt. Credentials are a development/testing provider, not a claim that email/password recovery is production-ready.
- Session tokens identify the user only. **Workspace membership and roles are read from PostgreSQL on every server request**; they are not trusted from client input or cached in the JWT.
- Protected route groups (`(workspace)`, `(studio)`, `(admin)`) redirect unauthenticated users, but the authoritative check is `requireUser()` in server-only modules used by every page, Server Action and Route Handler.
- Middleware redirects are treated as UX only. A forged cookie cannot read data because the page/action still verifies the session server-side.

### Authorization and data access

- A single server-only data-access layer owns workspace scoping. Route Handlers and Server Actions call the same services.
- Every service function takes the authenticated user ID and a workspace/project/release ID, then verifies membership before reading or mutating.
- Never trust a client-provided workspace ID, asset URL or document revision.
- Document saves use optimistic concurrency: the client sends the base revision; a stale write receives `409 Conflict` with the latest revision metadata. Silent overwrite is forbidden.
- Server-only modules import `server-only`. Next's bundle inspection and CI checks catch accidental client imports.

### Asset storage

- Binary assets are private by default and addressed by opaque asset IDs.
- Sprint 02 will use a local private filesystem adapter for development and tests, behind a storage interface that maps directly to S3-compatible object storage in deployment.
- Reads are served through an authenticated Route Handler that re-checks workspace membership; no bucket URL or filesystem path is exposed to the browser.
- Uploads validate actual file signatures and decoded dimensions with Sharp, enforce byte limits, strip metadata where appropriate and generate thumbnails. SVG and SVG-like uploads are rejected in the initial pipeline.
- Deletion is ownership-checked and must not orphan a document silently; assets referenced by a design revision are not deleted without an explicit replacement flow.

### Worker boundary

- The worker has no public HTTP API. It receives only validated job payloads and resolves authorized snapshots.
- The web app never performs Chromium rendering or large image processing inline in a Route Handler.
- The worker loads fonts from pinned files and assets from a resolved snapshot, not from arbitrary user URLs (prevents SSRF).

## Consequences

- Sprint 02 must add Auth.js configuration, a credentials sign-in/sign-up flow, a server-only membership layer, PostgreSQL/Drizzle and private upload storage.
- An OIDC provider must be selected and configured before production; credentials auth is visibly a local/test path.
- Workspace role changes take effect immediately because roles are read from the database.
- Local filesystem storage is a development adapter; deployment must provide shared object storage so web and worker instances see the same bytes.

## Open items

- Exact OIDC provider and production identity configuration.
- S3 adapter implementation and signed-URL strategy (Sprint 02/07).
- Cookie/origin/CSRF checks for Server Actions in the production hardening sprint (S11), while keeping same-origin checks in S02.
