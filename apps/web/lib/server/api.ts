import 'server-only';
import type { ApiErrorBody } from '@appora/contracts';
import { env } from '@/lib/env';
import { ApiError, PayloadTooLargeError } from './errors';

export function json<T>(data: T, init?: ResponseInit): Response {
  return Response.json(data, init);
}

export function apiErrorResponse(error: unknown): Response {
  if (error instanceof ApiError) {
    const body: ApiErrorBody = {
      error: {
        code: error.code,
        message: error.message,
        ...(error.details === undefined ? {} : { details: error.details }),
      },
    };
    return Response.json(body, { status: error.status, headers: error.headers });
  }
  console.error('[appora] Unhandled API error', error);
  const body: ApiErrorBody = {
    error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' },
  };
  return Response.json(body, { status: 500 });
}

export async function readJson(request: Request): Promise<unknown> {
  const contentType = request.headers.get('content-type') ?? '';
  if (!contentType.toLowerCase().includes('application/json')) {
    throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send an application/json request body.');
  }
  const declaredLength = Number(request.headers.get('content-length') ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > env.APPORA_MAX_JSON_BYTES) {
    throw new PayloadTooLargeError(
      `JSON requests must be ${Math.round(env.APPORA_MAX_JSON_BYTES / 1024 / 1024)}MB or smaller.`,
    );
  }
  try {
    return await request.json();
  } catch {
    throw new ApiError(400, 'INVALID_JSON', 'The request body is not valid JSON.');
  }
}

export function parseBody<T>(
  schema: {
    safeParse: (
      value: unknown,
    ) => { success: true; data: T } | { success: false; error: { flatten(): unknown } };
  },
  value: unknown,
): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new ApiError(
      400,
      'VALIDATION_ERROR',
      'The submitted data is invalid.',
      parsed.error.flatten(),
    );
  }
  return parsed.data;
}
