import { useEffect, useState } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import { AuthProvider, useAuth } from '@/state/AuthContext';
import { NetworkSyncProvider } from '@/state/NetworkSyncContext';
import { ToastProvider } from '@/state/ToastContext';
import { AppShell, type NavTab } from './ui/components/AppShell';
import { ToastContainer } from './ui/components/ToastContainer';
import { ChatPage } from './ui/pages/ChatPage';
import { ClaimsBastPage } from './ui/pages/ClaimsBastPage';
import { ItemsInventoryPage } from './ui/pages/ItemsInventoryPage';
import { LoginPage } from './ui/pages/LoginPage';
import { ProfilePage } from './ui/pages/ProfilePage';
import { ReportItemPage } from './ui/pages/ReportItemPage';
import { SecurityOverviewPage } from './ui/pages/SecurityOverviewPage';
import { isSecurityOfficer } from './ui/utils/format';

function AuthenticatedWorkspace() {
  const { user } = useAuth();
  const officer = isSecurityOfficer(user?.role);

  const [activeTab, setActiveTab] = useState<NavTab>('inventory');
  const [selectedChatRoomId, setSelectedChatRoomId] = useState<string | null>(null);
  const [selectedChatItemId, setSelectedChatItemId] = useState<string | null>(null);

  useEffect(() => {
    if (!officer && (activeTab === 'claims' || activeTab === 'overview')) {
      setActiveTab('inventory');
    }
  }, [officer, activeTab]);

  const handleOpenChatRoom = (roomId: string) => {
    setSelectedChatItemId(null);
    setSelectedChatRoomId(roomId);
    setActiveTab('chat');
  };

  const handleOpenItemChats = (itemId: string) => {
    setSelectedChatRoomId(null);
    setSelectedChatItemId(itemId);
    setActiveTab('chat');
  };

  return (
    <AppShell activeTab={activeTab} onChangeTab={setActiveTab}>
      {activeTab === 'inventory' ? (
        <ItemsInventoryPage
          onGoToReport={() => setActiveTab('report')}
          onOpenChatRoom={handleOpenChatRoom}
          onOpenItemChats={handleOpenItemChats}
        />
      ) : null}
      {activeTab === 'report' ? (
        <ReportItemPage onCreated={() => setActiveTab('inventory')} />
      ) : null}
      {officer && activeTab === 'claims' ? <ClaimsBastPage /> : null}
      {officer && activeTab === 'overview' ? (
        <SecurityOverviewPage includeInactivePosts={user?.role === 'superadmin'} />
      ) : null}
      {activeTab === 'chat' ? (
        <ChatPage
          initialRoomId={selectedChatRoomId}
          initialItemId={selectedChatItemId}
          onSelectRoomId={setSelectedChatRoomId}
          onClearInitialItemId={() => setSelectedChatItemId(null)}
        />
      ) : null}
      {activeTab === 'profile' ? <ProfilePage /> : null}
    </AppShell>
  );
}

function RootRouter() {
  const { status } = useAuth();

  if (status === 'restoring') {
    return (
      <div className="min-h-screen shell-dark-gradient flex flex-col items-center justify-center gap-3 p-6 text-white">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white text-neutral-950">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div className="flex items-center gap-2 text-sm font-medium text-neutral-200">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Memulihkan sesi autentikasi...</span>
        </div>
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return <LoginPage />;
  }

  return <AuthenticatedWorkspace />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <NetworkSyncProvider>
          <RootRouter />
          <ToastContainer />
        </NetworkSyncProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
