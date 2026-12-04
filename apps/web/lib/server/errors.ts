import 'server-only';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export class AuthenticationError extends ApiError {
  constructor(message = 'Sign in to continue.') {
    super(401, 'UNAUTHENTICATED', message);
  }
}

export class AuthorizationError extends ApiError {
  constructor(message = 'You do not have access to this resource.') {
    super(404, 'NOT_FOUND', message);
  }
}

export class ValidationError extends ApiError {
  constructor(message = 'The submitted data is invalid.', details?: unknown) {
    super(400, 'VALIDATION_ERROR', message, details);
  }
}

export class ConflictError extends ApiError {
  constructor(message = 'The resource changed since you loaded it.', details?: unknown) {
    super(409, 'CONFLICT', message, details);
  }
}

export class PayloadTooLargeError extends ApiError {
  constructor(message = 'The uploaded file is too large.') {
    super(413, 'PAYLOAD_TOO_LARGE', message);
  }
}
