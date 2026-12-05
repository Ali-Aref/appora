import {
  localizedStringKey,
  type DesignDocument,
  type LocalizedString,
  type TranslationStatus,
} from '@appora/design-document';
import {
  buildStringCatalog,
  defaultLocaleDefinition,
  enabledLocales,
  findLocale,
  sourceLocaleOf,
} from './catalog';

export type TranslationFileFormat = 'csv' | 'json';

export type TranslationFileRow = {
  key: string;
  locale: string;
  source?: string;
  value: string;
  status: TranslationStatus;
  /** 1-based row in the imported file, when available. */
  row?: number;
};

export type TranslationImportError = {
  row: number;
  message: string;
  key?: string;
  locale?: string;
};

export type TranslationImportConflict = {
  key: string;
  locale: string;
  first: string;
  second: string;
};

export type TranslationImportResult = {
  rows: TranslationFileRow[];
  errors: TranslationImportError[];
  conflicts: TranslationImportConflict[];
  skipped: number;
};

const CSV_HEADER = ['string_id', 'locale', 'source', 'translation', 'status'] as const;
const SPREADSHEET_FORMULA = /^[=+\-@\t\r]/;

/** Prevents spreadsheet formula execution while keeping the visible text. */
function guardCell(value: string): string {
  return SPREADSHEET_FORMULA.test(value) ? `'${value}` : value;
}

function unguardCell(value: string): string {
  if (value.startsWith("'") && SPREADSHEET_FORMULA.test(value.slice(1))) return value.slice(1);
  return value;
}

function csvCell(value: string): string {
  return `"${guardCell(value).replaceAll('"', '""')}"`;
}

