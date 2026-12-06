import type { Metadata } from 'next';
import { Badge } from '@appora/ui';
import { Sparkles } from 'lucide-react';
import { AdminPageHeader, AdminPanel, StatCard, StatusBadge } from '@/components/admin/admin-ui';
import { requireAdmin } from '@/lib/server/session';
import { adminAiUsage, aiStatus } from '@/lib/server/services/ai';

export const metadata: Metadata = { title: 'AI usage' };

export const dynamic = 'force-dynamic';

export default async function AdminAiPage() {
  await requireAdmin();
  const [status, rows] = await Promise.all([Promise.resolve(aiStatus()), adminAiUsage()]);
  const requests = rows.reduce((sum, row) => sum + row.requests, 0);
  const failures = rows.reduce((sum, row) => sum + row.failures, 0);
  const promptTokens = rows.reduce((sum, row) => sum + row.promptTokens, 0);
  const completionTokens = rows.reduce((sum, row) => sum + row.completionTokens, 0);

  return (
    <div>
      <AdminPageHeader
        title="AI usage"
        description="Provider-independent AI assistance is optional and consent-gated. Usage rows contain feature, provider, model, status and token counts; prompt text and capture bytes are not stored."
        actions={
          <Badge variant="outline" className="gap-1">
            <Sparkles aria-hidden className="size-3" />{' '}
            {status.enabled ? status.provider : 'disabled'}
          </Badge>
        }
      />

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Requests" value={requests} />
        <StatCard label="Failures / blocked" value={failures} />
        <StatCard label="Prompt tokens" value={promptTokens} />
        <StatCard label="Completion tokens" value={completionTokens} />
      </div>

      <AdminPanel
        className="mt-5"
        title="Configuration"
        description="No keys or prompt contents are shown on this page."
      >
        <div className="grid gap-2 text-[11px] sm:grid-cols-2">
          <p className="rounded-md border border-[var(--border)] px-3 py-2">
            <span className="text-[var(--muted-foreground)]">Provider</span>{' '}
            <StatusBadge status={status.enabled ? status.provider : 'disabled'} />
            <span className="ml-2 text-[var(--muted-foreground)]">{status.model}</span>
          </p>
          <p className="rounded-md border border-[var(--border)] px-3 py-2">
            <span className="text-[var(--muted-foreground)]">Consent</span>{' '}
            {status.consentRequired
              ? 'required per workspace member'
              : 'operator-configured optional'}
          </p>
          <p className="rounded-md border border-[var(--border)] px-3 py-2">
            <span className="text-[var(--muted-foreground)]">Policy</span> {status.policyVersion}
          </p>
          <p className="rounded-md border border-[var(--border)] px-3 py-2">
            <span className="text-[var(--muted-foreground)]">Transport</span>{' '}
            {status.remote
              ? 'remote OpenAI-compatible endpoint'
              : 'on-device deterministic provider'}
          </p>
        </div>
      </AdminPanel>

      <AdminPanel
        className="mt-5"
        title="Recent usage by workspace"
        description="Aggregated from the most recent 20,000 events. Use this to spot failing providers or unexpected usage."
      >
        {rows.length === 0 ? (
          <p className="text-[11px] text-[var(--muted-foreground)]">No AI requests recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="text-[var(--muted-foreground)]">
                <tr className="border-b border-[var(--border)]">
                  <th className="py-2 pr-3 font-medium">Workspace</th>
                  <th className="py-2 pr-3 font-medium">Feature</th>
                  <th className="py-2 pr-3 font-medium">Provider</th>
                  <th className="py-2 pr-3 font-medium">Requests</th>
                  <th className="py-2 pr-3 font-medium">Failures</th>
                  <th className="py-2 pr-3 font-medium">Tokens</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={`${row.workspaceId}:${row.feature}:${row.provider}:${row.model}`}
                    className="border-b border-[var(--border)] last:border-0"
                  >
                    <td className="py-2 pr-3 font-mono text-[10px]">{row.workspaceId}</td>
                    <td className="py-2 pr-3">{row.feature}</td>
                    <td className="py-2 pr-3">
                      {row.provider} · {row.model}
                    </td>
                    <td className="py-2 pr-3 tabular-nums">{row.requests}</td>
                    <td className="py-2 pr-3 tabular-nums">{row.failures}</td>
                    <td className="py-2 pr-3 tabular-nums">
                      {row.promptTokens + row.completionTokens}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminPanel>
    </div>
  );
}
