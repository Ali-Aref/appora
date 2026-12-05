import type { Artboard, CaptureSlot, DesignDocument, Layer } from '@appora/design-document';

export type CapturePlatform = 'ios' | 'android' | 'universal';
export type CaptureFamily = 'phone' | 'tablet' | 'any';

export type CaptureRequirement = {
  artboardId?: string;
  platform?: CapturePlatform;
  family?: CaptureFamily;
  locale?: string;
  semanticKey?: string;
};

export type CaptureResolution = {
  status: 'matched' | 'missing' | 'unassigned';
  slot?: CaptureSlot;
  assetId?: string;
  message: string;
};

function deviceIdsInLayers(layers: readonly Layer[]): string[] {
  const ids: string[] = [];
  for (const layer of layers) {
    if (layer.type === 'device') ids.push(layer.deviceId);
    if (layer.type === 'group') ids.push(...deviceIdsInLayers(layer.children));
  }
  return ids;
}

/** Slots that can belong to an artboard, including legacy inferred slots. */
export function captureSlotsForArtboard(
  document: DesignDocument,
  artboard: Artboard,
): CaptureSlot[] {
  const deviceIds = new Set(deviceIdsInLayers(artboard.layers));
  return document.captureSlots.filter(
    (slot) =>
      slot.artboardId === artboard.id ||
      (!slot.artboardId && slot.deviceId !== undefined && deviceIds.has(slot.deviceId)) ||
      // Legacy document-level slots without any binding apply to every
      // artboard; platform/family matching still prevents unsafe fallback.
      (!slot.artboardId && slot.deviceId === undefined),
  );
}

function scoreSlot(slot: CaptureSlot, requirement: CaptureRequirement): number {
  let score = 0;
  if (requirement.platform) {
    if (slot.platform === requirement.platform) score += 8;
    else if (slot.platform === 'universal') score += 2;
    else return -1;
  }
  if (requirement.family && requirement.family !== 'any') {
    if (slot.family === requirement.family) score += 4;
    else if (slot.family === undefined || slot.family === 'any') score += 1;
    else return -1;
  }
  if (requirement.locale) {
    if (slot.locale === requirement.locale) score += 2;
    else if (slot.locale === undefined) score += 0;
    else return -1;
  } else if (slot.locale === undefined) {
    score += 1;
  }
  if (requirement.semanticKey) {
    if (slot.semanticKey === requirement.semanticKey) score += 6;
    else if (slot.semanticKey !== undefined) return -1;
  }
  return score;
}

/**
 * Resolves the capture for a semantic requirement. It never falls back to a
 * slot from another platform or device family: a missing Android/tablet capture
 * is reported as missing rather than silently reusing an iOS phone capture.
 */
export function resolveSemanticCapture(
  document: DesignDocument,
  artboard: Artboard,
  requirement: CaptureRequirement = {},
): CaptureResolution {
  const candidates = captureSlotsForArtboard(document, artboard)
    .map((slot) => ({ slot, score: scoreSlot(slot, requirement) }))
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => b.score - a.score);

  const best = candidates[0];
  if (!best) {
    const label = [requirement.platform, requirement.family, requirement.locale]
      .filter(Boolean)
      .join(' / ');
    return {
      status: 'missing',
      message: `No capture slot for ${label || 'this artboard'}.`,
    };
  }
  const assetId = best.slot.assetIds[0];
  if (!assetId) {
    return {
      status: 'unassigned',
      slot: best.slot,
      message: `Capture slot "${best.slot.name}" has no capture assigned.`,
    };
  }
  return {
    status: 'matched',
    slot: best.slot,
    assetId,
    message: `Using "${best.slot.name}".`,
  };
}

export type MissingCaptureWarning = {
  artboardId: string;
  artboardName: string;
  code: 'CAPTURE_MISSING' | 'CAPTURE_SLOT_EMPTY';
  message: string;
};

/**
 * Explicit warnings for required semantic slots. Platform/family are read from
 * the slots themselves so the editor flags a missing Android or tablet capture
 * even before the user opens the assignment UI.
 */
export function missingCaptureWarnings(document: DesignDocument): MissingCaptureWarning[] {
  const warnings: MissingCaptureWarning[] = [];
  for (const artboard of document.artboards) {
    const slots = captureSlotsForArtboard(document, artboard);
    const requirements = slots.map((slot) => ({
      platform: slot.platform,
      family: slot.family ?? 'any',
      locale: slot.locale,
      semanticKey: slot.semanticKey,
      required: slot.required ?? false,
    }));

    for (const requirement of requirements) {
      const resolution = resolveSemanticCapture(document, artboard, requirement);
      if (resolution.status === 'matched') continue;
      if (!requirement.required) continue;
      warnings.push({
        artboardId: artboard.id,
        artboardName: artboard.name,
        code: resolution.status === 'unassigned' ? 'CAPTURE_SLOT_EMPTY' : 'CAPTURE_MISSING',
        message: `${artboard.name}: ${resolution.message}`,
      });
    }
  }
  return warnings;
}
