export type FieldErrorMap = Record<string, string[]>;

export class ApiException extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors: FieldErrorMap;
  readonly details?: unknown;

  constructor(options: {
    message: string;
    status: number;
    code: string;
    fieldErrors?: FieldErrorMap;
    details?: unknown;
  }) {
    super(options.message);
    this.name = 'ApiException';
    this.status = options.status;
    this.code = options.code;
    this.fieldErrors = options.fieldErrors ?? {};
    this.details = options.details;
  }
}

export class NetworkException extends ApiException {
  constructor(message = 'Koneksi jaringan gagal atau server tidak dapat dijangkau.') {
    super({ message, status: 0, code: 'NETWORK_ERROR' });
    this.name = 'NetworkException';
  }
}

export class UnauthorizedException extends ApiException {
  constructor(message = 'Sesi otentikasi tidak valid atau telah kedaluwarsa.', details?: unknown) {
    super({ message, status: 401, code: 'UNAUTHORIZED', details });
    this.name = 'UnauthorizedException';
  }
}

export class ForbiddenException extends ApiException {
  constructor(message = 'Anda tidak memiliki hak akses untuk operasi ini.', details?: unknown) {
    super({ message, status: 403, code: 'FORBIDDEN', details });
    this.name = 'ForbiddenException';
  }
}

export class NotFoundException extends ApiException {
  constructor(message = 'Data yang diminta tidak ditemukan.', details?: unknown) {
    super({ message, status: 404, code: 'NOT_FOUND', details });
    this.name = 'NotFoundException';
  }
}

export class ConflictException extends ApiException {
  constructor(
    message = 'Terjadi konflik status atau duplikasi data.',
    fieldErrors?: FieldErrorMap,
    details?: unknown,
  ) {
    super({ message, status: 409, code: 'CONFLICT', fieldErrors, details });
    this.name = 'ConflictException';
  }
}

export class ValidationException extends ApiException {
  constructor(
    message = 'Validasi input gagal.',
    status = 422,
    fieldErrors: FieldErrorMap = {},
    details?: unknown,
  ) {
    super({ message, status, code: 'VALIDATION_ERROR', fieldErrors, details });
    this.name = 'ValidationException';
  }
}

export class RateLimitException extends ApiException {
  constructor(message = 'Terlalu banyak permintaan. Silakan coba beberapa saat lagi.', details?: unknown) {
    super({ message, status: 429, code: 'RATE_LIMITED', details });
    this.name = 'RateLimitException';
  }
}

export class ServerException extends ApiException {
  constructor(status = 500, message = 'Terjadi kesalahan pada server.', details?: unknown) {
    super({ message, status, code: 'SERVER_ERROR', details });
    this.name = 'ServerException';
  }
}

export function normalizeFieldErrors(details: unknown): FieldErrorMap {
  const result: FieldErrorMap = {};
  if (!details || typeof details !== 'object') {
    return result;
  }

  if (Array.isArray(details)) {
    for (const issue of details) {
      if (issue && typeof issue === 'object') {
        const record = issue as Record<string, unknown>;
        const pathValue = Array.isArray(record.path)
          ? String(record.path[0] ?? '_form')
          : typeof record.field === 'string'
            ? record.field
            : '_form';
        const msg = typeof record.message === 'string' ? record.message : 'Input tidak valid';
        result[pathValue] = [...(result[pathValue] ?? []), msg];
      }
    }
    return result;
  }

  for (const [key, value] of Object.entries(details as Record<string, unknown>)) {
    if (Array.isArray(value)) {
      const messages = value.map((item) => String(item)).filter(Boolean);
      if (messages.length > 0) {
        result[key] = messages;
      }
    } else if (typeof value === 'string' && value.trim()) {
      result[key] = [value];
    }
  }
  return result;
}

export function createApiExceptionFromResponse(status: number, body: unknown): ApiException {
  const record = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const rawMessage =
    (typeof record.error === 'string' && record.error) ||
    (typeof record.message === 'string' && record.message) ||
    `Permintaan gagal dengan status HTTP ${status}`;
  const details = record.details ?? record.errors;
  const fieldErrors = normalizeFieldErrors(details);

  if (status === 401) {
    return new UnauthorizedException(rawMessage, details);
  }
  if (status === 403) {
    return new ForbiddenException(rawMessage, details);
  }
  if (status === 404) {
    return new NotFoundException(rawMessage, details);
  }
  if (status === 409) {
    return new ConflictException(rawMessage, fieldErrors, details);
  }
  if (status === 422 || (status === 400 && Object.keys(fieldErrors).length > 0)) {
    return new ValidationException(rawMessage, status, fieldErrors, details);
  }
  if (status === 400) {
    return new ApiException({
      message: rawMessage,
      status: 400,
      code: 'BAD_REQUEST',
      fieldErrors,
      details,
    });
  }
  if (status === 429) {
    return new RateLimitException(rawMessage, details);
  }
  if (status >= 500) {
    return new ServerException(status, rawMessage, details);
  }
  return new ApiException({
    message: rawMessage,
    status,
    code: `HTTP_${status}`,
    fieldErrors,
    details,
  });
}

export function isAuthFailure(error: unknown): error is UnauthorizedException {
  return error instanceof UnauthorizedException || (error instanceof ApiException && error.status === 401);
}

export function isNetworkFailure(error: unknown): error is NetworkException {
  return error instanceof NetworkException || (error instanceof ApiException && error.status === 0);
}
