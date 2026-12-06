import 'server-only';
import { RateLimitError } from './errors';

type Bucket = {
  hits: number[];
  updatedAt: number;
};

type RateLimitGlobal = typeof globalThis & {
  __apporaRateLimits?: Map<string, Bucket>;
};

const store = (() => {
  const global = globalThis as RateLimitGlobal;
  global.__apporaRateLimits ??= new Map<string, Bucket>();
  return global.__apporaRateLimits;
})();

const MAX_KEYS = 20_000;
let lastSweep = 0;

function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, bucket] of store) {
    if (now - bucket.updatedAt > 60 * 60 * 1000) store.delete(key);
  }
  if (store.size > MAX_KEYS) {
    const overflow = store.size - MAX_KEYS;
    let removed = 0;
    for (const key of store.keys()) {
      store.delete(key);
      removed += 1;
      if (removed >= overflow) break;
    }
  }
}

export type RateLimitOptions = {
  /** Stable, non-secret key such as `export:user:usr_123`. */
  key: string;
  limit: number;
  windowMs: number;
  message?: string;
};

export type RateLimitResult = {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
};

/**
 * In-process sliding-window limiter. It is an operational safety limit, not a
 * billing tier. Deployments with multiple instances should also configure proxy
 * or gateway limits; Redis-backed counters can replace this module later.
 */
export function checkRateLimit(options: RateLimitOptions, now = Date.now()): RateLimitResult {
  sweep(now);
  const windowStart = now - options.windowMs;
  const bucket = store.get(options.key) ?? { hits: [], updatedAt: now };
  bucket.hits = bucket.hits.filter((timestamp) => timestamp > windowStart);
  bucket.updatedAt = now;
  const allowed = bucket.hits.length < options.limit;
  if (allowed) bucket.hits.push(now);
  store.set(options.key, bucket);
  const oldest = bucket.hits[0] ?? now;
  const retryAfterSeconds = allowed
    ? 0
    : Math.max(1, Math.ceil((oldest + options.windowMs - now) / 1000));
  return {
    allowed,
    remaining: Math.max(0, options.limit - bucket.hits.length),
    retryAfterSeconds,
  };
}

export function enforceRateLimit(options: RateLimitOptions): RateLimitResult {
  const result = checkRateLimit(options);
  if (!result.allowed) {
    throw new RateLimitError(result.retryAfterSeconds, options.message);
  }
  return result;
}

/** Best-effort client address for unauthenticated actions (sign-up/sign-in). */
export function clientAddress(headers: Headers): string {
  const forwarded = headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]?.trim() ?? 'unknown';
  return headers.get('x-real-ip') ?? 'unknown';
}

export function resetRateLimitsForTests(): void {
  store.clear();
  lastSweep = 0;
}
