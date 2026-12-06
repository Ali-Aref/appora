'use server';

import { signInSchema, signUpSchema } from '@appora/contracts';
import { AuthError } from 'next-auth';
import { headers } from 'next/headers';
import { auth, signIn, signOut } from '@/lib/auth';
import { env } from '@/lib/env';
import { checkRateLimit, clientAddress } from '@/lib/server/rate-limit';
import { createUserWithWorkspace } from '@/lib/server/services/users';

export type AuthActionState = {
  error?: string;
  fieldErrors?: Record<string, string[] | undefined>;
} | null;

function safeCallback(value: FormDataEntryValue | null): string {
  if (typeof value !== 'string') return '/dashboard';
  if (!value.startsWith('/') || value.startsWith('//')) return '/dashboard';
  return value;
}

function messageFor(error: unknown): string {
  if (error instanceof AuthError) {
    if (error.type === 'CredentialsSignin') return 'Email or password is incorrect.';
    return 'Could not sign in. Try again.';
  }
  return error instanceof Error ? error.message : 'An unexpected error occurred.';
}

export async function signInAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = signInSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });
  if (!parsed.success) {
    return {
      error: 'Check your email and password.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }
  const address = clientAddress(await headers());
  const limit = checkRateLimit({
    key: `auth:sign-in:${address}:${parsed.data.email}`,
    limit: env.APPORA_AUTH_RATE_LIMIT,
    windowMs: 15 * 60 * 1000,
  });
  if (!limit.allowed) {
    return { error: `Too many sign-in attempts. Try again in ${limit.retryAfterSeconds} seconds.` };
  }
  try {
    await signIn('credentials', {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: safeCallback(formData.get('callbackUrl')),
    });
    return null;
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: messageFor(error) };
    }
    throw error;
  }
}

export async function signUpAction(
  _previous: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const parsed = signUpSchema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    password: formData.get('password'),
  });
  if (!parsed.success) {
    return {
      error: 'Check the highlighted fields.',
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }
  const address = clientAddress(await headers());
  const limit = checkRateLimit({
    key: `auth:sign-up:${address}`,
    limit: Math.max(1, Math.min(10, env.APPORA_AUTH_RATE_LIMIT)),
    windowMs: 60 * 60 * 1000,
  });
  if (!limit.allowed) {
    return {
      error: `Too many account creation attempts. Try again in ${limit.retryAfterSeconds} seconds.`,
    };
  }
  try {
    await createUserWithWorkspace(parsed.data);
  } catch (error) {
    return { error: messageFor(error) };
  }
  try {
    await signIn('credentials', {
      email: parsed.data.email,
      password: parsed.data.password,
      redirectTo: safeCallback(formData.get('callbackUrl')),
    });
    return null;
  } catch (error) {
    if (error instanceof AuthError) {
      return { error: 'Account created. Sign in to continue.' };
    }
    throw error;
  }
}

export async function signOutAction(): Promise<void> {
  const session = await auth();
  if (session) {
    await signOut({ redirectTo: '/' });
  }
}
