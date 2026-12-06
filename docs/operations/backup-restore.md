# Backup and restore drill

The backup script covers PostgreSQL (when `DATABASE_URL` is set), the local PGlite
directory and the private object store (`APPORA_DATA_DIR`). It writes archives under
`APPORA_BACKUP_DIR` (default `backups/`).

## Create a backup

```bash
pnpm backup
```

- With `DATABASE_URL`: writes `backups/appora-<timestamp>.sql.gz` via `pg_dump` and, when
  the private data directory exists, `backups/appora-<timestamp>.tar.gz`.
- Without `DATABASE_URL`: writes a single `.tar.gz` containing `.data` (PGlite plus assets).

Copy the archive off-host, record its checksum and encryption status, and restrict access.
The repository `.gitignore` excludes `backups/`.

## Restore in a rehearsal environment

Never restore over production without a signed change window.

```bash
node scripts/restore.mjs backups/appora-<timestamp>.tar.gz        # dry run
node scripts/restore.mjs backups/appora-<timestamp>.tar.gz --confirm
```

The script moves the current `APPORA_DATA_DIR` aside to
`.data.pre-restore-<timestamp>` before extracting. For PostgreSQL, restore the SQL dump
into a fresh database and point a staging web process at it:

```bash
gunzip -c backups/appora-<timestamp>.sql.gz | psql "$STAGING_DATABASE_URL"
```

## Drill evidence to record

1. Archive path, checksum, creation time and operator.
2. Restore host and database/storage destination.
3. `/api/health` result.
4. One project opens, its latest revision matches, one private capture decrypts and loads.
5. One completed export ZIP downloads and its manifest checksums match.
6. Rollback (old release) or forward-fix decision and sign-off.

Repeat at least quarterly and before a major release. A backup that has never been restored
is treated as unverified.

## Drill log

| Date       | Scope                                                                                      | Result                                                                                                                                                  |
| ---------- | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-06 | Local `APPORA_DATA_DIR` archive (simulated PGlite + asset bytes) → fresh restore directory | Pass: archive created, dry run and `--confirm` restore completed, both simulated files matched. Production PostgreSQL/S3 provider drill still required. |
