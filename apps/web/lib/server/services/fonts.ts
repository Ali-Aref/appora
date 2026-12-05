import 'server-only';
import { MAX_FONT_BYTES, brandFontLicenseSchema } from '@appora/contracts';
import { createId } from '@appora/design-document';
import { brandKits, fontAssets } from '@appora/database';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../db';
import {
  AuthorizationError,
  ConflictError,
  PayloadTooLargeError,
  ValidationError,
} from '../errors';
import { deleteObject, getObject, putObject } from '../storage';
import { requireWorkspaceMembership } from './users';
import { detectFontFormat } from '../../fonts/format';

export type FontSummary = {
  id: string;
  workspaceId: string;
  family: string;
  weight: number;
  style: 'normal' | 'italic';
  license: string;
  licenseAcknowledged: boolean;
  mimeType: string;
  byteSize: number;
  contentUrl: string;
  createdAt: Date;
};

type FontRowLike = {
  id: string;
  workspaceId: string;
  family: string;
  weight: number;
  style: 'normal' | 'italic';
  license: string;
  licenseAcknowledged: boolean;
  mimeType: string;
  byteSize: number;
  createdAt: Date;
};

function toSummary(row: FontRowLike): FontSummary {
  return {
    ...row,
    contentUrl: `/api/v1/fonts/${row.id}/content`,
  };
}

export async function storeFont(input: {
  userId: string;
  workspaceId: string;
  bytes: Buffer;
  meta: {
    family: string;
    weight: number;
    style: 'normal' | 'italic';
    license: string;
    licenseAcknowledged: boolean;
  };
}): Promise<FontSummary> {
  await requireWorkspaceMembership(input.userId, input.workspaceId, ['owner', 'admin', 'editor']);
  const parsed = brandFontLicenseSchema.safeParse(input.meta);
  if (!parsed.success) {
    throw new ValidationError('Check the font details.', parsed.error.flatten());
  }
  if (!parsed.data.licenseAcknowledged) {
    throw new ValidationError(
      'Confirm that you have the licence to use and redistribute this font in this workspace.',
    );
  }
  if (input.bytes.byteLength === 0) throw new ValidationError('The font file is empty.');
  if (input.bytes.byteLength > MAX_FONT_BYTES) {
    throw new PayloadTooLargeError(
      `Fonts must be ${Math.round(MAX_FONT_BYTES / (1024 * 1024))}MB or smaller.`,
    );
  }
  const format = detectFontFormat(input.bytes);
  if (!format) {
    throw new ValidationError('Upload a real WOFF2, WOFF, TTF or OTF font file.');
  }

  const database = await db();
  const fontId = createId('fnt');
  const storageKey = `${input.workspaceId}/fonts/${fontId}.${format.extension}`;
  await putObject(storageKey, input.bytes);
  try {
    const rows = await database
      .insert(fontAssets)
      .values({
        id: fontId,
        workspaceId: input.workspaceId,
        family: parsed.data.family,
        weight: parsed.data.weight,
        style: parsed.data.style,
        license: parsed.data.license,
        licenseAcknowledged: true,
        storageKey,
        mimeType: format.mimeType,
        byteSize: input.bytes.byteLength,
        createdBy: input.userId,
      })
      .returning();
    const row = rows[0];
    if (!row) throw new Error('Font insert returned no row.');
    return toSummary(row);
  } catch (error) {
    await deleteObject(storageKey).catch(() => undefined);
    throw error;
  }
}

export async function listWorkspaceFonts(
  userId: string,
  workspaceId: string,
): Promise<FontSummary[]> {
  await requireWorkspaceMembership(userId, workspaceId);
  const database = await db();
  const rows = await database
    .select()
    .from(fontAssets)
    .where(eq(fontAssets.workspaceId, workspaceId))
    .orderBy(desc(fontAssets.createdAt));
  return rows.map(toSummary);
}

export async function requireFontAccess(userId: string, fontId: string) {
  const database = await db();
  const rows = await database.select().from(fontAssets).where(eq(fontAssets.id, fontId)).limit(1);
  const font = rows[0];
  if (!font) throw new AuthorizationError('Font not found.');
  await requireWorkspaceMembership(userId, font.workspaceId);
  return font;
}

export async function readFontBytes(
  userId: string,
  fontId: string,
): Promise<{ bytes: Buffer; mimeType: string; family: string }> {
  const font = await requireFontAccess(userId, fontId);
  return {
    bytes: await getObject(font.storageKey),
    mimeType: font.mimeType,
    family: font.family,
  };
}

export async function deleteFont(userId: string, fontId: string): Promise<void> {
  const font = await requireFontAccess(userId, fontId);
  await requireWorkspaceMembership(userId, font.workspaceId, ['owner', 'admin', 'editor']);
  const database = await db();
  const kits = await database
    .select({ id: brandKits.id, fontIds: brandKits.fontIds })
    .from(brandKits)
    .where(and(eq(brandKits.workspaceId, font.workspaceId)));
  const used = kits.some((kit) => kit.fontIds.includes(fontId));
  if (used) {
    throw new ConflictError('This font is used by a brand kit. Remove it from the kit first.');
  }
  await database.delete(fontAssets).where(eq(fontAssets.id, fontId));
  await deleteObject(font.storageKey).catch(() => undefined);
}
