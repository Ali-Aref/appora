'use client';

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  cn,
} from '@appora/ui';
import {
  Activity,
  AppWindow,
  Boxes,
  ChevronDown,
  CircleHelp,
  Cpu,
  FileText,
  FolderKanban,
  HardDrive,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  Palette,
  Ruler,
  Settings,
  Shield,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Store,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { BrandWordmark } from './brand';
import { ThemeToggle } from './theme-toggle';

export type DashboardUser = {
  name: string;
  email: string;
};

export type DashboardWorkspace = {
  id: string;
  name: string;
  role: string;
};

const primaryNav = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/dashboard/apps', label: 'Apps', icon: AppWindow },
  { href: '/dashboard/projects', label: 'Projects', icon: FolderKanban },
  { href: '/dashboard/templates', label: 'Templates', icon: LayoutTemplate },
  { href: '/dashboard/assets', label: 'Assets', icon: Boxes },
  { href: '/dashboard/brand-kits', label: 'Brand kits', icon: Palette },
  { href: '/dashboard/publishing', label: 'Publishing', icon: Store },
] as const;

const adminNav = [
  { href: '/admin', label: 'Overview', icon: Shield, exact: true },
  { href: '/admin/templates', label: 'Templates', icon: LayoutTemplate },
  { href: '/admin/store-specs', label: 'Store specs', icon: Ruler },
  { href: '/admin/devices', label: 'Devices', icon: Smartphone },
  { href: '/admin/users', label: 'Users & workspaces', icon: Users },
  { href: '/admin/exports', label: 'Export monitor', icon: Activity },
  { href: '/admin/assets', label: 'Private assets', icon: Boxes },
  { href: '/admin/content', label: 'Content', icon: FileText },
  { href: '/admin/audit', label: 'Audit log', icon: ShieldCheck },
  { href: '/admin/ai', label: 'AI usage', icon: Sparkles },
  { href: '/admin/diagnostics', label: 'Diagnostics', icon: Cpu },
] as const;

