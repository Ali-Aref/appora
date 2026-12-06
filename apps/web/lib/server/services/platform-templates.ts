import 'server-only';
import { createId, parseDesignDocument, type DesignDocument } from '@appora/design-document';
import {
  platformTemplateVersions,
  platformTemplates,
  type PlatformTemplateRow,
  type PlatformTemplateStatus,
} from '@appora/database';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db';
import { ConflictError, ValidationError } from '../errors';
import {
  getBuiltinTemplate,
  listBuiltinTemplates,
  templateCaptureAssetId,
  templateCaptureSvg,
  type BuiltinTemplateDefinition,
} from '../../templates/catalog';
import { validateTemplateDocument } from '../../templates/validate';
import { recordAuditEvent } from './audit';

export type PlatformTemplateSummary = {
  id: string;
  slug: string;
  name: string;
  description: string;
  category: string;
  style: string;
  tags: string[];
  platforms: string[];
  deviceFamilies: string[];
  status: PlatformTemplateStatus;
  currentVersion: number;
  license: string;
  sourceBuiltinId: string | null;
  previewGeneratedAt: Date | null;
  updatedAt: Date;
  screenCount: number;
  cover: {
    background: string;
    surface: string;
    accent: string;
    accent2: string;
    text: string;
  };
};

export type PlatformTemplateDetail = PlatformTemplateSummary & {
  version: number;
  document: DesignDocument;
  preview: Record<string, string>;
};

function coverFromDocument(document: DesignDocument) {
  const colors = document.tokens.colors;
  return {
    background: colors.background ?? '#0B1020',
    surface: colors.surface ?? colors.background ?? '#111827',
    accent: colors.accent ?? '#6366F1',
    accent2: colors.accent2 ?? colors.accent ?? '#22D3EE',
    text: colors.text ?? '#FFFFFF',
  };
}

function toSummary(row: PlatformTemplateRow, document?: DesignDocument): PlatformTemplateSummary {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    category: row.category,
    style: row.style,
    tags: row.tags,
    platforms: row.platforms,
    deviceFamilies: row.deviceFamilies,
    status: row.status,
    currentVersion: row.currentVersion,
    license: row.license,
    sourceBuiltinId: row.sourceBuiltinId,
    previewGeneratedAt: row.previewGeneratedAt,
    updatedAt: row.updatedAt,
    screenCount: document?.artboards.length ?? 0,
    cover: document
      ? coverFromDocument(document)
      : {
          background: '#0B1020',
          surface: '#111827',
          accent: '#6366F1',
          accent2: '#22D3EE',
          text: '#FFFFFF',
        },
  };
}

async function latestVersion(templateId: string) {
  const database = await db();
  const rows = await database
    .select()
    .from(platformTemplateVersions)
    .where(eq(platformTemplateVersions.templateId, templateId))
    .orderBy(desc(platformTemplateVersions.version))
    .limit(1);
  return rows[0] ?? null;
}

export async function listAdminPlatformTemplates(): Promise<
  (PlatformTemplateSummary & { screenCount: number })[]
> {
  const database = await db();
  const rows = await database
    .select()
    .from(platformTemplates)
    .orderBy(desc(platformTemplates.updatedAt));
  const summaries = await Promise.all(
    rows.map(async (row) => {
      const version = await latestVersion(row.id);
      return {
        ...toSummary(row, version?.document),
        screenCount: version?.document.artboards.length ?? 0,
      };
    }),
  );
  return summaries;
}

export async function getPlatformTemplateDetail(
  idOrSlug: string,
  options: { includeUnpublished?: boolean } = {},
): Promise<PlatformTemplateDetail | null> {
  const database = await db();
  const rows = await database
    .select()
    .from(platformTemplates)
    .where(eq(platformTemplates.id, idOrSlug))
    .limit(1);
  let row = rows[0];
  if (!row) {
    const bySlug = await database
      .select()
      .from(platformTemplates)
      .where(eq(platformTemplates.slug, idOrSlug))
      .limit(1);
    row = bySlug[0];
  }
  if (!row) return null;
  if (!options.includeUnpublished && row.status !== 'published') return null;
  const version = await latestVersion(row.id);
  if (!version) return null;
  return {
    ...toSummary(row, version.document),
    version: version.version,
    document: parseDesignDocument(version.document),
    preview: version.preview,
  };
}

