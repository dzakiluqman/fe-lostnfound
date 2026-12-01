import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ApiClient } from '@/core/apiClient';
import {
  ApiException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  UnauthorizedException,
  ValidationException,
} from '@/core/errors';
import {
  LocalSessionStorage,
  MemoryStorage,
  ReadCacheStorage,
  WriteQueueStorage,
} from '@/core/storage';
import type { ApiSuccessEnvelope, LostFoundItem } from '@/core/types';
import { AdminRepository } from '@/data/adminRepository';
import { AuthRepository } from '@/data/authRepository';
import { ChatRepository } from '@/data/chatRepository';
import { ClaimsRepository } from '@/data/claimsRepository';
import { ItemsRepository } from '@/data/itemsRepository';
import { SecurityRepository } from '@/data/securityRepository';
import { SyncService } from '@/data/syncService';

const BASE_URL = process.env.VITE_API_BASE_URL ?? 'https://api-lnf.vercel.app';
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function createIsolatedContext(opts?: { offline?: boolean }) {
  const rawStorage = new MemoryStorage();
  const sessionStore = new LocalSessionStorage(rawStorage);
  const cacheStore = new ReadCacheStorage(rawStorage);
  const queueStore = new WriteQueueStorage(rawStorage);
  let unauthorizedCount = 0;

  const client = new ApiClient({
    baseUrl: BASE_URL,
    getToken: () => sessionStore.getToken(),
    onUnauthorized: () => {
      unauthorizedCount += 1;
    },
    fetchImpl: opts?.offline
      ? () => Promise.reject(new TypeError('Simulated network outage'))
      : undefined,
  });

  return {
    rawStorage,
    sessionStore,
    cacheStore,
    queueStore,
    client,
    getUnauthorizedCount: () => unauthorizedCount,
    authRepo: new AuthRepository(client, sessionStore, cacheStore),
    chatRepo: new ChatRepository(client, cacheStore),
    itemsRepo: new ItemsRepository(client, cacheStore, queueStore),
    securityRepo: new SecurityRepository(client, cacheStore, queueStore),
    claimsRepo: new ClaimsRepository(client, cacheStore, queueStore),
    adminRepo: new AdminRepository(client, cacheStore),
    syncService: new SyncService(client, queueStore),
  };
}

