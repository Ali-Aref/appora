import { z } from 'zod';

/**
 * Bump this when the persisted document shape changes. Every bump requires a
 * migration in migrations.ts and a fixture that proves older documents still
 * open. Do not serialize editor framework state (Konva nodes, DOM refs) here.
 */
export const SCHEMA_VERSION = 1;

export const idSchema = z
  .string()
  .min(1, 'IDs must not be empty')
  .max(128, 'IDs must be 128 characters or fewer')
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9._:-]*$/,
    'IDs may only contain letters, numbers, dot, colon, dash and underscore',
  );

const hexColor = z
  .string()
  .regex(/^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/, 'Expected a hex color');

export const colorSchema = z.union([
  hexColor,
  z
    .string()
    .regex(
      /^rgba?\(\s*\d{1,3}(?:\.\d+)?\s*,\s*\d{1,3}(?:\.\d+)?\s*,\s*\d{1,3}(?:\.\d+)?(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/,
      'Expected an rgb()/rgba() color',
    ),
]);

const gradientStopSchema = z.object({
  offset: z.number().min(0).max(1),
  color: colorSchema,
});

export const paintSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('solid'),
    color: colorSchema,
  }),
  z.object({
    type: z.literal('linear-gradient'),
    /** Normalised coordinates within the layer bounds. */
    from: z.tuple([z.number(), z.number()]),
    to: z.tuple([z.number(), z.number()]),
    stops: z.array(gradientStopSchema).min(2),
  }),
  z.object({
    type: z.literal('radial-gradient'),
    /** Normalised centre and radius within the layer bounds. */
    center: z.tuple([z.number(), z.number()]),
    radius: z.number().positive(),
    stops: z.array(gradientStopSchema).min(2),
  }),
]);

export type Paint = z.infer<typeof paintSchema>;

export const transformSchema = z.object({
  x: z.number(),
  y: z.number(),
  rotation: z.number().default(0),
  scaleX: z.number().positive().default(1),
  scaleY: z.number().positive().default(1),
});

export type Transform = z.infer<typeof transformSchema>;

/**
 * Responsive constraints are stored per layer and resolved by the editor's
 * layout engine when a design is adapted to another device size. They are
 * optional so every existing v1 document keeps parsing unchanged.
 */
export const responsiveLayoutSchema = z.object({
  horizontal: z.enum(['left', 'right', 'center', 'stretch']).optional(),
  vertical: z.enum(['top', 'bottom', 'center', 'stretch']).optional(),
  width: z.enum(['fixed', 'relative']).optional(),
  height: z.enum(['fixed', 'relative']).optional(),
  minWidth: z.number().positive().optional(),
  maxWidth: z.number().positive().optional(),
  minHeight: z.number().positive().optional(),
  maxHeight: z.number().positive().optional(),
});

export type ResponsiveLayout = z.infer<typeof responsiveLayoutSchema>;

/**
 * Optional brand-token bindings. A bound property is re-applied whenever a
 * brand kit is applied. Editing that property manually removes its binding so
 * deliberate local overrides survive later brand changes.
 */
export const tokenBindingSchema = z.object({
  /** Key in `tokens.colors` or `tokens.gradients` used by shape fills. */
  fill: z.string().min(1).max(80).optional(),
  /** Key in `tokens.colors` used by text colour. */
  color: z.string().min(1).max(80).optional(),
  /** Key in `tokens.typography` used by text family/weight/size/line-height. */
  typography: z.string().min(1).max(80).optional(),
  /** Key in `tokens.radius` used by shape or image corner radius. */
  radius: z.string().min(1).max(80).optional(),
});

export type TokenBinding = z.infer<typeof tokenBindingSchema>;

const layerBaseSchema = z.object({
  id: idSchema,
  name: z.string().min(1).max(200),
  visible: z.boolean().default(true),
  locked: z.boolean().default(false),
  opacity: z.number().min(0).max(1).default(1),
  transform: transformSchema,
  /** When true, this layer is expressed in panorama coordinates and is drawn
   * once per artboard with a slice offset. Only valid on shared layers. */
  panorama: z.boolean().default(false),
  /** Optional responsive constraints used when adapting to another device. */
  layout: responsiveLayoutSchema.optional(),
  /** Optional brand-token bindings re-applied when a brand kit is chosen. */
  bindings: tokenBindingSchema.optional(),
  /**
   * Per-layer RTL mirroring. Omitted text/shape/group layers mirror when the
   * active locale asks for it; image and device layers stay fixed unless this
   * is explicitly true (logos and real captures must never be flipped).
   */
  mirror: z.boolean().optional(),
});

