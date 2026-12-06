import 'server-only';
import {
  instantiateTemplateSchema,
  saveProjectAsTemplateSchema,
  templateCategorySchema,
  templateDeviceFamilySchema,
  templateStatusSchema,
  templateStyleSchema,
  type TemplateCategory,
  type TemplateStatus,
  type TemplateStyle,
} from '@appora/contracts';
import {
  collectAssetIds,
  createId,
  parseDesignDocument,
  type DesignDocument,
  type Layer,
} from '@appora/design-document';
import {
  apps,
  assets,
  designRevisions,
  projects,
  releases,
  templateFavorites,
  templateVersions,
  templates,
} from '@appora/database';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { db } from '../db';
import { ConflictError, AuthorizationError, ValidationError } from '../errors';
import { createGeneratedCapture } from './assets';
import { requireWorkspaceMembership } from './users';
import {
  listBuiltinTemplates,
  relatedBuiltinTemplates,
  templateCaptureSvg,
  templatePreviewAssetUrls,
  type BuiltinTemplateDefinition,
} from '../../templates/catalog';
import {
  getPlatformTemplateDetail,
  listPublishedPlatformTemplates,
  type PlatformTemplateSummary,
} from './platform-templates';

export type TemplateCover = {
  background: string;
  surface: string;
  accent: string;
  accent2: string;
  text: string;
};

export type TemplateSummary = {
  id: string;
  kind: 'builtin' | 'private' | 'platform';
  workspaceId: string | null;
  name: string;
  description: string;
  category: TemplateCategory;
  style: TemplateStyle;
  tags: string[];
  platforms: string[];
  deviceFamilies: string[];
  version: number;
  status: TemplateStatus;
  screenCount: number;
  favorite: boolean;
  cover: TemplateCover;
  updatedAt?: Date;
};

export type TemplateDetail = TemplateSummary & {
  document: DesignDocument;
  previewAssets: Record<string, string>;
  related: TemplateSummary[];
};

export type TemplateFilters = {
  q?: string;
  category?: string;
  style?: string;
  deviceFamily?: string;
  platform?: string;
  favoritesOnly?: boolean;
  includeDrafts?: boolean;
};

type TemplateRowLike = {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  category: string;
  style: string;
  tags: string[];
  platforms: string[];
  deviceFamilies: string[];
  status: 'draft' | 'published';
  currentVersion: number;
  createdAt: Date;
  updatedAt: Date;
};

function coverFromDocument(document: DesignDocument): TemplateCover {
  const colors = document.tokens.colors;
  return {
    background: colors.background ?? '#0B1020',
    surface: colors.surface ?? colors.background ?? '#111827',
    accent: colors.accent ?? '#6366F1',
    accent2: colors.accent2 ?? colors.accent ?? '#22D3EE',
    text: colors.text ?? '#FFFFFF',
  };
}

function builtinSummary(definition: BuiltinTemplateDefinition, favorite: boolean): TemplateSummary {
  return {
    id: definition.id,
    kind: 'builtin',
    workspaceId: null,
    name: definition.name,
    description: definition.description,
    category: definition.category,
    style: definition.style,
    tags: definition.tags,
    platforms: definition.platforms,
    deviceFamilies: definition.deviceFamilies,
    version: definition.version,
    status: definition.status,
    screenCount: definition.document.artboards.length,
    favorite,
    cover: coverFromDocument(definition.document),
  };
}

function platformSummary(
  template: PlatformTemplateSummary,
  screenCount: number,
  favorite: boolean,
): TemplateSummary {
  return {
    id: template.id,
    kind: 'platform',
    workspaceId: null,
    name: template.name,
    description: template.description,
    category: templateCategorySchema.catch('productivity').parse(template.category),
    style: templateStyleSchema.catch('minimal').parse(template.style),
    tags: template.tags,
    platforms: template.platforms,
    deviceFamilies: template.deviceFamilies,
    version: template.currentVersion,
    status: 'published',
    screenCount,
    favorite,
    cover: template.cover,
    updatedAt: template.updatedAt,
  };
}

async function favoriteIds(userId: string): Promise<Set<string>> {
  const database = await db();
  const rows = await database
    .select({ templateId: templateFavorites.templateId })
    .from(templateFavorites)
    .where(eq(templateFavorites.userId, userId));
  return new Set(rows.map((row) => row.templateId));
}

