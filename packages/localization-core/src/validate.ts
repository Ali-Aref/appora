import {
  localizedStringKey,
  type DesignDocument,
  type Layer,
  type LocaleDefinition,
} from '@appora/design-document';
import {
  buildStringCatalog,
  enabledLocales,
  findLocale,
  sourceLocaleOf,
  translationHealth,
} from './catalog';
import { resolveLocalizedDocument } from './resolve';

export type LocalizationIssue = {
  severity: 'blocker' | 'warning' | 'note';
  code: string;
  message: string;
  locale?: string;
  artboardId?: string;
  layerId?: string;
  stringKey?: string;
  slotId?: string;
};

export type LocalizationValidationResult = {
  ok: boolean;
  issues: LocalizationIssue[];
  blockers: number;
  warnings: number;
  notes: number;
};

function add(
  issues: LocalizationIssue[],
  severity: LocalizationIssue['severity'],
  code: string,
  message: string,
  context: Omit<LocalizationIssue, 'severity' | 'code' | 'message'> = {},
): void {
  issues.push({ severity, code, message, ...context });
}

function walkLayers(layers: readonly Layer[], visit: (layer: Layer) => void): void {
  for (const layer of layers) {
    visit(layer);
    if (layer.type === 'group') walkLayers(layer.children, visit);
  }
}

function hasLocaleCaptures(document: DesignDocument, localeId: string): boolean {
  return document.captureSlots.some((slot) => slot.locale === localeId && slot.assetIds.length > 0);
}

/**
 * Localization-specific preflight checks. Engine-level text overflow and capture
 * problems are reused from `resolveLocalizedDocument`, so validation and the
 * actual export cannot disagree about a locale.
 */