export const iconNameSchema = z.enum([
  'star',
  'heart',
  'bolt',
  'check',
  'play',
  'arrow-right',
  'sparkles',
  'shield',
  'rocket',
  'plus',
  'circle',
  'square',
]);

export type IconName = z.infer<typeof iconNameSchema>;

export const shapeLayerSchema = layerBaseSchema.extend({
  type: z.literal('shape'),
  shape: z.enum(['rect', 'ellipse', 'line', 'arrow', 'icon']),
  /** Icon glyph drawn inside the layer bounds when shape === "icon". */
  icon: iconNameSchema.optional(),
  width: z.number().positive(),
  height: z.number().positive(),
  fill: paintSchema,
  radius: z.number().min(0).default(0),
  stroke: z
    .object({
      color: colorSchema,
      width: z.number().positive(),
    })
    .optional(),
  shadow: z
    .object({
      color: colorSchema,
      blur: z.number().min(0),
      offsetX: z.number().default(0),
      offsetY: z.number().default(0),
    })
    .optional(),
});

export const textLayerSchema = layerBaseSchema.extend({
  type: z.literal('text'),
  text: z.string(),
  /** Optional stable string ID for localization binding (Sprint 08). */
  stringId: idSchema.optional(),
  fontFamily: z.string().min(1),
  fontWeight: z.number().int().min(100).max(900),
  fontSize: z.number().positive(),
  lineHeight: z.number().positive().default(1.2),
  letterSpacing: z.number().default(0),
  color: colorSchema,
  align: z.enum(['left', 'center', 'right', 'start', 'end']).default('start'),
  direction: z.enum(['ltr', 'rtl', 'auto']).default('auto'),
  width: z.number().positive(),
  height: z.number().positive().optional(),
  maxLines: z.number().int().positive().optional(),
  overflow: z.enum(['clip', 'visible']).default('visible'),
  /** Text-fitting rule used by the responsive layout engine and renderer. */
  autoFit: z.enum(['none', 'shrink']).optional(),
  /** Lower bound for shrink-to-fit; text never becomes illegible silently. */
  minFontSize: z.number().positive().optional(),
  backgroundColor: colorSchema.optional(),
  padding: z.number().min(0).default(0),
});

export const imageFitSchema = z.enum(['cover', 'contain', 'fill']);

export const imageLayerSchema = layerBaseSchema.extend({
  type: z.literal('image'),
  assetId: idSchema,
  width: z.number().positive(),
  height: z.number().positive(),
  fit: imageFitSchema.default('cover'),
  /** Normalised crop window within the source image. */
  crop: z
    .object({
      x: z.number().min(0).max(1),
      y: z.number().min(0).max(1),
      width: z.number().positive().max(1),
      height: z.number().positive().max(1),
    })
    .optional(),
  radius: z.number().min(0).default(0),
  mask: z.enum(['none', 'rounded', 'circle']).default('none'),
});

export const deviceLayerSchema = layerBaseSchema.extend({
  type: z.literal('device'),
  deviceId: idSchema,
  deviceVersion: z.number().int().positive(),
  /** Store preset this frame represents; keeps the frame visual independent. */
  presetId: idSchema.optional(),
  captureAssetId: idSchema,
  /** Rendered frame width in artboard pixels. */
  width: z.number().positive(),
  orientation: z.enum(['portrait', 'landscape']).default('portrait'),
  fit: imageFitSchema.default('cover'),
  frameColor: z.string().min(1).optional(),
  showShadow: z.boolean().default(true),
});

export type GroupLayer = z.infer<typeof layerBaseSchema> & {
  type: 'group';
  width: number;
  height: number;
  clip: boolean;
  children: Layer[];
};

export const groupLayerSchema = layerBaseSchema.extend({
  type: z.literal('group'),
  width: z.number().positive(),
  height: z.number().positive(),
  clip: z.boolean().default(false),
  children: z.lazy(() => z.array(layerSchema)).default([]),
});

export const layerSchema: z.ZodType<Layer, z.ZodTypeDef, unknown> = z.lazy(() =>
  z.union([
    shapeLayerSchema,
    textLayerSchema,
    imageLayerSchema,
    deviceLayerSchema,
    groupLayerSchema,
  ]),
);

export type ShapeLayer = z.infer<typeof shapeLayerSchema>;
export type TextLayer = z.infer<typeof textLayerSchema>;
export type ImageLayer = z.infer<typeof imageLayerSchema>;
export type DeviceLayer = z.infer<typeof deviceLayerSchema>;
export type Layer = ShapeLayer | TextLayer | ImageLayer | DeviceLayer | GroupLayer;

