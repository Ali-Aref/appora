#!/usr/bin/env node
/**
 * Copies the pinned webfont files used by both the browser renderer and the
 * headless worker into apps/web/public/fonts. Keeping one physical copy is
 * what makes browser/worker golden-image parity possible: both paths load the
 * exact same woff2 bytes and never rely on a system font fallback.
 *
 * Run with: pnpm fonts:setup
 */
import { createRequire } from 'node:module';
import { copyFile, mkdir, readdir, writeFile, access } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const root = dirname(dirname(fileURLToPath(import.meta.url)));
const outDir = join(root, 'apps/web/public/fonts');

const sources = [
  {
    package: '@fontsource-variable/inter',
    family: 'Inter',
    match: /latin-wght-normal\.woff2$/,
    output: 'inter-latin-wght-normal.woff2',
    weight: '100 900',
    style: 'normal',
    scripts: ['latin', 'latin-ext'],
  },
  {
    package: '@fontsource/noto-sans-arabic',
    family: 'Noto Sans Arabic',
    match: /arabic-400-normal\.woff2$/,
    output: 'noto-sans-arabic-400.woff2',
    weight: '400',
    style: 'normal',
    scripts: ['arabic', 'persian', 'pashto'],
  },
  {
    package: '@fontsource/noto-sans-arabic',
    family: 'Noto Sans Arabic',
    match: /arabic-600-normal\.woff2$/,
    output: 'noto-sans-arabic-600.woff2',
    weight: '600',
    style: 'normal',
    scripts: ['arabic', 'persian', 'pashto'],
  },
  {
    package: '@fontsource/noto-sans-arabic',
    family: 'Noto Sans Arabic',
    match: /arabic-700-normal\.woff2$/,
    output: 'noto-sans-arabic-700.woff2',
    weight: '700',
    style: 'normal',
    scripts: ['arabic', 'persian', 'pashto'],
  },
];

async function exists(path) {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function packageDir(name) {
  const manifest = require.resolve(`${name}/package.json`);
  return dirname(manifest);
}

await mkdir(outDir, { recursive: true });
const manifest = [];

for (const source of sources) {
  const dir = await packageDir(source.package);
  const filesDir = join(dir, 'files');
  const files = await readdir(filesDir);
  const match = files.find((file) => source.match.test(file));
  if (!match) {
    throw new Error(
      `Could not find ${source.match} in ${filesDir}. The font package layout changed; update scripts/setup-fonts.mjs.`,
    );
  }
  await copyFile(join(filesDir, match), join(outDir, source.output));
  manifest.push({
    family: source.family,
    weight: source.weight,
    style: source.style,
    file: source.output,
    scripts: source.scripts,
    sourcePackage: `${source.package}@5.x`,
  });
}

const licenseCandidates = [
  ['@fontsource-variable/inter', 'LICENSE'],
  ['@fontsource/noto-sans-arabic', 'LICENSE'],
];
const licenseTexts = [];
for (const [pkg, file] of licenseCandidates) {
  const dir = await packageDir(pkg);
  const licensePath = join(dir, file);
  if (await exists(licensePath)) {
    const { readFile } = await import('node:fs/promises');
    licenseTexts.push(`${pkg}\n${'='.repeat(pkg.length)}\n\n${await readFile(licensePath, 'utf8')}`);
  }
}
await writeFile(
  join(outDir, 'LICENSES.txt'),
  `${licenseTexts.join('\n\n')}\n\nBoth font families are licensed under the SIL Open Font License 1.1.\n`,
);

await writeFile(join(outDir, 'manifest.json'), `${JSON.stringify({ generatedAt: null, fonts: manifest }, null, 2)}\n`);

console.info(`[fonts] copied ${manifest.length} font files to apps/web/public/fonts`);
