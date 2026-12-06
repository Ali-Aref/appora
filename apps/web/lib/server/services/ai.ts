import 'server-only';
import { createHash } from 'node:crypto';
import {
  AI_POLICY_VERSION,
  aiConsentRequestSchema,
  backgroundRequestSchema,
  headlineRequestSchema,
  paletteRequestSchema,
  sensitiveScanRequestSchema,
  templateRequestSchema,
  translationRequestSchema,
  type AiConsentStatus,
  type AiFeature,
  type BackgroundResponse,
  type HeadlineResponse,
  type PaletteResponse,
  type SensitiveScanResponse,
  type TemplateResponse,
  type TranslationResponse,
  type AiTask,
} from '@appora/ai-core';
import { createId, type DesignDocument } from '@appora/design-document';
import {
  aiConsents,
  aiSuggestionDecisions,
  aiUsageEvents,
  designRevisions,
  projects,
  releases,
} from '@appora/database';
import { and, desc, eq, gte } from 'drizzle-orm';
import { env } from '@/lib/env';
import { db } from '../db';
import { ApiError, AuthorizationError, ValidationError } from '../errors';
import { enforceRateLimit } from '../rate-limit';
import { aiProvider, aiProviderStatus } from '../ai/provider';
import { requireWorkspaceMembership } from './users';

const AI_ROLES = ['owner', 'admin', 'editor'] as const;

export type AiConsentView = AiConsentStatus & { workspaceId: string };

export async function getAiConsent(userId: string, workspaceId: string): Promise<AiConsentView> {
  await requireWorkspaceMembership(userId, workspaceId);
  const database = await db();
  const rows = await database
    .select()
    .from(aiConsents)
    .where(and(eq(aiConsents.workspaceId, workspaceId), eq(aiConsents.userId, userId)))
    .limit(1);
  const row = rows[0];
  const active = row && !row.revokedAt && row.policyVersion === AI_POLICY_VERSION ? row : undefined;
  return {
    workspaceId,
    granted: Boolean(active),
    scopes: (active?.scopes ?? []) as AiFeature[],
    policyVersion: active?.policyVersion ?? AI_POLICY_VERSION,
    grantedAt: active?.grantedAt.toISOString() ?? null,
    revokedAt: row?.revokedAt?.toISOString() ?? null,
  };
}

export async function setAiConsent(userId: string, raw: unknown): Promise<AiConsentView> {
  const input = aiConsentRequestSchema.safeParse(raw);
  if (!input.success) {
    throw new ValidationError('Check the AI consent options.', input.error.flatten());
  }
  const data = input.data;
  await requireWorkspaceMembership(userId, data.workspaceId, [...AI_ROLES]);
  const scopes = data.scope ?? [
    'headlines',
    'translation',
    'palette',
    'design-review',
    'sensitive-scan',
    'template',
    'background',
  ];
  const database = await db();
  const now = new Date();
  const existing = await database
    .select()
    .from(aiConsents)
    .where(and(eq(aiConsents.workspaceId, data.workspaceId), eq(aiConsents.userId, userId)))
    .limit(1);
  if (existing[0]) {
    await database
      .update(aiConsents)
      .set({
        policyVersion: data.policyVersion,
        scopes: data.granted ? scopes : [],
        ...(data.granted ? { grantedAt: now, revokedAt: null } : { revokedAt: now }),
      })
      .where(eq(aiConsents.id, existing[0].id));
  } else if (data.granted) {
    await database.insert(aiConsents).values({
      id: createId('aic'),
      workspaceId: data.workspaceId,
      userId,
      policyVersion: data.policyVersion,
      scopes,
      grantedAt: now,
    });
  }
  return getAiConsent(userId, data.workspaceId);
}

async function assertConsent(userId: string, workspaceId: string, feature: AiFeature) {
  if (!env.AI_ENABLED) {
    await logUsage({
      workspaceId,
      userId,
      feature,
      status: 'blocked',
      provider: 'none',
      model: 'none',
      error: 'AI_DISABLED',
    });
    throw new ApiError(
      403,
      'AI_DISABLED',
      'Server AI assistance is disabled. Manual editing, translation and export remain available.',
    );
  }
  const status = await getAiConsent(userId, workspaceId);
  if (env.AI_REQUIRE_CONSENT && (!status.granted || !status.scopes.includes(feature))) {
    await logUsage({
      workspaceId,
      userId,
      feature,
      status: 'blocked',
      provider: 'none',
      model: 'none',
      error: 'CONSENT_REQUIRED',
    });
    throw new ApiError(
      403,
      'AI_CONSENT_REQUIRED',
      'AI assistance requires explicit workspace consent. Manual editing and export remain available.',
    );
  }
  return status;
}

function hashRequest(value: unknown): string {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 32);
}

