import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
let cached: Promise<string> | null = null;

/**
 * Bundles the renderer browser entry for injection into a headless Chromium
 * page. This guarantees the worker executes the same renderer source as the
 * Next.js client, not a copy.
 */
export function getRendererBrowserBundle(): Promise<string> {
  if (cached) return cached;
  cached = (async () => {
    const entry = require.resolve('@appora/renderer/browser-entry');
    const result = await build({
      entryPoints: [entry],
      bundle: true,
      write: false,
      format: 'iife',
      platform: 'browser',
      target: ['chrome120'],
      sourcemap: false,
      logLevel: 'silent',
      define: {
        'process.env.NODE_ENV': '"production"',
      },
    });
    const output = result.outputFiles?.[0];
    if (!output) throw new Error('esbuild produced no renderer bundle.');
    return output.text;
  })();
  return cached;
}
