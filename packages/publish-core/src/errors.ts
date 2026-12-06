export class PublishRemoteError extends Error {
  readonly status: number;
  readonly code: string;
  readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    options: { status?: number; code?: string; retryAfterSeconds?: number } = {},
  ) {
    super(message);
    this.name = 'PublishRemoteError';
    this.status = options.status ?? 502;
    this.code = options.code ?? 'REMOTE_ERROR';
    this.retryAfterSeconds = options.retryAfterSeconds;
  }
}

export class PublishRateLimitError extends PublishRemoteError {
  constructor(message: string, retryAfterSeconds: number) {
    super(message, { status: 429, code: 'RATE_LIMITED', retryAfterSeconds });
    this.name = 'PublishRateLimitError';
  }
}

export class PublishIntegrationDisabledError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PublishIntegrationDisabledError';
  }
}

export class PublishAuthenticationError extends PublishRemoteError {
  constructor(message: string) {
    super(message, { status: 401, code: 'AUTHENTICATION_FAILED' });
    this.name = 'PublishAuthenticationError';
  }
}

export function retryAfterFromResponse(response: Response): number {
  const header = response.headers.get('retry-after');
  const seconds = header ? Number(header) : Number.NaN;
  if (Number.isFinite(seconds) && seconds > 0) return Math.ceil(seconds);
  return 30;
}

export async function sleep(ms: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

export function bytesToBase64Url(bytes: Buffer | string): string {
  return Buffer.from(bytes)
    .toString('base64')
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replace(/=+$/g, '');
}
