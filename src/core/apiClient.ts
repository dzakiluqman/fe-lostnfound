import { getApiBaseUrl } from './env';
import { createApiExceptionFromResponse, NetworkException, UnauthorizedException } from './errors';
import { sessionStorageStore } from './storage';

export type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

export interface RequestOptions {
  method?: HttpMethod;
  query?: Record<string, string | number | boolean | undefined | null>;
  body?: unknown;
  headers?: Record<string, string>;
  skipAuth?: boolean;
  suppressUnauthorizedHandler?: boolean;
  idempotencyKey?: string;
  timeoutMs?: number;
}

export interface ApiClientConfig {
  baseUrl?: string;
  getToken?: () => string | null;
  onUnauthorized?: (error: UnauthorizedException) => void;
  fetchImpl?: typeof fetch;
  defaultTimeoutMs?: number;
}

export class ApiClient {
  private readonly baseUrl: string;
  private readonly getToken: () => string | null;
  private onUnauthorized?: (error: UnauthorizedException) => void;
  private readonly fetchImpl: typeof fetch;
  private readonly defaultTimeoutMs: number;

  constructor(config: ApiClientConfig = {}) {
    this.baseUrl = (config.baseUrl ?? getApiBaseUrl()).replace(/\/+$/, '');
    this.getToken = config.getToken ?? (() => sessionStorageStore.getToken());
    this.onUnauthorized = config.onUnauthorized;
    this.fetchImpl = config.fetchImpl ?? ((input, init) => globalThis.fetch(input, init));
    this.defaultTimeoutMs = config.defaultTimeoutMs ?? 15000;
  }

  setUnauthorizedHandler(handler?: (error: UnauthorizedException) => void): void {
    this.onUnauthorized = handler;
  }

  buildUrl(path: string, query?: RequestOptions['query']): string {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const url = new URL(`${this.baseUrl}${normalizedPath}`);
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== null && value !== '') {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url.toString();
  }

  private buildHeaders(options: RequestOptions): Record<string, string> {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      ...options.headers,
    };

    if (options.body !== undefined && !(options.body instanceof Blob) && !(options.body instanceof ArrayBuffer)) {
      headers['Content-Type'] = 'application/json';
    }

    if (!options.skipAuth) {
      const token = this.getToken();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    }

    if (options.idempotencyKey) {
      headers['X-Idempotency-Key'] = options.idempotencyKey;
    }

    return headers;
  }

  private async executeFetch(url: string, options: RequestOptions): Promise<Response> {
    const controller = new AbortController();
    const timeoutMs = options.timeoutMs ?? this.defaultTimeoutMs;
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const body =
        options.body === undefined
          ? undefined
          : options.body instanceof Blob || options.body instanceof ArrayBuffer || typeof options.body === 'string'
            ? options.body
            : JSON.stringify(options.body);

      return await this.fetchImpl(url, {
        method: options.method ?? 'GET',
        headers: this.buildHeaders(options),
        body,
        credentials: 'omit',
        signal: controller.signal,
      });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new NetworkException('Permintaan melebihi batas waktu koneksi.');
      }
      throw new NetworkException('Tidak dapat terhubung ke server. Periksa koneksi internet Anda.');
    } finally {
      clearTimeout(timer);
    }
  }

  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const url = this.buildUrl(path, options.query);
    const response = await this.executeFetch(url, options);

    const contentType = response.headers.get('content-type') ?? '';
    let parsedBody: unknown = null;

    if (contentType.includes('application/json')) {
      try {
        parsedBody = await response.json();
      } catch {
        parsedBody = null;
      }
    } else {
      const text = await response.text();
      if (text) {
        try {
          parsedBody = JSON.parse(text);
        } catch {
          parsedBody = { error: text };
        }
      }
    }

    if (!response.ok) {
      const exception = createApiExceptionFromResponse(response.status, parsedBody);
      if (exception instanceof UnauthorizedException && !options.suppressUnauthorizedHandler) {
        this.onUnauthorized?.(exception);
      }
      throw exception;
    }

    return parsedBody as T;
  }

  async requestBlob(path: string, options: RequestOptions = {}): Promise<Blob> {
    const url = this.buildUrl(path, options.query);
    const response = await this.executeFetch(url, {
      ...options,
      headers: {
        Accept: 'application/pdf, application/octet-stream, */*',
        ...options.headers,
      },
    });

    if (!response.ok) {
      let parsedBody: unknown = null;
      try {
        parsedBody = await response.json();
      } catch {
        parsedBody = null;
      }
      const exception = createApiExceptionFromResponse(response.status, parsedBody);
      if (exception instanceof UnauthorizedException && !options.suppressUnauthorizedHandler) {
        this.onUnauthorized?.(exception);
      }
      throw exception;
    }

    return await response.blob();
  }
}

export const apiClient = new ApiClient();
