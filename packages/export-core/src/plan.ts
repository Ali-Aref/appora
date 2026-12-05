import {
  isFeatureGraphicArtboard,
  type Artboard,
  type DesignDocument,
  type Paint,
} from '@appora/design-document';
import { captureSlotsForArtboard, resolveSemanticCapture } from '@appora/editor-core';
import {
  canonicalSize,
  orientationOf,
  type OutputFormat,
  type PixelSize,
  type StoreTarget,
} from '@appora/store-specs';
import type {
  ExportFormat,
  ExportPlanItem,
  ExportSnapshot,
  ExportTargetSnapshot,
} from './types';

/** Lowercase, ASCII-only, collision-safe path segment. */
export function sanitizeFilename(input: string, fallback = 'screen', maxLength = 60): string {
  const normalized = input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');
  return normalized || fallback;
}

export function resolveExportFormat(
  request: ExportSnapshot['request'],
  target: StoreTarget,
): ExportFormat {
  if (request.format !== 'auto') return request.format;
  return target.formats[0] ?? 'png';
}

export function sortedScreenshotArtboards(
  document: DesignDocument,
  artboardIds?: readonly string[],
): { artboard: Artboard; index: number }[] {
  const selected = artboardIds ? new Set(artboardIds) : null;
  return document.artboards
    .map((artboard, index) => ({ artboard, index }))
    .filter(({ artboard }) => !isFeatureGraphicArtboard(artboard))
    .filter(({ artboard }) => !selected || selected.has(artboard.id));
}

export function selectedFeatureGraphicArtboard(
  document: DesignDocument,
  artboardIds?: readonly string[],
): { artboard: Artboard; index: number } | undefined {
  const selected = artboardIds ? new Set(artboardIds) : null;
  return document.artboards
    .map((artboard, index) => ({ artboard, index }))
    .find(
      ({ artboard }) =>
        isFeatureGraphicArtboard(artboard) && (!selected || selected.has(artboard.id)),
    );
}

function targetSlug(target: StoreTarget): string {
  return sanitizeFilename(target.id.replace(/^[a-z-]+:/, ''), 'target', 40);
}

function storeFolder(storeId: string): string {
  return storeId === 'apple-app-store' ? 'apple-app-store' : 'google-play';
}

function extensionFor(format: ExportFormat): string {
  return format === 'png' ? 'png' : 'jpg';
}

export type BuildPlanOptions = {
  /** Optional per-artboard device preset, used only for manifest hints. */
  presetIdsByArtboard?: Record<string, string | undefined>;
};

export type BuildPlanInput = {
  document: ExportSnapshot['document'];
  request: ExportSnapshot['request'];
  targets: readonly ExportTargetSnapshot[];
};

/**
 * Builds the deterministic file plan. Store target order follows the request
 * order; within a target, artboards are ordered as they appear in the
 * document. Feature graphics are emitted once per Google Play specification.
 */
export function buildExportPlan(
  snapshot: BuildPlanInput,
  _options: BuildPlanOptions = {},
): ExportPlanItem[] {
  const artboards = sortedScreenshotArtboards(snapshot.document, snapshot.request.artboardIds);
  const featureArtboard = snapshot.request.includeFeatureGraphic
    ? selectedFeatureGraphicArtboard(snapshot.document, snapshot.request.artboardIds)
    : undefined;
  const plan: ExportPlanItem[] = [];

  for (const targetSnapshot of snapshot.targets) {
    const target = targetSnapshot.target;
    const format = resolveExportFormat(snapshot.request, target);
    for (const { artboard, index } of artboards) {
      const sourceSize: PixelSize = { width: artboard.width, height: artboard.height };
      const orientation = orientationOf(sourceSize);
      const size = canonicalSize(target, orientation);
      plan.push({
        order: plan.length + 1,
        path: `${storeFolder(target.storeId)}/${snapshot.request.locale}/${targetSlug(target)}/${String(
          index + 1,
        ).padStart(2, '0')}-${sanitizeFilename(artboard.name, 'screenshot')}.${extensionFor(format)}`,
        kind: 'screenshot',
        storeId: target.storeId,
        platform: target.platform,
        storeName: targetSnapshot.storeName,
        targetId: target.id,
        targetLabel: target.label,
        deviceClass: target.deviceClass,
        specificationId: targetSnapshot.specificationId,
        specificationVersion: targetSnapshot.specificationVersion,
        locale: snapshot.request.locale,
        artboardId: artboard.id,
        artboardIndex: index,
        artboardName: artboard.name,
        width: size.width,
        height: size.height,
        format,
        quality: snapshot.request.quality,
        orientation,
        transparency: target.transparency,
      });
    }
  }

  if (featureArtboard) {
    const google = snapshot.targets.find(
      (target) => target.target.storeId === 'google-play' && target.target.id === 'google:phone',
    ) ??
      snapshot.targets.find((target) => target.target.storeId === 'google-play');
    if (google) {
      const format = resolveExportFormat(snapshot.request, google.target);
      plan.push({
        order: plan.length + 1,
        path: `google-play/${snapshot.request.locale}/feature-graphic.${extensionFor(format)}`,
        kind: 'feature-graphic',
        storeId: 'google-play',
        platform: 'android',
        storeName: google.storeName,
        targetId: 'google:feature-graphic',
        targetLabel: 'Feature graphic',
        deviceClass: 'feature-graphic',
        specificationId: google.specificationId,
        specificationVersion: google.specificationVersion,
        locale: snapshot.request.locale,
        artboardId: featureArtboard.artboard.id,
        artboardIndex: featureArtboard.index,
        artboardName: featureArtboard.artboard.name,
        width: featureArtboard.artboard.width,
        height: featureArtboard.artboard.height,
        format,
        quality: snapshot.request.quality,
        orientation: orientationOf({
          width: featureArtboard.artboard.width,
          height: featureArtboard.artboard.height,
        }),
        transparency: 'forbidden',
      });
    }
  }

  return plan;
}

export type PlannedCounts = {
  total: number;
  screenshots: number;
  featureGraphics: number;
  perTarget: Record<string, number>;
};

export function countPlan(plan: readonly ExportPlanItem[]): PlannedCounts {
  const perTarget: Record<string, number> = {};
  for (const item of plan) {
    if (item.kind === 'screenshot') perTarget[item.targetId] = (perTarget[item.targetId] ?? 0) + 1;
  }
  return {
    total: plan.length,
    screenshots: plan.filter((item) => item.kind === 'screenshot').length,
    featureGraphics: plan.filter((item) => item.kind === 'feature-graphic').length,
    perTarget,
  };
}

export function targetSnapshotForPlan(
  targets: readonly ExportTargetSnapshot[],
  plan: ExportPlanItem,
): ExportTargetSnapshot | undefined {
  return targets.find((entry) => entry.target.id === plan.targetId);
}

// Re-exported for callers that want the list of slots without importing
// editor-core directly (validation and worker both depend on this package).
export { captureSlotsForArtboard, resolveSemanticCapture };
export type { OutputFormat, Paint };
