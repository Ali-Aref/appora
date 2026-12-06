# ADR 0014 — Provider-independent AI assistance with explicit consent

- **Status:** Accepted
- **Date:** 2026-12-06
- **Sprint:** 12

## Context

Sprint 12 adds headline suggestions, translation, palette/design suggestions, sensitive-data
detection, template alternatives and decorative backgrounds. The product must stay usable
without AI, must not send private captures by default, and must make every generated result
reviewable and editable.

## Decision

1. Put deterministic task logic and schemas in `@appora/ai-core` (pure, reusable by browser and
   server). Server-only provider adapters live in `apps/web/lib/server/ai`.
2. Default to a deterministic local provider. An OpenAI-compatible provider is opt-in via
   `AI_PROVIDER=openai-compatible`, `AI_BASE_URL` and `AI_API_KEY`; bounded timeouts/retries and
   JSON schema validation apply to remote output.
3. Require per-workspace-member consent (`ai_consents`) with a policy version and feature scopes.
   Consent can be revoked; revocation stops new requests immediately. `AI_REQUIRE_CONSENT=false`
   is allowed only for explicitly trusted deployments.
4. Record `ai_usage_events` (feature, provider, model, status, tokens, latency, request hash) and
   `ai_suggestion_decisions` (accepted/rejected/undone) for monitoring and audit. Prompts and
   capture bytes are not stored in usage rows.
5. Local-only projects never call server AI routes. The browser runs the same deterministic
   helpers and the UI states this explicitly.
6. AI output is advisory and editable. Template proposals reuse real capture asset IDs and add
   provenance to generated layers/backgrounds. Invalid output fails validation and cannot mutate
   the document.
7. Manual editing, translation, export and local-only mode never depend on AI availability.

## Consequences

- Remote provider quality/cost is operational, not a core dependency.
- The local provider is intentionally modest; it proves the workflow without pretending to be a
  production language model.
- Operators must manage consent text, provider keys and usage monitoring; the runbook covers this.
- Rate limits are operational safety limits, not paid tiers.
