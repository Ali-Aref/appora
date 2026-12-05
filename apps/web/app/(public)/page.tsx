import { Badge, Button } from '@appora/ui';
import {
  ArrowRight,
  Check,
  Frame,
  Languages,
  Layers3,
  LockKeyhole,
  MoveHorizontal,
  MonitorSmartphone,
  Ruler,
  Sparkles,
  Wand2,
} from 'lucide-react';
import Link from 'next/link';
import { FixtureDimensions, FixturePreview } from '@/components/fixture-preview';

const capabilities = [
  {
    icon: Ruler,
    title: 'Exact store dimensions',
    body: 'Every artboard renders at its declared pixel size. No scaled exports or mystery padding.',
  },
  {
    icon: Frame,
    title: 'Responsive device frames',
    body: 'Versioned original-vector frames with realistic, minimal, clay and frameless styles, plus store presets kept separate from the visuals.',
  },
  {
    icon: MonitorSmartphone,
    title: 'One design, every device',
    body: 'Responsive anchors, text fitting and per-device variant overrides adapt a master design without stretching it.',
  },
  {
    icon: Wand2,
    title: 'Start from a reviewed set',
    body: 'Fourteen multi-screen template sets with categories, filters, favorites and immutable versions you can instantiate safely.',
  },
  {
    icon: Sparkles,
    title: 'Apply a brand in one click',
    body: 'Named colours, typography, gradients and radii update token-bound layers while local overrides stay intact.',
  },
  {
    icon: Layers3,
    title: 'Editable by design',
    body: 'Text, shapes, images and device captures stay structured layers in a versioned document.',
  },
  {
    icon: Languages,
    title: 'Translate once, export everywhere',
    body: 'Stable string IDs, review status and locale-scoped captures feed a Persian, Arabic or German export with correct RTL shaping and bidi.',
  },
  {
    icon: MoveHorizontal,
    title: 'Panorama slices',
    body: 'One shared coordinate space clipped to each artboard boundary, with continuity tests.',
  },
  {
    icon: LockKeyhole,
    title: 'Private by default',
    body: 'Cloud editing arrives with workspace-scoped access; local-only mode remains on the roadmap.',
  },
];

const workflow = [
  {
    title: 'Bring real captures',
    body: 'Import PNG or JPEG screenshots produced by your app build. We preserve aspect ratios and never invent UI.',
  },
  {
    title: 'Shape the story',
    body: 'Start from a focused layout, edit headlines and typography, then place captures in versioned device frames.',
  },
  {
    title: 'Export with confidence',
    body: 'Render the same design document in the browser today and in the headless worker for batch exports.',
  },
];

