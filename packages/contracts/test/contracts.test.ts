import { describe, expect, it } from 'vitest';
import {
  MAX_CAPTURE_BYTES,
  createAppSchema,
  createProjectSchema,
  saveDocumentSchema,
  signInSchema,
  signUpSchema,
  userEmailSchema,
  userPasswordSchema,
} from '../src';

describe('contracts', () => {
  it('normalizes and validates emails', () => {
    expect(userEmailSchema.parse('  Designer@Example.COM ')).toBe('designer@example.com');
    expect(userEmailSchema.safeParse('not-an-email').success).toBe(false);
  });

  it('requires a reasonably strong password', () => {
    expect(userPasswordSchema.safeParse('short1').success).toBe(false);
    expect(userPasswordSchema.safeParse('long-enough-1').success).toBe(true);
  });

  it('validates sign-in and sign-up payloads', () => {
    expect(signInSchema.safeParse({ email: 'a@b.co', password: 'x' }).success).toBe(true);
    expect(
      signUpSchema.safeParse({ name: 'Ada', email: 'ada@example.com', password: 'correct-horse-1' })
        .success,
    ).toBe(true);
    expect(signUpSchema.safeParse({ name: 'A', email: 'bad', password: 'weak' }).success).toBe(false);
  });

  it('validates app and project creation', () => {
    expect(createAppSchema.parse({ name: ' Atlas ', platform: 'ios' })).toMatchObject({
      name: 'Atlas',
      platform: 'ios',
    });
    expect(createAppSchema.safeParse({ name: '' }).success).toBe(false);
    expect(createProjectSchema.safeParse({ appId: 'app_1', name: 'Launch' }).success).toBe(true);
    expect(createProjectSchema.safeParse({ appId: '', name: 'Launch' }).success).toBe(false);
  });

  it('rejects malformed design documents in save payloads', () => {
    expect(saveDocumentSchema.safeParse({ baseRevision: 0, document: { schemaVersion: 1 } }).success).toBe(
      false,
    );
    expect(MAX_CAPTURE_BYTES).toBeGreaterThan(0);
  });
});
