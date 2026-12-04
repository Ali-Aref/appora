'use client';

import { Button } from '@appora/ui';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[appora] unhandled route error', error.digest ?? error.message);
  }, [error]);

  return (
    <div className="grid min-h-dvh place-items-center bg-[var(--background)] px-6">
      <div className="max-w-md text-center">
        <span className="mx-auto grid size-10 place-items-center rounded-full bg-[var(--danger-soft)] text-[var(--danger)]">
          <AlertTriangle aria-hidden className="size-5" />
        </span>
        <h1 className="mt-5 text-2xl font-semibold tracking-[-0.03em] text-[var(--foreground)]">
          Something went wrong
        </h1>
        <p className="mt-2 text-[13px] leading-6 text-[var(--muted-foreground)]">
          The error was reported to the server console. Your committed work is not discarded by this
          screen; retry the route or return to the workspace.
        </p>
        {error.digest ? (
          <p className="mt-2 font-mono text-[10px] text-[var(--subtle-foreground)]">
            digest {error.digest}
          </p>
        ) : null}
        <div className="mt-6 flex justify-center gap-2">
          <Button onClick={reset} variant="secondary">
            <RotateCcw aria-hidden /> Try again
          </Button>
          <Button asChild>
            <a href="/dashboard">Go to dashboard</a>
          </Button>
        </div>
      </div>
    </div>
  );
}
