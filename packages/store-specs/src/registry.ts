import type {
  PixelSize,
  StoreDeviceClass,
  StoreId,
  StorePlatform,
  StoreSpecification,
  StoreTarget,
  Orientation,
} from './types';

const VERIFIED_AT = '2026-12-05';
const BYTES_PER_MB = 1024 * 1024;

const APPLE_SOURCE = 'https://developer.apple.com/help/app-store-connect/reference/screenshot-specifications/';
const GOOGLE_SOURCE = 'https://support.google.com/googleplay/android-developer/answer/9866151?hl=en';

function appleTarget(input: {
  id: string;
  label: string;
  displayGroup: string;
  required: boolean;
  deviceClass: StoreDeviceClass;
  sizes: PixelSize[];
  min?: number;
  max?: number;
  presetIds: string[];
}): StoreTarget {
  return {
    id: `apple:${input.id}`,
    storeId: 'apple-app-store',
    platform: 'ios',
    deviceClass: input.deviceClass,
    label: input.label,
    displayGroup: input.displayGroup,
    required: input.required,
    count: { min: input.min ?? (input.required ? 1 : 0), max: input.max ?? 10 },
    formats: ['png', 'jpeg'],
    transparency: 'forbidden',
    maxBytes: 8 * BYTES_PER_MB,
    sizeRule: { mode: 'exact', portrait: input.sizes },
    devicePresetIds: input.presetIds,
    notes: ['App Store Connect accepts 1–10 screenshots per device size in PNG or JPEG.'],
  };
}

export const APPLE_APP_STORE_2026_12: StoreSpecification = {
  id: 'apple-app-store-2026.12',
  storeId: 'apple-app-store',
  name: 'Apple App Store',
  version: '2026.12',
  verifiedAt: VERIFIED_AT,
  sources: [
    {
      label: 'App Store Connect — Screenshot specifications',
      url: APPLE_SOURCE,
      verifiedAt: VERIFIED_AT,
      note: 'Required display sizes, accepted pixel sizes, formats and alpha rule.',
    },
    {
      label: 'App Store Review Guidelines',
      url: 'https://developer.apple.com/app-store/review/guidelines/',
      verifiedAt: VERIFIED_AT,
      note: 'Content and metadata guidance; review approval is never guaranteed.',
    },
  ],
  screenshotFormats: ['png', 'jpeg'],
  transparency: 'forbidden',
  maxScreenshots: 10,
  targets: [
    appleTarget({
      id: 'iphone-dynamic-island-medium',
      label: 'iPhone with Dynamic Island (medium)',
      displayGroup: 'iPhone · 6.1"',
      required: true,
      deviceClass: 'phone',
      sizes: [
        { width: 1179, height: 2556 },
        { width: 1206, height: 2622 },
      ],
      presetIds: ['iphone-61'],
    }),
    appleTarget({
      id: 'iphone-dynamic-island-large',
      label: 'iPhone with Dynamic Island (large)',
      displayGroup: 'iPhone · 6.7" / 6.9"',
      required: false,
      deviceClass: 'phone',
      sizes: [
        { width: 1260, height: 2736 },
        { width: 1290, height: 2796 },
        { width: 1320, height: 2868 },
      ],
      presetIds: ['iphone-67'],
    }),
    appleTarget({
      id: 'iphone-face-id-large',
      label: 'iPhone with Face ID (large)',
      displayGroup: 'iPhone · 6.5"',
      required: false,
      deviceClass: 'phone',
      sizes: [
        { width: 1284, height: 2778 },
        { width: 1242, height: 2688 },
      ],
      presetIds: [],
    }),
    appleTarget({
      id: 'ipad-13',
      label: 'iPad 13-inch',
      displayGroup: 'iPad · 13"',
      required: true,
      deviceClass: 'tablet',
      sizes: [
        { width: 2064, height: 2752 },
        { width: 2048, height: 2732 },
      ],
      presetIds: ['ipad-129'],
    }),
    appleTarget({
      id: 'ipad-11',
      label: 'iPad 11-inch',
      displayGroup: 'iPad · 11"',
      required: false,
      deviceClass: 'tablet',
      sizes: [
        { width: 1488, height: 2266 },
        { width: 1512, height: 2316 },
        { width: 1668, height: 2420 },
        { width: 1668, height: 2388 },
        { width: 1640, height: 2360 },
      ],
      presetIds: ['ipad-11'],
    }),
  ],
  notes: [
    'Images cannot include alpha channels or transparency.',
    'Apple automatically scales the highest supplied resolution down when a smaller display has no dedicated screenshots.',
    'A validation pass does not guarantee App Review approval.',
  ],
};

