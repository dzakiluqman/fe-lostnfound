import { Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { Loader2, ShieldCheck } from 'lucide-react';
import { AuthProvider, useAuth } from '@/state/AuthContext';
import { NetworkSyncProvider } from '@/state/NetworkSyncContext';
import { ToastProvider } from '@/state/ToastContext';
import { AppShell } from './ui/components/AppShell';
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
  const navigate = useNavigate();
  const officer = isSecurityOfficer(user?.role);

  return (
    <AppShell>
      <Routes>
        <Route
          path="/"
          element={
            <ItemsInventoryPage
              onGoToReport={() => navigate('/lapor')}
              onOpenChatRoom={(roomId) => navigate(`/obrolan/${roomId}`)}
              onOpenItemChats={(itemId) => navigate(`/obrolan?itemId=${encodeURIComponent(itemId)}`)}
            />
          }
        />
        <Route path="/lapor" element={<ReportItemPage onCreated={() => navigate('/')} />} />
        <Route
          path="/bast"
          element={officer ? <ClaimsBastPage /> : <Navigate to="/" replace />}
        />
        <Route
          path="/pos-analitik"
          element={
            officer ? (
              <SecurityOverviewPage includeInactivePosts={user?.role === 'superadmin'} />
            ) : (
              <Navigate to="/" replace />
            )
          }
        />
        <Route path="/obrolan" element={<ChatPage />} />
        <Route path="/obrolan/:roomId" element={<ChatPage />} />
        <Route path="/profil" element={<ProfilePage />} />
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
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
