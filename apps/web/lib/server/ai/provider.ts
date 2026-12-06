import 'server-only';
import {
  backgroundResponseSchema,
  headlineResponseSchema,
  localAiProvider,
  paletteResponseSchema,
  sensitiveScanResponseSchema,
  templateResponseSchema,
  translationResponseSchema,
  type AiProvider,
  type AiProviderResult,
  type AiTask,
} from '@appora/ai-core';
import { env } from '@/lib/env';

function systemPrompt(feature: AiTask['feature']): string {
  const common =
    'You are Appora, a screenshot copy and layout assistant. Return only valid JSON matching the requested shape. Never invent in-app features, metrics, testimonials or ratings. Keep every result editable and concise.';
  switch (feature) {
    case 'headlines':
      return `${common} Return {"candidates":[{"id","text","rationale","confidence"}]} with 1-8 headlines of at most 140 characters.`;
    case 'translation':
      return `${common} Return {"translations":[{"key","text","status","confidence","preserved"}]}. Preserve keys, placeholders and reviewed rows. Use glossary terms exactly.`;
    case 'palette':
      return `${common} Return {"palette":{"background","surface","accent","accent2","text"},"contrast":[...],"templateCategories":[...],"suggestions":[...]}.`;
    case 'template':
      return `${common} Return {"name","document","changes":[...]}. The document must be a complete valid Appora design document and must reuse every existing capture asset id.`;
    case 'background':
      return `${common} Return {"paint","provenance"}. Paint must be an Appora mesh-gradient or pattern object.`;
    case 'sensitive-scan':
      return `${common} Return {"findings":[...],"advisory":true,"message"}. Detection is advisory only; never claim a capture is safe.`;
  }
}

class RemoteAiProvider implements AiProvider {
  readonly name = 'openai-compatible';
  readonly model: string;
  readonly available: boolean;

  constructor(
    private readonly options: {
      baseUrl: string;
      apiKey: string;
      model: string;
      timeoutMs: number;
      maxRetries: number;
    },
  ) {
    this.model = options.model;
    this.available = Boolean(options.apiKey);
  }

  async run(task: AiTask): Promise<AiProviderResult> {
    let lastError: unknown;
    for (let attempt = 0; attempt <= this.options.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.options.timeoutMs);
      try {
        const response = await fetch(
          `${this.options.baseUrl.replace(/\/$/, '')}/chat/completions`,
          {
            method: 'POST',
            headers: {
              'content-type': 'application/json',
              authorization: `Bearer ${this.options.apiKey}`,
            },
            body: JSON.stringify({
              model: this.model,
              temperature: 0.4,
              response_format: { type: 'json_object' },
              messages: [
                { role: 'system', content: systemPrompt(task.feature) },
                { role: 'user', content: JSON.stringify(task) },
              ],
            }),
            signal: controller.signal,
          },
        );
        if (!response.ok) {
          const retryable = response.status === 429 || response.status >= 500;
          if (retryable && attempt < this.options.maxRetries) {
            await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt));
            continue;
          }
          throw new Error(`AI provider returned HTTP ${response.status}.`);
        }
        const body = (await response.json()) as {
          choices?: { message?: { content?: string } }[];
          usage?: { prompt_tokens?: number; completion_tokens?: number };
        };
        const content = body.choices?.[0]?.message?.content;
        if (!content) throw new Error('AI provider returned an empty response.');
        const raw = JSON.parse(content) as Record<string, unknown>;
        const provider = this.name;
        const model = this.model;
        const usage = {
          promptTokens: body.usage?.prompt_tokens ?? 0,
          completionTokens: body.usage?.completion_tokens ?? 0,
        };
        switch (task.feature) {
          case 'headlines': {
            const output = headlineResponseSchema.parse({ ...raw, provider, model });
            return { result: { feature: 'headlines', output }, provider, model, usage };
          }
          case 'translation': {
            const output = translationResponseSchema.parse({ ...raw, provider, model });
            return { result: { feature: 'translation', output }, provider, model, usage };
          }
          case 'palette': {
            const output = paletteResponseSchema.parse({ ...raw, provider, model });
            return { result: { feature: 'palette', output }, provider, model, usage };
          }
          case 'template': {
            const output = templateResponseSchema.parse({ ...raw, provider, model });
            return { result: { feature: 'template', output }, provider, model, usage };
          }
          case 'background': {
            const output = backgroundResponseSchema.parse({ ...raw, provider, model });
            return { result: { feature: 'background', output }, provider, model, usage };
          }
          case 'sensitive-scan': {
            const output = sensitiveScanResponseSchema.parse({ ...raw, provider, model });
            return { result: { feature: 'sensitive-scan', output }, provider, model, usage };
          }
        }
      } catch (error) {
        lastError = error;
        if (attempt >= this.options.maxRetries) break;
        await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt));
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError instanceof Error ? lastError : new Error('AI request failed.');
  }
}

export function aiProvider(): AiProvider {
  if (!env.AI_ENABLED) return localAiProvider;
  if (env.AI_PROVIDER === 'openai-compatible' && env.AI_BASE_URL && env.AI_API_KEY) {
    return new RemoteAiProvider({
      baseUrl: env.AI_BASE_URL,
      apiKey: env.AI_API_KEY,
      model: env.AI_MODEL,
      timeoutMs: env.AI_TIMEOUT_MS,
      maxRetries: env.AI_MAX_RETRIES,
    });
  }
  return localAiProvider;
}

export function aiProviderStatus(): { provider: string; model: string; remote: boolean } {
  const provider = aiProvider();
  return {
    provider: provider.name,
    model: provider.model,
    remote: provider.name !== 'appora-local',
  };
}
