'use client';

import { Alert, Button, Field, Input } from '@appora/ui';
import Link from 'next/link';
import { useActionState } from 'react';
import {
  signInAction,
  signUpAction,
  type AuthActionState,
} from '@/app/(auth)/actions';

export function AuthForm({
  mode,
  callbackUrl = '/dashboard',
}: {
  mode: 'sign-in' | 'sign-up';
  callbackUrl?: string;
}) {
  const action = mode === 'sign-in' ? signInAction : signUpAction;
  const [state, formAction, pending] = useActionState<AuthActionState, FormData>(action, null);
  const isSignUp = mode === 'sign-up';

  return (
    <form action={formAction} className="space-y-4" noValidate>
      {state?.error ? <Alert variant="danger">{state.error}</Alert> : null}

      {isSignUp ? (
        <Field
          label="Your name"
          htmlFor="name"
          error={state?.fieldErrors?.name?.[0]}
        >
          <Input
            id="name"
            name="name"
            autoComplete="name"
            required
            aria-invalid={Boolean(state?.fieldErrors?.name)}
          />
        </Field>
      ) : null}

      <Field label="Email" htmlFor="email" error={state?.fieldErrors?.email?.[0]}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          aria-invalid={Boolean(state?.fieldErrors?.email)}
        />
      </Field>

      <Field
        label="Password"
        htmlFor="password"
        error={state?.fieldErrors?.password?.[0]}
        hint={isSignUp ? 'At least 10 characters with a letter and a number.' : undefined}
      >
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete={isSignUp ? 'new-password' : 'current-password'}
          required
          minLength={isSignUp ? 10 : undefined}
          aria-invalid={Boolean(state?.fieldErrors?.password)}
        />
      </Field>

      <input type="hidden" name="callbackUrl" value={callbackUrl} />

      <Button type="submit" variant="primary" className="w-full" loading={pending}>
        {isSignUp ? 'Create account' : 'Sign in'}
      </Button>

      <p className="text-center text-[11px] leading-5 text-[var(--muted-foreground)]">
        {isSignUp ? (
          <>
            Already have an account?{' '}
            <Link className="font-medium text-[var(--accent)] hover:underline" href="/sign-in">
              Sign in
            </Link>
          </>
        ) : (
          <>
            New to Appora?{' '}
            <Link className="font-medium text-[var(--accent)] hover:underline" href="/sign-up">
              Create an account
            </Link>
          </>
        )}
      </p>
    </form>
  );
}
