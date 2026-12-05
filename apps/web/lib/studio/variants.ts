'use client';

import { useMemo } from 'react';
import { getDevicePreset, presetCaptureSize, type DevicePreset } from '@appora/device-library';
import { findVariant, resolveVariantDocument, variantTargetSize } from '@appora/editor-core';
import type { DesignDocument, VariantOverride } from '@appora/design-document';
import { useStudio } from '@/components/studio/studio-provider';

export function variantPreset(variant: VariantOverride | undefined): DevicePreset | undefined {
  return variant?.presetId ? getDevicePreset(variant.presetId) : undefined;
}

export function resolvedVariantDocument(
  document: DesignDocument,
  variant: VariantOverride | undefined,
  fallback: { width: number; height: number },
): {
  document: DesignDocument;
  warnings: ReturnType<typeof resolveVariantDocument>['warnings'];
} | null {
  if (!variant) return null;
  const preset = variantPreset(variant);
  const target = variantTargetSize(variant, preset ? preset.capture : undefined, fallback);
  return resolveVariantDocument(document, variant, { target, presetId: variant.presetId });
}

/** Resolved variant preview for the currently active variant, memoised per edit. */
export function useActiveVariantDocument() {
  const document = useStudio((state) => state.document);
  const activeVariantId = useStudio((state) => state.activeVariantId);
  const artboardIndex = useStudio((state) => state.artboardIndex);
  return useMemo(() => {
    const variant = activeVariantId ? findVariant(document, activeVariantId) : undefined;
    const artboard = document.artboards[artboardIndex] ?? document.artboards[0];
    return resolvedVariantDocument(
      document,
      variant,
      artboard ? { width: artboard.width, height: artboard.height } : { width: 1290, height: 2796 },
    );
  }, [document, activeVariantId, artboardIndex]);
}

export function presetTargetSize(
  preset: DevicePreset | undefined,
  orientation: 'portrait' | 'landscape',
): { width: number; height: number } | undefined {
  if (!preset) return undefined;
  return presetCaptureSize(preset, orientation);
}