async function latestVersionRows(templateIds: string[]) {
  if (templateIds.length === 0) return new Map<string, typeof templateVersions.$inferSelect>();
  const database = await db();
  const rows = await database
    .select()
    .from(templateVersions)
    .where(inArray(templateVersions.templateId, templateIds))
    .orderBy(desc(templateVersions.version));
  const latest = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    if (!latest.has(row.templateId)) latest.set(row.templateId, row);
  }
  return latest;
}

function privateSummary(
  row: TemplateRowLike,
  document: DesignDocument | undefined,
  favorite: boolean,
): TemplateSummary {
  const cover = document
    ? coverFromDocument(document)
    : {
        background: '#0B1020',
        surface: '#111827',
        accent: '#6366F1',
        accent2: '#22D3EE',
        text: '#FFFFFF',
      };
  return {
    id: row.id,
    kind: 'private',
    workspaceId: row.workspaceId,
    name: row.name,
    description: row.description,
    category: templateCategorySchema.catch('productivity').parse(row.category),
    style: templateStyleSchema.catch('minimal').parse(row.style),
    tags: row.tags,
    platforms: row.platforms,
    deviceFamilies: row.deviceFamilies,
    version: row.currentVersion,
    status: row.status,
    screenCount: document?.artboards.length ?? 0,
    favorite,
    cover,
    updatedAt: row.updatedAt,
  };
}

function matchesFilters(summary: TemplateSummary, filters: TemplateFilters): boolean {
  if (filters.favoritesOnly && !summary.favorite) return false;
  if (filters.category && summary.category !== filters.category) return false;
  if (filters.style && summary.style !== filters.style) return false;
  if (filters.deviceFamily && !summary.deviceFamilies.includes(filters.deviceFamily)) return false;
  if (
    filters.platform &&
    !summary.platforms.includes(filters.platform) &&
    !summary.platforms.includes('universal')
  ) {
    return false;
  }
  const query = filters.q?.trim().toLowerCase();
  if (query) {
    const haystack =
      `${summary.name} ${summary.description} ${summary.category} ${summary.tags.join(' ')}`.toLowerCase();
    if (!haystack.includes(query)) return false;
  }
  return true;
}

export async function listTemplates(
  userId: string,
  workspaceId: string,
  filters: TemplateFilters = {},
): Promise<TemplateSummary[]> {
  await requireWorkspaceMembership(userId, workspaceId);
  const database = await db();
  const favorites = await favoriteIds(userId);
  const builtins = listBuiltinTemplates().map((definition) =>
    builtinSummary(definition, favorites.has(definition.id)),
  );
  const platform = (await listPublishedPlatformTemplates()).map((template) =>
    platformSummary(template, template.screenCount, favorites.has(template.id)),
  );
  const rows = await database
    .select()
    .from(templates)
    .where(eq(templates.workspaceId, workspaceId))
    .orderBy(desc(templates.updatedAt));
  const versions = await latestVersionRows(rows.map((row) => row.id));
  const custom = rows
    .filter((row) => filters.includeDrafts || row.status === 'published')
    .map((row) => privateSummary(row, versions.get(row.id)?.document, favorites.has(row.id)));
  return [...builtins, ...platform, ...custom].filter((summary) =>
    matchesFilters(summary, filters),
  );
}

