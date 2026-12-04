'use client';

import { Toaster as SonnerToaster, toast } from 'sonner';

export function Toaster({ theme }: { theme?: 'light' | 'dark' | 'system' }) {
  return (
    <SonnerToaster
      theme={theme}
      position="bottom-right"
      closeButton
      toastOptions={{
        classNames: {
          toast:
            'border border-[var(--border)] bg-[var(--surface-overlay)] text-[var(--foreground)] shadow-[var(--shadow-lg)]',
          description: 'text-[var(--muted-foreground)]',
          actionButton: 'bg-[var(--accent)] text-[var(--accent-foreground)]',
          cancelButton: 'bg-[var(--surface-muted)] text-[var(--foreground)]',
        },
      }}
    />
  );
}

export { toast };
export type { ToasterProps } from 'sonner';
