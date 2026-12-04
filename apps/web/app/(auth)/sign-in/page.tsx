import type { Metadata } from 'next';
import { Alert, Badge, Panel, PanelBody } from '@appora/ui';
import { ArrowRight, FlaskConical, KeyRound } from 'lucide-react';
import Link from 'next/link';
import { AuthForm } from '@/components/auth-form';

export const metadata: Metadata = {
  title: 'Sign in',
};

function safeCallback(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value;
  if (!raw || !raw.startsWith('/') || raw.startsWith('//')) return '/dashboard';
  return raw;
}

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[] }>;
}) {
  const params = await searchParams;
  return (
    <div className="w-full max-w-md">
      <div className="mb-8">
        <Badge variant="accent">Workspace access</Badge>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-[var(--foreground)]">
          Sign in to Appora
        </h1>
        <p className="mt-2 text-[13px] leading-6 text-[var(--muted-foreground)]">
          Your apps, projects, captures and design revisions are private to your workspace.
        </p>
      </div>

      <Panel>
        <PanelBody className="space-y-5">
          <AuthForm mode="sign-in" callbackUrl={safeCallback(params.callbackUrl)} />
          <Alert variant="info" title="Development credentials">
            Email and password are the local development identity provider. Account recovery is
            delegated to the managed OIDC provider when one is configured; no fake reset flow is
            shown here.
          </Alert>
        </PanelBody>
      </Panel>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-[11px] text-[var(--muted-foreground)]">
        <Link
          href="/studio"
          className="inline-flex items-center gap-1 font-medium text-[var(--accent)] hover:underline"
        >
          <FlaskConical aria-hidden className="size-3" /> Renderer demo
        </Link>
        <span aria-hidden>·</span>
        <Link href="/" className="inline-flex items-center gap-1 hover:underline">
          Public site <ArrowRight aria-hidden className="size-3" />
        </Link>
        <span aria-hidden>·</span>
        <span className="inline-flex items-center gap-1">
          <KeyRound aria-hidden className="size-3" /> JWT session
        </span>
      </div>
    </div>
  );
}
