import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Lock,
  MessageSquare,
  RefreshCw,
  Send,
} from 'lucide-react';
import { ApiException } from '@/core/errors';
import type { ChatMessage, ChatRoom } from '@/core/types';
import { chatRepository } from '@/data/chatRepository';
import { useAuth } from '@/state/AuthContext';
import { useToast } from '@/state/ToastContext';
import { useAsyncResource } from '@/state/useAsyncResource';
import {
  GlassButton,
  GlassCard,
  OfflineCacheBanner,
  ResourceStateFrame,
  StatusBadge,
  TypeBadge,
} from '../components/GlassPrimitives';
import { formatDateTime } from '../utils/format';

export function ChatPage({
  initialRoomId,
  initialItemId,
  onSelectRoomId,
  onClearInitialItemId,
}: {
  initialRoomId?: string | null;
  initialItemId?: string | null;
  onSelectRoomId?: (roomId: string | null) => void;
  onClearInitialItemId?: () => void;
}) {
  const { user } = useAuth();
  const { pushToast } = useToast();

  const [selectedRoomId, setSelectedRoomId] = useState<string | null>(initialRoomId ?? null);
  const [messageText, setMessageText] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [liveMessages, setLiveMessages] = useState<ChatMessage[] | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const shouldAutoScrollRef = useRef(true);

  useEffect(() => {
    if (initialRoomId) {
      setSelectedRoomId(initialRoomId);
    }
  }, [initialRoomId]);

  const roomsResource = useAsyncResource(
    () => chatRepository.listRooms(),
    (rooms) => rooms.length === 0,
    [],
  );

  const rooms = roomsResource.data ?? [];

  useEffect(() => {
    if (initialItemId && roomsResource.status !== 'loading') {
      const matched = rooms.find((room) => room.itemId === initialItemId);
      if (matched) {
        setSelectedRoomId(matched.id);
        onSelectRoomId?.(matched.id);
      } else {
        pushToast({
          variant: 'info',
          title: 'Belum ada obrolan masuk untuk barang ini',
          description: 'Obrolan akan muncul setelah pengguna lain menghubungi laporan Anda.',
        });
      }
      onClearInitialItemId?.();
      return;
    }

    if (!selectedRoomId && rooms.length > 0) {
      setSelectedRoomId(rooms[0].id);
    }
  }, [
    initialItemId,
    roomsResource.status,
    rooms,
    selectedRoomId,
    onSelectRoomId,
    onClearInitialItemId,
    pushToast,
  ]);

  const activeRoom: ChatRoom | null = useMemo(
    () => rooms.find((room) => room.id === selectedRoomId) ?? null,
    [rooms, selectedRoomId],
  );

  const messagesResource = useAsyncResource(
    () => {
      if (!selectedRoomId) {
        return Promise.resolve({
          data: { roomId: '', itemId: '', isLocked: false, messages: [] },
          isFromCache: false,
          savedAt: null,
        });
      }
      return chatRepository.listMessages(selectedRoomId);
    },
    (payload) => payload.messages.length === 0,
    [selectedRoomId],
  );

  useEffect(() => {
    setLiveMessages(null);
    setSendError(null);
    shouldAutoScrollRef.current = true;
  }, [selectedRoomId]);

  useEffect(() => {
    if (messagesResource.data) {
      setLiveMessages(messagesResource.data.messages);
    }
  }, [messagesResource.data]);

  const displayedMessages = liveMessages ?? messagesResource.data?.messages ?? [];
  const isLocked = Boolean(
    messagesResource.data?.isLocked ||
      activeRoom?.isLocked ||
      activeRoom?.itemStatus === 'resolved' ||
      activeRoom?.itemStatus === 'cancelled',
  );

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container || !shouldAutoScrollRef.current) return;
    container.scrollTop = container.scrollHeight;
  }, [displayedMessages.length, selectedRoomId]);

  useEffect(() => {
    if (!selectedRoomId) return;

    const handle = chatRepository.connectRoomSocket(selectedRoomId, {
      onNewMessage: (incoming) => {
        setLiveMessages((prev) => {
          const base = prev ?? [];
          if (base.some((msg) => msg.id === incoming.id)) {
            return base;
          }
          return [...base, incoming];
        });
        void roomsResource.reload({ silent: true });
      },
      onStatusChange: (connected) => setWsConnected(connected),
    });

    const messageInterval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (!wsConnected) {
        void messagesResource.reload({ silent: true });
      }
    }, 4000);

    const roomsInterval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      void roomsResource.reload({ silent: true });
    }, 12000);

    return () => {
      handle?.close();
      setWsConnected(false);
      clearInterval(messageInterval);
      clearInterval(roomsInterval);
    };
  }, [selectedRoomId, wsConnected, messagesResource.reload, roomsResource.reload]);

  const handleSelectRoom = useCallback(
    (roomId: string | null) => {
      setSelectedRoomId(roomId);
      onSelectRoomId?.(roomId);
    },
    [onSelectRoomId],
  );

  const handleSendMessage = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedRoomId || sending || isLocked) return;

    const trimmed = messageText.trim();
    if (!trimmed) return;

    setSendError(null);
    setSending(true);
    try {
      const sent = await chatRepository.sendMessage(selectedRoomId, trimmed);
      setMessageText('');
      shouldAutoScrollRef.current = true;
      setLiveMessages((prev) => {
        const base = prev ?? [];
        if (base.some((msg) => msg.id === sent.id)) return base;
        return [...base, sent];
      });
      void roomsResource.reload({ silent: true });
    } catch (error) {
      const msg = error instanceof ApiException ? error.message : 'Gagal mengirim pesan.';
      setSendError(msg);
      pushToast({ variant: 'error', title: 'Pesan gagal dikirim', description: msg });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-200 pb-4">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-neutral-950">
            Obrolan & Koordinasi
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-neutral-600">
            Komunikasi langsung terkait laporan barang temuan dan kehilangan dengan pelapor maupun petugas.
          </p>
        </div>
        <GlassButton
          size="sm"
          variant="secondary"
          loading={roomsResource.isRefreshing || messagesResource.isRefreshing}
          onClick={() => {
            void roomsResource.reload();
            if (selectedRoomId) {
              void messagesResource.reload();
            }
          }}
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Muat Ulang
        </GlassButton>
      </div>

      <ResourceStateFrame
        status={roomsResource.status}
        error={roomsResource.error}
        errorStatus={roomsResource.errorStatus}
        isFromCache={roomsResource.isFromCache}
        savedAt={roomsResource.savedAt}
        isRefreshing={roomsResource.isRefreshing}
        onRefresh={() => void roomsResource.reload()}
        emptyTitle="Belum Ada Percakapan"
        emptyDescription="Buka detail salah satu laporan barang di Beranda lalu tekan tombol Hubungi untuk memulai obrolan."
      >
        <GlassCard className="overflow-clip flex flex-col md:flex-row h-[min(620px,calc(100dvh-240px))] min-h-[380px]">
          <div
            className={`md:w-80 shrink-0 h-full min-h-0 border-b md:border-b-0 md:border-r border-neutral-200 flex flex-col ${
              selectedRoomId ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="px-4 py-3 border-b border-neutral-200 bg-neutral-50 text-xs font-semibold text-neutral-700 shrink-0">
              Daftar Percakapan ({rooms.length})
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-neutral-100">
              {rooms.map((room) => {
                const active = room.id === selectedRoomId;
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => handleSelectRoom(room.id)}
                    className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer space-y-1.5 ${
                      active ? 'bg-neutral-950 text-white' : 'bg-white hover:bg-neutral-50 text-neutral-950'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold truncate">
                        {room.counterpart?.fullName ?? 'Pengguna Kampus'}
                      </span>
                      <span
                        className={`text-[10px] tabular-nums shrink-0 ${
                          active ? 'text-neutral-300' : 'text-neutral-500'
                        }`}
                      >
                        {formatDateTime(room.lastMessage?.createdAt ?? room.updatedAt)}
                      </span>
                    </div>
                    <p
                      className={`text-xs font-medium truncate ${
                        active ? 'text-neutral-200' : 'text-neutral-800'
                      }`}
                    >
                      {room.itemTitle ?? 'Laporan Barang'}
                    </p>
                    <div className="flex items-center justify-between gap-2">
                      <p
                        className={`text-[11px] truncate ${
                          active ? 'text-neutral-400' : 'text-neutral-500'
                        }`}
                      >
                        {room.lastMessage?.message ?? 'Belum ada pesan'}
                      </p>
                      {room.isLocked ? (
                        <Lock
                          className={`h-3 w-3 shrink-0 ${
                            active ? 'text-neutral-300' : 'text-neutral-500'
                          }`}
                        />
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className={`flex-1 min-w-0 h-full min-h-0 flex flex-col bg-white ${
              selectedRoomId ? 'flex' : 'hidden md:flex'
            }`}
          >
            {!selectedRoomId ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-neutral-500 gap-2">
                <MessageSquare className="h-6 w-6 text-neutral-400" />
                <p className="text-sm font-medium text-neutral-950">Pilih Ruang Obrolan</p>
                <p className="text-xs max-w-xs">
                  Pilih salah satu percakapan di sebelah kiri untuk melihat riwayat pesan.
                </p>
              </div>
            ) : (
              <>
                <div className="px-4 sm:px-5 py-3.5 border-b border-neutral-200 bg-neutral-50 flex items-center justify-between gap-3 shrink-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => handleSelectRoom(null)}
                      className="md:hidden rounded-md border border-neutral-200 bg-white p-1.5 text-neutral-800 cursor-pointer"
                      aria-label="Kembali ke daftar percakapan"
                    >
                      <ArrowLeft className="h-4 w-4" />
                    </button>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-neutral-950 truncate">
                        {activeRoom?.itemTitle ?? 'Percakapan Barang'}
                      </p>
                      <p className="text-xs text-neutral-600 truncate">
                        {activeRoom?.counterpart?.fullName ?? 'Partisipan'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {activeRoom?.itemType ? <TypeBadge type={activeRoom.itemType} /> : null}
                    {activeRoom?.itemStatus ? <StatusBadge status={activeRoom.itemStatus} /> : null}
                  </div>
                </div>

                <div
                  ref={messagesContainerRef}
                  onScroll={(e) => {
                    const el = e.currentTarget;
                    shouldAutoScrollRef.current =
                      el.scrollHeight - el.scrollTop - el.clientHeight < 80;
                  }}
                  className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-3 bg-white"
                >
                  {messagesResource.isFromCache ? (
                    <OfflineCacheBanner
                      savedAt={messagesResource.savedAt}
                      onRefresh={() => void messagesResource.reload()}
                      isRefreshing={messagesResource.isRefreshing}
                    />
                  ) : null}

                  {messagesResource.status === 'loading' && displayedMessages.length === 0 ? (
                    <p className="text-xs text-neutral-500 text-center py-8">
                      Memuat riwayat pesan...
                    </p>
                  ) : null}

                  {messagesResource.status === 'failure' && displayedMessages.length === 0 ? (
                    <div className="rounded-md border border-neutral-950 border-l-4 op-striped-alert bg-neutral-50 p-4 text-xs text-neutral-950 flex items-center justify-between gap-3">
                      <span>{messagesResource.error ?? 'Gagal memuat pesan.'}</span>
                      <GlassButton
                        size="sm"
                        variant="secondary"
                        onClick={() => void messagesResource.reload()}
                      >
                        Coba Lagi
                      </GlassButton>
                    </div>
                  ) : null}

                  {displayedMessages.length === 0 && messagesResource.status !== 'loading' ? (
                    <p className="text-xs text-neutral-500 text-center py-10">
                      Belum ada pesan. Mulai percakapan untuk berkoordinasi mengenai barang ini.
                    </p>
                  ) : null}

                  {displayedMessages.map((msg) => {
                    if (msg.isSystemMessage) {
                      return (
                        <div key={msg.id} className="flex justify-center py-1">
                          <div className="rounded-md border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-[11px] text-neutral-700 text-center max-w-md">
                            {msg.message}
                          </div>
                        </div>
                      );
                    }

                    const isMe = msg.senderId === user?.id;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                      >
                        <div
                          className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm space-y-1 ${
                            isMe
                              ? 'bg-neutral-950 text-white rounded-br-sm'
                              : 'bg-neutral-100 text-neutral-950 border border-neutral-200 rounded-bl-sm'
                          }`}
                        >
                          {!isMe && msg.senderName ? (
                            <p className="text-[11px] font-semibold text-neutral-700">
                              {msg.senderName}
                            </p>
                          ) : null}
                          <p className="whitespace-pre-wrap leading-relaxed">{msg.message}</p>
                        </div>
                        <span className="mt-1 px-1 text-[10px] text-neutral-500 tabular-nums">
                          {formatDateTime(msg.createdAt)}
                        </span>
                      </div>
                    );
                  })}
                </div>

                <div className="border-t border-neutral-200 bg-neutral-50 p-3.5 shrink-0 space-y-2">
                  {sendError ? (
                    <p className="text-xs font-medium text-neutral-950 border-l-2 border-neutral-950 pl-2">
                      {sendError}
                    </p>
                  ) : null}

                  {isLocked ? (
                    <div className="flex items-center justify-center gap-2 py-2 text-xs font-medium text-neutral-600">
                      <Lock className="h-3.5 w-3.5" />
                      <span>
                        Percakapan ditutup karena laporan barang sudah selesai atau dibatalkan.
                      </span>
                    </div>
                  ) : (
                    <form onSubmit={handleSendMessage} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={messageText}
                        onChange={(e) => setMessageText(e.target.value)}
                        placeholder="Tulis pesan..."
                        className="op-input flex-1 rounded-md px-3.5 py-2 text-sm placeholder:text-neutral-400"
                      />
                      <GlassButton
                        type="submit"
                        size="md"
                        loading={sending}
                        disabled={!messageText.trim()}
                      >
                        <Send className="h-3.5 w-3.5" />
                        Kirim
                      </GlassButton>
                    </form>
                  )}
                </div>
              </>
            )}
          </div>
        </GlassCard>
      </ResourceStateFrame>
    </div>
  );
}
