import type { Metadata } from 'next';
import { Badge, Panel, PanelBody } from '@appora/ui';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { AuthForm } from '@/components/auth-form';

export const metadata: Metadata = {
  title: 'Create account',
};

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ callbackUrl?: string | string[] }>;
}) {
  const params = await searchParams;
  const raw = Array.isArray(params.callbackUrl) ? params.callbackUrl[0] : params.callbackUrl;
  const callbackUrl = raw && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/dashboard';
  return (
    <div className="w-full max-w-md">
      <div className="mb-8">
        <Badge variant="accent">New workspace</Badge>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-[var(--foreground)]">
          Create your Appora account
        </h1>
        <p className="mt-2 text-[13px] leading-6 text-[var(--muted-foreground)]">
          You get a private workspace, a starter app and a persisted screenshot project. No credit
          card and no subscription.
        </p>
      </div>

      <Panel>
        <PanelBody>
          <AuthForm mode="sign-up" callbackUrl={callbackUrl} />
        </PanelBody>
      </Panel>

      <p className="mt-6 text-center text-[11px] text-[var(--muted-foreground)]">
        <Link href="/" className="inline-flex items-center gap-1 hover:underline">
          <ArrowLeft aria-hidden className="size-3" /> Back to the public site
        </Link>
      </p>
    </div>
  );
}
