import { suggestHeadlines } from './headlines';
import {
  contrastRatio,
  derivePalette,
  reviewDesign,
  templateCategoriesFor,
  type PaletteReviewInput,
} from './palette';
import type { AiProvider, AiProviderResult, AiTask } from './provider';
import { detectSensitiveInformation } from './sensitive';
import { generateDecorativeBackground, proposeTemplateAlternative } from './template';
import { translateStrings } from './translation';

const PROVIDER = 'appora-local';
const MODEL = 'deterministic-v1';

function tokenCount(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

export class LocalAiProvider implements AiProvider {
  readonly name = PROVIDER;
  readonly model = MODEL;
  readonly available = true;

  async run(task: AiTask): Promise<AiProviderResult> {
    switch (task.feature) {
      case 'headlines': {
        const candidates = suggestHeadlines(task.input);
        return {
          provider: this.name,
          model: this.model,
          usage: {
            promptTokens: tokenCount(JSON.stringify(task.input)),
            completionTokens: tokenCount(JSON.stringify(candidates)),
          },
          result: {
            feature: 'headlines',
            output: { candidates, provider: this.name, model: this.model },
          },
        };
      }
      case 'translation': {
        const translations = translateStrings(task.input);
        return {
          provider: this.name,
          model: this.model,
          usage: {
            promptTokens: tokenCount(task.input.strings.map((entry) => entry.text).join('\n')),
            completionTokens: tokenCount(translations.map((entry) => entry.text).join('\n')),
          },
          result: {
            feature: 'translation',
            output: { translations, provider: this.name, model: this.model },
          },
        };
      }
      case 'palette': {
        const palette = derivePalette(task.input.colors);
        const suggestions = reviewDesign({
          palette,
          category: task.input.category,
        } satisfies PaletteReviewInput);
        return {
          provider: this.name,
          model: this.model,
          usage: { promptTokens: tokenCount(JSON.stringify(task.input)), completionTokens: 40 },
          result: {
            feature: 'palette',
            output: {
              palette,
              contrast: [
                {
                  foreground: palette.text,
                  background: palette.background,
                  ratio: Number(contrastRatio(palette.text, palette.background).toFixed(2)),
                  passesAA: contrastRatio(palette.text, palette.background) >= 4.5,
                },
                {
                  foreground: palette.accent,
                  background: palette.background,
                  ratio: Number(contrastRatio(palette.accent, palette.background).toFixed(2)),
                  passesAA: contrastRatio(palette.accent, palette.background) >= 4.5,
                },
              ],
              templateCategories: templateCategoriesFor(palette),
              suggestions,
              provider: this.name,
              model: this.model,
            },
          },
        };
      }
      case 'template': {
        const proposal = proposeTemplateAlternative(task.document, task.input);
        return {
          provider: this.name,
          model: this.model,
          usage: { promptTokens: 180, completionTokens: 80 },
          result: {
            feature: 'template',
            output: {
              name: proposal.document.artboards.at(-1)?.name ?? 'Generated alternative',
              document: proposal.document,
              changes: proposal.changes,
              provider: this.name,
              model: this.model,
            },
          },
        };
      }
      case 'background': {
        const paint = generateDecorativeBackground(task.input);
        return {
          provider: this.name,
          model: this.model,
          usage: { promptTokens: 60, completionTokens: 20 },
          result: {
            feature: 'background',
            output: {
              paint,
              provenance: {
                source: 'ai',
                provider: this.name,
                model: this.model,
                generatedAt: new Date().toISOString(),
                license: 'original-generated',
              },
              provider: this.name,
              model: this.model,
            },
          },
        };
      }
      case 'sensitive-scan': {
        const findings = detectSensitiveInformation(task.input.text);
        return {
          provider: this.name,
          model: this.model,
          usage: { promptTokens: tokenCount(task.input.text), completionTokens: 10 },
          result: {
            feature: 'sensitive-scan',
            output: {
              findings,
              advisory: true,
              message:
                'Detection is advisory and text-based. It cannot inspect text rendered inside pixels; always review a redacted export at 100% zoom.',
              provider: this.name,
              model: this.model,
            },
          },
        };
      }
      default:
        throw new Error('Unsupported AI task.');
    }
  }
}

export const localAiProvider = new LocalAiProvider();
