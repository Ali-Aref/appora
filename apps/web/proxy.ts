import { NextResponse, type NextRequest } from 'next/server';

/** Cheap cookie-presence check. Pages and actions re-check the session. */
function hasSessionCookie(cookieHeader: string | null): boolean {
  if (!cookieHeader) return false;
  return /(?:^|;\s*)(?:__Secure-)?authjs\.session-token=/.test(cookieHeader);
}

/**
 * UX-only redirects. The authoritative session and membership checks live in
 * server-only data access used by every page, Server Action and Route Handler.
 */
function requestOriginAllowed(request: NextRequest): boolean {
  const fetchSite = request.headers.get('sec-fetch-site');
  if (fetchSite === 'cross-site') return false;
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    const originUrl = new URL(origin);
    const forwardedHost = request.headers.get('x-forwarded-host');
    const host = forwardedHost ?? request.headers.get('host') ?? request.nextUrl.host;
    return originUrl.host === host;
  } catch {
    return false;
  }
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const unsafe = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(request.method.toUpperCase());

  if (pathname.startsWith('/api/') && unsafe && !requestOriginAllowed(request)) {
    return NextResponse.json(
      {
        error: { code: 'CROSS_ORIGIN_REQUEST', message: 'Cross-origin mutations are not allowed.' },
      },
      { status: 403 },
    );
  }

  if (
    (pathname.startsWith('/dashboard') || pathname.startsWith('/admin')) &&
    !hasSessionCookie(request.headers.get('cookie'))
  ) {
    const url = request.nextUrl.clone();
    url.pathname = '/sign-in';
    url.search = `?callbackUrl=${encodeURIComponent(`${pathname}${search}`)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*', '/admin/:path*', '/api/:path*'],
};
