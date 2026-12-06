import { designDocumentSchema, paintSchema, provenanceSchema } from '@appora/design-document';
import { z } from 'zod';

export const AI_POLICY_VERSION = '2026-12-01';

export const aiFeatureSchema = z.enum([
  'headlines',
  'translation',
  'palette',
  'design-review',
  'sensitive-scan',
  'template',
  'background',
]);
export type AiFeature = z.infer<typeof aiFeatureSchema>;

export const aiConsentRequestSchema = z.object({
  workspaceId: z.string().min(1),
  granted: z.boolean(),
  scope: z.array(aiFeatureSchema).min(1).max(aiFeatureSchema.options.length).optional(),
  /** The client must echo the policy version it displayed. */
  policyVersion: z.string().min(1).max(40).default(AI_POLICY_VERSION),
});
export type AiConsentRequest = z.infer<typeof aiConsentRequestSchema>;

export const aiConsentStatusSchema = z.object({
  granted: z.boolean(),
  scopes: z.array(aiFeatureSchema),
  policyVersion: z.string(),
  grantedAt: z.string().datetime().nullable(),
  revokedAt: z.string().datetime().nullable(),
});
export type AiConsentStatus = z.infer<typeof aiConsentStatusSchema>;

export const aiToneSchema = z.enum([
  'confident',
  'friendly',
  'premium',
  'playful',
  'practical',
  'calm',
]);
export type AiTone = z.infer<typeof aiToneSchema>;

export const headlineRequestSchema = z.object({
  workspaceId: z.string().min(1),
  appName: z.string().trim().min(1).max(80),
  category: z.string().trim().max(60).optional(),
  tone: aiToneSchema.default('confident'),
  features: z.array(z.string().trim().min(2).max(120)).min(1).max(12),
  count: z.number().int().min(1).max(8).default(5),
  locale: z.string().min(2).max(35).default('en-US'),
});
export type HeadlineRequest = z.infer<typeof headlineRequestSchema>;

export const headlineCandidateSchema = z.object({
  id: z.string().min(1).max(80),
  text: z.string().min(1).max(140),
  rationale: z.string().max(240),
  confidence: z.number().min(0).max(1),
});
export type HeadlineCandidate = z.infer<typeof headlineCandidateSchema>;

export const headlineResponseSchema = z.object({
  candidates: z.array(headlineCandidateSchema).min(1).max(8),
  provider: z.string(),
  model: z.string(),
  usageId: z.string().optional(),
});
export type HeadlineResponse = z.infer<typeof headlineResponseSchema>;

export const translationStringInputSchema = z.object({
  key: z.string().min(1).max(128),
  text: z.string().max(4000),
  /** Existing reviewed translations must not be overwritten silently. */
  status: z.enum(['missing', 'draft', 'reviewed', 'stale']).default('missing'),
});
export type TranslationStringInput = z.infer<typeof translationStringInputSchema>;

export const glossaryEntrySchema = z.object({
  term: z.string().min(1).max(200),
  translations: z.record(z.string(), z.string().max(500)).default({}),
});
export type GlossaryEntry = z.infer<typeof glossaryEntrySchema>;

export const translationRequestSchema = z.object({
  workspaceId: z.string().min(1),
  sourceLocale: z.string().min(2).max(35),
  targetLocale: z.string().min(2).max(35),
  strings: z.array(translationStringInputSchema).min(1).max(250),
  glossary: z.array(glossaryEntrySchema).max(200).default([]),
  /** Defaults to true: reviewed rows are returned unchanged. */
  preserveReviewed: z.boolean().default(true),
});
export type TranslationRequest = z.infer<typeof translationRequestSchema>;

export const translationCandidateSchema = z.object({
  key: z.string().min(1).max(128),
  text: z.string().max(8000),
  status: z.enum(['draft', 'reviewed', 'stale']),
  confidence: z.number().min(0).max(1),
  preserved: z.boolean().default(false),
});
export type TranslationCandidate = z.infer<typeof translationCandidateSchema>;

export const translationResponseSchema = z.object({
  translations: z.array(translationCandidateSchema),
  provider: z.string(),
  model: z.string(),
  usageId: z.string().optional(),
});
export type TranslationResponse = z.infer<typeof translationResponseSchema>;

export const paletteColorSchema = z.object({
  hex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  weight: z.number().min(0).max(1).default(1),
});
export type PaletteColor = z.infer<typeof paletteColorSchema>;

