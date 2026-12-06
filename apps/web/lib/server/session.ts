import 'server-only';
import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth';
import { AuthenticationError, AuthorizationError } from '@/lib/server/errors';
import { findUserById, type SessionUser } from '@/lib/server/services/users';

export async function getSessionUser(): Promise<SessionUser | null> {
  const session = await auth();
  const id = session?.user?.id;
  if (!id) return null;
  const user = await findUserById(id);
  return user;
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect('/sign-in');
  return user;
}

export async function requireApiUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new AuthenticationError();
  return user;
}

/** Platform administration pages redirect signed-in non-admins to the workspace. */
export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.platformRole !== 'admin') redirect('/dashboard');
  return user;
}

export async function requireAdminApi(): Promise<SessionUser> {
  const user = await requireApiUser();
  if (user.platformRole !== 'admin') {
    throw new AuthorizationError('Administrator access is required.');
  }
  return user;
}

/** Cheap cookie-presence check for the proxy. It is UX only; pages re-check. */
export function hasSessionCookie(cookieHeader: string | null): boolean {
  if (!cookieHeader) return false;
  return /(?:^|;\s*)(?:__Secure-)?authjs\.session-token=/.test(cookieHeader);
}
