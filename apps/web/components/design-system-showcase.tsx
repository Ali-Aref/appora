'use client';

import {
  Alert,
  Badge,
  Button,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  Field,
  Input,
  Panel,
  PanelBody,
  PanelDescription,
  PanelFooter,
  PanelHeader,
  PanelTitle,
  Skeleton,
  Textarea,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  toast,
} from '@appora/ui';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Download,
  MoreHorizontal,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';

const colorTokens = [
  ['Canvas', '--canvas'],
  ['Surface', '--surface'],
  ['Surface muted', '--surface-muted'],
  ['Foreground', '--foreground'],
  ['Muted text', '--muted-foreground'],
  ['Border', '--border'],
  ['Accent', '--accent'],
  ['Accent soft', '--accent-soft'],
  ['Success', '--success'],
  ['Warning', '--warning'],
  ['Danger', '--danger'],
  ['Info', '--info'],
];

export function DesignSystemShowcase() {
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <div className="space-y-12">
      <ShowcaseSection
        id="tokens"
        title="Color tokens"
        description="Semantic tokens drive both themes. Components never hardcode raw palette values."
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {colorTokens.map(([label, token]) => (
            <div
              key={token}
              className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--surface)]"
            >
              <div
                className="h-16 border-b border-[var(--border)]"
                style={{ background: `var(${token})` }}
              />
              <div className="px-3 py-2.5">
                <p className="text-[12px] font-medium text-[var(--foreground)]">{label}</p>
                <p className="mt-0.5 font-mono text-[10px] text-[var(--muted-foreground)]">
                  {token}
                </p>
              </div>
            </div>
          ))}
        </div>
      </ShowcaseSection>

      <ShowcaseSection
        id="type"
        title="Typography"
        description="Inter for the interface and canvas; Noto Sans Arabic for Arabic-script fixtures."
      >
        <div className="space-y-5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
          <div>
            <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--muted-foreground)]">
              Display · 36 / 1.1
            </p>
            <p className="mt-1 text-4xl font-semibold tracking-[-0.04em]">
              Screenshots, without guesswork.
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--muted-foreground)]">
              Heading · 20 / 1.4
            </p>
            <p className="mt-1 text-xl font-semibold tracking-[-0.02em]">A focused workspace</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--muted-foreground)]">
                Body · 14 / 1.6
              </p>
              <p className="mt-1 text-sm leading-6 text-[var(--muted-foreground)]">
                Store-ready assets need precise dimensions, predictable wrapping and a quiet
                interface around them.
              </p>
            </div>
            <div dir="rtl">
              <p className="text-[10px] uppercase tracking-[0.16em] text-[var(--muted-foreground)]">
                Arabic script · Noto Sans Arabic
              </p>
              <p className="mt-1 font-['Noto_Sans_Arabic'] text-2xl leading-relaxed">
                درآمد خود را هوشمندانه مدیریت کنید
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-4 border-t border-[var(--border)] pt-4 font-mono text-xs text-[var(--muted-foreground)]">
            <span>tabular-nums 0123456789</span>
            <span>mono · 1290 × 2796</span>
            <span>tracking -0.02em</span>
          </div>
        </div>
      </ShowcaseSection>

      <ShowcaseSection
        id="buttons"
        title="Buttons"
        description="Primary, secondary and utility actions with focus, loading and disabled states."
      >
        <div className="space-y-6 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
          <div className="flex flex-wrap items-center gap-3">
            <Button>
              <Plus aria-hidden /> New app
            </Button>
            <Button variant="secondary">
              Secondary <ArrowRight aria-hidden />
            </Button>
            <Button variant="subtle">Subtle</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">
              <Trash2 aria-hidden /> Delete
            </Button>
            <Button variant="link">Link action</Button>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button size="sm">Small</Button>
            <Button size="md">Medium</Button>
            <Button size="lg">Large</Button>
            <Button size="icon" aria-label="Search">
              <Search aria-hidden />
            </Button>
            <Button variant="secondary" loading>
              Saving
            </Button>
            <Button disabled>Disabled</Button>
            <Button variant="secondary" disabled>
              Disabled secondary
            </Button>
          </div>
        </div>
      </ShowcaseSection>

      <ShowcaseSection
        id="forms"
        title="Inputs and fields"
        description="Keyboard focus is always visible. Validation errors are announced, not only coloured."
      >
        <div className="grid gap-6 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6 sm:grid-cols-2">
          <Field label="App name" htmlFor="ds-app-name" hint="Shown on the project overview.">
            <Input id="ds-app-name" placeholder="Appora Fitness" />
          </Field>
          <Field
            label="Workspace slug"
            htmlFor="ds-slug"
            error="Slugs may only contain lowercase letters, numbers and dashes."
          >
            <Input id="ds-slug" defaultValue="My Workspace" aria-invalid="true" />
          </Field>
          <Field label="Disabled field" htmlFor="ds-disabled">
            <Input id="ds-disabled" disabled defaultValue="Read only" />
          </Field>
          <Field label="Search" htmlFor="ds-search">
            <div className="relative">
              <Search
                aria-hidden
                className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--muted-foreground)]"
              />
              <Input id="ds-search" className="pl-8" placeholder="Search projects" />
            </div>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Headline" htmlFor="ds-headline">
              <Textarea id="ds-headline" defaultValue="Train smarter. Recover faster." />
            </Field>
          </div>
        </div>
      </ShowcaseSection>

      <ShowcaseSection
        id="feedback"
        title="Badges, alerts and skeletons"
        description="Status must be readable without relying on colour alone."
      >
        <div className="space-y-6 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
          <div className="flex flex-wrap gap-2">
            <Badge>Neutral</Badge>
            <Badge variant="accent">In review</Badge>
            <Badge variant="success">
              <Check aria-hidden className="size-3" /> Ready
            </Badge>
            <Badge variant="warning">Needs capture</Badge>
            <Badge variant="danger">Blocked</Badge>
            <Badge variant="outline">Draft</Badge>
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            <Alert variant="info" title="Fixture workspace">
              This prototype renders synthetic data only. Real uploads and the persisted studio are
              live.
            </Alert>
            <Alert variant="success" title="Fonts loaded">
              Inter and Noto Sans Arabic were verified before rendering.
            </Alert>
            <Alert variant="warning" title="Text overflow">
              The headline exceeds its bounding box and will be clipped on export.
            </Alert>
            <Alert variant="danger" title="Revision conflict">
              Someone saved a newer revision. Reload before continuing.
            </Alert>
          </div>
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
              <Skeleton className="size-8 rounded-full" />
              <div className="space-y-1.5">
                <Skeleton className="h-3 w-40" />
                <Skeleton className="h-2.5 w-24" />
              </div>
            </div>
            <Skeleton className="h-28 w-full" />
          </div>
        </div>
      </ShowcaseSection>

      <ShowcaseSection
        id="overlays"
        title="Dialogs, menus and tooltips"
        description="All overlays use Radix primitives with escape handling and focus management."
      >
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button variant="secondary">Open dialog</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create a new app</DialogTitle>
                <DialogDescription>
                  Apps group projects and releases. You can rename this later.
                </DialogDescription>
              </DialogHeader>
              <Field label="App name" htmlFor="ds-dialog-app">
                <Input id="ds-dialog-app" autoFocus placeholder="Appora Fitness" />
              </Field>
              <DialogFooter>
                <Button variant="secondary" onClick={() => setDialogOpen(false)}>
                  Cancel
                </Button>
                <Button
                  onClick={() => {
                    setDialogOpen(false);
                    toast.success('Dialog confirmed', {
                      description: 'The design-system demo does not create real data.',
                    });
                  }}
                >
                  Create app
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary">
                Project actions <ChevronDown aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuLabel>Project</DropdownMenuLabel>
              <DropdownMenuItem>
                <Copy aria-hidden /> Duplicate
              </DropdownMenuItem>
              <DropdownMenuItem>
                <Download aria-hidden /> Export PNG
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-[var(--danger)]">
                <Trash2 aria-hidden /> Delete project
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="icon" aria-label="More actions">
                <MoreHorizontal aria-hidden />
              </Button>
            </TooltipTrigger>
            <TooltipContent>More actions</TooltipContent>
          </Tooltip>

          <Button
            variant="secondary"
            onClick={() =>
              toast('Render completed', {
                description: '1290 × 2796 PNG · 2.1 MB',
                action: { label: 'Download', onClick: () => undefined },
              })
            }
          >
            Show toast
          </Button>
        </div>
      </ShowcaseSection>

      <ShowcaseSection
        id="panels"
        title="Panels"
        description="Surfaces use thin borders, quiet headers and functional hierarchy."
      >
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>Release checklist</PanelTitle>
                <PanelDescription>Phone · tablet · English</PanelDescription>
              </div>
              <Badge variant="warning">2 warnings</Badge>
            </PanelHeader>
            <PanelBody className="space-y-3">
              {[
                ['Capture dimensions', '1290 × 2796', true],
                ['Fonts loaded', 'Inter · Noto Sans Arabic', true],
                ['Text overflow', 'Headline 12px over', false],
              ].map(([label, value, ok]) => (
                <div
                  key={String(label)}
                  className="flex items-center justify-between gap-4 text-sm"
                >
                  <span className="text-[var(--muted-foreground)]">{label}</span>
                  <span className="flex items-center gap-2 text-[var(--foreground)]">
                    {ok ? (
                      <Check aria-hidden className="size-3.5 text-[var(--success)]" />
                    ) : (
                      <span className="size-1.5 rounded-full bg-[var(--warning)]" />
                    )}
                    {value}
                  </span>
                </div>
              ))}
            </PanelBody>
            <PanelFooter>
              <span className="text-xs text-[var(--muted-foreground)]">Last checked just now</span>
              <Button size="sm" variant="secondary">
                Review
              </Button>
            </PanelFooter>
          </Panel>

          <Panel>
            <PanelHeader>
              <div>
                <PanelTitle>Export preview</PanelTitle>
                <PanelDescription>Deterministic file naming</PanelDescription>
              </div>
            </PanelHeader>
            <PanelBody>
              <pre className="overflow-x-auto rounded-md bg-[var(--surface-muted)] p-3 font-mono text-[11px] leading-5 text-[var(--muted-foreground)]">
                {`apple-app-store/
  en-US/
    iphone-large/
      01-dashboard.png
      02-payments.png
manifest.json`}
              </pre>
            </PanelBody>
            <PanelFooter>
              <Badge variant="accent">Sprint 08</Badge>
              <span className="text-xs text-[var(--muted-foreground)]">Not implemented yet</span>
            </PanelFooter>
          </Panel>
        </div>
      </ShowcaseSection>

      <ShowcaseSection
        id="focus"
        title="Focus and accessibility"
        description="Tab through this section. Focus rings use a 3px semantic token and never disappear."
      >
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-6">
          <Button variant="secondary">First</Button>
          <Button variant="secondary">Second</Button>
          <Input className="w-44" placeholder="Focus me" />
          <a
            href="#tokens"
            className="rounded-sm text-sm font-medium text-[var(--accent)] underline-offset-4 hover:underline focus-visible:ring-[3px] focus-visible:ring-[var(--focus-ring)]"
          >
            Skip to tokens
          </a>
        </div>
      </ShowcaseSection>
    </div>
  );
}

function ShowcaseSection({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24">
      <div className="mb-5 max-w-2xl">
        <h2 className="text-xl font-semibold tracking-[-0.02em] text-[var(--foreground)]">
          {title}
        </h2>
        <p className="mt-1.5 text-[13px] leading-6 text-[var(--muted-foreground)]">{description}</p>
      </div>
      {children}
    </section>
  );
}
