import type { DesignDocument } from '@appora/design-document';
import type {
  BackgroundRequest,
  BackgroundResponse,
  HeadlineRequest,
  HeadlineResponse,
  PaletteRequest,
  PaletteResponse,
  SensitiveScanRequest,
  SensitiveScanResponse,
  TemplateRequest,
  TemplateResponse,
  TranslationRequest,
  TranslationResponse,
} from './schemas';

export type AiTask =
  | { feature: 'headlines'; input: HeadlineRequest; signal?: AbortSignal }
  | { feature: 'translation'; input: TranslationRequest; signal?: AbortSignal }
  | { feature: 'palette'; input: PaletteRequest; signal?: AbortSignal }
  | {
      feature: 'template';
      input: TemplateRequest;
      document: DesignDocument;
      signal?: AbortSignal;
    }
  | { feature: 'background'; input: BackgroundRequest; signal?: AbortSignal }
  | { feature: 'sensitive-scan'; input: SensitiveScanRequest; signal?: AbortSignal };

export type AiTaskResult =
  | { feature: 'headlines'; output: HeadlineResponse }
  | { feature: 'translation'; output: TranslationResponse }
  | { feature: 'palette'; output: PaletteResponse }
  | { feature: 'template'; output: TemplateResponse }
  | { feature: 'background'; output: BackgroundResponse }
  | { feature: 'sensitive-scan'; output: SensitiveScanResponse };

export type AiUsage = {
  promptTokens: number;
  completionTokens: number;
};

export type AiProviderResult = {
  result: AiTaskResult;
  provider: string;
  model: string;
  usage: AiUsage;
};

export interface AiProvider {
  readonly name: string;
  readonly model: string;
  readonly available: boolean;
  run(task: AiTask): Promise<AiProviderResult>;
}
