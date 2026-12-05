import {
  collectAssetIds,
  parseDesignDocument,
  resolveFillToken,
  type DesignDocument,
  type Layer,
} from '@appora/design-document';
import { getDeviceFrame, getDevicePreset } from '@appora/device-library';
import { drawArtboard, type RenderAssets } from '@appora/renderer';
import { BUILTIN_TEMPLATES, collectTemplateLayerIds, templateCaptureAssetId } from './catalog';

export type TemplateValidationIssue = {
  templateId: string;
  code: string;
  message: string;
};

function fakeContext(): CanvasRenderingContext2D {
  let fontSize = 16;
  const gradient = { addColorStop: () => undefined };
  const context = {
    save: () => undefined,
    restore: () => undefined,
    translate: () => undefined,
    rotate: () => undefined,
    scale: () => undefined,
    beginPath: () => undefined,
    closePath: () => undefined,
    moveTo: () => undefined,
    lineTo: () => undefined,
    bezierCurveTo: () => undefined,
    quadraticCurveTo: () => undefined,
    arc: () => undefined,
    arcTo: () => undefined,
    ellipse: () => undefined,
    rect: () => undefined,
    clip: () => undefined,
    fill: () => undefined,
    stroke: () => undefined,
    fillRect: () => undefined,
    strokeRect: () => undefined,
    clearRect: () => undefined,
    drawImage: () => undefined,
    fillText: () => undefined,
    strokeText: () => undefined,
    setLineDash: () => undefined,
    measureText: (value: string) => ({
      width: value.length * fontSize * 0.52,
      actualBoundingBoxAscent: fontSize * 0.8,
      actualBoundingBoxDescent: fontSize * 0.2,
    }),
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    get font() {
      return `normal 400 ${fontSize}px Inter`;
    },
    set font(value: string) {
      const match = /(\d+(?:\.\d+)?)px/.exec(value);
      if (match) fontSize = Number(match[1]);
    },
  };
  return context as unknown as CanvasRenderingContext2D;
}

function fakeAssets(document: DesignDocument): RenderAssets {
  const assets: RenderAssets = new Map();
  for (const id of collectAssetIds(document)) {
    assets.set(id, {
      id,
      source: {} as CanvasImageSource,
      width: 1179,
      height: 2556,
    });
  }
  return assets;
}

function walkLayers(layers: Layer[], visit: (layer: Layer) => void) {
  for (const layer of layers) {
    visit(layer);
    if (layer.type === 'group') walkLayers(layer.children, visit);
  }
}

