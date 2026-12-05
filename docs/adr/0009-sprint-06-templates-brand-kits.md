# ADR-0009 — Sprint 06 immutable templates, token-bound brand kits and the asset library

- **Status:** Accepted
- **Date:** 2026-12-05
- **Context:** Sprint 06 turns the editor into a template-first workflow. A developer with no graphic-design experience must be able to browse reviewed multi-screen sets, instantiate an independent project, replace sample captures, apply a brand and save a reusable private template. The sprint also adds an organised asset library, safe SVG handling and licence-aware font uploads. None of this may weaken workspace isolation or mutate a template that an existing project was created from.

## Decision

1. **Built-in templates are immutable code-defined versions.** The catalog lives in `apps/web/lib/templates/catalog.ts`, carries metadata (category, style, tags, platforms, device families, status, licence) and builds deterministic six-screen documents. A release ships a fixed version; instantiation clones it. This makes "published" built-in sets impossible to mutate through the API and keeps visual review in the normal code-review gate.
2. **Private templates snapshot a saved revision.** Saving a project as a template reads its latest immutable `design_revisions` row, clones it into `template_versions`, and stores metadata on `templates`. Draft/published status changes only gallery visibility. Existing projects keep their original version; a future update creates a new version row rather than editing an old one.
3. **Instantiation is a copy, not a reference.** Every template use creates a project, release and revision 0 with fresh document IDs. Asset references are checked against the target workspace. Missing or built-in placeholder captures are replaced with newly generated, workspace-owned sample captures (Sharp-rasterized SVG), and the capture slots point at those new IDs. A private template can never expose another workspace's asset.
4. **Brand tokens remain document data.** `document.tokens` already stored colours, typography and radii. Sprint 06 adds named gradients and style bundles, plus optional per-layer `bindings` and per-artboard `backgroundToken`. No token is applied implicitly; a layer only participates when it explicitly binds a property.
5. **Applying a brand kit is one undoable command.** `theme.apply` replaces the token set, resolves every binding and updates bound artboard backgrounds. It never touches unbound properties. Editing a bound colour/type/radius through a normal command removes that binding first, which turns the edit into a deliberate local override that later brand changes preserve.
6. **Brand kits store their own tokens and references.** `brand_kits` keeps the token JSON, logo/app-icon asset IDs and font IDs. Built-in kits are read-only presets that can be duplicated. Fonts are separate workspace assets with family, weight, style, licence text and an explicit acknowledgement flag.
7. **SVG is sanitized and flattened.** Uploads may be PNG, JPEG or SVG. SVG markup is checked for scripts, event handlers, external references, entities and `foreignObject`, then rasterized to PNG by Sharp. The original SVG is never stored or served. Duplicate detection compares the SHA-256 of the processed bytes within the workspace and returns the existing asset instead of storing a second copy.
8. **Asset organisation is additive.** `assets` gains `folder_id` and `tags`; `asset_folders` is workspace-scoped. Migration 2 is additive and preserves existing projects and assets. Listing filters run inside the authorised workspace query.
9. **Templates and brand kits are workspace-scoped resources.** Gallery, favorite, brand-kit, font and folder APIs all resolve the active workspace through membership checks. Built-in templates are the only public catalog entries; private templates, fonts and brand-kit assets never leave their workspace.

## Consequences

- A user can go from an empty workspace to a polished six-screen project by choosing a template, applying a brand kit and replacing labelled sample captures.
- Editing an instantiated project cannot modify its template. The original version remains available for every existing project.
- Brand changes are safe and reversible: only bound properties move, local overrides survive, and undo restores the previous tokens and values in one step.
- The built-in catalog needs a new code release (and new version) to change, rather than ad-hoc database edits. A future admin authoring flow can add new versions without changing existing projects.
- Custom font rendering depends on the browser loading the authorised font file before the canvas renderer paints; missing families still fail loudly instead of silently falling back.
- SVG handling is deliberately conservative. Complex SVGs with filters, embedded images or external references may be rejected; flattening them to PNG first is the supported path.
