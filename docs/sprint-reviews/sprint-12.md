# Sprint 12 Review — Optional AI assistance and advanced creative features

- **Status:** Implementation complete; provider quality/QA remains review work
- **Build / commit / release tag:** implementation commit on `dev`; tag `sprint-12` after acceptance
- **Start command:** `pnpm install && pnpm dev`; AI defaults to a deterministic on-device provider.
  Remote: set `AI_PROVIDER=openai-compatible`, `AI_BASE_URL`, `AI_API_KEY` and keep
  `AI_REQUIRE_CONSENT=true`.
- **Demo project:** `Ledger Finance`, or any project with uploaded captures and bound text strings.
- **Migration:** database v6 adds `ai_consents`, `ai_usage_events`, `ai_suggestion_decisions`;
  design-document v2 adds additive effects.

## Completed tasks

- [x] **S12-01 — Provider-independent adapter.** `@appora/ai-core` holds schemas, deterministic
      generation and validation. `apps/web/lib/server/ai` wraps local/OpenAI-compatible providers with
      timeouts and bounded retries. Explicit per-workspace-member consent, feature scopes, usage
      monitoring, decisions and rate limits are stored server-side. Local-only mode never calls
      server AI; manual workflows remain available.
- [x] **S12-02 — Headline suggestions.** Brief from real features/category/tone returns several
      concise candidates. Users can reject, apply to the selected text layer or add a new editable
      text layer, and undo. Output that fails validation never mutates the document.
- [x] **S12-03 — Automatic translation.** Stable string IDs, glossary terms and locale mapping are
      respected. Reviewed rows are preserved by default and new output is marked draft. The UI shows
      per-row confidence and supports apply-one/apply-all with undo.
- [x] **S12-04 — Palette, category and design suggestions.** Palette extraction runs on-device
      from the selected capture; roles, AA contrast checks, category hints and bounds/overflow/spacing
      suggestions are deterministic. Applying updates named tokens and the artboard background.
- [x] **S12-05 — Sensitive information and redaction.** Advisory regex detection for email, phone,
      card, IBAN, secrets and account numbers, with masked previews. Manual region redaction
      (blur/pixelate/solid) is stored on image/device layers and applied to exported derivative
      pixels; source assets are untouched. The UI repeatedly states detection is not proof of safety.
- [x] **S12-06 — AI-assisted template generation.** Proposals reuse real captures/device bindings,
      add an editable alternative artboard, carry provenance, and support preview/apply/reject/undo.
      Server proposals load the saved release revision; local-only proposals run in the browser.
- [x] **S12-07 — Advanced visual controls.** Mesh gradients, reusable patterns, image filters,
      feature callouts/magnifiers and pseudo-3D device perspective are implemented in the shared
      renderer and document schema v2.
- [x] **S12-08 — Original decorative backgrounds and provenance.** Deterministic mesh/pattern/
      aurora backdrops derive from the document palette, store provenance/licence and can be applied
      to the artboard with undo. No third-party imagery is introduced.

## Manual demo

1. Open a cloud project's studio → **AI** tab. Grant consent and confirm the badge changes to
   Consented. Revoke it and confirm manual editing/export still work.
2. Generate headlines from real features; apply one, then undo. Confirm only the intended text
   layer changed.
3. Translate the full set to German (and Persian for RTL); apply drafts, keep reviewed rows and
   inspect the locale preview.
4. Extract a palette from a capture; apply tokens/background; review contrast/bounds suggestions.
5. Paste text containing an email/card-like number; confirm masked findings. Select a device layer,
   add a pixelate redaction and export; inspect the redacted area at 100%.
6. Generate a template alternative; preview it, apply it and undo. Confirm captures are the same
   real assets and provenance is present.
7. Add a mesh-gradient fill, a pattern, an image filter, a callout and perspective to a device.
   Compare the browser preview with a worker export.

## Acceptance results

| Test                                                                                                                                 | Result                | Evidence / Notes                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------ | --------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Suggest headlines and translate a full set; reject/edit/apply/undo without affecting unrelated layers                                | Pass                  | Commands are scoped to the selected text row/string IDs; undo uses the document history.                                               |
| Invalid AI output cannot corrupt the document; unavailable providers do not block manual editing/export                              | Pass                  | Zod validation at the provider boundary; UI falls back to on-device helpers; AI routes are optional.                                   |
| AI respects explicit consent and local-only mode; private captures are not sent by default                                           | Pass                  | Consent/scope check on every AI request; local mode uses only browser helpers; headline/palette payloads exclude capture bytes.        |
| Generated designs are editable layers and genuine captures, not flattened/hallucinated screens                                       | Pass                  | Template proposals copy real documents/layers/capture IDs; callouts reference source layers; provenance is explicit.                   |
| New effects produce equivalent browser/worker results and do not break old documents                                                 | Pass with review note | One shared renderer and additive v2 migration; parity tests exist, but full browser/worker image diff needs the Chromium-capable host. |
| Sensitive warnings are advisory; redacted exports contain no unredacted pixels in the region; source assets remain private/removable | Pass                  | Redactions render in the derivative path used by previews and exports; detection copy is explicitly advisory.                          |
| Optional AI and advanced creative tools do not add a billing dependency                                                              | Pass                  | No billing/payment code; local provider needs no key.                                                                                  |

## Automated verification

- Type-check: pass for every workspace.
- Lint: pass for web, worker, database and affected packages.
- Unit/integration: ai-core 7/7 (palettes, headlines, translation preservation, sensitive masking,
  template capture reuse/IDs/provenance, deterministic backgrounds, provider interface);
  design-document 18/18 including v1→v2 migration; editor-core 54/54; renderer 27/27;
  export-core 13/13; database 4/4 with migration v6; web 34/34.
- Build: production Next.js build passes with all AI routes.
- E2E and worker parity: Sprint 12 Playwright coverage added for demo headline generation/apply,
  local sensitive scan and workspace consent. Execution is blocked because Chromium system
  libraries (`libatk-1.0.so.0`, `libgbm`) are missing on this host. The shared renderer is covered
  by unit tests for every new effect.

## Known issues and external blockers

- Deterministic translation is intentionally a compact phrase/word helper, not a production MT
  engine. Human review remains required, and the UI labels output as draft.
- Remote provider output quality/latency/cost depends on the operator's endpoint.
- Callouts reference source layers; deleting the source leaves a missing-asset warning.
- Pseudo-3D is affine approximation, not a true 3D mesh.
- Detection cannot inspect text baked into pixels. Redaction is manual and advisory detection is
  never presented as proof of safety.
- Full browser/worker visual parity and real-device QA still need the reference host.

## Review decision

- [ ] Demo reviewed
- [ ] Acceptance criteria approved (including external parity QA)
- [ ] Approved to tag Sprint 12 / start Sprint 13
