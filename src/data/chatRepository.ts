import { ApiClient, apiClient } from '@/core/apiClient';
import { getWsBaseUrl } from '@/core/env';
import {
  ReadCacheStorage,
  readCacheStore,
  sessionStorageStore,
} from '@/core/storage';
import type {
  ApiSuccessEnvelope,
  ChatMessage,
  ChatRoom,
  ChatRoomMessagesPayload,
} from '@/core/types';
import { readWithCache, type CachedReadResult } from './cacheHelper';

export interface ChatSocketHandle {
  close: () => void;
}

export class ChatRepository {
  private readonly client: ApiClient;
  private readonly cacheStore: ReadCacheStorage;

  constructor(client: ApiClient = apiClient, cacheStore: ReadCacheStorage = readCacheStore) {
    this.client = client;
    this.cacheStore = cacheStore;
  }

  async createOrGetRoom(itemId: string): Promise<ChatRoom> {
    const res = await this.client.request<ApiSuccessEnvelope<ChatRoom>>('/api/chat/rooms', {
      method: 'POST',
      body: { itemId },
    });
    return res.data;
  }

  async listRooms(): Promise<CachedReadResult<ChatRoom[]>> {
    return readWithCache(
      'chat:rooms',
      async () => {
        const res = await this.client.request<ApiSuccessEnvelope<ChatRoom[]>>('/api/chat/rooms');
        return res.data ?? [];
      },
      this.cacheStore,
    );
  }

  async listMessages(roomId: string): Promise<CachedReadResult<ChatRoomMessagesPayload>> {
    return readWithCache(
      `chat:messages:${roomId}`,
      async () => {
        const res = await this.client.request<ApiSuccessEnvelope<ChatRoomMessagesPayload>>(
          `/api/chat/rooms/${roomId}/messages`,
        );
        return res.data;
      },
      this.cacheStore,
    );
  }

  async sendMessage(roomId: string, message: string): Promise<ChatMessage> {
    const res = await this.client.request<ApiSuccessEnvelope<ChatMessage>>(
      `/api/chat/rooms/${roomId}/messages`,
      {
        method: 'POST',
        body: { message },
      },
    );
    return res.data;
  }

  connectRoomSocket(
    roomId: string,
    handlers: {
      onNewMessage: (message: ChatMessage) => void;
      onStatusChange?: (connected: boolean) => void;
    },
  ): ChatSocketHandle | null {
    const wsBase = getWsBaseUrl();
    const token = sessionStorageStore.getToken();
    if (!wsBase || !token || typeof WebSocket === 'undefined') {
      return null;
    }

    let closedByCaller = false;
    const socket = new WebSocket(`${wsBase}/ws/chat?token=${encodeURIComponent(token)}`);
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null;

    socket.onopen = () => {
      socket.send(JSON.stringify({ type: 'join', roomId }));
      handlers.onStatusChange?.(true);
      heartbeatTimer = setInterval(() => {
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: 'ping' }));
        }
      }, 25000);
    };

    socket.onmessage = (event) => {
      try {
        const parsed = JSON.parse(String(event.data)) as {
          type?: string;
          data?: ChatMessage;
        };
        if (parsed.type === 'new_message' && parsed.data && parsed.data.roomId === roomId) {
          handlers.onNewMessage(parsed.data);
        }
      } catch {
        return;
      }
    };

    socket.onclose = () => {
      if (heartbeatTimer) clearInterval(heartbeatTimer);
      if (!closedByCaller) {
        handlers.onStatusChange?.(false);
      }
    };

    socket.onerror = () => {
      handlers.onStatusChange?.(false);
    };

    return {
      close: () => {
        closedByCaller = true;
        if (heartbeatTimer) clearInterval(heartbeatTimer);
        if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
          socket.close();
        }
      },
    };
  }
}

export const chatRepository = new ChatRepository();
