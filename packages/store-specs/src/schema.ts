import { z } from 'zod';
import type { StoreSpecification } from './types';

const pixelSizeSchema = z.object({
  width: z.number().int().min(100).max(20_000),
  height: z.number().int().min(100).max(20_000),
});

const outputFormatSchema = z.enum(['png', 'jpeg']);
const transparencySchema = z.enum(['forbidden', 'allowed']);

const exactSizeRuleSchema = z.object({
  mode: z.literal('exact'),
  portrait: z.array(pixelSizeSchema).min(1).max(12),
});

const rangeSizeRuleSchema = z.object({
  mode: z.literal('range'),
  minSide: z.number().int().min(100).max(20_000),
  maxSide: z.number().int().min(100).max(20_000),
  maxAspectRatio: z.number().min(1).max(10),
  preferred: z.object({
    portrait: pixelSizeSchema,
    landscape: pixelSizeSchema,
  }),
  recommendedMinSide: z.number().int().min(100).optional(),
});

const storeTargetSchema = z.object({
  id: z.string().trim().min(1).max(120),
  storeId: z.enum(['apple-app-store', 'google-play']),
  platform: z.enum(['ios', 'android']),
  deviceClass: z.enum(['phone', 'tablet']),
  label: z.string().trim().min(1).max(160),
  displayGroup: z.string().trim().min(1).max(160),
  required: z.boolean(),
  count: z.object({
    min: z.number().int().min(0).max(20),
    max: z.number().int().min(1).max(20),
    recommended: z.number().int().min(0).max(20).optional(),
  }),
  formats: z.array(outputFormatSchema).min(1),
  transparency: transparencySchema,
  maxBytes: z.number().int().min(1024),
  sizeRule: z.discriminatedUnion('mode', [exactSizeRuleSchema, rangeSizeRuleSchema]),
  devicePresetIds: z.array(z.string().trim().min(1)).max(32),
  notes: z.array(z.string().max(500)).max(20),
});

const storeSourceSchema = z.object({
  label: z.string().trim().min(1).max(200),
  url: z.string().url(),
  verifiedAt: z.string().trim().min(4).max(40),
  note: z.string().max(500).optional(),
});

const featureGraphicSchema = z.object({
  id: z.string().trim().min(1).max(120),
  label: z.string().trim().min(1).max(160),
  width: z.number().int().min(100).max(20_000),
  height: z.number().int().min(100).max(20_000),
  formats: z.array(outputFormatSchema).min(1),
  transparency: transparencySchema,
  maxBytes: z.number().int().min(1024),
  required: z.boolean(),
  notes: z.array(z.string().max(500)).max(20),
});

export const storeSpecificationSchema: z.ZodType<StoreSpecification> = z.object({
  id: z.string().trim().min(1).max(120),
  storeId: z.enum(['apple-app-store', 'google-play']),
  name: z.string().trim().min(1).max(160),
  version: z.string().trim().min(1).max(40),
  verifiedAt: z.string().trim().min(4).max(40),
  effectiveFrom: z.string().trim().min(4).max(40).optional(),
  sources: z.array(storeSourceSchema).min(1),
  screenshotFormats: z.array(outputFormatSchema).min(1),
  transparency: transparencySchema,
  maxScreenshots: z.number().int().min(1).max(20),
  targets: z.array(storeTargetSchema).min(1),
  featureGraphic: featureGraphicSchema.optional(),
  notes: z.array(z.string().max(500)).max(30),
}) as z.ZodType<StoreSpecification>;

export type StoreSpecificationValidation = {
  ok: boolean;
  specification?: StoreSpecification;
  issues: string[];
};

/**
 * Validates an administrative registry update before it can be published.
 * Schema parsing is followed by cross-field checks that a single field schema
 * cannot express, such as duplicate target ids or a target that claims the
 * wrong store.
 */
export function validateStoreSpecification(input: unknown): StoreSpecificationValidation {
  const parsed = storeSpecificationSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map(
        (issue) => `${issue.path.join('.') || '<root>'}: ${issue.message}`,
      ),
    };
  }
  const specification = parsed.data;
  const issues: string[] = [];
  const targetIds = new Set<string>();
  for (const target of specification.targets) {
    if (targetIds.has(target.id)) issues.push(`Duplicate target id "${target.id}".`);
    targetIds.add(target.id);
    if (target.storeId !== specification.storeId) {
      issues.push(
        `Target "${target.id}" belongs to ${target.storeId}, not ${specification.storeId}.`,
      );
    }
    if (target.count.min > target.count.max) {
      issues.push(`Target "${target.id}" has a minimum count above its maximum.`);
    }
    if (target.count.recommended !== undefined && target.count.recommended > target.count.max) {
      issues.push(`Target "${target.id}" recommends more screenshots than it accepts.`);
    }
    if (target.count.max > specification.maxScreenshots) {
      issues.push(
        `Target "${target.id}" accepts ${target.count.max} screenshots but the registry caps at ${specification.maxScreenshots}.`,
      );
    }
    if (target.sizeRule.mode === 'range') {
      const rule = target.sizeRule;
      if (rule.minSide >= rule.maxSide) {
        issues.push(`Target "${target.id}" has minSide >= maxSide.`);
      }
      const portraitAspect =
        Math.max(rule.preferred.portrait.width, rule.preferred.portrait.height) /
        Math.min(rule.preferred.portrait.width, rule.preferred.portrait.height);
      if (portraitAspect > rule.maxAspectRatio + 0.001) {
        issues.push(`Target "${target.id}" preferred portrait size exceeds its aspect limit.`);
      }
      for (const size of [rule.preferred.portrait, rule.preferred.landscape]) {
        if (
          Math.min(size.width, size.height) < rule.minSide ||
          Math.max(size.width, size.height) > rule.maxSide
        ) {
          issues.push(`Target "${target.id}" preferred size is outside the declared side range.`);
        }
      }
    }
  }
  if (specification.featureGraphic && specification.featureGraphic.id === specification.id) {
    issues.push('The feature graphic id must differ from the registry id.');
  }
  return {
    ok: issues.length === 0,
    specification: issues.length === 0 ? specification : undefined,
    issues,
  };
}

export const storeSpecDraftSchema = z.object({
  storeId: z.enum(['apple-app-store', 'google-play']),
  version: z.string().trim().min(1).max(40),
  changelog: z.string().trim().max(2000).default(''),
  basedOnVersion: z.string().trim().max(40).optional(),
  specification: z.unknown(),
});
