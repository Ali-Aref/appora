# Sprint 10 Review — Public website, admin console and developer utilities

- **Status:** Ready for review
- **Build / commit / release tag:** implementation commit on `dev` (tag `sprint-10` only after product-owner acceptance)
- **Staging URL or local start command:** `pnpm install && ADMIN_EMAILS=you@example.com pnpm dev` → public site at `/`, admin console at `/admin`
- **Database migration and seed instructions:** Migration **v5** adds `users.platform_role`, `audit_events`, `store_spec_versions`, `device_asset_versions`, `platform_templates`, `platform_template_versions` and `content_blocks`. It is additive and runs automatically for PGlite and PostgreSQL. No seed is required. Platform administrator access is granted at sign-up for emails listed in `ADMIN_EMAILS`; there is no default admin account.
- **Demo project / fixture:** Use the built-in `Ledger Finance` set, or any persisted project for export. For public tools use `packages/test-fixtures/assets/capture-phone-activity.png` and `capture-tablet-dashboard.png`.

## Completed tasks

- [x] **S10-01** — Landing page now presents the public template gallery, a real rendered template preview strip, the workflow, device/store proof, local-only tools and clear calls to action. It contains no pricing, subscription CTA or fabricated testimonials.
- [x] **S10-02** — Added `/templates`, `/templates/[slug]`, `/devices`, `/devices/[frameId]`, `/store-sizes`, expanded `/docs`, per-page metadata/canonical URLs, a dynamic sitemap and a public/private robots policy. Previews render through the shared Canvas renderer; template and device pages are responsive and use real data.
- [x] **S10-03** — Added a protected `/admin` area with platform-role checks: platform template draft/review/publish/archive, preview generation, device metadata versions, licensing fields and source-built-in provenance. Publishing validates the complete design document and previews before release.
- [x] **S10-04** — Added versioned store specifications with schema and cross-field validation, source evidence, draft editing, publish, archive and rollback. Published/archived payloads are immutable; malformed updates are rejected before saving. Export job creation resolves the active published registry and snapshots the exact version.
- [x] **S10-05** — Added user/workspace administration, export monitoring with audited cancel/retry, support diagnostics, public content blocks and an append-only audit log. Admin access to private capture bytes requires an explicit support reason and is audited with actor, workspace, reason, IP and user agent.
- [x] **S10-06** — Added browser-local screenshot dimension validator/resizer, PNG/JPEG/WebP converter/compressor and device mockup maker. They reuse the store-specification registry, device library and shared renderer. Source captures are not uploaded.
- [x] **S10-07** — Expanded the catalogue from 14 to 42 built-in multi-screen sets. Each set has distinct screen copy, a unique palette, categories, tags, device compatibility and original-artwork licensing records. Catalogue validation covers schemas, layer/artboard IDs, tokens, capture bindings, render warnings and duplicate names/palettes.

## Manual demo

1. Open `/admin` after signing up with an email in `ADMIN_EMAILS`. Confirm the overview shows platform-only navigation. Sign up a second, non-admin account and confirm `/admin` redirects to `/dashboard`.
2. Open `/admin/templates`, create a draft from `Ledger Finance`, generate previews, move it to review and publish it. Confirm the card exposes a public link and the set appears in `/dashboard/templates`.
3. Open `/admin/store-specs`. Submit an invalid JSON registry and confirm it is rejected. Create a valid version, publish it, verify `/store-sizes` shows the new version, then publish a second version and roll back to the first. Check `/admin/audit` for create/publish/rollback events.
4. Open `/admin/devices`, create a metadata version for a frame, publish it and verify the public `/devices/[frameId]` page keeps its geometry version while showing the new metadata version and licence.
5. Open `/admin/assets`, choose a recent capture, enter a support reason and open it. Confirm `/admin/audit` records `asset.private_access`; repeat without a reason and confirm the API rejects the request.
6. Visit `/`, follow **Browse 42 template sets**, open `Ledger Finance`, choose **Start with this template**, create an account, and confirm the gallery auto-opens the selected set. Instantiate it and open the studio.
7. Visit `/tools/validator`, add a capture, choose an Apple/Google target and resize; `/tools/convert` and `/tools/mockup` produce downloadable files locally. Inspect the network panel: the source image is not uploaded.
8. Open `/sitemap.xml` and `/robots.txt`, and check the canonical metadata on a template detail page.

## Acceptance results