function googleTarget(input: {
  id: string;
  label: string;
  displayGroup: string;
  deviceClass: StoreDeviceClass;
  min: number;
  max?: number;
  recommended?: number;
  minSide: number;
  maxSide: number;
  preferredPortrait: PixelSize;
  preferredLandscape: PixelSize;
  recommendedMinSide?: number;
  presetIds: string[];
}): StoreTarget {
  return {
    id: `google:${input.id}`,
    storeId: 'google-play',
    platform: 'android',
    deviceClass: input.deviceClass,
    label: input.label,
    displayGroup: input.displayGroup,
    required: input.min > 0,
    count: { min: input.min, max: input.max ?? 8, recommended: input.recommended },
    formats: ['png', 'jpeg'],
    transparency: 'forbidden',
    maxBytes: 8 * BYTES_PER_MB,
    sizeRule: {
      mode: 'range',
      minSide: input.minSide,
      maxSide: input.maxSide,
      maxAspectRatio: 2.3,
      preferred: {
        portrait: input.preferredPortrait,
        landscape: input.preferredLandscape,
      },
      recommendedMinSide: input.recommendedMinSide,
    },
    devicePresetIds: input.presetIds,
    notes: [
      'Each side must stay within the published range and the long edge may not exceed 2.3× the short edge.',
      'PNG must be 24-bit without an alpha channel.',
    ],
  };
}

export const GOOGLE_PLAY_2026_12: StoreSpecification = {
  id: 'google-play-2026.12',
  storeId: 'google-play',
  name: 'Google Play',
  version: '2026.12',
  verifiedAt: VERIFIED_AT,
  sources: [
    {
      label: 'Google Play Console Help — Add preview assets',
      url: GOOGLE_SOURCE,
      verifiedAt: VERIFIED_AT,
      note: 'Screenshot counts, dimensions, format, feature graphic and content requirements.',
    },
  ],
  screenshotFormats: ['png', 'jpeg'],
  transparency: 'forbidden',
  maxScreenshots: 8,
  targets: [
    googleTarget({
      id: 'phone',
      label: 'Phone screenshots',
      displayGroup: 'Google Play · phones',
      deviceClass: 'phone',
      min: 2,
      max: 8,
      recommended: 4,
      minSide: 320,
      maxSide: 3840,
      preferredPortrait: { width: 1080, height: 1920 },
      preferredLandscape: { width: 1920, height: 1080 },
      recommendedMinSide: 1080,
      presetIds: ['android-phone'],
    }),
    googleTarget({
      id: 'tablet',
      label: 'Tablet / large-screen screenshots',
      displayGroup: 'Google Play · tablets',
      deviceClass: 'tablet',
      min: 0,
      max: 8,
      recommended: 4,
      minSide: 1080,
      maxSide: 7680,
      preferredPortrait: { width: 1600, height: 2560 },
      preferredLandscape: { width: 2560, height: 1600 },
      recommendedMinSide: 1080,
      presetIds: ['android-tablet'],
    }),
  ],
  featureGraphic: {
    id: 'google:feature-graphic',
    label: 'Feature graphic',
    width: 1024,
    height: 500,
    formats: ['png', 'jpeg'],
    transparency: 'forbidden',
    maxBytes: 15 * BYTES_PER_MB,
    required: true,
    notes: [
      'JPEG or 24-bit PNG without alpha.',
      'Keep the focal point centred and avoid the outer cut-off zones.',
    ],
  },
  notes: [
    'Google Play requires at least two screenshots across supported device types.',
    'A feature graphic is required to publish a store listing.',
    'A validation pass does not guarantee Play Store review approval.',
  ],
};

export const STORE_SPECIFICATIONS: readonly StoreSpecification[] = [
  APPLE_APP_STORE_2026_12,
  GOOGLE_PLAY_2026_12,
];

export function listStoreSpecifications(): readonly StoreSpecification[] {
  return STORE_SPECIFICATIONS;
}

export function getStoreSpecification(id: string): StoreSpecification | undefined {
  return STORE_SPECIFICATIONS.find((specification) => specification.id === id);
}

export function getStoreSpecificationForStore(storeId: string): StoreSpecification | undefined {
  return STORE_SPECIFICATIONS.find((specification) => specification.storeId === storeId);
}

export function listStoreTargets(): readonly StoreTarget[] {
  return STORE_SPECIFICATIONS.flatMap((specification) => specification.targets);
}

export function getStoreTarget(id: string): StoreTarget | undefined {
  return listStoreTargets().find((target) => target.id === id);
}