export default function HomePage() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-[var(--border)]">
        <div className="dot-backdrop pointer-events-none absolute inset-0 opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent_78%)]" />
        <div className="bg-[var(--accent)]/10 absolute left-1/2 top-0 -z-10 h-[560px] w-[900px] -translate-x-1/2 rounded-full blur-[120px]" />
        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-16 px-5 py-20 lg:grid-cols-[1.05fr_0.95fr] lg:py-28">
          <div className="animate-in-up">
            <Badge variant="accent" className="mb-6 gap-1.5 px-3 py-1">
              <Sparkles aria-hidden className="size-3" />
              Sprint 08 · localization studio and RTL
            </Badge>
            <h1 className="max-w-2xl text-balance text-[44px] font-semibold leading-[1.04] tracking-[-0.045em] text-[var(--foreground)] sm:text-[58px]">
              Store screenshots that look as good as your app.
            </h1>
            <p className="mt-6 max-w-xl text-pretty text-[17px] leading-7 text-[var(--muted-foreground)]">
              Appora is a focused design studio for App Store and Google Play assets. Start from
              real captures, shape a clear story device by device, then export at exact dimensions.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg">
                <Link href="/sign-up">
                  Create a free workspace
                  <ArrowRight aria-hidden />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary">
                <Link href="/studio">Open the fixture studio</Link>
              </Button>
            </div>
            <p className="mt-4 text-xs text-[var(--muted-foreground)]">
              Versioned store rules, blocking validation, storefront previews and deterministic
              batch ZIP exports are live. The fixture studio stays available without an account.
            </p>

            <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6 border-t border-[var(--border)] pt-6">
              <div>
                <dt className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                  Phone
                </dt>
                <dd className="mt-1 font-mono text-sm tabular-nums text-[var(--foreground)]">
                  1290 × 2796
                </dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                  Tablet
                </dt>
                <dd className="mt-1 font-mono text-sm tabular-nums text-[var(--foreground)]">
                  2048 × 2732
                </dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
                  Renderer
                </dt>
                <dd className="mt-1 text-sm text-[var(--foreground)]">Shared canvas</dd>
              </div>
            </dl>
          </div>

          <div className="animate-in-up-delayed relative mx-auto w-full max-w-[430px]">
            <div className="from-[var(--accent)]/18 absolute -inset-10 -z-10 rounded-[48px] bg-gradient-to-br via-transparent to-cyan-400/10 blur-2xl" />
            <div className="bg-[var(--surface)]/70 relative rounded-[30px] border border-[var(--border)] p-3 shadow-[var(--shadow-lg)] backdrop-blur">
              <FixturePreview
                fixtureId="phone"
                scale={0.32}
                label="Fitness app store screenshot fixture with headline, phone frame and capture"
                className="overflow-hidden rounded-[22px]"
              />
            </div>

            <div className="absolute -bottom-8 -left-6 hidden w-40 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-1.5 shadow-[var(--shadow-lg)] sm:block">
              <FixturePreview
                fixtureId="tablet"
                scale={0.075}
                label="Tablet screenshot fixture"
                className="overflow-hidden rounded-xl"
              />
              <div className="flex items-center justify-between px-2 pb-1 pt-2">
                <span className="text-[10px] font-medium text-[var(--muted-foreground)]">
                  Tablet
                </span>
                <FixtureDimensions fixtureId="tablet" />
              </div>
            </div>

            <div className="bg-[var(--surface)]/95 absolute -right-4 top-16 hidden rounded-xl border border-[var(--border)] px-3 py-2 shadow-[var(--shadow-md)] backdrop-blur sm:block">
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--success)]">
                <Check aria-hidden className="size-3" />
                Fonts pinned
              </p>
              <p className="mt-0.5 text-[10px] text-[var(--muted-foreground)]">
                No silent fallback
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto grid w-full max-w-6xl gap-px px-5 py-8 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ['Exact output', 'Pixel dimensions are part of the document contract'],
            ['Browser + worker', 'One document, one shared renderer'],
            ['RTL fixtures', 'Persian, Arabic, Pashto and mixed digits'],
            ['No billing', 'Every capability usable without a subscription'],
          ].map(([title, body]) => (
            <div key={title} className="px-1 py-3 sm:px-4">
              <p className="text-[13px] font-semibold text-[var(--foreground)]">{title}</p>
              <p className="mt-1 text-xs leading-5 text-[var(--muted-foreground)]">{body}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="workflow" className="mx-auto w-full max-w-6xl px-5 py-24">
        <div className="max-w-2xl">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
            The workflow
          </p>
          <h2 className="mt-3 text-balance text-3xl font-semibold tracking-[-0.03em] text-[var(--foreground)] sm:text-4xl">
            From a build artifact to a coherent screenshot set.
          </h2>
          <p className="mt-4 text-[15px] leading-7 text-[var(--muted-foreground)]">
            The editor is being built in vertical slices. This sprint delivers the multi-screen
            editor: ordered artboards, shared layers, panorama slices and ordered ZIP export on top
            of the persisted project workflow.
          </p>
        </div>
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {workflow.map((step, index) => (
            <article
              key={step.title}
              className="group relative overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-[var(--shadow-sm)]"
            >
              <span className="font-mono text-[11px] font-medium text-[var(--accent)]">
                0{index + 1}
              </span>
              <h3 className="mt-5 text-[15px] font-semibold text-[var(--foreground)]">
                {step.title}
              </h3>
              <p className="mt-2 text-[13px] leading-6 text-[var(--muted-foreground)]">
                {step.body}
              </p>
              <div className="absolute bottom-0 left-6 right-6 h-px scale-x-0 bg-[var(--accent)] transition-transform duration-300 group-hover:scale-x-100" />
            </article>
          ))}
        </div>
      </section>

      <section id="renderer" className="border-y border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-16 px-5 py-24 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
              Renderer proof
            </p>
            <h2 className="mt-3 text-balance text-3xl font-semibold tracking-[-0.03em] text-[var(--foreground)] sm:text-4xl">
              The same document. The same fonts. Two runtimes.
            </h2>
            <p className="mt-4 text-[15px] leading-7 text-[var(--muted-foreground)]">
              The browser preview and the headless worker consume one engine-independent design
              document. Fonts are bundled, verified before drawing and never silently substituted.
            </p>
            <ul className="mt-7 space-y-3">
              {[
                'Golden-image fixtures for phone, tablet, panorama and RTL layouts',
                'Vector device masks with capture fit policies',
                'Text wrapping, clipping and explicit overflow warnings',
                'Panorama layers clipped at exact artboard boundaries',
              ].map((item) => (
                <li
                  key={item}
                  className="flex gap-2.5 text-[13px] leading-6 text-[var(--muted-foreground)]"
                >
                  <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-[var(--success)]" />
                  {item}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild variant="secondary">
                <Link href="/lab/render/phone">
                  Inspect phone render
                  <ArrowRight aria-hidden />
                </Link>
              </Button>
              <Button asChild variant="ghost">
                <Link href="/lab/rtl">Open RTL lab</Link>
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-[1.1fr_0.9fr] gap-4">
            <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-2">
              <FixturePreview
                fixtureId="panorama"
                scale={0.14}
                label="Panorama slice one"
                className="overflow-hidden rounded-xl"
              />
              <p className="px-2 pb-1 pt-2 text-[11px] text-[var(--muted-foreground)]">
                Panorama · slice 1
              </p>
            </div>
            <div className="space-y-4 pt-10">
              <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface-muted)] p-2">
                <FixturePreview
                  fixtureId="panorama"
                  artboardIndex={1}
                  scale={0.14}
                  label="Panorama slice two"
                  className="overflow-hidden rounded-xl"
                />
                <p className="px-2 pb-1 pt-2 text-[11px] text-[var(--muted-foreground)]">
                  Panorama · slice 2
                </p>
              </div>
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[var(--shadow-sm)]">
                <p className="flex items-center gap-2 text-[12px] font-medium text-[var(--foreground)]">
                  <Wand2 aria-hidden className="size-3.5 text-[var(--accent)]" />
                  Shared coordinate space
                </p>
                <p className="mt-1.5 text-[11px] leading-5 text-[var(--muted-foreground)]">
                  A device crosses the seam; each exported file contains only its own slice.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-6xl px-5 py-24">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
              Built for the work
            </p>
            <h2 className="mt-3 text-balance text-3xl font-semibold tracking-[-0.03em] text-[var(--foreground)] sm:text-4xl">
              Professional constraints, not decorative mockups.
            </h2>
          </div>
          <Button asChild variant="secondary">
            <Link href="/design-system">
              See every component
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>

        <div className="mt-12 grid gap-px overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--border)] sm:grid-cols-2 lg:grid-cols-3">
          {capabilities.map((capability) => (
            <article key={capability.title} className="bg-[var(--surface)] p-6">
              <capability.icon aria-hidden className="size-5 text-[var(--accent)]" />
              <h3 className="mt-5 text-[14px] font-semibold text-[var(--foreground)]">
                {capability.title}
              </h3>
              <p className="mt-2 text-[13px] leading-6 text-[var(--muted-foreground)]">
                {capability.body}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section className="border-t border-[var(--border)] bg-[var(--surface)]">
        <div className="mx-auto flex w-full max-w-6xl flex-col items-start justify-between gap-8 px-5 py-20 sm:flex-row sm:items-center">
          <div className="max-w-2xl">
            <h2 className="text-balance text-3xl font-semibold tracking-[-0.03em] text-[var(--foreground)]">
              Try the editor prototype. Then tell us what feels wrong.
            </h2>
            <p className="mt-3 max-w-xl text-[14px] leading-7 text-[var(--muted-foreground)]">
              Create an account, upload a real capture, edit the starter headline and export a PNG.
              The fixture studio remains available for renderer inspection without an account.
            </p>
          </div>
          <Button asChild size="lg">
            <Link href="/sign-up">
              Create your workspace
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
      </section>
    </>
  );
}