export function validateLocalization(
  document: DesignDocument,
  localeIds: readonly string[],
): LocalizationValidationResult {
  const issues: LocalizationIssue[] = [];
  const sourceLocale = sourceLocaleOf(document);
  const locales = enabledLocales(document);
  const localeMap = new Map(locales.map((locale) => [locale.id, locale]));
  const requested = localeIds.length > 0 ? [...new Set(localeIds)] : [sourceLocale];

  if (localeIds.length === 0) {
    add(issues, 'note', 'LOCALE_DEFAULTED', `No locale was requested; ${sourceLocale} is used.`, {
      locale: sourceLocale,
    });
  }
  if (new Set(localeIds).size !== localeIds.length) {
    add(issues, 'blocker', 'LOCALE_DUPLICATED', 'Each locale can be requested only once.');
  }
  if (!localeMap.has(sourceLocale)) {
    add(
      issues,
      'blocker',
      'SOURCE_LOCALE_DISABLED',
      `The source locale ${sourceLocale} is not enabled. Re-enable it before exporting translations.`,
      { locale: sourceLocale },
    );
  }

  const configured = document.localization?.locales ?? [];
  if (new Set(configured.map((locale) => locale.id)).size !== configured.length) {
    add(issues, 'blocker', 'LOCALE_CONFIG_DUPLICATED', 'Locale definitions must have unique IDs.');
  }

  const catalog = buildStringCatalog(document);
  if (catalog.unboundLayers.length > 0) {
    add(
      issues,
      'warning',
      'TEXT_UNBOUND',
      `${catalog.unboundLayers.length} text layer${catalog.unboundLayers.length === 1 ? '' : 's'} are not bound to a stable string ID and cannot be translated.`,
      { locale: sourceLocale },
    );
  }

  const seenTranslationRows = new Set<string>();
  for (const row of document.strings) {
    const key = localizedStringKey(row);
    const identity = `${key}\u0000${row.locale}`;
    if (seenTranslationRows.has(identity)) {
      add(
        issues,
        'blocker',
        'TRANSLATION_DUPLICATED',
        `Translation "${key}" appears more than once for ${row.locale}.`,
        { locale: row.locale, stringKey: key },
      );
    }
    seenTranslationRows.add(identity);
    if (!localeMap.has(row.locale)) {
      add(
        issues,
        'warning',
        'TRANSLATION_LOCALE_DISABLED',
        `Translation "${key}" targets ${row.locale}, which is not enabled.`,
        { locale: row.locale, stringKey: key },
      );
    }
    if (!catalog.entries.some((entry) => entry.key === key)) {
      add(
        issues,
        'warning',
        'TRANSLATION_ORPHANED',
        `Translation "${key}" no longer matches any text layer. It is kept for recovery, not exported.`,
        { locale: row.locale, stringKey: key },
      );
    }
  }

  for (const locale of document.localization?.glossary ?? []) {
    for (const requestedLocale of requested) {
      if (requestedLocale === sourceLocale) continue;
      if (!locale.translations[requestedLocale]?.trim()) {
        add(
          issues,
          'note',
          'GLOSSARY_TERM_MISSING',
          `Glossary term "${locale.term}" has no ${requestedLocale} translation.`,
          { locale: requestedLocale },
        );
      }
    }
  }

  for (const requestedLocale of requested) {
    const locale: LocaleDefinition | undefined = findLocale(document, requestedLocale);
    if (!locale) {
      add(
        issues,
        'blocker',
        'LOCALE_UNKNOWN',
        `Locale ${requestedLocale} is not configured for this document.`,
        { locale: requestedLocale },
      );
      continue;
    }
    if (!locale.enabled) {
      add(
        issues,
        'blocker',
        'LOCALE_DISABLED',
        `Locale ${requestedLocale} is disabled. Enable it or remove it from the export request.`,
        { locale: requestedLocale },
      );
      continue;
    }

    if (requestedLocale !== sourceLocale) {
      const health = translationHealth(document, requestedLocale);
      if (health.missing > 0) {
        add(
          issues,
          'warning',
          'TRANSLATION_MISSING',
          `${health.missing} of ${health.total} strings have no ${requestedLocale} translation and will fall back to ${sourceLocale}.`,
          { locale: requestedLocale },
        );
      }
      if (health.stale > 0) {
        add(
          issues,
          'warning',
          'TRANSLATION_STALE',
          `${health.stale} reviewed ${requestedLocale} translation${health.stale === 1 ? ' is' : 's are'} stale because the source text changed. Translator edits were preserved.`,
          { locale: requestedLocale },
        );
      }
      if (!hasLocaleCaptures(document, requestedLocale)) {
        add(
          issues,
          'note',
          'CAPTURE_LOCALE_FALLBACK',
          `No ${requestedLocale}-specific captures are assigned; base captures are used.`,
          { locale: requestedLocale },
        );
      }
    }

    for (const slot of document.captureSlots) {
      if (slot.locale !== requestedLocale || !slot.required) continue;
      if (!slot.assetIds[0]) {
        add(
          issues,
          'blocker',
          'CAPTURE_LOCALE_MISSING',
          `Required ${requestedLocale} capture "${slot.name}" has no image assigned.`,
          { locale: requestedLocale, slotId: slot.id, artboardId: slot.artboardId },
        );
      }
    }

    const resolved = resolveLocalizedDocument(document, requestedLocale, {
      translate: requestedLocale !== sourceLocale,
    });
    for (const warning of resolved.warnings) {
      if (warning.code === 'TRANSLATION_OVERFLOW') {
        add(issues, 'warning', warning.code, warning.message, {
          locale: requestedLocale,
          artboardId: warning.artboardId,
          layerId: warning.layerId,
          stringKey: warning.stringKey,
        });
      } else if (warning.code === 'CAPTURE_LOCALE_MISSING') {
        if (
          !issues.some(
            (issue) => issue.code === 'CAPTURE_LOCALE_MISSING' && issue.slotId === warning.slotId,
          )
        ) {
          add(issues, 'warning', warning.code, warning.message, {
            locale: requestedLocale,
            artboardId: warning.artboardId,
            layerId: warning.layerId,
            slotId: warning.slotId,
          });
        }
      }
    }

    if (resolved.mirrorLayout && resolved.direction === 'rtl') {
      add(
        issues,
        'note',
        'RTL_LAYOUT_MIRRORED',
        `${requestedLocale} uses mirrored text/shape layout; device captures, images and logos stay unflipped.`,
        { locale: requestedLocale },
      );
    }
  }

  // Stable string IDs are the import contract; detect duplicates explicitly.
  const keys = new Set<string>();
  for (const entry of catalog.entries) {
    if (keys.has(entry.key)) {
      add(
        issues,
        'blocker',
        'STRING_ID_DUPLICATED',
        `String ID "${entry.key}" is used by more than one catalog entry.`,
        { stringKey: entry.key, locale: sourceLocale },
      );
    }
    keys.add(entry.key);
  }

  const blockers = issues.filter((issue) => issue.severity === 'blocker').length;
  const warnings = issues.filter((issue) => issue.severity === 'warning').length;
  const notes = issues.filter((issue) => issue.severity === 'note').length;
  return { ok: blockers === 0, issues, blockers, warnings, notes };
}

export type TranslationExportMatrix = {
  locales: string[];
  artboards: number;
  targets: number;
  files: number;
};

/** Mirrors the export plan math for the localization panel summary. */
export function translationMatrix(
  document: DesignDocument,
  localeIds: readonly string[],
  targetCount: number,
): TranslationExportMatrix {
  const artboards = document.artboards.filter(
    (artboard) => artboard.kind !== 'feature-graphic',
  ).length;
  const locales = localeIds.length > 0 ? [...localeIds] : [sourceLocaleOf(document)];
  return {
    locales,
    artboards,
    targets: targetCount,
    files: artboards * targetCount * locales.length,
  };
}

export { walkLayers };