describe('Lost & Found Client v0.4 — Integration Suite vs Live API', () => {
  const uniqueSuffix = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
  const testEmail = `it-v04-${uniqueSuffix}@kampus.test`;
  const testPassword = 'Password123!';
  let registeredToken = '';
  const createdItemIds: string[] = [];

  beforeAll(async () => {
    const ctx = createIsolatedContext();
    const authData = await ctx.authRepo.register({
      email: testEmail,
      password: testPassword,
      fullName: `Tester v0.4 ${uniqueSuffix}`,
      userType: 'mahasiswa',
      identityNumber: `NIM${uniqueSuffix.slice(-8)}`,
      facultyOrUnit: 'Fakultas Ilmu Komputer',
      phoneNumber: '081234567890',
    });
    registeredToken = authData.token;
  });

  afterAll(async () => {
    if (!registeredToken) return;
    const ctx = createIsolatedContext();
    ctx.sessionStore.setToken(registeredToken);
    for (const id of createdItemIds) {
      try {
        await ctx.itemsRepo.cancelItem(id);
      } catch {
        continue;
      }
    }
  });

  it('01. Healthcheck and public security posts return 200 OK', async () => {
    const ctx = createIsolatedContext();
    const health = await ctx.client.request<ApiSuccessEnvelope<{ status: string; database: string }>>('/health');
    expect(health.success).toBe(true);
    expect(health.data.status).toBe('ok');
    expect(health.data.database).toBe('connected');

    const postsResult = await ctx.securityRepo.listPosts(false);
    expect(postsResult.isFromCache).toBe(false);
    expect(postsResult.data.length).toBeGreaterThanOrEqual(4);
    expect(postsResult.data[0].postName).toBeTruthy();
  });

  it('02. Empty login payload throws ValidationException with field errors', async () => {
    const ctx = createIsolatedContext();
    await expect(ctx.authRepo.login({ email: '', password: '' })).rejects.toSatisfy((err: unknown) => {
      if (!(err instanceof ValidationException)) return false;
      expect(Object.keys(err.fieldErrors).length).toBeGreaterThan(0);
      expect(err.fieldErrors.email).toBeDefined();
      expect(err.fieldErrors.password).toBeDefined();
      return true;
    });
  });

  it('03. Protected endpoint without token throws 401 and invokes global onUnauthorized', async () => {
    const ctx = createIsolatedContext();
    await expect(ctx.authRepo.getMe()).rejects.toBeInstanceOf(UnauthorizedException);
    expect(ctx.getUnauthorizedCount()).toBe(1);
  });

  it('04. Login, getMe, and restoreSession succeed with valid credentials', async () => {
    const ctx = createIsolatedContext();
    const loginRes = await ctx.authRepo.login({
      email: testEmail,
      password: testPassword,
    });
    expect(loginRes.token).toBeTruthy();
    expect(loginRes.user.email).toBe(testEmail);
    expect(ctx.sessionStore.getToken()).toBe(loginRes.token);

    const me = await ctx.authRepo.getMe();
    expect(me.email).toBe(testEmail);

    const restored = await ctx.authRepo.restoreSession();
    expect(restored?.email).toBe(testEmail);
  });

  it('05. restoreSession clears invalid token and cache on 401', async () => {
    const ctx = createIsolatedContext();
    ctx.sessionStore.setToken('invalid.jwt.token');
    ctx.cacheStore.set('security:posts:active', []);

    const restored = await ctx.authRepo.restoreSession();
    expect(restored).toBeNull();
    expect(ctx.sessionStore.getToken()).toBeNull();
    expect(ctx.cacheStore.get('security:posts:active')).toBeNull();
  });

  it('06. Public items catalog returns paginated envelope', async () => {
    const ctx = createIsolatedContext();
    const res = await ctx.itemsRepo.listItems({ page: 1, limit: 5 });
    expect(res.isFromCache).toBe(false);
    expect(Array.isArray(res.data.items)).toBe(true);
    expect(res.data.meta.limit).toBe(5);
  });

  it('07. Missing item UUID returns 404 NotFoundException and malformed UUID returns 400 ApiException', async () => {
    const ctx = createIsolatedContext();
    await expect(
      ctx.itemsRepo.getItem('00000000-0000-0000-0000-000000000000'),
    ).rejects.toBeInstanceOf(NotFoundException);

    await expect(ctx.itemsRepo.getItem('not-a-valid-uuid')).rejects.toSatisfy((err: unknown) => {
      return err instanceof ApiException && err.status === 400;
    });
  });

  it('08. Create item with invalid fields returns ValidationException with fieldErrors', async () => {
    const ctx = createIsolatedContext();
    ctx.sessionStore.setToken(registeredToken);

    await expect(
      ctx.itemsRepo.createItem({
        title: '',
        type: 'found',
        location: '',
      }),
    ).rejects.toSatisfy((err: unknown) => {
      return err instanceof ValidationException && Object.keys(err.fieldErrors).length > 0;
    });
  });

  it('09. Full item write lifecycle: create, read detail, update, and cancel', async () => {
    const ctx = createIsolatedContext();
    ctx.sessionStore.setToken(registeredToken);

    const created = await ctx.itemsRepo.createItem({
      type: 'found',
      title: `Kunci Motor Uji ${uniqueSuffix}`,
      category: 'Kunci',
      location: 'Parkir Gedung Fasilkom',
      description: 'Gantungan warna biru untuk integration test v0.4',
    });
    expect(created.queued).toBe(false);
    if (created.queued) throw new Error('Expected immediate creation');
    createdItemIds.push(created.data.id);
    expect(created.data.status).toBe('active');

    const detail = await ctx.itemsRepo.getItem(created.data.id);
    expect(detail.data.title).toContain(uniqueSuffix);

    const updated = await ctx.itemsRepo.updateItem(created.data.id, {
      title: `Kunci Motor Terupdate ${uniqueSuffix}`,
    });
    expect(updated.title).toContain('Terupdate');

    const cancelled = await ctx.itemsRepo.cancelItem(created.data.id);
    expect(cancelled.status).toBe('cancelled');
  });

  it('10. RBAC 403 Forbidden for civitas user on Satpam/Admin endpoints and never masked by cache', async () => {
    const ctx = createIsolatedContext();
    ctx.sessionStore.setToken(registeredToken);

    ctx.cacheStore.set('admin:metrics', {
      totalItems: 99,
      lostCount: 50,
      foundCount: 49,
      intakeToday: 1,
      resolvedToday: 1,
      totalClaimsValidated: 10,
      recoveryRatePercent: 20,
      byStatus: {},
      storedPerPost: [],
    });

    await expect(ctx.adminRepo.getMetrics()).rejects.toBeInstanceOf(ForbiddenException);
    await expect(ctx.claimsRepo.listClaims()).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('11. Offline read cache serves stored GET data with saved_at on NetworkException only', async () => {
    const sharedStorage = new MemoryStorage();
    const onlineCtx = createIsolatedContext();
    const onlinePosts = await onlineCtx.securityRepo.listPosts(false);
    expect(onlinePosts.data.length).toBeGreaterThanOrEqual(4);

    const cacheStore = new ReadCacheStorage(sharedStorage);
    const sessionStore = new LocalSessionStorage(sharedStorage);
    const queueStore = new WriteQueueStorage(sharedStorage);
    cacheStore.set('security:posts:active', onlinePosts.data);

    const offlineClient = new ApiClient({
      baseUrl: BASE_URL,
      getToken: () => sessionStore.getToken(),
      fetchImpl: () => Promise.reject(new TypeError('Network disconnected')),
    });
    const offlineSecurityRepo = new SecurityRepository(offlineClient, cacheStore, queueStore);

    const cachedResult = await offlineSecurityRepo.listPosts(false);
    expect(cachedResult.isFromCache).toBe(true);
    expect(cachedResult.savedAt).toBeTruthy();
    expect(Date.parse(cachedResult.savedAt!)).not.toBeNaN();
    expect(cachedResult.data.length).toBe(onlinePosts.data.length);
  });

  it('12. Offline write queue generates client_ref UUID, stops safely on 401, and syncs FIFO on recovery', async () => {
    const sharedStorage = new MemoryStorage();
    const sessionStore = new LocalSessionStorage(sharedStorage);
    const cacheStore = new ReadCacheStorage(sharedStorage);
    const queueStore = new WriteQueueStorage(sharedStorage);

    const offlineClient = new ApiClient({
      baseUrl: BASE_URL,
      getToken: () => sessionStore.getToken(),
      fetchImpl: () => Promise.reject(new TypeError('Offline')),
    });
    const offlineItemsRepo = new ItemsRepository(offlineClient, cacheStore, queueStore);

    const queuedOutcome = await offlineItemsRepo.createItem({
      type: 'lost',
      title: `Payung Lipat Offline ${uniqueSuffix}`,
      location: 'Perpustakaan Pusat',
      description: 'Diantrekan saat offline untuk uji sinkronisasi',
    });

    expect(queuedOutcome.queued).toBe(true);
    if (!queuedOutcome.queued) throw new Error('Expected queued item');
    expect(queuedOutcome.queueItem.client_ref).toMatch(UUID_REGEX);
    expect(queueStore.getAll().length).toBe(1);

    sessionStore.setToken('expired.invalid.token');
    let unauthorizedTriggered = false;
    const onlineClientWithBadAuth = new ApiClient({
      baseUrl: BASE_URL,
      getToken: () => sessionStore.getToken(),
      onUnauthorized: () => {
        unauthorizedTriggered = true;
      },
    });
    const syncBadAuth = new SyncService(onlineClientWithBadAuth, queueStore);
    const abortedRes = await syncBadAuth.syncPending();

    expect(unauthorizedTriggered).toBe(true);
    expect(abortedRes.abortedReason).toBe('unauthorized');
    expect(abortedRes.remainingCount).toBe(1);
    expect(queueStore.getAll()[0].client_ref).toBe(queuedOutcome.queueItem.client_ref);

    sessionStore.setToken(registeredToken);
    const onlineClient = new ApiClient({
      baseUrl: BASE_URL,
      getToken: () => sessionStore.getToken(),
    });
    const syncGood = new SyncService(onlineClient, queueStore);
    const syncedRes = await syncGood.syncPending();

    expect(syncedRes.abortedReason).toBe('none');
    expect(syncedRes.syncedCount).toBe(1);
    expect(syncedRes.remainingCount).toBe(0);

    const searchRes = await onlineClient.request<ApiSuccessEnvelope<LostFoundItem[]>>('/api/items', {
      query: { search: `Payung Lipat Offline ${uniqueSuffix}` },
    });
    expect(searchRes.data.length).toBeGreaterThanOrEqual(1);
    for (const found of searchRes.data) {
      createdItemIds.push(found.id);
    }
  });

  it('13. Sync preserves failed write item with lastError when server rejects (403/400)', async () => {
    const ctx = createIsolatedContext();
    ctx.sessionStore.setToken(registeredToken);

    const posts = await ctx.securityRepo.listPosts(false);
    const firstPostId = posts.data[0].id;

    const queued = ctx.queueStore.enqueue({
      operation: 'security_intake',
      label: 'Uji Penolakan RBAC di Antrean',
      endpoint: `/api/security/intake/00000000-0000-0000-0000-000000000000`,
      method: 'PATCH',
      payload: {
        securityPostId: firstPostId,
        storageLockerNumber: 'LKR-TEST',
      },
    });

    const syncRes = await ctx.syncService.syncPending();
    expect(syncRes.failedCount).toBe(1);
    expect(syncRes.remainingCount).toBe(1);

    const failedItem = ctx.queueStore.getAll().find((i) => i.client_ref === queued.client_ref);
    expect(failedItem).toBeDefined();
    expect(failedItem?.status).toBe('failed');
    expect(failedItem?.lastErrorStatus).toBe(403);
    expect(failedItem?.lastError).toBeTruthy();

    ctx.queueStore.remove(queued.client_ref);
    expect(ctx.queueStore.getAll().length).toBe(0);
  });

  it('14. Update active user profile via PATCH /api/auth/me', async () => {
    const ctx = createIsolatedContext();
    ctx.sessionStore.setToken(registeredToken);

    const updated = await ctx.authRepo.updateMe({
      facultyOrUnit: 'Teknik Informatika',
      phoneNumber: '081299887766',
    });
    expect(updated.facultyOrUnit).toBe('Teknik Informatika');
    expect(updated.phoneNumber).toBe('081299887766');
  });

  it('15. Real-time chat lifecycle: reject self-chat, open room, send/read messages, and lock on cancel', async () => {
    const ownerCtx = createIsolatedContext();
    ownerCtx.sessionStore.setToken(registeredToken);

    const createdItem = await ownerCtx.itemsRepo.createItem({
      type: 'found',
      title: `Tumbler Chat Uji ${uniqueSuffix}`,
      location: 'Kantin Kampus',
    });
    expect(createdItem.queued).toBe(false);
    if (createdItem.queued) throw new Error('Expected immediate item creation');
    createdItemIds.push(createdItem.data.id);

    await expect(ownerCtx.chatRepo.createOrGetRoom(createdItem.data.id)).rejects.toBeInstanceOf(
      ApiException,
    );

    const inquirerCtx = createIsolatedContext();
    await inquirerCtx.authRepo.register({
      email: `it-chat-${uniqueSuffix}@kampus.test`,
      password: testPassword,
      fullName: `Penanya Chat ${uniqueSuffix}`,
      userType: 'mahasiswa',
      identityNumber: `CHAT${uniqueSuffix.slice(-6)}`,
    });

    const room = await inquirerCtx.chatRepo.createOrGetRoom(createdItem.data.id);
    expect(room.id).toBeTruthy();

    const sentMsg = await inquirerCtx.chatRepo.sendMessage(room.id, 'Apakah botol ini masih ada?');
    expect(sentMsg.message).toBe('Apakah botol ini masih ada?');

    const ownerRooms = await ownerCtx.chatRepo.listRooms();
    expect(ownerRooms.data.some((r) => r.id === room.id)).toBe(true);

    const msgs = await ownerCtx.chatRepo.listMessages(room.id);
    expect(msgs.data.messages.some((m) => m.id === sentMsg.id)).toBe(true);

    await ownerCtx.itemsRepo.cancelItem(createdItem.data.id);

    await expect(
      inquirerCtx.chatRepo.sendMessage(room.id, 'Pesan setelah dibatalkan'),
    ).rejects.toBeInstanceOf(ConflictException);

    const lostItem = await ownerCtx.itemsRepo.createItem({
      type: 'lost',
      title: `Dompet Hilang Chat Uji ${uniqueSuffix}`,
      location: 'Perpustakaan',
    });
    expect(lostItem.queued).toBe(false);
    if (lostItem.queued) throw new Error('Expected immediate lost item creation');
    createdItemIds.push(lostItem.data.id);

    const lostRoom = await inquirerCtx.chatRepo.createOrGetRoom(lostItem.data.id);
    expect(lostRoom.itemId).toBe(lostItem.data.id);
    await ownerCtx.itemsRepo.cancelItem(lostItem.data.id);
  });
});
