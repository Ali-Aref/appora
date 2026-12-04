import type { Metadata } from 'next';
import { Badge, Button, Panel, PanelBody } from '@appora/ui';
import { ArrowRight, LockKeyhole, Sparkles } from 'lucide-react';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Sign in',
};

export default function SignInPage() {
  return (
    <div className="w-full max-w-md">
      <div className="mb-8">
        <Badge variant="accent">Sprint 02</Badge>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.035em] text-[var(--foreground)]">
          Sign in to Appora
        </h1>
        <p className="mt-2 text-[13px] leading-6 text-[var(--muted-foreground)]">
          Authentication, sessions and workspace access are the first task of the next sprint. This
          page is intentionally honest about the boundary instead of accepting fake credentials.
        </p>
      </div>

      <Panel>
        <PanelBody className="space-y-4">
          <div className="flex items-start gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] p-3">
            <LockKeyhole aria-hidden className="mt-0.5 size-4 text-[var(--accent)]" />
            <div>
              <p className="text-[12px] font-medium text-[var(--foreground)]">
                What is being built next
              </p>
              <ul className="mt-1.5 space-y-1 text-[11px] leading-5 text-[var(--muted-foreground)]">
                <li>Auth.js sessions with protected route groups</li>
                <li>Workspace membership checks on every request</li>
                <li>Account creation, sign-out and recovery via the identity provider</li>
              </ul>
            </div>
          </div>

          <Button asChild variant="secondary" className="w-full justify-between">
            <Link href="/studio">
              Continue to the fixture studio
              <ArrowRight aria-hidden />
            </Link>
          </Button>
          <Button asChild variant="ghost" className="w-full justify-between">
            <Link href="/">
              Back to the public site
              <Sparkles aria-hidden />
            </Link>
          </Button>
        </PanelBody>
      </Panel>

      <p className="mt-6 text-center text-[11px] text-[var(--muted-foreground)]">
        No passwords are collected on this page. No fake authentication is performed.
      </p>
    </div>
  );
}
