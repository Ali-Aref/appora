# ADR-0016 — Sprint 13 store publishing adapters, review plans and credential handling

- **Status:** Accepted (live integrations remain disabled)
- **Date:** 2026-12-06
- **Context:** Sprint 13 lets an authorized developer send reviewed screenshot assets to App Store Connect or Google Play without downloading and re-uploading the export ZIP. It must never submit an app for review, release a version, change metadata text or expose private keys. Manual ZIP export must keep working independently. No Apple or Google test account was available on this host, so mocked integration coverage is the only executed path; the live-integration launch gate remains open.

## Current API findings

### Apple App Store Connect API

- Base API `https://api.appstoreconnect.apple.com`, versioned resources under `/v1`.
- Authentication is a short-lived ES256 JWT: `iss` is the App Store Connect issuer ID, `kid` is the API key ID, and the `.p8` private key signs it. `aud` is `appstoreconnect-v1`; tokens must stay short-lived (Apple recommends under 20 minutes and the adapter uses 15).
- The relevant resources are `apps`, `appStoreVersions`, `appStoreVersionLocalizations`, `appScreenshotSets` and `appScreenshots`. Screenshot display groups are selected with `screenshotDisplayType` (for example `APP_IPHONE_67`, `APP_IPHONE_61`, `APP_IPHONE_65`, `APP_IPAD_PRO_3GEN_129`, `APP_IPAD_PRO_3GEN_11`).
- Upload is a three-step flow: create an `appScreenshots` resource with `fileName` and `fileSize`, perform every returned `uploadOperations` request against its signed URL, then `PATCH` the resource with `uploaded: true` and `sourceFileChecksum` (MD5). Processing is observed with `assetDeliveryState.state` until `COMPLETE` or `FAILED`.
- App Store Connect does not expose an explicit screenshot sort field for this flow. Upload order is used; the console must still be checked after a live publish.
- Apple does not publish per-endpoint numeric rate limits for this API. The adapter classifies HTTP 429 and honours `Retry-After`; other errors are surfaced with the provider message.
- Permissions: use a dedicated App Store Connect API key with the least role that can manage app metadata/assets (an Admin/App Manager key is required for mutable screenshots). No provider "submit for review" endpoint is called.
- The old iTunes Transporter/XML upload path is not used. The current JSON:API screenshot resources are the supported path.

### Google Play Android Publisher API

- Base `https://androidpublisher.googleapis.com`, v3 resources. Files are uploaded through the `/upload/androidpublisher/v3/...` host.
- Authentication is a Google service account OAuth token with the `https://www.googleapis.com/auth/androidpublisher` scope. The adapter exchanges a signed RS256 JWT for an access token and never reuses an interactive Google user session.
- Listing images use the edit lifecycle: `POST .../edits`, then `POST /upload/.../edits/{editId}/listings/{language}/{imageType}?uploadType=media`, then `POST .../edits/{editId}:commit`. `edits.images.deleteall` clears one language/image type. Edits can be deleted before commit to discard uncommitted work.
- Image types used: `phoneScreenshots`, `tenInchScreenshots` and `featureGraphic`. `language` uses a BCP-47 tag.
- `edits.commit` defaults `changesInReviewBehavior` to `CANCEL_IN_REVIEW_AND_SUBMIT`. Appora explicitly sends `changesNotSentForReview=true` and `changesInReviewBehavior=ERROR_IF_IN_REVIEW` so committing listing images can never cancel or submit an existing Play review.
- Android Publisher has no supported "list all apps" endpoint. The operator maps a local app to an explicit package name; listings (languages) and images are then read from an edit.
- HTTP 429 and `Retry-After` drive bounded backoff. Partial writes inside an uncommitted edit are discarded by deleting the edit.

## Decision

1. **Server-only adapter package.** `@appora/publish-core` contains deterministic plan/diff logic, typed provider adapters and the mock adapter. It imports `node:crypto` for signing and never enters a client bundle. Provider requests are made only from server modules.
2. **AES-256-GCM credential envelopes.** Connections store ciphertext, IV, auth tag and key version in separate columns. `APPORA_PUBLISH_ENCRYPTION_KEY` is required for live credentials in production; local development derives a development key from `AUTH_SECRET`. Listing APIs never return keys, ciphertext or tags. Rotation replaces the envelope and requires re-verification. Revocation clears the envelope, sets `revoked_at` and blocks future jobs.
3. **Separate feature flags.** `PUBLISHING_ENABLED` is the master switch. `PUBLISH_MODE=mock` exercises the same plan/runner path without credentials. Live mode additionally requires `APPLE_PUBLISH_ENABLED` or `GOOGLE_PUBLISH_ENABLED`. The integrations are shipped disabled until an authorized test account, scopes and a live verification are recorded.
4. **Immutable review plan with a confirmation hash.** The review endpoint reads the current remote inventory, builds a deterministic plan and hashes the canonical plan (export snapshot, app/listing, device groups, locales, operations and warnings). Creating a job requires that hash. If the remote listing or scope changes between review and confirmation the hash differs and the request is rejected.
5. **Scope is explicit and minimal.** A plan contains only the selected store, remote app, listing, device target, locales and export revision. Only `appScreenshots`, listing images and their ordering are mutated. No version submission, review submission, rollout, metadata text, pricing or release endpoint is called.
6. **Merge is the safe default; replace is visibly destructive.** Merge only adds missing screenshots and keeps unrelated remote files. Replace clears exactly the reviewed device/locale group before re-uploading in order. The review screen states that remote rollback is not automatic for deletes/replacements.
7. **Jobs are durable and lease-based.** `publish_jobs` stores the immutable request/plan; `publish_targets` stores per-group status. The runner claims queued jobs conditionally, verifies each export file's SHA-256 against the manifest before uploading, records per-target progress, backoffs on rate limits, reports partial failures, persists the resulting inventory and supports a manual retry that re-reads and re-reviews the listing.
8. **Credentials and audit are isolated from exports.** Project JSON, ZIPs, API responses and logs never include credential material. Creation, verification, rotation, revocation, app mapping, job creation/completion/failure and rate-limit events are appended to `audit_events`.
9. **No remote rollback promise.** A completed remote deletion/replacement cannot be undone automatically. The UI and job error text say so explicitly. Retrying a partial job first refreshes the inventory and rebuilds the plan so duplicate additions are avoided where possible.

## Consequences

- A workspace owner/admin can connect and revoke credentials; editors can review and publish within a mapped app. Manual export still works with no connection.
- Mock mode supports the full review screen, job lifecycle and tests, but it is not evidence of live provider compatibility.
- Live App Store Connect publishing needs a real key, an app version with the required screenshot sets, and a remote console check of order. Live Google publishing needs a service account with Play Console app access and permission to manage store listing assets.
- If accounts or approvals remain unavailable, the affected live integration stays disabled and this blocker must be carried into the Sprint 13 review rather than represented as verified.
