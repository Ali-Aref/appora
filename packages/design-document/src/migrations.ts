import { SCHEMA_VERSION, designDocumentSchema, type DesignDocument } from './schema';

export type RawDocument = Record<string, unknown>;

export type DocumentMigration = {
  from: number;
  to: number;
  description: string;
  migrate: (input: RawDocument) => RawDocument;
};

/**
 * Registered migrations. The v1 baseline needs no transformation, but the
 * runner (and its tests) exists from day one so future schema changes are an
 * additive, reviewable step rather than an ad-hoc parser change.
 *
 * Rules for adding a migration:
 *  - never edit an existing migration after release;
 *  - migrate forward exactly one version per entry;
 *  - preserve unknown user data where possible and document intentional drops;
 *  - add a fixture at the old version plus a round-trip test.
 */
export const documentMigrations: readonly DocumentMigration[] = [
  {
    from: 1,
    to: 2,
    description:
      'Additive visual effects v2: mesh/pattern paints, filters, redactions, callouts, perspective and provenance.',
    migrate: (input) => {
      const next = JSON.parse(JSON.stringify(input)) as RawDocument;
      next.schemaVersion = 2;
      return next;
    },
  },
];

export type DesignDocumentErrorCode =
  | 'INVALID_JSON'
  | 'INVALID_SHAPE'
  | 'UNSUPPORTED_VERSION'
  | 'MIGRATION_FAILED'
  | 'INVALID_DOCUMENT';

export class DesignDocumentError extends Error {
  readonly code: DesignDocumentErrorCode;
  readonly details?: unknown;

  constructor(code: DesignDocumentErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'DesignDocumentError';
    this.code = code;
    this.details = details;
  }
}

function readVersion(input: unknown): number {
  if (typeof input !== 'object' || input === null || Array.isArray(input)) {
    throw new DesignDocumentError('INVALID_SHAPE', 'Design document must be an object.');
  }
  const version = (input as RawDocument).schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 0) {
    throw new DesignDocumentError(
      'INVALID_SHAPE',
      'Design document must include a non-negative integer schemaVersion.',
    );
  }
  return version;
}

/**
 * Applies registered migrations until the document reaches the current schema
 * version. Future versions are rejected instead of partially understood.
 */
export function migrateDesignDocument(
  input: unknown,
  migrations: readonly DocumentMigration[] = documentMigrations,
): unknown {
  const startVersion = readVersion(input);
  if (startVersion > SCHEMA_VERSION) {
    throw new DesignDocumentError(
      'UNSUPPORTED_VERSION',
      `Document schema v${startVersion} is newer than this build supports (v${SCHEMA_VERSION}).`,
    );
  }

  let current = input as RawDocument;
  let version = startVersion;

  while (version < SCHEMA_VERSION) {
    const migration = migrations.find((candidate) => candidate.from === version);
    if (!migration) {
      throw new DesignDocumentError(
        'UNSUPPORTED_VERSION',
        `No migration is registered from schema v${version} to v${SCHEMA_VERSION}.`,
      );
    }
    if (migration.to !== version + 1) {
      throw new DesignDocumentError(
        'MIGRATION_FAILED',
        `Migration v${migration.from} -> v${migration.to} must advance exactly one version.`,
      );
    }
    try {
      current = migration.migrate(current);
    } catch (error) {
      throw new DesignDocumentError(
        'MIGRATION_FAILED',
        migration.description || `Migration v${version} failed.`,
        error,
      );
    }
    version = migration.to;
    if (current.schemaVersion !== version) {
      throw new DesignDocumentError(
        'MIGRATION_FAILED',
        `Migration v${migration.from} -> v${migration.to} did not set schemaVersion to ${version}.`,
      );
    }
  }

  return current;
}

/** Validates a raw value and returns a normalised, up-to-date document. */
export function parseDesignDocument(input: unknown): DesignDocument {
  const migrated = migrateDesignDocument(input);
  const result = designDocumentSchema.safeParse(migrated);
  if (!result.success) {
    throw new DesignDocumentError(
      'INVALID_DOCUMENT',
      `Design document failed validation: ${result.error.issues
        .slice(0, 3)
        .map((issue) => `${issue.path.join('.') || '<root>'}: ${issue.message}`)
        .join('; ')}`,
      result.error.issues,
    );
  }
  return result.data;
}

export function serializeDesignDocument(document: DesignDocument): string {
  return `${JSON.stringify(parseDesignDocument(document), null, 2)}\n`;
}

export function deserializeDesignDocument(json: string): DesignDocument {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch (error) {
    throw new DesignDocumentError('INVALID_JSON', 'Design document JSON is malformed.', error);
  }
  return parseDesignDocument(raw);
}

export function needsMigration(input: unknown): boolean {
  return readVersion(input) < SCHEMA_VERSION;
}

export function isDesignDocumentError(error: unknown): error is DesignDocumentError {
  return error instanceof DesignDocumentError;
}
