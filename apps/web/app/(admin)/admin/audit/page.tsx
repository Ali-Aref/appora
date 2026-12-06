import type { Metadata } from 'next';
import { Badge } from '@appora/ui';
import { ShieldCheck } from 'lucide-react';
import { AdminPageHeader, AdminPanel } from '@/components/admin/admin-ui';
import { requireAdmin } from '@/lib/server/session';
import { listAuditEvents } from '@/lib/server/services/audit';

export const metadata: Metadata = { title: 'Audit log' };

export default async function AdminAuditPage() {
  await requireAdmin();
  const events = await listAuditEvents(200);

  return (
    <div>
      <AdminPageHeader
        title="Audit log"
        description="Append-only record of template publication, specification versions, device metadata, role changes, content edits and explicit private-capture access. Events cannot be edited from this console."
        actions={
          <Badge variant="outline" className="gap-1">
            <ShieldCheck aria-hidden className="size-3" /> {events.length} events
          </Badge>
        }
      />

      <AdminPanel
        className="mt-6"
        title="Events"
        description="Newest first. Metadata is stored as JSON and rendered as escaped text."
      >
        {events.length === 0 ? (
          <p className="text-[12px] text-[var(--muted-foreground)]">No events recorded yet.</p>
        ) : (
          <div className="space-y-2">
            {events.map((event) => (
              <div key={event.id} className="rounded-lg border border-[var(--border)] px-3 py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="font-mono text-[9px]">
                      {event.action}
                    </Badge>
                    <span className="text-[10px] text-[var(--muted-foreground)]">
                      {event.entityType}
                      {event.entityId ? ` · ${event.entityId}` : ''}
                    </span>
                  </div>
                  <span className="text-[10px] text-[var(--subtle-foreground)]">
                    {event.createdAt.toLocaleString()}
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-5 text-[var(--foreground)]">
                  {event.summary}
                </p>
                <p className="mt-0.5 text-[10px] text-[var(--muted-foreground)]">
                  {event.actorEmail ?? 'system'}
                  {Object.keys(event.metadata).length > 0
                    ? ` · ${JSON.stringify(event.metadata)}`
                    : ''}
                </p>
              </div>
            ))}
          </div>
        )}
      </AdminPanel>
    </div>
  );
}
