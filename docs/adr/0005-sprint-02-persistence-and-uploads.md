# ADR-0005 — Sprint 02 persistence, authentication and private uploads

- Status: Accepted
- Date: 2026-12-04
- Deciders: Appora engineering
- Supersedes: none

## Context

Sprint 02 turns the renderer prototype into a real vertical slice: accounts, workspaces, apps, projects, private captures, autosave and export. ADR-0004 selected Auth.js, a server-only authorization layer, PostgreSQL and private asset storage but left implementation details open. The local checkout and CI must work without Docker or cloud credentials.

## Decision

### Database

- `@appora/database` owns Drizzle schema, SQL migrations and the database client.
- Production and staging use PostgreSQL when `DATABASE_URL` is set.
- Local development, tests and CI fall back to an embedded **PGlite** database stored under `APPORA_DATA_DIR` (default `.data/pglite`). PGlite is PostgreSQL-compatible and uses the same SQL migrations; it is not a separate data model.
- Migrations are append-only SQL executed by a small runner and recorded in `schema_migrations`. No ORM push is used.
- The database client is a process-wide lazy singleton so Next.js dev hot reload does not open duplicate PGlite instances.
- Design documents are stored as JSONB snapshots in `design_revisions`. Each save inserts a new immutable revision with a unique `(release_id, revision)` constraint.

### Authentication and authorization

- Auth.js v5 uses the credentials provider for local development and tests, with bcrypt password hashes. Production identity should use a managed OIDC provider; account recovery belongs to that provider.
- Sessions are JWT-based and contain only the user ID. Workspace membership and roles are read from PostgreSQL on every server request.
- `proxy.ts` redirects unauthenticated dashboard requests as UX only. Every page, Server Action and Route Handler re-checks the session and membership server-side.
- Every service that returns a record verifies membership by joining the user into the workspace. Cross-workspace IDs return 404 rather than confirming existence.

### Uploads and private storage

- Uploads use an authenticated Route Handler (`POST /api/v1/assets`), not a public object URL. The client uploads multipart data and receives an opaque asset ID plus authorized read URLs.
- PNG and JPEG signatures are checked before decoding. Sharp decodes with pixel limits, re-encodes to strip metadata and generates a WebP thumbnail. SVG is rejected.
- Limits: 20MB per file, 12,000px per side and 40 megapixels decoded.
- The local storage adapter writes below `APPORA_DATA_DIR/assets` with opaque keys and never exposes filesystem paths. Deployment can replace the adapter with private S3-compatible storage.
- Read and thumbnail routes require a session and re-check workspace membership. Responses are `private` and same-origin.
- Assets referenced by any saved revision cannot be deleted until the design replaces them.
- New projects receive one generated starter capture, clearly labelled demo content, so the layout renders before the first real upload.

### Save and conflict handling

- The editor sends `baseRevision` with the full design document.
- The server validates the document and all referenced asset ownership, compares the latest revision and inserts the next snapshot in one transaction boundary.
- A stale `baseRevision` returns `409 CONFLICT` with the latest revision. The editor shows a conflict banner and offers to reload the latest revision; it never silently overwrites the newer save.

## Consequences

- Local development and CI need no external services for Sprint 02, while production can use managed PostgreSQL.
- PGlite is suitable for a single local process. Multi-instance deployments must set `DATABASE_URL`.
- A future S3 adapter and signed-URL strategy remain required before multi-instance production deployment.
- Credentials authentication is visibly a development/test path; production OIDC and recovery must be configured before launch.
