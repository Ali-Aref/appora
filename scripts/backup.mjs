#!/usr/bin/env node
import { mkdir, access, stat } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';

const dataDir = path.resolve(process.env.APPORA_DATA_DIR ?? '.data');
const outDir = path.resolve(process.env.APPORA_BACKUP_DIR ?? 'backups');
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const target = path.join(outDir, `appora-${stamp}.tar.gz`);

async function exists(value) {
  try {
    await access(value);
    return true;
  } catch {
    return false;
  }
}

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'inherit' });
    child.on('error', reject);
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`${command} exited ${code}`)),
    );
  });
}

await mkdir(outDir, { recursive: true, mode: 0o700 });

if (process.env.DATABASE_URL) {
  const dump = path.join(outDir, `appora-${stamp}.sql.gz`);
  console.info(`[backup] pg_dump ${new URL(process.env.DATABASE_URL).host}`);
  await run('bash', ['-c', `pg_dump "$DATABASE_URL" | gzip -9 > "${dump}"`]);
  if (await exists(dataDir)) {
    console.info('[backup] archiving private assets alongside the database dump');
    await run('tar', ['-czf', target, '-C', path.dirname(dataDir), path.basename(dataDir)]);
  }
  console.info(`[backup] database dump: ${dump}`);
  if (await exists(target)) console.info(`[backup] private data archive: ${target}`);
} else {
  if (!(await exists(dataDir))) {
    console.error(`[backup] ${dataDir} does not exist. Nothing to back up.`);
    process.exit(1);
  }
  const info = await stat(dataDir);
  if (!info.isDirectory()) {
    console.error(`[backup] ${dataDir} is not a directory.`);
    process.exit(1);
  }
  console.info(`[backup] archiving ${dataDir}`);
  await run('tar', ['-czf', target, '-C', path.dirname(dataDir), path.basename(dataDir)]);
  console.info(`[backup] wrote ${target}`);
  console.info('[backup] record the archive checksum in the incident log and copy it off-host.');
}
