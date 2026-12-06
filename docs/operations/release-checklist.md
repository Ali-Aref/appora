# v1.0 release checklist (Gate M3)

## Engineering

- [ ] `pnpm lint`, `pnpm typecheck`, `pnpm test` and production build pass on the release commit.
- [ ] Full Playwright regression passes on Chrome, Firefox, Edge and Safari (desktop + mobile
      viewport) on a host with Chromium system libraries.
- [ ] `pnpm benchmark:renderer` results are attached to the release ticket.
- [ ] No unresolved critical/high security finding; dependency scan reviewed.
- [ ] Cross-workspace IDOR tests pass for apps, projects, releases, assets, exports, AI and admin.
- [ ] No known data-loss bug in autosave, draft recovery, conflict handling, release duplication
      or revision restore.
- [ ] Export sample verification: dimensions, format, ordering, locale directories and manifest.
- [ ] Worker failure drill: kill a worker mid-export, confirm bounded retry, no duplicate/corrupt
      ZIP, and a clear failed/stalled state.
- [ ] Backup created and restored in a rehearsal environment; rollback exercised.
- [ ] Security headers checked on the deployed origin; HSTS present only over TLS.
- [ ] `AI_ENABLED` and provider credentials reviewed; consent text and policy version approved.

## Product and content

- [ ] Representative usability session recorded (completion time, errors, SUS, quotes).
- [ ] Five-minute quick start marked measured or unverified; no fabricated claim on the site.
- [ ] Template QA sign-off for published sets; exceptions recorded.
- [ ] Store specs reviewed against current official sources; local vs external checks recorded.
- [ ] Copy review: no pricing/subscription/payment, fake testimonials, ratings or invented metrics.
- [ ] Privacy, deletion and support runbooks published internally.

## Operations

- [ ] Production topology (web + worker + PostgreSQL + Redis + shared/S3 storage + TLS/CDN).
- [ ] Secrets loaded from the platform secret manager; no defaults in production.
- [ ] Monitoring/alerts for health, queue stalls, export failures, worker memory and storage.
- [ ] Backup schedule and off-host retention configured.
- [ ] Incident contacts and escalation path published.
- [ ] Release tag created only after launch blockers pass.