/**
 * Small RFC 4180 parser. It accepts quoted fields with commas, escaped quotes
 * and embedded newlines, a UTF-8 BOM and both CRLF and LF input.
 */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]!;
    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else {
          quoted = false;
        }
      } else {
        field += character;
      }
      continue;
    }
    if (character === '"') {
      quoted = true;
    } else if (character === ',') {
      row.push(field);
      field = '';
    } else if (character === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else if (character === '\r') {
      if (text[index + 1] === '\n') index += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += character;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((entry) => entry.some((cell) => cell.trim() !== ''));
}

function normalizeStatus(
  value: string | undefined,
  fallback: TranslationStatus = 'draft',
): TranslationStatus {
  const normalized = value?.trim().toLowerCase();
  if (normalized === 'reviewed' || normalized === 'draft' || normalized === 'stale') {
    return normalized;
  }
  return fallback;
}

function csvRowsToEntries(rows: string[][]): TranslationImportResult {
  const result: TranslationImportResult = { rows: [], errors: [], conflicts: [], skipped: 0 };
  if (rows.length === 0) {
    result.errors.push({ row: 0, message: 'The CSV file is empty.' });
    return result;
  }
  const header = rows[0]!.map((cell) => cell.trim().toLowerCase());
  const column = (name: string) => header.indexOf(name);
  const keyColumn = column('string_id') !== -1 ? column('string_id') : column('key');
  const localeColumn = column('locale');
  const valueColumn = column('translation') !== -1 ? column('translation') : column('value');
  const sourceColumn = column('source');
  const statusColumn = column('status');
  if (keyColumn === -1 || localeColumn === -1 || valueColumn === -1) {
    result.errors.push({
      row: 1,
      message: 'CSV must include string_id (or key), locale and translation columns.',
    });
    return result;
  }

  for (let index = 1; index < rows.length; index += 1) {
    const row = rows[index]!;
    const rowNumber = index + 1;
    const key = row[keyColumn]?.trim() ?? '';
    const locale = row[localeColumn]?.trim() ?? '';
    if (!key || !locale) {
      result.errors.push({ row: rowNumber, message: 'Missing string_id or locale.', key, locale });
      continue;
    }
    result.rows.push({
      key,
      locale,
      source: sourceColumn === -1 ? undefined : unguardCell(row[sourceColumn] ?? ''),
      value: unguardCell(row[valueColumn] ?? ''),
      status: normalizeStatus(statusColumn === -1 ? undefined : row[statusColumn]),
      row: rowNumber,
    });
  }
  return result;
}

function jsonToEntries(raw: string): TranslationImportResult {
  const result: TranslationImportResult = { rows: [], errors: [], conflicts: [], skipped: 0 };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    result.errors.push({ row: 0, message: 'The JSON file is malformed.' });
    return result;
  }

  // Shape 1: flat row list, useful for hand-authored files.
  if (Array.isArray(parsed)) {
    parsed.forEach((entry, index) => {
      if (!entry || typeof entry !== 'object') {
        result.errors.push({ row: index + 1, message: 'Expected a translation object.' });
        return;
      }
      const row = entry as Record<string, unknown>;
      const key = String(row.string_id ?? row.key ?? row.id ?? '').trim();
      const locale = String(row.locale ?? '').trim();
      const value = String(row.translation ?? row.value ?? '');
      if (!key || !locale) {
        result.errors.push({
          row: index + 1,
          message: 'Missing string id or locale.',
          key,
          locale,
        });
        return;
      }
      result.rows.push({
        key,
        locale,
        source: row.source === undefined ? undefined : String(row.source),
        value,
        status: normalizeStatus(row.status === undefined ? undefined : String(row.status)),
        row: index + 1,
      });
    });
    return result;
  }

  if (!parsed || typeof parsed !== 'object') {
    result.errors.push({ row: 0, message: 'Expected a translation object or row array.' });
    return result;
  }

  // Shape 2: the canonical Appora JSON export.
  const object = parsed as Record<string, unknown>;
  const strings = Array.isArray(object.strings) ? object.strings : null;
  if (!strings) {
    result.errors.push({ row: 0, message: 'JSON must include a strings array.' });
    return result;
  }
  strings.forEach((entry, index) => {
    if (!entry || typeof entry !== 'object') {
      result.errors.push({ row: index + 1, message: 'Expected a string entry.' });
      return;
    }
    const item = entry as Record<string, unknown>;
    const key = String(item.key ?? item.id ?? '').trim();
    const values = item.values ?? item.translations;
    if (!key || !values || typeof values !== 'object' || Array.isArray(values)) {
      result.errors.push({
        row: index + 1,
        message: 'Each string needs a key and a values object.',
        key,
      });
      return;
    }
    for (const [locale, value] of Object.entries(values as Record<string, unknown>)) {
      const record =
        value && typeof value === 'object'
          ? (value as Record<string, unknown>)
          : { value: String(value ?? '') };
      result.rows.push({
        key,
        locale,
        source: item.source === undefined ? undefined : String(item.source),
        value: String(record.value ?? ''),
        status: normalizeStatus(record.status === undefined ? undefined : String(record.status)),
        row: index + 1,
      });
    }
  });
  return result;
}

function dedupeRows(
  rows: TranslationFileRow[],
  result: TranslationImportResult,
): TranslationFileRow[] {
  const seen = new Map<string, TranslationFileRow>();
  const kept: TranslationFileRow[] = [];
  for (const row of rows) {
    const identity = `${row.key}\u0000${row.locale}`;
    const existing = seen.get(identity);
    if (!existing) {
      seen.set(identity, row);
      kept.push(row);
      continue;
    }
    if (existing.value === row.value && existing.status === row.status) {
      result.skipped += 1;
      continue;
    }
    result.conflicts.push({
      key: row.key,
      locale: row.locale,
      first: existing.value,
      second: row.value,
    });
  }
  return kept;
}

/**
 * Parses and validates a CSV/JSON translation file against the current document.
 * Unknown IDs/locales and conflicting duplicate rows are rejected with a row
 * report; none of the rejected rows are applied.
 */