export async function getTemplate(
  userId: string,
  workspaceId: string,
  templateId: string,
  version?: number,
): Promise<TemplateDetail> {
  await requireWorkspaceMembership(userId, workspaceId);
  const favorites = await favoriteIds(userId);
  const builtin = listBuiltinTemplates().find((item) => item.id === templateId);
  if (builtin) {
    const summary = builtinSummary(builtin, favorites.has(builtin.id));
    return {
      ...summary,
      document: structuredClone(builtin.document),
      previewAssets: templatePreviewAssetUrls(builtin),
      related: relatedBuiltinTemplates(builtin).map((definition) =>
        builtinSummary(definition, favorites.has(definition.id)),
      ),
    };
  }

  const platform = await getPlatformTemplateDetail(templateId);
  if (platform) {
    const source = platform.sourceBuiltinId
      ? listBuiltinTemplates().find((item) => item.id === platform.sourceBuiltinId)
      : undefined;
    const related = source
      ? relatedBuiltinTemplates(source).map((definition) =>
          builtinSummary(definition, favorites.has(definition.id)),
        )
      : [];
    return {
      ...platformSummary(platform, platform.screenCount, favorites.has(platform.id)),
      document: structuredClone(platform.document),
      previewAssets: platform.preview,
      related,
    };
  }

  const database = await db();
  const rows = await database
    .select()
    .from(templates)
    .where(and(eq(templates.id, templateId), eq(templates.workspaceId, workspaceId)))
    .limit(1);
  const row = rows[0];
  if (!row) throw new AuthorizationError('Template not found.');
  const versionRows = await database
    .select()
    .from(templateVersions)
    .where(
      and(
        eq(templateVersions.templateId, templateId),
        version === undefined ? undefined : eq(templateVersions.version, version),
      ),
    )
    .orderBy(desc(templateVersions.version))
    .limit(1);
  const versionRow = versionRows[0];
  if (!versionRow) throw new AuthorizationError('Template version not found.');
  const summary = privateSummary(row, versionRow.document, favorites.has(row.id));
  const previewAssets: Record<string, string> = {};
  for (const assetId of collectAssetIds(versionRow.document)) {
    previewAssets[assetId] = `/api/v1/assets/${assetId}/content`;
  }
  const relatedRows = await database
    .select()
    .from(templates)
    .where(and(eq(templates.workspaceId, workspaceId), eq(templates.status, 'published')))
    .orderBy(desc(templates.updatedAt))
    .limit(6);
  const relatedVersions = await latestVersionRows(relatedRows.map((item) => item.id));
  const related = relatedRows
    .filter((item) => item.id !== templateId)
    .slice(0, 3)
    .map((item) =>
      privateSummary(item, relatedVersions.get(item.id)?.document, favorites.has(item.id)),
    );
  return {
    ...summary,
    document: parseDesignDocument(versionRow.document),
    previewAssets,
    related,
  };
}

function replaceAssets(document: DesignDocument, mapping: Map<string, string>): DesignDocument {
  const walk = (layers: Layer[]) => {
    for (const layer of layers) {
      if (layer.type === 'image' && mapping.has(layer.assetId)) {
        layer.assetId = mapping.get(layer.assetId)!;
      }
      if (layer.type === 'device' && mapping.has(layer.captureAssetId)) {
        layer.captureAssetId = mapping.get(layer.captureAssetId)!;
      }
      if (layer.type === 'group') walk(layer.children);
    }
  };
  walk(document.sharedLayers);
  for (const artboard of document.artboards) walk(artboard.layers);
  for (const slot of document.captureSlots) {
    slot.assetIds = slot.assetIds.map((id) => mapping.get(id) ?? id);
  }
  return document;
}

