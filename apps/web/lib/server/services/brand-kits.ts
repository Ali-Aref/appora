import 'server-only';
import { createBrandKitSchema, updateBrandKitSchema } from '@appora/contracts';
import { createId, type BrandTokens } from '@appora/design-document';
import { assets, brandKits, fontAssets } from '@appora/database';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { db } from '../db';
import { AuthorizationError, ConflictError, ValidationError } from '../errors';
import { BUILTIN_BRAND_KITS, getBuiltinBrandKit } from '../../brand-kits/presets';
import { requireWorkspaceMembership } from './users';

export type BrandKitFont = {
  id: string;
  family: string;
  weight: number;
  style: 'normal' | 'italic';
  contentUrl: string;
  mimeType: string;
};

export type BrandKitSummary = {
  id: string;
  workspaceId: string | null;
  name: string;
  description: string;
  builtin: boolean;
  tokens: BrandTokens;
  logoAssetId: string | null;
  appIconAssetId: string | null;
  fontIds: string[];
  fonts: BrandKitFont[];
  createdAt?: Date;
  updatedAt?: Date;
};

type BrandKitRowLike = {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  tokens: BrandTokens;
  logoAssetId: string | null;
  appIconAssetId: string | null;
  fontIds: string[];
  createdAt: Date;
  updatedAt: Date;
};

async function resolveFonts(workspaceId: string, fontIds: string[]): Promise<BrandKitFont[]> {
  if (fontIds.length === 0) return [];
  const database = await db();
  const rows = await database
    .select()
    .from(fontAssets)
    .where(and(eq(fontAssets.workspaceId, workspaceId), inArray(fontAssets.id, fontIds)));
  const byId = new Map(rows.map((row) => [row.id, row]));
  return fontIds.flatMap((id) => {
    const row = byId.get(id);
    if (!row) return [];
    return [
      {
        id: row.id,
        family: row.family,
        weight: row.weight,
        style: row.style,
        contentUrl: `/api/v1/fonts/${row.id}/content`,
        mimeType: row.mimeType,
      },
    ];
  });
}