export function validateTemplateDocument(
  templateId: string,
  document: DesignDocument,
): TemplateValidationIssue[] {
  const issues: TemplateValidationIssue[] = [];
  let parsed: DesignDocument;
  try {
    parsed = parseDesignDocument(document);
  } catch (error) {
    return [
      {
        templateId,
        code: 'SCHEMA_INVALID',
        message: error instanceof Error ? error.message : 'Document failed schema validation.',
      },
    ];
  }

  if (parsed.artboards.length < 4) {
    issues.push({
      templateId,
      code: 'TOO_FEW_SCREENS',
      message: `Template has ${parsed.artboards.length} screens; a set needs at least 4.`,
    });
  }

  const layerIds = collectTemplateLayerIds(parsed);
  if (new Set(layerIds).size !== layerIds.length) {
    issues.push({ templateId, code: 'DUPLICATE_LAYER_ID', message: 'Layer IDs are not unique.' });
  }
  const artboardIds = new Set(parsed.artboards.map((artboard) => artboard.id));
  if (artboardIds.size !== parsed.artboards.length) {
    issues.push({
      templateId,
      code: 'DUPLICATE_ARTBOARD_ID',
      message: 'Artboard IDs are not unique.',
    });
  }

  const slotAssetIds = new Set(parsed.captureSlots.flatMap((slot) => slot.assetIds));
  const documentAssetIds = new Set(collectAssetIds(parsed));

  for (const artboard of parsed.artboards) {
    if (artboard.width > 16384 || artboard.height > 16384) {
      issues.push({
        templateId,
        code: 'ARTBOARD_TOO_LARGE',
        message: `${artboard.name} exceeds 16384px.`,
      });
    }
    if (artboard.devicePresetId && !getDevicePreset(artboard.devicePresetId)) {
      issues.push({
        templateId,
        code: 'UNKNOWN_PRESET',
        message: `${artboard.name} references unknown preset ${artboard.devicePresetId}.`,
      });
    }
    if (artboard.backgroundToken && !resolveFillToken(parsed.tokens, artboard.backgroundToken)) {
      issues.push({
        templateId,
        code: 'MISSING_BACKGROUND_TOKEN',
        message: `${artboard.name} background token ${artboard.backgroundToken} does not resolve.`,
      });
    }

    walkLayers(artboard.layers, (layer) => {
      if (layer.type === 'device') {
        if (!getDeviceFrame(layer.deviceId, layer.deviceVersion)) {
          issues.push({
            templateId,
            code: 'UNKNOWN_FRAME',
            message: `${layer.name} references unknown frame ${layer.deviceId} v${layer.deviceVersion}.`,
          });
        }
        if (
          !slotAssetIds.has(layer.captureAssetId) &&
          !documentAssetIds.has(layer.captureAssetId)
        ) {
          issues.push({
            templateId,
            code: 'UNBOUND_CAPTURE',
            message: `${layer.name} capture is not declared in a capture slot.`,
          });
        }
      }
      if (layer.type === 'text') {
        const boxHeight = layer.height ?? layer.fontSize * layer.lineHeight;
        if (layer.transform.y < 0 || layer.transform.y + boxHeight > artboard.height + 1) {
          issues.push({
            templateId,
            code: 'TEXT_OUT_OF_BOUNDS',
            message: `${layer.name} sits outside ${artboard.name}.`,
          });
        }
      }
      if (layer.bindings) {
        for (const [kind, key] of Object.entries(layer.bindings)) {
          if (!key) continue;
          const resolves =
            kind === 'fill'
              ? Boolean(resolveFillToken(parsed.tokens, key))
              : kind === 'color'
                ? Boolean(parsed.tokens.colors[key])
                : kind === 'typography'
                  ? Boolean(parsed.tokens.typography[key])
                  : Boolean(parsed.tokens.radius[key] !== undefined);
          if (!resolves) {
            issues.push({
              templateId,
              code: 'MISSING_TOKEN',
              message: `${layer.name} binds ${kind}:${key}, which is missing from tokens.`,
            });
          }
        }
      }
    });
  }

  try {
    const assets = fakeAssets(parsed);
    for (let index = 0; index < parsed.artboards.length; index += 1) {
      const result = drawArtboard(fakeContext(), parsed, parsed.artboards[index]!, {
        assets,
        missingAsset: 'throw',
      });
      for (const warning of result.warnings) {
        if (warning.code === 'TEXT_OVERFLOW' || warning.code === 'UNKNOWN_LAYER') {
          issues.push({
            templateId,
            code: 'RENDER_WARNING',
            message: `${parsed.artboards[index]!.name}: ${warning.message}`,
          });
        }
      }
    }
  } catch (error) {
    issues.push({
      templateId,
      code: 'RENDER_FAILED',
      message: error instanceof Error ? error.message : 'Renderer rejected the template.',
    });
  }

  return issues;
}

export function validateBuiltinTemplates(): TemplateValidationIssue[] {
  const issues: TemplateValidationIssue[] = [];
  const names = new Set<string>();
  const signatures = new Set<string>();
  for (const template of BUILTIN_TEMPLATES) {
    if (names.has(template.name)) {
      issues.push({
        templateId: template.id,
        code: 'DUPLICATE_NAME',
        message: 'Template names must be unique.',
      });
    }
    names.add(template.name);
    const signature = JSON.stringify(template.palette);
    if (signatures.has(signature)) {
      issues.push({
        templateId: template.id,
        code: 'DUPLICATE_PALETTE',
        message: 'Template palettes must be distinct.',
      });
    }
    signatures.add(signature);
    issues.push(...validateTemplateDocument(template.id, template.document));
    const screens = template.document.artboards.length;
    if (screens !== template.screens.length) {
      issues.push({
        templateId: template.id,
        code: 'SCREEN_COPY_MISMATCH',
        message: 'Screen copy count does not match artboard count.',
      });
    }
    template.screens.forEach((_screen, index) => {
      const assetId = templateCaptureAssetId(template.slug, index);
      if (!collectAssetIds(template.document).includes(assetId)) {
        issues.push({
          templateId: template.id,
          code: 'MISSING_PREVIEW_ASSET',
          message: `Screen ${index + 1} preview asset ${assetId} is not referenced.`,
        });
      }
    });
  }
  return issues;
}