function placeholderSvg(name: string, index: number): string {
  const palettes = [
    ['#0F172A', '#312E81', '#6366F1'],
    ['#1C1917', '#7C2D12', '#F97316'],
    ['#052E1B', '#065F46', '#22C55E'],
    ['#0C4A6E', '#075985', '#0EA5E9'],
    ['#3B0764', '#6B21A8', '#C084FC'],
    ['#4C0519', '#9F1239', '#FB7185'],
  ];
  const [from, via, to] = palettes[index % palettes.length]!;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1179" height="2556" viewBox="0 0 1179 2556">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${from}"/><stop offset="0.55" stop-color="${via}"/><stop offset="1" stop-color="${to}"/>
  </linearGradient></defs>
  <rect width="1179" height="2556" fill="url(#g)"/>
  <circle cx="930" cy="340" r="360" fill="${to}" opacity="0.24"/>
  <circle cx="180" cy="2150" r="420" fill="${from}" opacity="0.42"/>
  <text x="96" y="360" font-family="Inter, sans-serif" font-size="46" font-weight="600" fill="white" opacity="0.7">${escapeXml(
    name,
  )}</text>
  <text x="96" y="470" font-family="Inter, sans-serif" font-size="108" font-weight="700" fill="white">Sample capture</text>
  <text x="96" y="560" font-family="Inter, sans-serif" font-size="44" fill="white" opacity="0.72">Replace with a real app screenshot</text>
  <rect x="96" y="720" width="987" height="360" rx="48" fill="white" opacity="0.1"/>
  <rect x="96" y="1140" width="987" height="360" rx="48" fill="white" opacity="0.08"/>
  <rect x="96" y="1560" width="987" height="360" rx="48" fill="white" opacity="0.06"/>
  <rect x="96" y="2300" width="987" height="120" rx="60" fill="white" opacity="0.12"/>
</svg>`;
}

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function svgFromDataUrl(url: string): string {
  const prefix = 'data:image/svg+xml;charset=utf-8,';
  if (!url.startsWith(prefix)) return url;
  try {
    return decodeURIComponent(url.slice(prefix.length));
  } catch {
    return url;
  }
}

export async function instantiateTemplate(input: {
  userId: string;
  workspaceId: string;
  templateId: string;
  appId: string;
  name?: string;
  version?: number;
}): Promise<{ projectId: string; releaseId: string; document: DesignDocument }> {
  const parsed = instantiateTemplateSchema.safeParse({
    appId: input.appId,
    name: input.name,
    version: input.version,
  });
  if (!parsed.success) {
    throw new ValidationError('Check the project details.', parsed.error.flatten());
  }
  await requireWorkspaceMembership(input.userId, input.workspaceId, ['owner', 'admin', 'editor']);
  const database = await db();
  const appRows = await database
    .select({ id: apps.id })
    .from(apps)
    .where(and(eq(apps.id, parsed.data.appId), eq(apps.workspaceId, input.workspaceId)))
    .limit(1);
  if (!appRows[0]) throw new AuthorizationError('App not found in this workspace.');

  const detail = await getTemplate(
    input.userId,
    input.workspaceId,
    input.templateId,
    input.version,
  );
  const document = structuredClone(detail.document);
  const builtin = listBuiltinTemplates().find((item) => item.id === input.templateId);
  const platform = builtin ? null : await getPlatformTemplateDetail(input.templateId);
  const platformAssetIndex = new Map<string, number>();
  if (platform) {
    platform.document.captureSlots.forEach((slot, index) => {
      for (const assetId of slot.assetIds) platformAssetIndex.set(assetId, index);
    });
  }

  const referenced = collectAssetIds(document);
  const owned =
    referenced.length === 0
      ? []
      : await database
          .select({ id: assets.id })
          .from(assets)
          .where(
            and(
              eq(assets.workspaceId, input.workspaceId),
              isNull(assets.deletedAt),
              inArray(assets.id, referenced),
            ),
          );
  const ownedIds = new Set(owned.map((row) => row.id));
  const mapping = new Map<string, string>();
  let generatedIndex = 0;
  for (const assetId of referenced) {
    if (ownedIds.has(assetId)) continue;
    const screenIndex = builtin
      ? assetScreenIndex(builtin, assetId)
      : (platformAssetIndex.get(assetId) ?? generatedIndex);
    const platformUrl = platform?.preview[assetId];
    const svg = builtin
      ? templateCaptureSvg(builtin, screenIndex)
      : platformUrl
        ? svgFromDataUrl(platformUrl)
        : placeholderSvg(detail.name, generatedIndex);
    const created = await createGeneratedCapture({
      userId: input.userId,
      workspaceId: input.workspaceId,
      originalName: `${detail.name} sample ${generatedIndex + 1}.png`,
      svg,
      kind: builtin ? 'starter' : 'capture',
    });
    mapping.set(assetId, created.id);
    generatedIndex += 1;
  }

  replaceAssets(document, mapping);
  document.id = createId('doc');
  document.revision = 0;
  document.name = parsed.data.name ?? detail.name;
  document.metadata = {
    ...document.metadata,
    fixture: false,
    updatedAt: new Date().toISOString(),
    description:
      document.metadata.description ??
      `Created from ${detail.name} v${detail.version}. Replace the labelled sample captures with real app screenshots.`,
  };

  const projectId = createId('prj');
  const releaseId = createId('rel');
  try {
    await database.transaction(async (tx) => {
      await tx.insert(projects).values({
        id: projectId,
        workspaceId: input.workspaceId,
        appId: parsed.data.appId,
        name: document.name,
        createdBy: input.userId,
      });
      await tx.insert(releases).values({
        id: releaseId,
        projectId,
        name: 'Initial release',
        version: '1.0',
        isInitial: true,
        createdBy: input.userId,
      });
      await tx.insert(designRevisions).values({
        id: createId('rev'),
        releaseId,
        revision: 0,
        document,
        createdBy: input.userId,
        note: `Created from template ${detail.name} v${detail.version}`,
      });
      if (mapping.size > 0) {
        await tx
          .update(assets)
          .set({ projectId })
          .where(inArray(assets.id, [...mapping.values()]));
      }
    });
  } catch (error) {
    await database
      .delete(projects)
      .where(eq(projects.id, projectId))
      .catch(() => undefined);
    throw error;
  }
  return { projectId, releaseId, document };
}

function assetScreenIndex(definition: BuiltinTemplateDefinition, assetId: string): number {
  const index = definition.screens.findIndex(
    (_screen, screenIndex) =>
      assetId === `tpl_asset_${definition.slug}_${screenIndex + 1}` ||
      assetId.includes(`_${screenIndex + 1}`),
  );
  return index === -1 ? 0 : index;
}

export async function saveProjectAsTemplate(input: {
  userId: string;
  projectId: string;
  data: unknown;
}): Promise<{ templateId: string; version: number }> {
  const parsed = saveProjectAsTemplateSchema.safeParse(input.data);
  if (!parsed.success) {
    throw new ValidationError('Check the template details.', parsed.error.flatten());
  }
  const database = await db();
  const projectRows = await database
    .select()
    .from(projects)
    .where(eq(projects.id, input.projectId))
    .limit(1);
  const project = projectRows[0];
  if (!project) throw new AuthorizationError('Project not found.');
  await requireWorkspaceMembership(input.userId, project.workspaceId, ['owner', 'admin', 'editor']);
  const revisionRows = await database
    .select({ document: designRevisions.document })
    .from(designRevisions)
    .innerJoin(releases, eq(designRevisions.releaseId, releases.id))
    .where(eq(releases.projectId, input.projectId))
    .orderBy(desc(designRevisions.revision))
    .limit(1);
  const revision = revisionRows[0];
  if (!revision)
    throw new ValidationError('This project has no saved design to save as a template.');

  const document = parseDesignDocument(structuredClone(revision.document));
  document.metadata = {
    ...document.metadata,
    description: parsed.data.description || `Private template saved from ${project.name}.`,
  };
  const templateId = createId('tpl');
  try {
    await database.transaction(async (tx) => {
      await tx.insert(templates).values({
        id: templateId,
        workspaceId: project.workspaceId,
        name: parsed.data.name,
        description: parsed.data.description,
        category: parsed.data.category,
        style: parsed.data.style,
        tags: parsed.data.tags,
        platforms: parsed.data.platforms,
        deviceFamilies: parsed.data.deviceFamilies,
        status: parsed.data.status,
        currentVersion: 1,
        createdBy: input.userId,
      });
      await tx.insert(templateVersions).values({
        id: createId('tver'),
        templateId,
        version: 1,
        document,
        changelog: `Saved from project ${project.name}`,
        createdBy: input.userId,
      });
    });
  } catch (error) {
    if (
      String(error).includes('templates_workspace_name_unique') ||
      String(error).includes('duplicate key')
    ) {
      throw new ConflictError('A template with this name already exists in the workspace.');
    }
    throw error;
  }
  return { templateId, version: 1 };
}

export async function updateTemplateStatus(input: {
  userId: string;
  workspaceId: string;
  templateId: string;
  status: TemplateStatus;
}): Promise<void> {
  await requireWorkspaceMembership(input.userId, input.workspaceId, ['owner', 'admin', 'editor']);
  const parsed = templateStatusSchema.safeParse(input.status);
  if (!parsed.success) throw new ValidationError('Choose draft or published.');
  const database = await db();
  const rows = await database
    .update(templates)
    .set({ status: parsed.data, updatedAt: new Date() })
    .where(and(eq(templates.id, input.templateId), eq(templates.workspaceId, input.workspaceId)))
    .returning({ id: templates.id });
  if (!rows[0]) throw new AuthorizationError('Template not found.');
}

export async function setTemplateFavorite(input: {
  userId: string;
  templateId: string;
  favorite: boolean;
}): Promise<void> {
  const database = await db();
  if (input.favorite) {
    await database
      .insert(templateFavorites)
      .values({ userId: input.userId, templateId: input.templateId })
      .onConflictDoNothing();
  } else {
    await database
      .delete(templateFavorites)
      .where(
        and(
          eq(templateFavorites.userId, input.userId),
          eq(templateFavorites.templateId, input.templateId),
        ),
      );
  }
}

export const templateFilterSchemas = {
  category: templateCategorySchema,
  style: templateStyleSchema,
  deviceFamily: templateDeviceFamilySchema,
};