export const paletteRequestSchema = z.object({
  workspaceId: z.string().min(1),
  colors: z.array(paletteColorSchema).min(1).max(12),
  category: z.string().trim().max(60).optional(),
});
export type PaletteRequest = z.infer<typeof paletteRequestSchema>;

export const designSuggestionSchema = z.object({
  code: z.enum([
    'low-contrast',
    'out-of-bounds',
    'tight-spacing',
    'text-overflow-risk',
    'palette-mismatch',
  ]),
  severity: z.enum(['info', 'warning', 'blocker']),
  message: z.string().max(400),
  layerId: z.string().max(128).optional(),
});
export type DesignSuggestion = z.infer<typeof designSuggestionSchema>;

export const paletteResponseSchema = z.object({
  palette: z.object({
    background: z.string(),
    surface: z.string(),
    accent: z.string(),
    accent2: z.string(),
    text: z.string(),
  }),
  contrast: z.array(
    z.object({
      foreground: z.string(),
      background: z.string(),
      ratio: z.number(),
      passesAA: z.boolean(),
    }),
  ),
  templateCategories: z.array(z.string()).max(6),
  suggestions: z.array(designSuggestionSchema).max(20),
  provider: z.string(),
  model: z.string(),
  usageId: z.string().optional(),
});
export type PaletteResponse = z.infer<typeof paletteResponseSchema>;

export const sensitiveScanRequestSchema = z.object({
  workspaceId: z.string().min(1),
  text: z.string().max(20_000),
  filename: z.string().max(200).optional(),
});
export type SensitiveScanRequest = z.infer<typeof sensitiveScanRequestSchema>;

export const sensitiveFindingSchema = z.object({
  kind: z.enum(['email', 'phone', 'card', 'iban', 'secret', 'account-number', 'url-with-token']),
  severity: z.enum(['info', 'warning', 'high']),
  preview: z.string().max(160),
  start: z.number().int().min(0),
  end: z.number().int().min(0),
  advice: z.string().max(240),
});
export type SensitiveFinding = z.infer<typeof sensitiveFindingSchema>;

export const sensitiveScanResponseSchema = z.object({
  findings: z.array(sensitiveFindingSchema).max(100),
  advisory: z.literal(true),
  message: z.string(),
  provider: z.string(),
  model: z.string(),
});
export type SensitiveScanResponse = z.infer<typeof sensitiveScanResponseSchema>;

export const templateRequestSchema = z.object({
  workspaceId: z.string().min(1),
  documentId: z.string().min(1),
  /** Required for cloud projects: the server loads the latest revision. */
  releaseId: z.string().min(1).optional(),
  /** Required for browser-local projects when no server revision exists. */
  document: designDocumentSchema.optional(),
  artboardId: z.string().min(1),
  category: z.string().trim().max(60).optional(),
  style: z.enum(['bold', 'minimal', 'editorial', 'gradient', 'playful']).default('bold'),
  headline: z.string().trim().min(1).max(140).optional(),
});
export type TemplateRequest = z.infer<typeof templateRequestSchema>;

export const templateResponseSchema = z.object({
  name: z.string().min(1).max(200),
  document: designDocumentSchema,
  /** Human-readable summary of exactly what the proposal changes. */
  changes: z.array(z.string()).min(1).max(20),
  provider: z.string(),
  model: z.string(),
  usageId: z.string().optional(),
});
export type TemplateResponse = z.infer<typeof templateResponseSchema>;

export const backgroundRequestSchema = z.object({
  workspaceId: z.string().min(1),
  style: z.enum(['mesh', 'pattern', 'aurora']).default('mesh'),
  colors: z.array(paletteColorSchema).min(1).max(8),
  seed: z.number().int().min(0).max(2_147_483_647).optional(),
});
export type BackgroundRequest = z.infer<typeof backgroundRequestSchema>;

export const backgroundResponseSchema = z.object({
  paint: paintSchema,
  provenance: provenanceSchema,
  provider: z.string(),
  model: z.string(),
  usageId: z.string().optional(),
});
export type BackgroundResponse = z.infer<typeof backgroundResponseSchema>;

export const aiUsageSummarySchema = z.object({
  workspaceId: z.string(),
  periodStart: z.string(),
  requests: z.number().int(),
  failures: z.number().int(),
  byFeature: z.record(
    z.string(),
    z.object({
      requests: z.number().int(),
      failures: z.number().int(),
      promptTokens: z.number().int(),
      completionTokens: z.number().int(),
    }),
  ),
});
export type AiUsageSummary = z.infer<typeof aiUsageSummarySchema>;
