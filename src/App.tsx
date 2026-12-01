import { useState } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import { AuthProvider, useAuth } from '@/state/AuthContext';
import { NetworkSyncProvider } from '@/state/NetworkSyncContext';
import { ToastProvider } from '@/state/ToastContext';
import { AppShell, type NavTab } from './ui/components/AppShell';
import { ToastContainer } from './ui/components/ToastContainer';
import { ClaimsBastPage } from './ui/pages/ClaimsBastPage';
import { ItemsInventoryPage } from './ui/pages/ItemsInventoryPage';
import { LoginPage } from './ui/pages/LoginPage';
import { ReportItemPage } from './ui/pages/ReportItemPage';
import { SecurityOverviewPage } from './ui/pages/SecurityOverviewPage';

function AuthenticatedWorkspace() {
  const [activeTab, setActiveTab] = useState<NavTab>('inventory');

  return (
    <AppShell activeTab={activeTab} onChangeTab={setActiveTab}>
      {activeTab === 'inventory' ? (
        <ItemsInventoryPage onGoToReport={() => setActiveTab('report')} />
      ) : null}
      {activeTab === 'report' ? (
        <ReportItemPage onCreated={() => setActiveTab('inventory')} />
      ) : null}
      {activeTab === 'claims' ? <ClaimsBastPage /> : null}
      {activeTab === 'overview' ? <SecurityOverviewPage /> : null}
    </AppShell>
  );
}

function RootRouter() {
  const { status } = useAuth();

  if (status === 'restoring') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 p-6 text-slate-300">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-500/15 border border-sky-400/35 text-sky-300">
          <ShieldCheck className="h-6 w-6" />
        </div>
        <div className="flex items-center gap-2 text-sm">
          <Loader2 className="h-4 w-4 animate-spin text-sky-300" />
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
