import Link from 'next/link';
import { BrandWordmark } from './brand';

export function SiteFooter() {
  return (
    <footer className="border-t border-[var(--border)] bg-[var(--surface)]">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-5 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="space-y-3">
          <BrandWordmark />
          <p className="max-w-xs text-[13px] leading-6 text-[var(--muted-foreground)]">
            A focused studio for App Store and Google Play screenshots. Built in the open, sprint by
            sprint.
          </p>
        </div>
        <FooterColumn
          title="Product"
          links={[
            { href: '/templates', label: 'Template gallery' },
            { href: '/devices', label: 'Device frames' },
            { href: '/store-sizes', label: 'Store sizes' },
            { href: '/tools', label: 'Free tools' },
            { href: '/docs', label: 'Documentation' },
          ]}
        />
        <FooterColumn
          title="Tools"
          links={[
            { href: '/tools/validator', label: 'Dimension validator' },
            { href: '/tools/convert', label: 'PNG / JPEG converter' },
            { href: '/tools/mockup', label: 'Device mockup maker' },
            { href: '/local', label: 'Local-only studio' },
          ]}
        />
        <FooterColumn
          title="Project"
          links={[
            { href: '/design-system', label: 'Design system' },
            { href: '/lab/render/phone', label: 'Render lab' },
            { href: '/lab/rtl', label: 'RTL lab' },
            { href: '/sign-in', label: 'Sign in' },
          ]}
        />
      </div>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 border-t border-[var(--border)] px-5 py-5 text-xs text-[var(--muted-foreground)] sm:flex-row sm:items-center sm:justify-between">
        <p>© {new Date().getFullYear()} Appora. Screenshots, without the guesswork.</p>
        <p>Browser-based · No subscriptions or billing in this build</p>
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: { href: string; label: string }[];
}) {
  return (
    <div>
      <h2 className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--muted-foreground)]">
        {title}
      </h2>
      <ul className="mt-3 space-y-2">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="text-[13px] text-[var(--muted-foreground)] transition-colors hover:text-[var(--foreground)]"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