async function logUsage(input: {
  workspaceId: string;
  userId: string;
  feature: string;
  status: 'success' | 'failed' | 'blocked';
  provider: string;
  model: string;
  promptTokens?: number;
  completionTokens?: number;
  latencyMs?: number;
  requestHash?: string;
  error?: string;
}) {
  try {
    const database = await db();
    await database.insert(aiUsageEvents).values({
      id: createId('aiu'),
      workspaceId: input.workspaceId,
      userId: input.userId,
      feature: input.feature,
      provider: input.provider,
      model: input.model,
      status: input.status,
      promptTokens: input.promptTokens ?? 0,
      completionTokens: input.completionTokens ?? 0,
      latencyMs: input.latencyMs ?? 0,
      requestHash: input.requestHash ?? '',
      error: input.error?.slice(0, 500),
    });
  } catch (error) {
    console.warn('[appora] Could not record AI usage', error);
  }
}

async function runTask(userId: string, workspaceId: string, feature: AiFeature, task: AiTask) {
  await assertConsent(userId, workspaceId, feature);
  const limit = enforceRateLimit({
    key: `ai:${workspaceId}:${userId}:${feature}`,
    limit: env.APPORA_AI_RATE_LIMIT,
    windowMs: 60 * 60 * 1000,
    message: 'AI request limit reached for this hour. Manual editing and export still work.',
  });
  if (limit.remaining < 0) {
    throw new ApiError(429, 'RATE_LIMITED', 'AI request limit reached.');
  }
  const started = performance.now();
  const provider = aiProvider();
  try {
    const result = await provider.run(task);
    await logUsage({
      workspaceId,
      userId,
      feature,
      status: 'success',
      provider: result.provider,
      model: result.model,
      promptTokens: result.usage.promptTokens,
      completionTokens: result.usage.completionTokens,
      latencyMs: Math.round(performance.now() - started),
      requestHash: hashRequest(task.input),
    });
    return result;
  } catch (error) {
    await logUsage({
      workspaceId,
      userId,
      feature,
      status: 'failed',
      provider: provider.name,
      model: provider.model,
      latencyMs: Math.round(performance.now() - started),
      requestHash: hashRequest(task.input),
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

export async function generateHeadlines(userId: string, raw: unknown): Promise<HeadlineResponse> {
  const input = headlineRequestSchema.safeParse(raw);
  if (!input.success) throw new ValidationError('Check the headline brief.', input.error.flatten());
  await requireWorkspaceMembership(userId, input.data.workspaceId, [...AI_ROLES]);
  const result = await runTask(userId, input.data.workspaceId, 'headlines', {
    feature: 'headlines',
    input: input.data,
  });
  if (result.result.feature !== 'headlines') throw new Error('Unexpected AI result.');
  return result.result.output;
}

export async function translateStrings(userId: string, raw: unknown): Promise<TranslationResponse> {
  const input = translationRequestSchema.safeParse(raw);
  if (!input.success)
    throw new ValidationError('Check the translation request.', input.error.flatten());
  await requireWorkspaceMembership(userId, input.data.workspaceId, [...AI_ROLES]);
  const result = await runTask(userId, input.data.workspaceId, 'translation', {
    feature: 'translation',
    input: input.data,
  });
  if (result.result.feature !== 'translation') throw new Error('Unexpected AI result.');
  return result.result.output;
}

export async function recommendPalette(userId: string, raw: unknown): Promise<PaletteResponse> {
  const input = paletteRequestSchema.safeParse(raw);
  if (!input.success)
    throw new ValidationError('Check the palette request.', input.error.flatten());
  await requireWorkspaceMembership(userId, input.data.workspaceId, [...AI_ROLES]);
  const result = await runTask(userId, input.data.workspaceId, 'palette', {
    feature: 'palette',
    input: input.data,
  });
  if (result.result.feature !== 'palette') throw new Error('Unexpected AI result.');
  return result.result.output;
}

export async function scanSensitiveInformation(
  userId: string,
  raw: unknown,
): Promise<SensitiveScanResponse> {
  const input = sensitiveScanRequestSchema.safeParse(raw);
  if (!input.success) throw new ValidationError('Check the scan request.', input.error.flatten());
  await requireWorkspaceMembership(userId, input.data.workspaceId, [...AI_ROLES]);
  const result = await runTask(userId, input.data.workspaceId, 'sensitive-scan', {
    feature: 'sensitive-scan',
    input: input.data,
  });
  if (result.result.feature !== 'sensitive-scan') throw new Error('Unexpected AI result.');
  return result.result.output;
}

export async function generateBackground(
  userId: string,
  raw: unknown,
): Promise<BackgroundResponse> {
  const input = backgroundRequestSchema.safeParse(raw);
  if (!input.success)
    throw new ValidationError('Check the background request.', input.error.flatten());
  await requireWorkspaceMembership(userId, input.data.workspaceId, [...AI_ROLES]);
  const result = await runTask(userId, input.data.workspaceId, 'background', {
    feature: 'background',
    input: input.data,
  });
  if (result.result.feature !== 'background') throw new Error('Unexpected AI result.');
  return result.result.output;
}

async function loadReleaseDocument(
  userId: string,
  workspaceId: string,
  releaseId: string,
): Promise<DesignDocument> {
  const database = await db();
  const rows = await database
    .select({ document: designRevisions.document })
    .from(designRevisions)
    .innerJoin(releases, eq(designRevisions.releaseId, releases.id))
    .innerJoin(projects, eq(releases.projectId, projects.id))
    .where(and(eq(releases.id, releaseId), eq(projects.workspaceId, workspaceId)))
    .orderBy(desc(designRevisions.revision))
    .limit(1);
  const document = rows[0]?.document;
  if (!document) throw new AuthorizationError('Release not found.');
  await requireWorkspaceMembership(userId, workspaceId, [...AI_ROLES]);
  return document;
}

export async function generateTemplate(userId: string, raw: unknown): Promise<TemplateResponse> {
  const input = templateRequestSchema.safeParse(raw);
  if (!input.success)
    throw new ValidationError('Check the template request.', input.error.flatten());
  await requireWorkspaceMembership(userId, input.data.workspaceId, [...AI_ROLES]);
  if (!input.data.releaseId) {
    throw new ValidationError(
      'Template generation needs a saved cloud release. Local-only projects use the browser-local generator.',
    );
  }
  const document = await loadReleaseDocument(userId, input.data.workspaceId, input.data.releaseId);
  if (document.id !== input.data.documentId) {
    throw new ValidationError(
      'The release document changed. Reload before generating an alternative.',
    );
  }
  const result = await runTask(userId, input.data.workspaceId, 'template', {
    feature: 'template',
    input: input.data,
    document,
  });
  if (result.result.feature !== 'template') throw new Error('Unexpected AI result.');
  return result.result.output;
}

export async function recordAiDecision(
  userId: string,
  input: {
    workspaceId: string;
    feature: string;
    suggestionId: string;
    decision: 'accepted' | 'rejected' | 'undone';
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  await requireWorkspaceMembership(userId, input.workspaceId, [...AI_ROLES]);
  const database = await db();
  await database.insert(aiSuggestionDecisions).values({
    id: createId('aid'),
    workspaceId: input.workspaceId,
    userId,
    feature: input.feature,
    suggestionId: input.suggestionId,
    decision: input.decision,
    metadata: input.metadata ?? {},
  });
}

export type AiUsageSummary = {
  workspaceId: string;
  periodStart: string;
  requests: number;
  failures: number;
  byFeature: Record<
    string,
    { requests: number; failures: number; promptTokens: number; completionTokens: number }
  >;
};

export async function getAiUsageSummary(
  userId: string,
  workspaceId: string,
  days = 30,
): Promise<AiUsageSummary> {
  await requireWorkspaceMembership(userId, workspaceId);
  const since = new Date(Date.now() - Math.max(1, Math.min(365, days)) * 24 * 60 * 60 * 1000);
  const database = await db();
  const rows = await database
    .select()
    .from(aiUsageEvents)
    .where(and(eq(aiUsageEvents.workspaceId, workspaceId), gte(aiUsageEvents.createdAt, since)))
    .limit(50_000);
  const byFeature: AiUsageSummary['byFeature'] = {};
  let failures = 0;
  for (const row of rows) {
    const entry = (byFeature[row.feature] ??= {
      requests: 0,
      failures: 0,
      promptTokens: 0,
      completionTokens: 0,
    });
    entry.requests += 1;
    entry.promptTokens += row.promptTokens;
    entry.completionTokens += row.completionTokens;
    if (row.status !== 'success') {
      entry.failures += 1;
      failures += 1;
    }
  }
  return {
    workspaceId,
    periodStart: since.toISOString(),
    requests: rows.length,
    failures,
    byFeature,
  };
}

export async function adminAiUsage(limit = 5000): Promise<
  {
    workspaceId: string;
    feature: string;
    provider: string;
    model: string;
    status: string;
    requests: number;
    failures: number;
    promptTokens: number;
    completionTokens: number;
  }[]
> {
  const database = await db();
  const rows = await database
    .select()
    .from(aiUsageEvents)
    .orderBy(desc(aiUsageEvents.createdAt))
    .limit(Math.max(1, Math.min(20_000, limit)));
  const grouped = new Map<
    string,
    {
      workspaceId: string;
      feature: string;
      provider: string;
      model: string;
      status: string;
      requests: number;
      failures: number;
      promptTokens: number;
      completionTokens: number;
    }
  >();
  for (const row of rows) {
    const key = `${row.workspaceId}:${row.feature}:${row.provider}:${row.model}`;
    const entry = grouped.get(key) ?? {
      workspaceId: row.workspaceId,
      feature: row.feature,
      provider: row.provider,
      model: row.model,
      status: row.status,
      requests: 0,
      failures: 0,
      promptTokens: 0,
      completionTokens: 0,
    };
    entry.requests += 1;
    entry.promptTokens += row.promptTokens;
    entry.completionTokens += row.completionTokens;
    if (row.status !== 'success') entry.failures += 1;
    grouped.set(key, entry);
  }
  return [...grouped.values()];
}

export function aiStatus() {
  return {
    ...aiProviderStatus(),
    enabled: env.AI_ENABLED,
    consentRequired: env.AI_REQUIRE_CONSENT,
    policyVersion: AI_POLICY_VERSION,
  };
}