function toSummary(row: BrandKitRowLike, fonts: BrandKitFont[]): BrandKitSummary {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    name: row.name,
    description: row.description,
    builtin: false,
    tokens: row.tokens,
    logoAssetId: row.logoAssetId,
    appIconAssetId: row.appIconAssetId,
    fontIds: row.fontIds,
    fonts,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function builtinSummaries(): BrandKitSummary[] {
  return BUILTIN_BRAND_KITS.map((kit) => ({
    id: kit.id,
    workspaceId: null,
    name: kit.name,
    description: kit.description,
    builtin: true,
    tokens: structuredClone(kit.tokens),
    logoAssetId: null,
    appIconAssetId: null,
    fontIds: [],
    fonts: [],
  }));
}

export async function listBrandKits(
  userId: string,
  workspaceId: string,
): Promise<BrandKitSummary[]> {
  await requireWorkspaceMembership(userId, workspaceId);
  const database = await db();
  const rows = await database
    .select()
    .from(brandKits)
    .where(eq(brandKits.workspaceId, workspaceId))
    .orderBy(desc(brandKits.updatedAt));
  const allFontIds = [...new Set(rows.flatMap((row) => row.fontIds))];
  const fontRows =
    allFontIds.length === 0
      ? []
      : await database
          .select()
          .from(fontAssets)
          .where(and(eq(fontAssets.workspaceId, workspaceId), inArray(fontAssets.id, allFontIds)));
  const fontById = new Map(fontRows.map((row) => [row.id, row]));
  const custom = rows.map((row) =>
    toSummary(
      row,
      row.fontIds.flatMap((id) => {
        const font = fontById.get(id);
        return font
          ? [
              {
                id: font.id,
                family: font.family,
                weight: font.weight,
                style: font.style,
                contentUrl: `/api/v1/fonts/${font.id}/content`,
                mimeType: font.mimeType,
              },
            ]
          : [];
      }),
    ),
  );
  return [...builtinSummaries(), ...custom];
}

export async function getBrandKit(
  userId: string,
  workspaceId: string,
  kitId: string,
): Promise<BrandKitSummary> {
  const builtin = getBuiltinBrandKit(kitId);
  if (builtin) {
    await requireWorkspaceMembership(userId, workspaceId);
    return {
      id: builtin.id,
      workspaceId: null,
      name: builtin.name,
      description: builtin.description,
      builtin: true,
      tokens: structuredClone(builtin.tokens),
      logoAssetId: null,
      appIconAssetId: null,
      fontIds: [],
      fonts: [],
    };
  }
  await requireWorkspaceMembership(userId, workspaceId);
  const database = await db();
  const rows = await database
    .select()
    .from(brandKits)
    .where(and(eq(brandKits.id, kitId), eq(brandKits.workspaceId, workspaceId)))
    .limit(1);
  const row = rows[0];
  if (!row) throw new AuthorizationError('Brand kit not found.');
  return toSummary(row, await resolveFonts(row.workspaceId, row.fontIds));
}

async function validateReferences(input: {
  workspaceId: string;
  logoAssetId?: string | null;
  appIconAssetId?: string | null;
  fontIds?: string[];
}): Promise<void> {
  const database = await db();
  const assetIds = [input.logoAssetId, input.appIconAssetId].filter(
    (id): id is string => typeof id === 'string' && id.length > 0,
  );
  if (assetIds.length > 0) {
    const rows = await database
      .select({ id: assets.id })
      .from(assets)
      .where(
        and(
          eq(assets.workspaceId, input.workspaceId),
          isNull(assets.deletedAt),
          inArray(assets.id, assetIds),
        ),
      );
    if (rows.length !== new Set(assetIds).size) {
      throw new ValidationError('Logo and app icon must reference assets in this workspace.');
    }
  }
  if (input.fontIds && input.fontIds.length > 0) {
    const rows = await database
      .select({ id: fontAssets.id })
      .from(fontAssets)
      .where(
        and(
          eq(fontAssets.workspaceId, input.workspaceId),
          inArray(fontAssets.id, [...new Set(input.fontIds)]),
        ),
      );
    if (rows.length !== new Set(input.fontIds).size) {
      throw new ValidationError('Font IDs must belong to this workspace.');
    }
  }
}

export async function createBrandKit(
  userId: string,
  workspaceId: string,
  input: unknown,
): Promise<BrandKitSummary> {
  await requireWorkspaceMembership(userId, workspaceId, ['owner', 'admin', 'editor']);
  const parsed = createBrandKitSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError('Check the brand kit details.', parsed.error.flatten());
  }
  await validateReferences({ workspaceId, ...parsed.data });
  const database = await db();
  try {
    const rows = await database
      .insert(brandKits)
      .values({
        id: createId('bkit'),
        workspaceId,
        name: parsed.data.name,
        description: parsed.data.description,
        tokens: parsed.data.tokens,
        logoAssetId: parsed.data.logoAssetId ?? null,
        appIconAssetId: parsed.data.appIconAssetId ?? null,
        fontIds: parsed.data.fontIds,
        createdBy: userId,
      })
      .returning();
    const row = rows[0];
    if (!row) throw new Error('Brand kit insert returned no row.');
    return toSummary(row, await resolveFonts(workspaceId, row.fontIds));
  } catch (error) {
    if (
      String(error).includes('brand_kits_workspace_name_unique') ||
      String(error).includes('duplicate key')
    ) {
      throw new ConflictError('A brand kit with this name already exists in the workspace.');
    }
    throw error;
  }
}

export async function updateBrandKit(
  userId: string,
  workspaceId: string,
  kitId: string,
  input: unknown,
): Promise<BrandKitSummary> {
  await requireWorkspaceMembership(userId, workspaceId, ['owner', 'admin', 'editor']);
  const parsed = updateBrandKitSchema.safeParse(input);
  if (!parsed.success) {
    throw new ValidationError('Check the brand kit details.', parsed.error.flatten());
  }
  const database = await db();
  const existing = await database
    .select()
    .from(brandKits)
    .where(and(eq(brandKits.id, kitId), eq(brandKits.workspaceId, workspaceId)))
    .limit(1);
  if (!existing[0]) throw new AuthorizationError('Brand kit not found.');
  await validateReferences({ workspaceId, ...parsed.data });
  try {
    const rows = await database
      .update(brandKits)
      .set({
        ...parsed.data,
        updatedAt: new Date(),
      })
      .where(and(eq(brandKits.id, kitId), eq(brandKits.workspaceId, workspaceId)))
      .returning();
    const row = rows[0];
    if (!row) throw new AuthorizationError('Brand kit not found.');
    return toSummary(row, await resolveFonts(workspaceId, row.fontIds));
  } catch (error) {
    if (
      String(error).includes('brand_kits_workspace_name_unique') ||
      String(error).includes('duplicate key')
    ) {
      throw new ConflictError('A brand kit with this name already exists in the workspace.');
    }
    throw error;
  }
}

export async function deleteBrandKit(
  userId: string,
  workspaceId: string,
  kitId: string,
): Promise<void> {
  await requireWorkspaceMembership(userId, workspaceId, ['owner', 'admin', 'editor']);
  const database = await db();
  await database
    .delete(brandKits)
    .where(and(eq(brandKits.id, kitId), eq(brandKits.workspaceId, workspaceId)));
}
