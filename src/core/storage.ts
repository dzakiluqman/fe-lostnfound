import type { CachedReadEntry, OfflineWriteItem, UserProfile } from './types';

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  keys(): string[];
}

export class MemoryStorage implements KeyValueStorage {
  private store = new Map<string, string>();

  getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.store.set(key, value);
  }

  removeItem(key: string): void {
    this.store.delete(key);
  }

  keys(): string[] {
    return Array.from(this.store.keys());
  }
}

export function createBrowserStorage(): KeyValueStorage {
  if (typeof window !== 'undefined' && typeof window.localStorage !== 'undefined') {
    return {
      getItem: (key) => window.localStorage.getItem(key),
      setItem: (key, value) => window.localStorage.setItem(key, value),
      removeItem: (key) => window.localStorage.removeItem(key),
      keys: () => {
        const result: string[] = [];
        for (let i = 0; i < window.localStorage.length; i += 1) {
          const k = window.localStorage.key(i);
          if (k !== null) result.push(k);
        }
        return result;
      },
    };
  }
  return new MemoryStorage();
}

const TOKEN_KEY = 'lnf_v04_auth_token';
const USER_KEY = 'lnf_v04_auth_user';
const CACHE_PREFIX = 'lnf_v04_cache:';
const QUEUE_KEY = 'lnf_v04_write_queue';

export function generateClientRef(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export class LocalSessionStorage {
  private readonly storage: KeyValueStorage;

  constructor(storage: KeyValueStorage = createBrowserStorage()) {
    this.storage = storage;
  }

  getToken(): string | null {
    const token = this.storage.getItem(TOKEN_KEY);
    return token && token.trim().length > 0 ? token : null;
  }

  setToken(token: string): void {
    this.storage.setItem(TOKEN_KEY, token);
  }

  getUser(): UserProfile | null {
    const raw = this.storage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as UserProfile;
    } catch {
      return null;
    }
  }

  setUser(user: UserProfile): void {
    this.storage.setItem(USER_KEY, JSON.stringify(user));
  }

  clearSession(): void {
    this.storage.removeItem(TOKEN_KEY);
    this.storage.removeItem(USER_KEY);
  }
}

export class ReadCacheStorage {
  private readonly storage: KeyValueStorage;

  constructor(storage: KeyValueStorage = createBrowserStorage()) {
    this.storage = storage;
  }

  get<T>(cacheKey: string): CachedReadEntry<T> | null {
    const raw = this.storage.getItem(`${CACHE_PREFIX}${cacheKey}`);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as CachedReadEntry<T>;
      if (!parsed || typeof parsed.saved_at !== 'string') {
        return null;
      }
      return parsed;
    } catch {
      return null;
    }
  }

  set<T>(cacheKey: string, data: T): CachedReadEntry<T> {
    const entry: CachedReadEntry<T> = {
      data,
      saved_at: new Date().toISOString(),
    };
    this.storage.setItem(`${CACHE_PREFIX}${cacheKey}`, JSON.stringify(entry));
    return entry;
  }

  clearAll(): void {
    for (const key of this.storage.keys()) {
      if (key.startsWith(CACHE_PREFIX)) {
        this.storage.removeItem(key);
      }
    }
  }
}

export class WriteQueueStorage {
  private readonly storage: KeyValueStorage;

  constructor(storage: KeyValueStorage = createBrowserStorage()) {
    this.storage = storage;
  }

  getAll(): OfflineWriteItem[] {
    const raw = this.storage.getItem(QUEUE_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as OfflineWriteItem[]) : [];
    } catch {
      return [];
    }
  }

  private saveAll(items: OfflineWriteItem[]): void {
    this.storage.setItem(QUEUE_KEY, JSON.stringify(items));
  }

  enqueue(
    input: Omit<OfflineWriteItem, 'client_ref' | 'createdAt' | 'attempts' | 'status' | 'lastError'>,
    existingClientRef?: string,
  ): OfflineWriteItem {
    const items = this.getAll();
    const clientRef = existingClientRef ?? generateClientRef();
    const existing = items.find((item) => item.client_ref === clientRef);
    if (existing) {
      return existing;
    }

    const entry: OfflineWriteItem = {
      ...input,
      client_ref: clientRef,
      createdAt: new Date().toISOString(),
      attempts: 0,
      status: 'pending',
      lastError: null,
      lastErrorStatus: null,
    };
    items.push(entry);
    this.saveAll(items);
    return entry;
  }

  update(clientRef: string, patch: Partial<OfflineWriteItem>): OfflineWriteItem[] {
    const items = this.getAll().map((item) =>
      item.client_ref === clientRef ? { ...item, ...patch } : item,
    );
    this.saveAll(items);
    return items;
  }

  remove(clientRef: string): OfflineWriteItem[] {
    const items = this.getAll().filter((item) => item.client_ref !== clientRef);
    this.saveAll(items);
    return items;
  }

  clear(): void {
    this.storage.removeItem(QUEUE_KEY);
  }
}

export const defaultStorage = createBrowserStorage();
export const sessionStorageStore = new LocalSessionStorage(defaultStorage);
export const readCacheStore = new ReadCacheStorage(defaultStorage);
export const writeQueueStore = new WriteQueueStorage(defaultStorage);
