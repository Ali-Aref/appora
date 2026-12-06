import 'server-only';
import { env } from '@/lib/env';
import { ApiError } from './errors';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function isUnsafeMethod(method: string): boolean {
  return UNSAFE_METHODS.has(method.toUpperCase());
}

function allowedOrigins(): Set<string> {
  const origins = new Set<string>();
  try {
    origins.add(new URL(env.APP_URL).origin);
  } catch {
    // APP_URL is validated at boot; this is defensive only.
  }
  return origins;
}

/**
 * Cookie-authenticated mutations must come from the application origin.
 * Server Actions have a framework-level check; this covers Route Handlers and
 * any upload endpoint with a non-JSON body.
 */
export function assertSameOrigin(request: Request): void {
  if (!isUnsafeMethod(request.method)) return;
  const origin = request.headers.get('origin');
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite === 'cross-site') {
    throw new ApiError(403, 'CROSS_ORIGIN_REQUEST', 'Cross-origin mutations are not allowed.');
  }
  if (!origin) {
    // Non-browser clients (CLI/API tokens) are allowed here. Session cookies
    // are SameSite=Lax and the server still authorises every resource.
    return;
  }
  const allowed = allowedOrigins();
  if (!allowed.has(origin)) {
    throw new ApiError(403, 'CROSS_ORIGIN_REQUEST', 'The request origin is not allowed.');
  }
}
