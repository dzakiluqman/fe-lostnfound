import { ApiClient, apiClient } from '@/core/apiClient';
import { isAuthFailure, isNetworkFailure } from '@/core/errors';
import {
  LocalSessionStorage,
  ReadCacheStorage,
  readCacheStore,
  sessionStorageStore,
} from '@/core/storage';
import type {
  ApiSuccessEnvelope,
  AuthResponseData,
  LoginInput,
  RegisterInput,
  UserProfile,
} from '@/core/types';

export interface UpdateProfileInput {
  fullName?: string;
  facultyOrUnit?: string;
  phoneNumber?: string;
  avatarUrl?: string;
}

export class AuthRepository {
  private readonly client: ApiClient;
  private readonly sessionStore: LocalSessionStorage;
  private readonly cacheStore: ReadCacheStorage;

  constructor(
    client: ApiClient = apiClient,
    sessionStore: LocalSessionStorage = sessionStorageStore,
    cacheStore: ReadCacheStorage = readCacheStore,
  ) {
    this.client = client;
    this.sessionStore = sessionStore;
    this.cacheStore = cacheStore;
  }

  async login(input: LoginInput): Promise<AuthResponseData> {
    const response = await this.client.request<ApiSuccessEnvelope<AuthResponseData>>('/api/auth/login', {
      method: 'POST',
      body: input,
      skipAuth: true,
      suppressUnauthorizedHandler: true,
    });
    this.sessionStore.setToken(response.data.token);
    this.sessionStore.setUser(response.data.user);
    return response.data;
  }

  async register(input: RegisterInput): Promise<AuthResponseData> {
    const response = await this.client.request<ApiSuccessEnvelope<AuthResponseData>>('/api/auth/register', {
      method: 'POST',
      body: input,
      skipAuth: true,
      suppressUnauthorizedHandler: true,
    });
    this.sessionStore.setToken(response.data.token);
    this.sessionStore.setUser(response.data.user);
    return response.data;
  }

  async getMe(): Promise<UserProfile> {
    const response = await this.client.request<ApiSuccessEnvelope<UserProfile>>('/api/auth/me');
    this.sessionStore.setUser(response.data);
    return response.data;
  }

  async updateMe(input: UpdateProfileInput): Promise<UserProfile> {
    const response = await this.client.request<ApiSuccessEnvelope<UserProfile>>('/api/auth/me', {
      method: 'PATCH',
      body: input,
    });
    this.sessionStore.setUser(response.data);
    return response.data;
  }

  async restoreSession(): Promise<UserProfile | null> {
    const token = this.sessionStore.getToken();
    if (!token) {
      return null;
    }

    try {
      const response = await this.client.request<ApiSuccessEnvelope<UserProfile>>('/api/auth/me', {
        suppressUnauthorizedHandler: true,
      });
      this.sessionStore.setUser(response.data);
      return response.data;
    } catch (error) {
      if (isAuthFailure(error)) {
        this.logout();
        return null;
      }
      if (isNetworkFailure(error)) {
        return this.sessionStore.getUser();
      }
      return this.sessionStore.getUser();
    }
  }

  logout(): void {
    this.sessionStore.clearSession();
    this.cacheStore.clearAll();
  }
}

export const authRepository = new AuthRepository();
