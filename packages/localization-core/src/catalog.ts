import {
  localizedStringKey,
  type DesignDocument,
  type Layer,
  type LocaleDefinition,
  type LocalizedString,
  type TextLayer,
  type TranslationStatus,
} from '@appora/design-document';

export type LayerUsage = {
  artboardId?: string;
  layerId: string;
  layerName: string;
};

export type CatalogTranslation = {
  rowId: string;
  value: string;
  status: TranslationStatus;
  direction: 'ltr' | 'rtl';
  updatedAt?: string;
};

export type StringCatalogEntry = {
  key: string;
  sourceText: string;
  layers: LayerUsage[];
  translations: Record<string, CatalogTranslation>;
};

export type StringCatalog = {
  sourceLocale: string;
  entries: StringCatalogEntry[];
  unboundLayers: LayerUsage[];
};

export const DEFAULT_LOCALE_NAMES: Record<string, { name: string; nativeName: string }> = {
  'en-US': { name: 'English (United States)', nativeName: 'English' },
  'en-GB': { name: 'English (United Kingdom)', nativeName: 'English' },
  'de-DE': { name: 'German', nativeName: 'Deutsch' },
  'fr-FR': { name: 'French', nativeName: 'Français' },
  'es-ES': { name: 'Spanish', nativeName: 'Español' },
  'it-IT': { name: 'Italian', nativeName: 'Italiano' },
  'pt-BR': { name: 'Portuguese (Brazil)', nativeName: 'Português' },
  'ja-JP': { name: 'Japanese', nativeName: '日本語' },
  'ko-KR': { name: 'Korean', nativeName: '한국어' },
  'zh-Hans': { name: 'Chinese (Simplified)', nativeName: '简体中文' },
  'ar-SA': { name: 'Arabic', nativeName: 'العربية' },
  'fa-IR': { name: 'Persian', nativeName: 'فارسی' },
  'ps-AF': { name: 'Pashto', nativeName: 'پښتو' },
  'he-IL': { name: 'Hebrew', nativeName: 'עברית' },
  'tr-TR': { name: 'Turkish', nativeName: 'Türkçe' },
};

export const RTL_LOCALES = new Set(['ar', 'fa', 'he', 'ps', 'ur', 'yi', 'dv', 'ku']);
export const RTL_SCRIPTS =
  /[\u0590-\u05FF\u0600-\u06FF\u0700-\u074F\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;

export function localeDirection(localeId: string): 'ltr' | 'rtl' {
  const language = localeId.split('-')[0]?.toLowerCase() ?? localeId.toLowerCase();
  return RTL_LOCALES.has(language) ? 'rtl' : 'ltr';
}

export function textDirectionForLocale(localeId: string): 'ltr' | 'rtl' {
  return localeDirection(localeId);
}

export function defaultLocaleDefinition(localeId: string): LocaleDefinition {
  const known = DEFAULT_LOCALE_NAMES[localeId];
  const direction = localeDirection(localeId);
  return {
    id: localeId,
    name: known?.name ?? localeId,
    nativeName: known?.nativeName ?? localeId,
    direction,
    enabled: true,
    mirrorLayout: direction === 'rtl',
    storeLocales: {
      'apple-app-store': localeId,
      'google-play': localeId,
    },
  };
}

export function sourceLocaleOf(document: DesignDocument): string {
  return document.localization?.sourceLocale ?? 'en-US';
}

/**
 * Enabled locales plus an implicit definition for the source locale. This keeps
 * documents created before Sprint 08 usable without a migration.
 */
export function enabledLocales(document: DesignDocument): LocaleDefinition[] {
  const sourceLocale = sourceLocaleOf(document);
  const configured = document.localization?.locales ?? [];
  const byId = new Map(configured.map((locale) => [locale.id, locale]));
  if (!byId.has(sourceLocale)) {
    byId.set(sourceLocale, defaultLocaleDefinition(sourceLocale));
  }
  return [...byId.values()].filter((locale) => locale.enabled);
}

export function findLocale(
  document: DesignDocument,
  localeId: string,
): LocaleDefinition | undefined {
  const configured = document.localization?.locales?.find((locale) => locale.id === localeId);
  if (configured) return configured;
  if (sourceLocaleOf(document) === localeId) return defaultLocaleDefinition(localeId);
  return undefined;
}

export function findTranslation(
  document: DesignDocument,
  key: string,
  localeId: string,
): LocalizedString | undefined {
  return document.strings.find((row) => localizedStringKey(row) === key && row.locale === localeId);
}

function walkTextLayers(
  layers: readonly Layer[],
  visit: (layer: TextLayer, artboardId?: string) => void,
  artboardId?: string,
): void {
  for (const layer of layers) {
    if (layer.type === 'text') visit(layer, artboardId);
    if (layer.type === 'group') walkTextLayers(layer.children, visit, artboardId);
  }
}

/**
 * Builds the translation table from stable `stringId` bindings on text layers
 * and the persisted translation rows. Source text always comes from the layer,
 * so editing the design immediately makes stale translations visible.
 */
export function buildStringCatalog(document: DesignDocument): StringCatalog {
  const entries = new Map<string, StringCatalogEntry>();
  const unboundLayers: LayerUsage[] = [];

  const visit = (layer: TextLayer, artboardId?: string) => {
    if (!layer.stringId) {
      unboundLayers.push({ artboardId, layerId: layer.id, layerName: layer.name });
      return;
    }
    const key = layer.stringId;
    const existing = entries.get(key);
    if (existing) {
      existing.layers.push({ artboardId, layerId: layer.id, layerName: layer.name });
      return;
    }
    entries.set(key, {
      key,
      sourceText: layer.text,
      layers: [{ artboardId, layerId: layer.id, layerName: layer.name }],
      translations: {},
    });
  };

  walkTextLayers(document.sharedLayers, visit);
  for (const artboard of document.artboards) {
    walkTextLayers(artboard.layers, visit, artboard.id);
  }

  for (const row of document.strings) {
    const key = localizedStringKey(row);
    const entry = entries.get(key);
    if (!entry) continue;
    entry.translations[row.locale] = {
      rowId: row.id,
      value: row.value,
      status: row.status,
      direction: row.direction,
      updatedAt: row.updatedAt,
    };
  }

  return { sourceLocale: sourceLocaleOf(document), entries: [...entries.values()], unboundLayers };
}

export type TranslationHealth = {
  locale: string;
  total: number;
  translated: number;
  reviewed: number;
  draft: number;
  stale: number;
  missing: number;
};

export function translationHealth(document: DesignDocument, localeId: string): TranslationHealth {
  const catalog = buildStringCatalog(document);
  let translated = 0;
  let reviewed = 0;
  let draft = 0;
  let stale = 0;
  let missing = 0;
  for (const entry of catalog.entries) {
    const translation = entry.translations[localeId];
    if (!translation || translation.value.trim() === '') {
      missing += 1;
      continue;
    }
    translated += 1;
    if (translation.status === 'reviewed') reviewed += 1;
    else if (translation.status === 'stale') stale += 1;
    else draft += 1;
  }
  return {
    locale: localeId,
    total: catalog.entries.length,
    translated,
    reviewed,
    draft,
    stale,
    missing,
  };
}

export function translationStatusLabel(status: TranslationStatus): string {
  switch (status) {
    case 'reviewed':
      return 'Reviewed';
    case 'stale':
      return 'Stale';
    default:
      return 'Draft';
  }
}
