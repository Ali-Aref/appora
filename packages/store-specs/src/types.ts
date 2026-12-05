export type StoreId = 'apple-app-store' | 'google-play';
export type StorePlatform = 'ios' | 'android';
export type StoreDeviceClass = 'phone' | 'tablet';
export type OutputFormat = 'png' | 'jpeg';
export type TransparencyRule = 'forbidden' | 'allowed';

export type PixelSize = { width: number; height: number };
export type Orientation = 'portrait' | 'landscape';

/**
 * Some stores publish a closed list of accepted pixel sizes (Apple), while
 * others accept a bounded range plus an aspect-ratio rule (Google Play). The
 * validator keeps both rules explicit instead of pretending one shape fits all.
 */
export type StoreSizeRule =
  | {
      mode: 'exact';
      /** Accepted sizes in portrait orientation; landscape swaps the axes. */
      portrait: PixelSize[];
    }
  | {
      mode: 'range';
      minSide: number;
      maxSide: number;
      /** Maximum long-edge / short-edge ratio, e.g. Google Play's 2.3 rule. */
      maxAspectRatio: number;
      /** Preferred output size used for deterministic exports. */
      preferred: { portrait: PixelSize; landscape: PixelSize };
      /** Optional recommendation used for informational notes only. */
      recommendedMinSide?: number;
    };

export type StoreTarget = {
  /** Globally unique id, also safe for filenames. */
  id: string;
  storeId: StoreId;
  platform: StorePlatform;
  deviceClass: StoreDeviceClass;
  label: string;
  /** Store-facing display group, e.g. "iPhone with Dynamic Island (large)". */
  displayGroup: string;
  /** Apple requires at least one iPhone and one iPad screenshot; Google requires two phone screenshots. */
  required: boolean;
  count: { min: number; max: number; recommended?: number };
  formats: OutputFormat[];
  transparency: TransparencyRule;
  maxBytes: number;
  sizeRule: StoreSizeRule;
  /** Appora device presets that map to this store target. */
  devicePresetIds: string[];
  notes: string[];
};

export type StoreFeatureGraphicSpec = {
  id: string;
  label: string;
  width: number;
  height: number;
  formats: OutputFormat[];
  transparency: TransparencyRule;
  maxBytes: number;
  required: boolean;
  notes: string[];
};

export type StoreSource = {
  label: string;
  url: string;
  verifiedAt: string;
  note?: string;
};

export type StoreSpecification = {
  id: string;
  storeId: StoreId;
  name: string;
  /** Version of the registry document, bumped whenever a rule changes. */
  version: string;
  verifiedAt: string;
  effectiveFrom?: string;
  sources: StoreSource[];
  screenshotFormats: OutputFormat[];
  transparency: TransparencyRule;
  maxScreenshots: number;
  targets: StoreTarget[];
  featureGraphic?: StoreFeatureGraphicSpec;
  notes: string[];
};
