import {
  Alert,
  Badge,
  Panel,
  PanelBody,
  PanelDescription,
  PanelHeader,
  PanelTitle,
} from '@appora/ui';

export function AdminPageHeader({
  eyebrow = 'Administration',
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <Badge variant="accent">{eyebrow}</Badge>
        <h1 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-[var(--foreground)]">
          {title}
        </h1>
        <p className="mt-2 max-w-3xl text-[13px] leading-6 text-[var(--muted-foreground)]">
          {description}
        </p>
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function AdminNotice({ notice, error }: { notice?: string; error?: string }) {
  if (!notice && !error) return null;
  return (
    <div className="mt-5">
      {error ? (
        <Alert variant="danger" title="Action failed">
          {error}
        </Alert>
      ) : (
        <Alert variant="success" title="Saved">
          {notice}
        </Alert>
      )}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const variant =
    status === 'published' || status === 'completed'
      ? 'success'
      : status === 'failed' || status === 'archived'
        ? 'danger'
        : status === 'processing' || status === 'review'
          ? 'warning'
          : 'neutral';
  return (
    <Badge variant={variant} className="capitalize">
      {status}
    </Badge>
  );
}

export function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string | number;
  hint?: string;
}) {
  return (
    <Panel>
      <PanelBody>
        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--subtle-foreground)]">
          {label}
        </p>
        <p className="mt-2 font-mono text-2xl tabular-nums text-[var(--foreground)]">{value}</p>
        {hint ? <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">{hint}</p> : null}
      </PanelBody>
    </Panel>
  );
}

export function AdminPanel({
  title,
  description,
  actions,
  children,
  className,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Panel className={className}>
      <PanelHeader>
        <div>
          <PanelTitle>{title}</PanelTitle>
          {description ? <PanelDescription>{description}</PanelDescription> : null}
        </div>
        {actions}
      </PanelHeader>
      <PanelBody>{children}</PanelBody>
    </Panel>
  );
}

export function FormRow({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid gap-1">
      <label htmlFor={htmlFor} className="text-[11px] font-medium text-[var(--foreground)]">
        {label}
      </label>
      {children}
      {hint ? <p className="text-[10px] text-[var(--muted-foreground)]">{hint}</p> : null}
    </div>
  );
}

export const fieldClass =
  'flex h-9 w-full rounded-md border border-[var(--border)] bg-[var(--surface)] px-2.5 text-[12px] text-[var(--foreground)] outline-none focus-visible:border-[var(--accent)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]';