/**
 * Artboards are screenshots by default. The feature-graphic kind marks a
 * dedicated store asset (Google Play 1024×500) that is exported separately
 * from the ordered screenshot set.
 */
export const artboardKindSchema = z.enum(['screenshot', 'feature-graphic']);
export type ArtboardKind = z.infer<typeof artboardKindSchema>;

export const artboardSchema = z.object({
  id: idSchema,
  name: z.string().min(1).max(200),
  /** Omitted in older documents and treated as "screenshot". */
  kind: artboardKindSchema.optional(),
  width: z.number().int().positive().max(16384),
  height: z.number().int().positive().max(16384),
  background: paintSchema,
  layers: z.array(layerSchema).default([]),
  /** Manual guides created from the rulers. Values are artboard pixels. */
  guides: z
    .array(
      z.object({
        id: idSchema,
        axis: z.enum(['x', 'y']),
        position: z.number(),
      }),
    )
    .default([]),
  /** Panorama slices share one coordinate space. sliceIndex * sliceWidth is
   * subtracted when drawing shared panorama layers into this artboard. */
  panorama: z
    .object({
      sliceIndex: z.number().int().min(0),
      sliceWidth: z.number().int().positive(),
      /** Left edge in panorama coordinates. Falls back to
       * sliceIndex * sliceWidth for older documents. */
      offset: z.number().min(0).optional(),
    })
    .optional(),
  /** Store preset this artboard is designed for (master or variant). */
  devicePresetId: idSchema.optional(),
  /** Key in `tokens.colors` or `tokens.gradients` used as the artboard background. */
  backgroundToken: z.string().min(1).max(80).optional(),
});

export type Artboard = z.infer<typeof artboardSchema>;

export const brandTokensSchema = z.object({
  colors: z.record(z.string(), colorSchema).default({}),
  typography: z
    .record(
      z.string(),
      z.object({
        family: z.string().min(1),
        weight: z.number().int().min(100).max(900),
        size: z.number().positive(),
        lineHeight: z.number().positive().default(1.2),
      }),
    )
    .default({}),
  radius: z.record(z.string(), z.number().min(0)).default({}),
  /** Named gradients usable by shape fills and artboard backgrounds. */
  gradients: z.record(z.string(), paintSchema).default({}),
  /** Named style bundles for quick palette switching. */
  styles: z
    .record(
      z.string(),
      z.object({
        background: colorSchema.optional(),
        surface: colorSchema.optional(),
        text: colorSchema.optional(),
        accent: colorSchema.optional(),
      }),
    )
    .default({}),
});

export type BrandTokens = z.infer<typeof brandTokensSchema>;

export const captureSlotSchema = z.object({
  id: idSchema,
  /** Artboard this slot belongs to. Older documents omit it; the editor then
   * infers a slot from the device layer on the current artboard. */
  artboardId: idSchema.optional(),
  /**
   * Optional source layer binding for localized captures. When set, resolving
   * a locale replaces exactly this device/image layer instead of every capture
   * on the artboard.
   */
  layerId: idSchema.optional(),
  name: z.string().min(1).max(120),
  description: z.string().max(500).optional(),
  /** Asset bindings are deliberately semantic; renderer/worker resolve the
   * authorised bytes for this asset ID. */
  assetIds: z.array(idSchema).default([]),
  platform: z.enum(['ios', 'android', 'universal']).default('universal'),
  /** Device class this slot is intended for. "any" keeps legacy behaviour. */
  family: z.enum(['phone', 'tablet', 'any']).optional(),
  /** Stable semantic key, e.g. "dashboard" or "onboarding-welcome". */
  semanticKey: z.string().min(1).max(120).optional(),
  /** A required slot with no capture must warn instead of silently falling back. */
  required: z.boolean().optional(),
  deviceId: idSchema.optional(),
  locale: z.string().min(2).max(35).optional(),
});

export type CaptureSlot = z.infer<typeof captureSlotSchema>;

/** BCP-47-ish locale identifier. Case is preserved for display. */
export const localeCodeSchema = z
  .string()
  .min(2)
  .max(35)
  .regex(
    /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/,
    'Use a locale such as en-US, de-DE, fa-IR or ps-AF',
  );

export type LocaleCode = z.infer<typeof localeCodeSchema>;

export const textDirectionSchema = z.enum(['ltr', 'rtl']);
export type TextDirection = z.infer<typeof textDirectionSchema>;

/**
 * A language enabled for this document. Store locales are explicit because
 * Apple and Google do not always use the same identifier for a language.
 */