export function importTranslations(
  document: DesignDocument,
  content: string,
  format: TranslationFileFormat,
): TranslationImportResult {
  const result = format === 'csv' ? csvRowsToEntries(parseCsv(content)) : jsonToEntries(content);
  const catalog = new Map(buildStringCatalog(document).entries.map((entry) => [entry.key, entry]));
  const locales = new Map(enabledLocales(document).map((locale) => [locale.id, locale]));
  const sourceLocale = sourceLocaleOf(document);

  const validRows = result.rows.filter((row) => {
    const entry = catalog.get(row.key);
    if (!entry) {
      result.errors.push({
        row: row.row ?? 0,
        message: `Unknown string ID "${row.key}". Stable IDs cannot be invented by import.`,
        key: row.key,
        locale: row.locale,
      });
      return false;
    }
    if (row.locale === sourceLocale) {
      result.errors.push({
        row: row.row ?? 0,
        message: `The ${sourceLocale} source row is read-only. Edit the design text instead.`,
        key: row.key,
        locale: row.locale,
      });
      return false;
    }
    if (!locales.has(row.locale)) {
      result.errors.push({
        row: row.row ?? 0,
        message: `Locale "${row.locale}" is not enabled for this document.`,
        key: row.key,
        locale: row.locale,
      });
      return false;
    }
    return true;
  });

  result.rows = dedupeRows(validRows, result);
  return result;
}

/** Deterministic CSV with spreadsheet formula-injection protection. */
export function exportTranslationsCsv(
  document: DesignDocument,
  localeIds?: readonly string[],
): string {
  const catalog = buildStringCatalog(document);
  const sourceLocale = sourceLocaleOf(document);
  const targets = (localeIds ?? enabledLocales(document).map((locale) => locale.id)).filter(
    (locale) => locale !== sourceLocale,
  );
  const lines = [CSV_HEADER.map(csvCell).join(',')];
  for (const entry of catalog.entries) {
    for (const locale of targets) {
      const translation = entry.translations[locale];
      lines.push(
        [
          entry.key,
          locale,
          entry.sourceText,
          translation?.value ?? '',
          translation?.status ?? 'draft',
        ]
          .map(csvCell)
          .join(','),
      );
    }
  }
  return `${lines.join('\r\n')}\r\n`;
}

export type TranslationJsonExport = {
  formatVersion: 1;
  sourceLocale: string;
  locales: { id: string; name: string; direction: 'ltr' | 'rtl' }[];
  strings: {
    key: string;
    source: string;
    values: Record<string, { value: string; status: TranslationStatus }>;
  }[];
};

export function exportTranslationsJson(
  document: DesignDocument,
  localeIds?: readonly string[],
): TranslationJsonExport {
  const catalog = buildStringCatalog(document);
  const sourceLocale = sourceLocaleOf(document);
  const targets = (localeIds ?? enabledLocales(document).map((locale) => locale.id)).filter(
    (locale) => locale !== sourceLocale,
  );
  return {
    formatVersion: 1,
    sourceLocale,
    locales: targets.map((id) => {
      const locale = findLocale(document, id) ?? defaultLocaleDefinition(id);
      return { id, name: locale.name, direction: locale.direction };
    }),
    strings: catalog.entries.map((entry) => ({
      key: entry.key,
      source: entry.sourceText,
      values: Object.fromEntries(
        targets.map((locale) => [
          locale,
          {
            value: entry.translations[locale]?.value ?? '',
            status: entry.translations[locale]?.status ?? 'draft',
          },
        ]),
      ),
    })),
  };
}

export function exportTranslations(
  document: DesignDocument,
  format: TranslationFileFormat,
  localeIds?: readonly string[],
): string {
  return format === 'csv'
    ? exportTranslationsCsv(document, localeIds)
    : `${JSON.stringify(exportTranslationsJson(document, localeIds), null, 2)}\n`;
}

export function translationRowsFromDocument(document: DesignDocument): TranslationFileRow[] {
  const catalog = buildStringCatalog(document);
  const rows: TranslationFileRow[] = [];
  for (const entry of catalog.entries) {
    for (const [locale, translation] of Object.entries(entry.translations)) {
      rows.push({
        key: entry.key,
        locale,
        source: entry.sourceText,
        value: translation.value,
        status: translation.status,
      });
    }
  }
  return rows;
}

/** Internal helper shared by the editor import action. */
export function isTranslationRow(row: LocalizedString): boolean {
  return localizedStringKey(row).length > 0;
}
