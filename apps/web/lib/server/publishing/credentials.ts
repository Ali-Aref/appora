import 'server-only';
import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync } from 'node:crypto';
import { env } from '@/lib/env';
import type { AppleCredentials, GoogleCredentials } from '@appora/publish-core';

export type EncryptedCredentials = {
  ciphertext: string;
  iv: string;
  tag: string;
  keyVersion: number;
};

export type StoredCredentialEnvelope = {
  ciphertext: string | null;
  iv: string | null;
  tag: string | null;
  keyVersion: number;
};

const KEY_VERSION = 1;

function encryptionKey(): Buffer {
  const configured = env.APPORA_PUBLISH_ENCRYPTION_KEY;
  if (configured) {
    if (/^[0-9a-f]{64}$/i.test(configured)) return Buffer.from(configured, 'hex');
    const decoded = Buffer.from(configured, 'base64');
    if (decoded.byteLength === 32) return decoded;
    throw new Error(
      'APPORA_PUBLISH_ENCRYPTION_KEY must be 32 bytes encoded as base64 or 64 hex characters.',
    );
  }
  if (env.NODE_ENV === 'production') {
    throw new Error(
      'APPORA_PUBLISH_ENCRYPTION_KEY is required for store credentials in production.',
    );
  }
  // Local development only: derive a stable key so credentials survive restarts.
  return scryptSync(env.AUTH_SECRET, 'appora-store-publishing-v1', 32);
}

/** Encrypts a credential object with AES-256-GCM. Returned values are safe for storage. */
export function encryptCredentials(
  value: AppleCredentials | GoogleCredentials,
): EncryptedCredentials {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const plaintext = Buffer.from(JSON.stringify(value), 'utf8');
  const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  return {
    ciphertext: ciphertext.toString('base64'),
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    keyVersion: KEY_VERSION,
  };
}

export function decryptCredentials<T>(envelope: StoredCredentialEnvelope): T {
  if (!envelope.ciphertext || !envelope.iv || !envelope.tag) {
    throw new Error('This connection has no stored credentials. Rotate or reconnect it.');
  }
  if (envelope.keyVersion !== KEY_VERSION) {
    throw new Error('This connection uses an unsupported credential key version.');
  }
  const decipher = createDecipheriv(
    'aes-256-gcm',
    encryptionKey(),
    Buffer.from(envelope.iv, 'base64'),
  );
  decipher.setAuthTag(Buffer.from(envelope.tag, 'base64'));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertext, 'base64')),
    decipher.final(),
  ]);
  return JSON.parse(plaintext.toString('utf8')) as T;
}

/** Non-secret fingerprint for support and rotation comparisons. */
export function credentialsFingerprint(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 12);
}

/**
 * Defensive redaction for provider errors before they reach logs or the UI.
 * Provider messages rarely contain keys, but credentials must never be echoed.
 */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let safe = message;
  for (const secret of secrets) {
    if (!secret || secret.length < 8) continue;
    safe = safe.split(secret).join('[redacted]');
  }
  return safe.slice(0, 2000);
}
