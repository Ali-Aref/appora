# ADR-0013 — Public site, versioned administration and audited support access

- **Status:** Accepted
- **Date:** 2026-12-06
- **Sprint:** 10

## Context

Sprint 10 turns the studio into a discoverable product. The public site must expose
the template catalogue, device frames, store rules and browser-local utilities without
leaking workspace data. The same release adds platform administration: template
publishing, store-specification versions, device licensing metadata, user roles and
support access to private captures.

These are different trust boundaries from workspace membership. A workspace member is
authorized by membership in that workspace; a platform administrator is a product
operator who may need to publish shared content or inspect a reported export. The
second role must not silently grant access to private captures.

## Decisions

### Public rendering uses the same sources as the product

- Built-in templates are code-defined, immutable definitions. Public gallery and detail
  pages read from `@appora` modules and the shared renderer; they do not fork a second
  preview implementation.
- Published platform templates are stored in `platform_templates` and
  `platform_template_versions`. A published version is immutable. Admin previews are
  generated from the version document and stored as data URLs for the gallery/detail
  pages and workspace instantiation.
- Public device pages render a real `DeviceLayer` document through the shared renderer.
  Frame geometry remains code-defined and versioned; administrative metadata versions
  only carry display name, licensing and notes.
- Public store-size pages resolve the published administrator version for a store when
  one exists, otherwise the code-defined registry. Source links and verification dates
  are always displayed.

### Store specifications are versioned records, not editable files

- `store_spec_versions` stores draft, published and archived payloads. Drafts may be
  edited; published and archived payloads are immutable content.
- Creation and publication validate the full payload with `@appora/store-specs` schema
  plus cross-field checks: unique target ids, target/store consistency, count bounds,
  screenshot caps, side ranges and aspect ratios.
- Publishing archives the previous published version for that store. Rollback
  republishes an earlier version; it does not rewrite it.
- Every create, update, publish, archive and rollback appends an audit event.

### Platform roles are separate from workspace roles

- `users.platform_role` is `member` or `admin`. It is granted at sign-up only for
  addresses listed in `ADMIN_EMAILS`; an existing admin can promote or demote another
  account from the admin console. Admins cannot remove their own admin role there.
- Admin pages call `requireAdmin()`; admin API routes call `requireAdminApi()`. A
  signed-in non-admin is redirected to `/dashboard` (pages) or receives a 404-style
  authorization response (APIs).
- Workspace membership remains the normal path to projects, assets and captures.

### Private capture access is explicit and audited

- Administrators cannot browse capture bytes from the asset list. The private-asset
  screen requires selecting an asset and entering a support reason of at least ten
  characters.
- `GET /api/v1/admin/assets/[assetId]/content` re-checks the admin role, validates the
  reason, writes `asset.private_access` with actor, workspace, asset, reason, IP and
  user agent, then returns the bytes with `no-store`.
- The regular workspace asset route is unchanged and still requires workspace
  membership.

### Audit events are append-only

`audit_events` records template, specification, device, role, content, export support
and private-access actions. There is no update or delete path in the product. Audit
metadata is JSON rendered as escaped text, never raw HTML.

## Consequences

- Public pages are dynamic where they read administrator-published content. The
  sitemap is dynamic for the same reason.
- Historical store specifications and export snapshots remain identifiable; a new
  publish does not rewrite an old export job.
- An administrator can support a reported private capture without gaining ambient
  access to the workspace, at the cost of an explicit reason and an audit trail.
- Environment configuration now includes `ADMIN_EMAILS`. Local development starts with
  no administrator unless that variable is set.
- Template production moved from 14 to 42 built-in sets. Each additional set reuses a
  reviewed layout system but has its own name, palette accents, categories and screen
  copy; catalogue validation rejects duplicate names, duplicate palettes and broken
  documents.
