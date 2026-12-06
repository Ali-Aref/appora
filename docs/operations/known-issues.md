# Known issues and launch limitations — v1.0 candidate

## Tracked, non-blocking

- Freeform canvas resize/rotate remains pointer-oriented; keyboard editing is available through
  the layer tree, inspector, nudge and undo/redo.
- Playwright and the renderer benchmark were not executed on the current CI host because Chromium
  system libraries (`libatk`, `libgbm`) are missing. Run the documented commands on the reference
  machine before tagging v1.0.
- The in-process rate limiter is per instance. Add gateway limits or a Redis-backed limiter for
  multi-instance deployments.
- The private storage adapter is local filesystem. Use a shared volume or replace it with S3 before
  horizontal scaling.
- Public content blocks are plain text; there is no rich-text revision history beyond audit events.
- Admin private-capture support access intentionally lists one asset at a time and requires a
  written reason.
- Platform template visual QA of all 42 built-in sets remains a product-owner review item.
- Local-only mode is browser-local, not full offline PWA support.
- The AI provider defaults to a deterministic local provider. Remote provider quality, latency
  and cost depend on the operator's configured endpoint; remote output must still be reviewed.
- Sensitive-information detection is regex/text-advisory only. It cannot read text baked into
  pixels and is never proof that a capture is safe.
- Pseudo-3D perspective is an affine approximation, not a true 3D mesh.
- Figma import and publishing integrations are not part of Sprints 11–12.

## External blockers

- No App Store Connect or Google Play test accounts were used; store acceptance is unverified.
- No representative usability session was completed in this environment.
- No production TLS/CDN, uptime monitor or off-host backup target is provisioned here; the
  runbook and scripts are ready, but actual provider configuration is an operator step.