export const localeDefinitionSchema = z.object({
  id: localeCodeSchema,
  name: z.string().min(1).max(80),
  nativeName: z.string().min(1).max(80),
  direction: textDirectionSchema.default('ltr'),
  enabled: z.boolean().default(true),
  /** Mirror text/shape layout when this locale is RTL. Captures never mirror. */
  mirrorLayout: z.boolean().default(false),
  /** Store-specific locale folder/value, e.g. { "google-play": "de-DE" }. */
  storeLocales: z.record(z.enum(['apple-app-store', 'google-play']), localeCodeSchema).default({}),
});

export type LocaleDefinition = z.infer<typeof localeDefinitionSchema>;

export const translationStatusSchema = z.enum(['draft', 'reviewed', 'stale']);
export type TranslationStatus = z.infer<typeof translationStatusSchema>;

/**
 * One translation row. `key` is the stable string ID shared by every locale;
 * `id` remains the unique row identifier. Older documents without `key` are
 * read as `key = id`.
 */
export const localizedStringSchema = z.object({
  id: idSchema,
  key: z.string().min(1).max(128).optional(),
  value: z.string(),
  locale: localeCodeSchema,
  direction: textDirectionSchema.default('ltr'),
  status: translationStatusSchema.default('draft'),
  /** Source text when the translation was last reviewed, for audit context. */
  sourceText: z.string().optional(),
  updatedAt: z.string().datetime().optional(),
});

export type LocalizedString = z.infer<typeof localizedStringSchema>;

export const glossaryTermSchema = z.object({
  id: idSchema,
  term: z.string().min(1).max(200),
  translations: z.record(localeCodeSchema, z.string().max(500)).default({}),
  note: z.string().max(500).optional(),
});

export type GlossaryTerm = z.infer<typeof glossaryTermSchema>;

/**
 * Document-wide localization settings. The source language is the language
 * authored on the text layers themselves; translations live in `strings`.
 * Missing translations fall back to the source text unless a required capture
 * or validation blocker says otherwise.
 */
export const localizationConfigSchema = z.object({
  sourceLocale: localeCodeSchema.default('en-US'),
  locales: z.array(localeDefinitionSchema).default([]),
  glossary: z.array(glossaryTermSchema).default([]),
  fallback: z.enum(['source', 'none']).default('source'),
});

export type LocalizationConfig = z.infer<typeof localizationConfigSchema>;

/** Resolves a store locale identifier, defaulting to the document locale. */
export function storeLocaleFor(
  locale: LocaleDefinition | undefined,
  storeId: 'apple-app-store' | 'google-play',
  fallback: string,
): string {
  return locale?.storeLocales[storeId] ?? locale?.id ?? fallback;
}

export function localizedStringKey(value: Pick<LocalizedString, 'id' | 'key'>): string {
  return value.key ?? value.id;
}

export const variantOverrideSchema = z.object({
  id: idSchema,
  name: z.string().min(1).max(120).optional(),
  deviceId: idSchema.optional(),
  /** Store preset that drives target dimensions and capture requirements. */
  presetId: idSchema.optional(),
  orientation: z.enum(['portrait', 'landscape']).optional(),
  /** Explicit target size for custom variants that are not tied to a preset. */
  targetWidth: z.number().int().positive().max(16384).optional(),
  targetHeight: z.number().int().positive().max(16384).optional(),
  locale: z.string().min(2).max(35).optional(),
  artboardId: idSchema.optional(),
  /** Explicit layer patches, documented and resolved in a fixed order. */
  layerPatches: z
    .array(
      z.object({
        layerId: idSchema,
        patch: z.record(z.string(), z.unknown()),
      }),
    )
    .default([]),
});

export type VariantOverride = z.infer<typeof variantOverrideSchema>;

export const designDocumentSchema = z.object({
  schemaVersion: z.number().int().positive(),
  id: idSchema,
  revision: z.number().int().min(0),
  name: z.string().min(1).max(200),
  artboards: z.array(artboardSchema).min(1),
  sharedLayers: z.array(layerSchema).default([]),
  tokens: brandTokensSchema.default({}),
  localization: localizationConfigSchema.default({
    sourceLocale: 'en-US',
    locales: [],
    glossary: [],
    fallback: 'source',
  }),
  captureSlots: z.array(captureSlotSchema).default([]),
  strings: z.array(localizedStringSchema).default([]),
  variants: z.array(variantOverrideSchema).default([]),
  metadata: z
    .object({
      createdAt: z.string().datetime().optional(),
      updatedAt: z.string().datetime().optional(),
      description: z.string().max(2000).optional(),
      fixture: z.boolean().default(false),
    })
    .default({ fixture: false }),
});

export type DesignDocument = z.infer<typeof designDocumentSchema>;