export function DashboardShell({
  children,
  user,
  workspace,
  workspaces = [],
  signOutAction,
  admin = false,
}: {
  children: React.ReactNode;
  user: DashboardUser | null;
  workspace: DashboardWorkspace | null;
  workspaces?: DashboardWorkspace[];
  signOutAction?: () => Promise<void>;
  admin?: boolean;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const sidebar = (
    <div className="flex h-full w-[248px] flex-col border-r border-[var(--border)] bg-[var(--surface)]">
      <div className="flex h-14 items-center justify-between px-4">
        <Link href="/" aria-label="Appora home">
          <BrandWordmark />
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded p-1 text-[var(--muted-foreground)] outline-none hover:bg-[var(--surface-muted)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)] lg:hidden"
          aria-label="Close navigation"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="px-3 pb-3">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex w-full items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-muted)] px-2.5 py-2 text-left outline-none transition-colors hover:border-[var(--border-strong)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
            >
              <span className="grid size-7 place-items-center rounded-md bg-[var(--accent)] text-[11px] font-semibold text-white">
                {workspace?.name.slice(0, 1).toUpperCase() ?? 'A'}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[12px] font-medium text-[var(--foreground)]">
                  {workspace?.name ?? 'No workspace yet'}
                </span>
                <span className="block text-[10px] capitalize text-[var(--muted-foreground)]">
                  {workspace ? `${workspace.role} workspace` : 'Workspace ready'}
                </span>
              </span>
              <ChevronDown aria-hidden className="size-3.5 text-[var(--muted-foreground)]" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-60">
            <DropdownMenuLabel>Workspaces</DropdownMenuLabel>
            {workspaces.length > 0 ? (
              workspaces.map((item) => (
                <DropdownMenuItem key={item.id} asChild>
                  <Link href={`/dashboard?workspace=${item.id}`}>
                    <span className="truncate">{item.name}</span>
                    {item.id === workspace?.id ? (
                      <span className="ml-auto text-[10px] text-[var(--accent)]">Current</span>
                    ) : null}
                  </Link>
                </DropdownMenuItem>
              ))
            ) : (
              <DropdownMenuItem disabled>No workspaces</DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem disabled>
              <Settings aria-hidden /> Workspace settings
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <nav
        aria-label="Workspace"
        className="scrollbar-thin min-h-0 flex-1 overflow-y-auto px-2 pb-3"
      >
        <p className="px-2 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--subtle-foreground)]">
          Workspace
        </p>
        <div className="space-y-0.5">
          {primaryNav.map((item) => {
            const active =
              'exact' in item && item.exact
                ? pathname === item.href
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'flex items-center gap-2 rounded-md px-2 py-1.5 text-[12px] font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]',
                  active
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-foreground)]'
                    : 'text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]',
                )}
              >
                <item.icon aria-hidden className="size-3.5" />
                {item.label}
              </Link>
            );
          })}
        </div>

        <p className="px-2 pb-1.5 pt-5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--subtle-foreground)]">
          Studio
        </p>
        <div className="space-y-0.5">
          <Link
            href="/studio"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2 rounded-md px-2 py-1.5 text-[12px] font-medium text-[var(--muted-foreground)] outline-none transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
          >
            <Sparkles aria-hidden className="size-3.5" />
            Studio demo
          </Link>
          <Link
            href="/local"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2 rounded-md px-2 py-1.5 text-[12px] font-medium text-[var(--muted-foreground)] outline-none transition-colors hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
          >
            <HardDrive aria-hidden className="size-3.5" />
            Local-only
          </Link>
        </div>

        {admin ? (
          <>
            <p className="px-2 pb-1.5 pt-5 text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--subtle-foreground)]">
              Administration
            </p>
            <div className="space-y-0.5">
              {adminNav.map((item) => {
                const active =
                  'exact' in item && item.exact
                    ? pathname === item.href
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    aria-current={active ? 'page' : undefined}
                    className={cn(
                      'flex items-center gap-2 rounded-md px-2 py-1.5 text-[12px] font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]',
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-soft-foreground)]'
                        : 'text-[var(--muted-foreground)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]',
                    )}
                  >
                    <item.icon aria-hidden className="size-3.5" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </>
        ) : null}
      </nav>

      <div className="border-t border-[var(--border)] p-2">
        {user ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left outline-none hover:bg-[var(--surface-muted)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
              >
                <span className="grid size-7 place-items-center rounded-full bg-[var(--surface-muted)] text-[11px] font-semibold text-[var(--foreground)]">
                  {user.name.slice(0, 1).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12px] font-medium">{user.name}</span>
                  <span className="block truncate text-[10px] text-[var(--muted-foreground)]">
                    {user.email}
                  </span>
                </span>
                <ChevronDown aria-hidden className="size-3.5 text-[var(--muted-foreground)]" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56">
              <DropdownMenuItem disabled>
                <Settings aria-hidden /> Account settings
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {signOutAction ? (
                <form action={signOutAction}>
                  <button
                    type="submit"
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-[var(--foreground)] outline-none hover:bg-[var(--surface-muted)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
                  >
                    <LogOut aria-hidden className="size-4 text-[var(--muted-foreground)]" /> Sign
                    out
                  </button>
                </form>
              ) : (
                <DropdownMenuItem disabled>
                  <LogOut aria-hidden /> Sign out
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <Link
            href="/sign-in"
            className="flex items-center justify-between rounded-md px-2 py-2 text-[12px] font-medium text-[var(--muted-foreground)] outline-none hover:bg-[var(--surface-muted)] focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
          >
            Sign in to a real workspace
            <ChevronDown aria-hidden className="size-3.5 -rotate-90" />
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh overflow-hidden bg-[var(--background)]">
      <div className="hidden lg:block">{sidebar}</div>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="absolute inset-0 bg-black/45 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10">{sidebar}</div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4">
          <Button
            variant="ghost"
            size="icon-sm"
            className="lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <Menu aria-hidden />
          </Button>
          <div className="flex min-w-0 items-center gap-2 text-[12px]">
            <span className="text-[var(--muted-foreground)]">Appora</span>
            <span className="text-[var(--border-strong)]">/</span>
            <span className="font-medium text-[var(--foreground)]">
              {admin ? 'Administration' : 'Workspace'}
            </span>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="icon-sm" aria-label="Help and documentation" asChild>
                  <Link href="/docs">
                    <CircleHelp aria-hidden />
                  </Link>
                </Button>
              </TooltipTrigger>
              <TooltipContent>Documentation</TooltipContent>
            </Tooltip>
            <ThemeToggle />
          </div>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-6xl px-5 py-8 sm:px-8">{children}</div>
        </main>
      </div>
    </div>
  );
}
