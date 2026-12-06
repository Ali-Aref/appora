'use client';

import { AlertTriangle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { detectBrowserSupport, type BrowserSupport } from '@/lib/browser-support';

export function BrowserSupportNotice() {
  const [support, setSupport] = useState<BrowserSupport | null>(null);

  useEffect(() => {
    setSupport(detectBrowserSupport());
  }, []);

  if (!support || (support.supported && support.warnings.length === 0)) return null;

  return (
    <div
      role="status"
      className="border-[var(--warning)]/30 flex flex-wrap items-center gap-x-2 gap-y-1 border-b bg-[var(--warning-soft)] px-3 py-2 text-[11px] text-[var(--warning)]"
    >
      <AlertTriangle aria-hidden className="size-3.5 shrink-0" />
      <span>
        {support.supported
          ? `${support.browser} may differ in: ${support.warnings.join(', ')}.`
          : `This browser is missing: ${support.missing.join(', ')}. Editing may not work reliably.`}{' '}
        Chrome, Edge, Firefox and Safari at current versions are supported. Export remains
        available.
      </span>
    </div>
  );
}
