#!/usr/bin/env node
import { access, mkdir, rename } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import path from 'node:path';

const archive = process.argv[2];
const confirm = process.argv.includes('--confirm');
const dataDir = path.resolve(process.env.APPORA_DATA_DIR ?? '.data');

if (!archive) {
  console.error('Usage: node scripts/restore.mjs <backup.tar.gz> [--confirm]');
  process.exit(1);
}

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

if (!(await exists(archive))) {
  console.error(`[restore] ${archive} does not exist.`);
  process.exit(1);
}
if (!confirm) {
  console.info(
    `[restore] Dry run. This would replace ${dataDir} with ${archive}. Re-run with --confirm in a rehearsal environment.`,
  );
  process.exit(0);
}

const safety = `${dataDir}.pre-restore-${Date.now()}`;
if (await exists(dataDir)) {
  console.info(`[restore] moving current data to ${safety}`);
  await rename(dataDir, safety);
}
await mkdir(dataDir, { recursive: true, mode: 0o700 });
console.info(`[restore] extracting ${archive}`);
await run('tar', ['-xzf', archive, '-C', dataDir, '--strip-components=1']);
console.info(
  '[restore] complete. Start the app, run /api/health, then verify a project and export.',
);
console.info('[restore] keep the pre-restore directory until the drill is signed off.');