| Test                                                                                                                                                                             | Result                | Evidence / Notes                                                                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A new visitor can browse public templates, start a project and produce an export through a coherent onboarding flow                                                              | Pass                  | Public gallery/detail pages link to `/sign-up?callbackUrl=/dashboard/templates?template=…`. Sign-up now honours the callback, and the dashboard gallery auto-opens the selected set. Instantiation uses the existing project/export pipeline.                                         |
| Public pages work at mobile, tablet and desktop breakpoints, have appropriate metadata and show no broken links or placeholder content                                           | Pass with review note | Responsive layouts, per-page metadata/canonical URLs, dynamic `sitemap.xml` and `robots.txt` are implemented. Built-in previews render from the real document; platform templates require generated previews before publication. Manual breakpoint review remains part of acceptance. |
| A non-admin cannot access admin routes or APIs. An administrator can publish a template and new device/spec version; existing projects continue to resolve their pinned versions | Pass                  | `requireAdmin()` redirects non-admin pages; `requireAdminApi()` rejects admin APIs. Admin template/spec/device versions are additive database records. Projects keep their design-revision captured frame/spec versions and export jobs keep immutable snapshots.                     |
| A malformed registry update is rejected before publication; admin changes and rollback are traceable                                                                             | Pass                  | `validateStoreSpecification` runs on draft create/update and again on publish. Rollback republishes an immutable prior version. All actions append `audit_events`.                                                                                                                    |
| Public utilities produce actual validated files; local-only tools do not upload source captures                                                                                  | Pass                  | The validator/resizer, converter and mockup maker use canvas/Blob output and downloads. The mockup uses the shared renderer and versioned frames. No tool calls an upload endpoint.                                                                                                   |
| Template count and quality are reviewed against the target; any exception is explicitly approved before public release                                                           | Pass with review note | 42 built-in sets (target 40–60). Catalogue tests enforce 40–60 sets, distinct names/palettes, 4+ screens, schema validity and render checks. Visual QA of every new variant remains a product-owner review item.                                                                      |

## Automated verification

- **Type-check:** pass for the web workspace; package workspaces pass through the Turbo pipeline. (The full monorepo command was interrupted during this session; the web and affected package checks were run directly.)
- **Lint:** pass for the web workspace.
- **Unit/integration tests:** web suite 34/34 pass, including catalogue expansion validation. Database suite 3/3 pass with migration v5. Store-spec suite 10/10 pass, including new malformed-registry rejection tests.
- **Build:** production Next.js build passes. New routes include `/templates`, `/templates/[slug]`, `/devices`, `/devices/[frameId]`, `/store-sizes`, `/tools/*`, all `/admin/*` pages, the audited admin asset route, `sitemap.xml` and `robots.txt`.
- **E2E:** Sprint 10 Playwright coverage was added for public discovery/metadata, non-admin rejection and audited admin template/spec/device publication. **Not executed in this session** because this host still lacks Chromium system libraries (`libatk-1.0.so.0` / `libgbm`).
- **Visual regression:** not re-run; renderer code was not changed. Public previews exercise the existing renderer.

## Known issues and external blockers

- The studio export dialog's client-side preflight list is built from the code registry; export job creation and the public store reference use the active administrator-published registry. A published override is authoritative server-side, but the dialog does not yet refetch it.
- Platform administration requires `ADMIN_EMAILS`. Account recovery, OIDC and production identity remain Sprint 11 work.
- Public content blocks are plain text; there is no rich-text editor or revision history beyond the audit event.
- Private asset support access lists the latest 100 assets and is intentionally one-at-a-time.
- The 28 new template variants reuse reviewed layout systems with new copy and palettes. They are real documents, but product-owner visual review is still required before external promotion.
- **CI and Playwright were not executed in this session** because the Chromium runtime dependencies are missing on this host.
- Store submission acceptance remains external: no App Store Connect or Play Console test accounts were used.

## Decisions and scope changes

- ADR-0013 records the public/administration trust boundary, immutable version records, separate platform and workspace roles, reasoned private-capture access and append-only auditing.
- Store specification publication now flows into export job creation and snapshots. Existing jobs remain pinned to the version recorded in their snapshot.
- Template variants are generated from reviewed layout systems in code to reach the production target without duplicating an identical document; each has a unique name, palette and screen copy.
- The public sitemap is dynamic because administrator-published templates can appear without a rebuild.

## Review decision

- [ ] Demo reviewed
- [ ] Acceptance criteria met
- [ ] Approved to start the next sprint