export async function listPublishedPlatformTemplates(): Promise<PlatformTemplateSummary[]> {
  const database = await db();
  const rows = await database
    .select()
    .from(platformTemplates)
    .where(eq(platformTemplates.status, 'published'))
    .orderBy(desc(platformTemplates.updatedAt));
  const summaries = await Promise.all(
    rows.map(async (row) => toSummary(row, (await latestVersion(row.id))?.document)),
  );
  return summaries;
}

function uniqueSlug(base: string): string {
  return base
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
}

function previewForBuiltin(builtin: BuiltinTemplateDefinition): Record<string, string> {
  const preview: Record<string, string> = {};
  builtin.screens.forEach((_screen, index) => {
    preview[templateCaptureAssetId(builtin.slug, index)] =
      `data:image/svg+xml;charset=utf-8,${encodeURIComponent(templateCaptureSvg(builtin, index))}`;
  });
  return preview;
}

function genericPreview(document: DesignDocument, name: string): Record<string, string> {
  const cover = coverFromDocument(document);
  const preview: Record<string, string> = {};
  const assetIds = new Set(document.captureSlots.flatMap((slot) => slot.assetIds));
  for (const [index, assetId] of [...assetIds].entries()) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1179" height="2556" viewBox="0 0 1179 2556">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="${cover.background}"/><stop offset="1" stop-color="${cover.surface}"/>
      </linearGradient></defs>
      <rect width="1179" height="2556" fill="url(#g)"/>
      <circle cx="930" cy="360" r="340" fill="${cover.accent}" opacity="0.3"/>
      <text x="96" y="380" font-family="Inter, sans-serif" font-size="54" fill="${cover.text}" opacity="0.8">${escapeXml(name)}</text>
      <text x="96" y="500" font-family="Inter, sans-serif" font-size="108" font-weight="700" fill="${cover.text}">Screen ${index + 1}</text>
      <rect x="96" y="720" width="987" height="360" rx="48" fill="${cover.text}" opacity="0.12"/>
      <rect x="96" y="1140" width="987" height="360" rx="48" fill="${cover.text}" opacity="0.1"/>
      <rect x="96" y="1560" width="987" height="360" rx="48" fill="${cover.text}" opacity="0.08"/>
    </svg>`;
    preview[assetId] = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }
  return preview;
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export async function createPlatformTemplateDraft(input: {
  actorId: string;
  actorEmail: string;
  builtinId: string;
  name?: string;
  description?: string;
}): Promise<PlatformTemplateSummary> {
  const builtin = getBuiltinTemplate(input.builtinId);
  if (!builtin) throw new ValidationError('Choose a built-in template to start from.');
  const issues = validateTemplateDocument('draft', builtin.document);
  if (issues.length > 0) {
    throw new ValidationError('The source template failed validation.', issues);
  }
  const database = await db();
  const existingSlugs = new Set(
    (await database.select({ slug: platformTemplates.slug }).from(platformTemplates)).map(
      (row) => row.slug,
    ),
  );
  const baseSlug = uniqueSlug(input.name ?? builtin.name);
  let candidate = baseSlug || 'template';
  let suffix = 2;
  while (existingSlugs.has(candidate)) {
    candidate = `${baseSlug}-${suffix}`;
    suffix += 1;
  }
  const id = createId('ptpl');
  const now = new Date();
  const rows = await database
    .insert(platformTemplates)
    .values({
      id,
      slug: candidate,
      name: input.name ?? builtin.name,
      description: input.description ?? builtin.description,
      category: builtin.category,
      style: builtin.style,
      tags: builtin.tags,
      platforms: builtin.platforms,
      deviceFamilies: builtin.deviceFamilies,
      status: 'draft',
      currentVersion: 1,
      license: builtin.license,
      sourceBuiltinId: builtin.id,
      createdBy: input.actorId,
      updatedBy: input.actorId,
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  const template = rows[0]!;
  await database.insert(platformTemplateVersions).values({
    id: createId('ptv'),
    templateId: id,
    version: 1,
    document: builtin.document,
    preview: previewForBuiltin(builtin),
    changelog: `Draft created from built-in ${builtin.name} v${builtin.version}.`,
    createdBy: input.actorId,
  });
  await recordAuditEvent({
    actor: { id: input.actorId, email: input.actorEmail },
    action: 'platform_template.draft_created',
    entityType: 'platform_template',
    entityId: id,
    summary: `Created platform template draft ${template.name}.`,
    metadata: { builtinId: builtin.id, slug: candidate },
  });
  return toSummary(template, builtin.document);
}

export async function generatePlatformTemplatePreview(input: {
  actorId: string;
  actorEmail: string;
  id: string;
}): Promise<PlatformTemplateSummary> {
  const detail = await getPlatformTemplateDetail(input.id, { includeUnpublished: true });
  if (!detail) throw new ValidationError('Template not found.');
  const issues = validateTemplateDocument(input.id, detail.document);
  if (issues.length > 0) {
    throw new ValidationError('The template is not valid, so previews were not generated.', issues);
  }
  const builtin = detail.sourceBuiltinId ? getBuiltinTemplate(detail.sourceBuiltinId) : undefined;
  const preview = builtin
    ? previewForBuiltin(builtin)
    : genericPreview(detail.document, detail.name);
  const database = await db();
  await database
    .update(platformTemplateVersions)
    .set({ preview })
    .where(
      and(
        eq(platformTemplateVersions.templateId, detail.id),
        eq(platformTemplateVersions.version, detail.version),
      ),
    );
  const rows = await database
    .update(platformTemplates)
    .set({ previewGeneratedAt: new Date(), updatedAt: new Date(), updatedBy: input.actorId })
    .where(eq(platformTemplates.id, detail.id))
    .returning();
  await recordAuditEvent({
    actor: { id: input.actorId, email: input.actorEmail },
    action: 'platform_template.preview_generated',
    entityType: 'platform_template',
    entityId: detail.id,
    summary: `Generated previews for ${detail.name} v${detail.version}.`,
    metadata: { screens: detail.document.artboards.length },
  });
  return toSummary(rows[0]!, detail.document);
}

const TRANSITIONS: Record<PlatformTemplateStatus, PlatformTemplateStatus[]> = {
  draft: ['review', 'published', 'archived'],
  review: ['draft', 'published', 'archived'],
  published: ['archived'],
  archived: ['draft'],
};

export async function setPlatformTemplateStatus(input: {
  actorId: string;
  actorEmail: string;
  id: string;
  status: PlatformTemplateStatus;
}): Promise<PlatformTemplateSummary> {
  const detail = await getPlatformTemplateDetail(input.id, { includeUnpublished: true });
  if (!detail) throw new ValidationError('Template not found.');
  if (!TRANSITIONS[detail.status].includes(input.status)) {
    throw new ConflictError(`Cannot move ${detail.status} to ${input.status}.`);
  }
  if (input.status === 'published') {
    const issues = validateTemplateDocument(detail.id, detail.document);
    if (issues.length > 0) {
      throw new ValidationError('The template failed validation and was not published.', issues);
    }
    if (Object.keys(detail.preview).length === 0) {
      throw new ValidationError('Generate previews before publishing this template.');
    }
  }
  const database = await db();
  const rows = await database
    .update(platformTemplates)
    .set({
      status: input.status,
      currentVersion: detail.version,
      updatedAt: new Date(),
      updatedBy: input.actorId,
    })
    .where(eq(platformTemplates.id, input.id))
    .returning();
  await recordAuditEvent({
    actor: { id: input.actorId, email: input.actorEmail },
    action: `platform_template.${input.status}`,
    entityType: 'platform_template',
    entityId: input.id,
    summary: `Moved ${detail.name} from ${detail.status} to ${input.status}.`,
    metadata: { from: detail.status, to: input.status, version: detail.version },
  });
  return toSummary(rows[0]!, detail.document);
}

export function platformTemplateCover(document: DesignDocument) {
  return coverFromDocument(document);
}

export function builtinTemplateOptions() {
  return listBuiltinTemplates().map((builtin) => ({
    id: builtin.id,
    name: builtin.name,
    category: builtin.category,
    style: builtin.style,
    screenCount: builtin.document.artboards.length,
  }));
}
