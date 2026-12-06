import {
  collectAssetIds,
  collectFontRequirements,
  storeLocaleFor,
  walkLayers,
  type Artboard,
  type Paint,
  type TextLayer,
} from '@appora/design-document';
import {
  findLocale,
  resolveLocalizedDocument,
  validateLocalization,
} from '@appora/localization-core';
import {
  captureSlotsForArtboard,
  estimateTextBlockHeight,
  resolveSemanticCapture,
} from '@appora/editor-core';
import {
  checkTargetSize,
  getStoreSpecification,
  type PixelSize,
  type StoreTarget,
} from '@appora/store-specs';
import {
  buildExportPlan,
  countPlan,
  requestedLocales,
  resolveExportFormat,
  selectedFeatureGraphicArtboard,
} from './plan';
import type {
  ExportIssue,
  ExportSeverity,
  ExportValidationInput,
  ExportValidationResult,
} from './types';

const BUILTIN_FONT_FAMILIES = new Set([
  'Inter',
  'Noto Sans Arabic',
  'Arial',
  'Helvetica',
  'sans-serif',
]);

const SEVERITY_ORDER: Record<ExportSeverity, number> = { blocker: 0, warning: 1, note: 2 };

export function paintHasAlpha(paint: Paint): boolean {
  switch (paint.type) {
    case 'solid':
      return colorHasAlpha(paint.color);
    case 'mesh-gradient':
      return (
        colorHasAlpha(paint.background) || paint.points.some((point) => colorHasAlpha(point.color))
      );
    case 'pattern':
      return colorHasAlpha(paint.background) || colorHasAlpha(paint.color);
    case 'linear-gradient':
    case 'radial-gradient':
      return paint.stops.some((stop) => colorHasAlpha(stop.color));
  }
}