export function listStoreTargetsFor(storeId: string): readonly StoreTarget[] {
  return getStoreSpecificationForStore(storeId)?.targets ?? [];
}

export function listStoreTargetsForPlatform(platform: StorePlatform): readonly StoreTarget[] {
  return listStoreTargets().filter((target) => target.platform === platform);
}

/** Maps an Appora device preset to every store target it can satisfy. */
export function storeTargetsForPreset(presetId: string): readonly StoreTarget[] {
  return listStoreTargets().filter((target) => target.devicePresetIds.includes(presetId));
}

export function defaultTargetForPreset(presetId: string): StoreTarget | undefined {
  return storeTargetsForPreset(presetId)[0];
}

export function isLandscape(size: PixelSize): boolean {
  return size.width > size.height;
}

export function orientationOf(size: PixelSize): Orientation {
  return isLandscape(size) ? 'landscape' : 'portrait';
}

function swap(size: PixelSize): PixelSize {
  return { width: size.height, height: size.width };
}

/** The exact accepted sizes for one orientation. */
export function acceptedSizes(
  target: StoreTarget,
  orientation: Orientation,
): PixelSize[] {
  if (target.sizeRule.mode === 'exact') {
    return target.sizeRule.portrait.map((size) =>
      orientation === 'portrait' ? { ...size } : swap(size),
    );
  }
  return [
    orientation === 'portrait'
      ? { ...target.sizeRule.preferred.portrait }
      : { ...target.sizeRule.preferred.landscape },
  ];
}

/** The deterministic export size for a target/orientation pair. */
export function canonicalSize(target: StoreTarget, orientation: Orientation): PixelSize {
  if (target.sizeRule.mode === 'exact') {
    const sizes = acceptedSizes(target, orientation);
    const first = sizes[0];
    if (!first) throw new Error(`Store target "${target.id}" has no accepted size.`);
    return first;
  }
  return orientation === 'portrait'
    ? { ...target.sizeRule.preferred.portrait }
    : { ...target.sizeRule.preferred.landscape };
}

export type SizeCheck =
  | { ok: true; exact: boolean; size: PixelSize; note?: string }
  | { ok: false; reason: string };

/**
 * Checks a proposed size without forcing resizing. An exact target accepts
 * matching aspect ratios at a different resolution but reports that the file
 * will be resampled; a range target enforces the side and aspect bounds.
 */
export function checkTargetSize(target: StoreTarget, size: PixelSize): SizeCheck {
  if (target.sizeRule.mode === 'exact') {
    const orientation = orientationOf(size);
    const matches = acceptedSizes(target, orientation).some(
      (accepted) => accepted.width === size.width && accepted.height === size.height,
    );
    if (matches) return { ok: true, exact: true, size };
    const sameAspect = acceptedSizes(target, orientation).some(
      (accepted) => Math.abs(accepted.width / accepted.height - size.width / size.height) < 0.01,
    );
    if (sameAspect) {
      return {
        ok: true,
        exact: false,
        size: canonicalSize(target, orientation),
        note: `Rendered at ${canonicalSize(target, orientation).width}×${canonicalSize(target, orientation).height} for this target.`,
      };
    }
    return {
      ok: false,
      reason: `${size.width}×${size.height} does not match an accepted ${target.label} size or aspect ratio.`,
    };
  }

  const minSide = Math.min(size.width, size.height);
  const maxSide = Math.max(size.width, size.height);
  if (minSide < target.sizeRule.minSide) {
    return {
      ok: false,
      reason: `The short side is ${minSide}px; ${target.label} requires at least ${target.sizeRule.minSide}px.`,
    };
  }
  if (maxSide > target.sizeRule.maxSide) {
    return {
      ok: false,
      reason: `The long side is ${maxSide}px; ${target.label} allows at most ${target.sizeRule.maxSide}px.`,
    };
  }
  if (maxSide / minSide > target.sizeRule.maxAspectRatio) {
    return {
      ok: false,
      reason: `${target.label} allows an aspect ratio up to ${target.sizeRule.maxAspectRatio}:1; this is ${(maxSide / minSide).toFixed(2)}:1.`,
    };
  }
  return {
    ok: true,
    exact: false,
    size: canonicalSize(target, orientationOf(size)),
    note: 'Rendered at the target’s preferred export dimensions.',
  };
}

export function formatLabel(format: 'png' | 'jpeg'): string {
  return format === 'png' ? 'PNG' : 'JPEG';
}

export function storeLabel(storeId: StoreId): string {
  return storeId === 'apple-app-store' ? 'App Store' : 'Google Play';
}