export function colorHasAlpha(color: string): boolean {
  const value = color.trim();
  const rgba = value.match(/^rgba\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*([\d.]+)\s*\)$/i);
  if (rgba) return Number.parseFloat(rgba[1] ?? '1') < 1;
  if (/^#[0-9a-f]{4}$/i.test(value)) return value[4]?.toLowerCase() !== 'f';
  if (/^#[0-9a-f]{8}$/i.test(value)) return value.slice(7).toLowerCase() !== 'ff';
  return false;
}

function issue(
  issues: ExportIssue[],
  severity: ExportSeverity,
  code: string,
  message: string,
  context?: ExportIssue['context'],
): void {
  issues.push({ severity, code, message, ...(context ? { context } : {}) });
}

function textOverflowIssue(layer: TextLayer): string | null {
  if (!layer.visible || layer.text.trim().length === 0) return null;
  const height = layer.height;
  if (height === undefined) return null;
  const fits = (fontSize: number) =>
    estimateTextBlockHeight(layer, fontSize, layer.width) <= height + 0.5;
  if (fits(layer.fontSize)) return null;
  if (layer.autoFit === 'shrink') {
    const minimum = layer.minFontSize ?? Math.max(8, layer.fontSize * 0.4);
    if (fits(minimum)) return null;
    return `Text layer "${layer.name}" still overflows after shrink-to-fit at ${Math.round(minimum)}px.`;
  }
  return `Text layer "${layer.name}" overflows its fixed box. Enable shrink-to-fit or shorten the copy.`;
}

function checkArtboardIssue(issues: ExportIssue[], target: StoreTarget, artboard: Artboard): void {
  const size: PixelSize = { width: artboard.width, height: artboard.height };
  const check = checkTargetSize(target, size);
  if (!check.ok) {
    issue(issues, 'blocker', 'TARGET_SIZE_UNSUPPORTED', `${artboard.name}: ${check.reason}`, {
      targetId: target.id,
      storeId: target.storeId,
      artboardId: artboard.id,
    });
    return;
  }
  if (!check.exact) {
    issue(
      issues,
      'warning',
      'TARGET_SIZE_RESAMPLED',
      `${artboard.name}: ${artboard.width}×${artboard.height} will be rendered at ${check.size.width}×${check.size.height} for ${target.label}.`,
      {
        targetId: target.id,
        storeId: target.storeId,
        artboardId: artboard.id,
      },
    );
  }
}

/**
 * Pre-export validation. It never renders; it inspects the immutable snapshot,
 * store registry rules, capture bindings and text-fitting estimates. Blockers
 * prevent the job from being enqueued, warnings are actionable, notes explain
 * advisory storefront behaviour.
 */
export function validateExportInput(input: ExportValidationInput): ExportValidationResult {
  const issues: ExportIssue[] = [];
  const request = input.request;

  if (new Set(request.targetIds).size !== request.targetIds.length) {
    issue(issues, 'blocker', 'TARGET_DUPLICATED', 'Each store target can be selected only once.');
  }
  if (input.targets.length === 0) {
    issue(issues, 'blocker', 'TARGET_MISSING', 'Select at least one store target.');
  }

  const locales = requestedLocales(request);
  if (new Set(locales).size !== locales.length) {
    issue(issues, 'blocker', 'LOCALE_DUPLICATED', 'Each locale can be requested only once.');
  }

  const plan = buildExportPlan({
    document: input.document,
    request,
    targets: input.targets,
  });
  const counts = countPlan(plan);
  const requestedArtboards = request.artboardIds ? new Set(request.artboardIds) : null;
  const screenshotArtboards = input.document.artboards
    .map((artboard, index) => ({ artboard, index }))
    .filter(({ artboard }) => artboard.kind !== 'feature-graphic')
    .filter(({ artboard }) => !requestedArtboards || requestedArtboards.has(artboard.id));

  if (screenshotArtboards.length === 0) {
    issue(issues, 'blocker', 'ARTBOARD_MISSING', 'This project has no screenshot artboards.');
  }
  if (plan.length === 0) {
    issue(issues, 'blocker', 'PLAN_EMPTY', 'The selected targets produce no output files.');
  }

  // Two requested locales must never collapse into the same physical store
  // folder; that would silently overwrite one language with another.
  for (const snapshot of input.targets) {
    const folders = new Map<string, string>();
    for (const locale of locales) {
      const storeLocale = storeLocaleFor(
        findLocale(input.document, locale),
        snapshot.target.storeId,
        locale,
      );
      const existing = folders.get(storeLocale);
      if (existing) {
        issue(
          issues,
          'blocker',
          'LOCALE_FOLDER_DUPLICATED',
          `${existing} and ${locale} both map to the ${storeLocale} folder for ${snapshot.storeName}. Choose distinct store locales.`,
          {
            targetId: snapshot.target.id,
            storeId: snapshot.target.storeId,
            locale,
            storeLocale,
          },
        );
      } else {
        folders.set(storeLocale, locale);
      }
    }
  }

  const referenced = new Set(collectAssetIds(input.document));
  const availableAssets = new Map(input.assets.map((asset) => [asset.id, asset]));
  for (const assetId of referenced) {
    if (!availableAssets.has(assetId)) {
      issue(
        issues,
        'blocker',
        'ASSET_MISSING',
        `A referenced capture or image is no longer available (${assetId}).`,
        {
          assetId,
        },
      );
    }
  }

  const availableFonts = new Set(input.fonts.map((font) => font.family));
  for (const requirement of collectFontRequirements(input.document)) {
    if (!BUILTIN_FONT_FAMILIES.has(requirement.family) && !availableFonts.has(requirement.family)) {
      issue(
        issues,
        'blocker',
        'FONT_MISSING',
        `The font family "${requirement.family}" is required but has no uploaded font asset.`,
      );
    }
  }

  for (const { artboard } of screenshotArtboards) {
    if (paintHasAlpha(artboard.background)) {
      for (const snapshot of input.targets) {
        if (snapshot.target.transparency === 'forbidden') {
          issue(
            issues,
            'blocker',
            'TRANSPARENT_BACKGROUND',
            `${artboard.name}: the background has transparency, but ${snapshot.storeName} does not accept alpha channels.`,
            {
              targetId: snapshot.target.id,
              storeId: snapshot.target.storeId,
              artboardId: artboard.id,
            },
          );
        }
      }
    }

    const presetId = input.presetIdsByArtboard?.[artboard.id] ?? artboard.devicePresetId;
    if (presetId) {
      for (const snapshot of input.targets) {
        if (!snapshot.target.devicePresetIds.includes(presetId)) {
          issue(
            issues,
            'warning',
            'TARGET_DEVICE_MISMATCH',
            `${artboard.name}: designed for preset "${presetId}" but exported to ${snapshot.target.label}; the responsive layout will reflow it.`,
            {
              targetId: snapshot.target.id,
              storeId: snapshot.target.storeId,
              artboardId: artboard.id,
            },
          );
        }
      }
    }
  }

  for (const locale of locales) {
    const localized = resolveLocalizedDocument(input.document, locale, {
      translate: locale !== input.document.localization.sourceLocale,
    });
    for (const { artboard } of screenshotArtboards) {
      const localizedArtboard =
        localized.document.artboards.find((entry) => entry.id === artboard.id) ?? artboard;
      const suffix = locales.length > 1 ? ` [${locale}]` : '';

      walkLayers(localizedArtboard.layers, (layer) => {
        if (layer.type === 'text') {
          const message = textOverflowIssue(layer);
          if (message) {
            issue(issues, 'warning', 'TEXT_OVERFLOW', `${artboard.name}${suffix}: ${message}`, {
              artboardId: artboard.id,
              layerId: layer.id,
              locale,
            });
          }
        }
      });

      for (const slot of captureSlotsForArtboard(localized.document, localizedArtboard)) {
        if (slot.locale !== undefined && slot.locale !== locale) continue;
        const resolution = resolveSemanticCapture(localized.document, localizedArtboard, {
          platform: slot.platform,
          family: slot.family ?? 'any',
          locale: slot.locale ?? locale,
          semanticKey: slot.semanticKey,
        });
        if (resolution.status === 'matched') continue;
        if (slot.required) {
          issue(
            issues,
            'blocker',
            'CAPTURE_MISSING',
            `${artboard.name}${suffix}: ${resolution.message} This capture is marked required.`,
            { artboardId: artboard.id, locale, slotId: slot.id },
          );
        } else {
          issue(
            issues,
            'warning',
            'CAPTURE_UNASSIGNED',
            `${artboard.name}${suffix}: ${resolution.message}`,
            { artboardId: artboard.id, locale, slotId: slot.id },
          );
        }
      }
    }
  }

  for (const snapshot of input.targets) {
    const target = snapshot.target;
    const plannedTotal = counts.perTarget[target.id] ?? 0;
    for (const locale of locales) {
      const planned = counts.perTargetLocale[target.id]?.[locale] ?? 0;
      const suffix = locales.length > 1 ? ` [${locale}]` : '';
      if (planned === 0) {
        if (target.required) {
          issue(
            issues,
            'blocker',
            'TARGET_REQUIRED',
            `${target.label}${suffix} is required for ${snapshot.storeName}, but no screenshot is selected for it.`,
            { targetId: target.id, storeId: target.storeId, locale },
          );
        } else if (plannedTotal === 0) {
          issue(
            issues,
            'note',
            'TARGET_EMPTY',
            `${target.label} has no selected screenshots and will be skipped.`,
            { targetId: target.id, storeId: target.storeId, locale },
          );
        }
        continue;
      }
      if (planned < target.count.min) {
        issue(
          issues,
          'blocker',
          'TARGET_COUNT_TOO_LOW',
          `${target.label}${suffix}: ${planned} screenshot${planned === 1 ? '' : 's'} selected, but at least ${target.count.min} are required.`,
          { targetId: target.id, storeId: target.storeId, locale },
        );
      }
      if (planned > target.count.max) {
        issue(
          issues,
          'blocker',
          'TARGET_COUNT_TOO_HIGH',
          `${target.label}${suffix}: ${planned} screenshots selected, but at most ${target.count.max} are allowed.`,
          { targetId: target.id, storeId: target.storeId, locale },
        );
      }
      if (target.count.recommended && planned < target.count.recommended) {
        issue(
          issues,
          'note',
          'TARGET_COUNT_RECOMMENDED',
          `${target.label}${suffix}: ${target.count.recommended} screenshots are recommended for promotional placements.`,
          { targetId: target.id, storeId: target.storeId, locale },
        );
      }
    }

    const format = resolveExportFormat(request, target);
    if (!target.formats.includes(format)) {
      issue(
        issues,
        'blocker',
        'FORMAT_UNSUPPORTED',
        `${target.label} does not accept ${format.toUpperCase()}. Allowed: ${target.formats
          .map((value) => value.toUpperCase())
          .join(', ')}.`,
        { targetId: target.id, storeId: target.storeId },
      );
    }

    for (const { artboard } of screenshotArtboards) {
      checkArtboardIssue(issues, target, artboard);
    }

    if (input.appPlatform !== 'universal' && input.appPlatform !== target.platform) {
      issue(
        issues,
        'note',
        'APP_PLATFORM_MISMATCH',
        `The app is configured for ${input.appPlatform}; ${target.label} screenshots are still allowed, but confirm they match the listing.`,
        { targetId: target.id, storeId: target.storeId },
      );
    }
  }

  const googleSelected = input.targets.some(
    (snapshot) => snapshot.target.storeId === 'google-play',
  );
  const feature = selectedFeatureGraphicArtboard(input.document, request.artboardIds);
  if (request.includeFeatureGraphic) {
    if (!googleSelected) {
      issue(
        issues,
        'note',
        'FEATURE_GRAPHIC_NOT_APPLICABLE',
        'A Google Play feature graphic was requested but no Google Play target is selected.',
      );
    } else if (!feature) {
      issue(
        issues,
        'blocker',
        'FEATURE_GRAPHIC_MISSING',
        'Google Play requires a feature graphic. Add a feature-graphic artboard or deselect the option.',
      );
    } else {
      const specification = getStoreSpecification(
        input.targets.find((snapshot) => snapshot.target.storeId === 'google-play')
          ?.specificationId ?? '',
      );
      const expected = specification?.featureGraphic;
      if (expected) {
        if (
          feature.artboard.width !== expected.width ||
          feature.artboard.height !== expected.height
        ) {
          issue(
            issues,
            'blocker',
            'FEATURE_GRAPHIC_SIZE',
            `The feature graphic is ${feature.artboard.width}×${feature.artboard.height}; Google Play requires ${expected.width}×${expected.height}.`,
            { artboardId: feature.artboard.id },
          );
        }
        if (expected.transparency === 'forbidden' && paintHasAlpha(feature.artboard.background)) {
          issue(
            issues,
            'blocker',
            'FEATURE_GRAPHIC_TRANSPARENCY',
            'The feature graphic background has transparency, but Google Play requires a 24-bit image without alpha.',
            { artboardId: feature.artboard.id },
          );
        }
        const featureFormat =
          request.format === 'auto' ? (expected.formats[0] ?? 'png') : request.format;
        if (!expected.formats.includes(featureFormat)) {
          issue(
            issues,
            'blocker',
            'FEATURE_GRAPHIC_FORMAT',
            'The selected format is not accepted for feature graphics.',
          );
        }
      }
    }
  } else if (googleSelected) {
    issue(
      issues,
      'warning',
      'FEATURE_GRAPHIC_RECOMMENDED',
      'Google Play requires a feature graphic to publish a store listing. Enable it and add a 1024×500 artboard.',
    );
  }

  const localization = validateLocalization(input.document, locales);
  for (const entry of localization.issues) {
    if (entry.code === 'CAPTURE_LOCALE_MISSING') continue;
    if (entry.code === 'LOCALE_DUPLICATED') continue;
    issue(issues, entry.severity, entry.code, entry.message, {
      ...(entry.locale ? { locale: entry.locale } : {}),
      ...(entry.artboardId ? { artboardId: entry.artboardId } : {}),
      ...(entry.layerId ? { layerId: entry.layerId } : {}),
      ...(entry.stringKey ? { stringKey: entry.stringKey } : {}),
      ...(entry.slotId ? { slotId: entry.slotId } : {}),
    });
  }

  for (const asset of input.assets) {
    if (asset.kind === 'starter') {
      issue(
        issues,
        'warning',
        'STARTER_CAPTURE',
        `"${asset.originalName}" is a synthetic starter capture. Replace it with an authentic app screenshot before submitting.`,
        { assetId: asset.id },
      );
    }
  }

  for (const specification of input.specifications) {
    issue(
      issues,
      'note',
      'SPECIFICATION_VERIFIED',
      `${specification.name} rules ${specification.version} verified ${specification.verifiedAt}. A validation pass does not guarantee review approval.`,
    );
  }

  issues.sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
  const blockers = issues.filter((entry) => entry.severity === 'blocker').length;
  const warnings = issues.filter((entry) => entry.severity === 'warning').length;
  const notes = issues.filter((entry) => entry.severity === 'note').length;

  return {
    ok: blockers === 0 && plan.length > 0,
    issues,
    blockers,
    warnings,
    notes,
    fileCount: plan.length,
  };
}
