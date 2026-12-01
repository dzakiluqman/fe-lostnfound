import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { apiClient } from '@/core/apiClient';
import { writeQueueStore } from '@/core/storage';
import type { LoginInput, RegisterInput, UserProfile } from '@/core/types';
import { authRepository } from '@/data/authRepository';

export type AuthStatus = 'restoring' | 'authenticated' | 'unauthenticated';

interface AuthContextValue {
  status: AuthStatus;
  user: UserProfile | null;
  sessionNotice: string | null;
  clearSessionNotice: () => void;
  login: (input: LoginInput) => Promise<UserProfile>;
  register: (input: RegisterInput) => Promise<UserProfile>;
  refreshProfile: () => Promise<UserProfile>;
  logout: (options?: { clearPendingQueue?: boolean }) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('restoring');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);

  const handleUnauthorized = useCallback(() => {
    authRepository.logout();
    setUser(null);
    setStatus('unauthenticated');
    setSessionNotice('Sesi login Anda telah berakhir (401). Silakan masuk kembali untuk melanjutkan.');
  }, []);

  useEffect(() => {
    apiClient.setUnauthorizedHandler(handleUnauthorized);
    return () => apiClient.setUnauthorizedHandler(undefined);
  }, [handleUnauthorized]);

  useEffect(() => {
    let active = true;
    authRepository
      .restoreSession()
      .then((restoredUser) => {
        if (!active) return;
        if (restoredUser) {
          setUser(restoredUser);
          setStatus('authenticated');
        } else {
          setUser(null);
          setStatus('unauthenticated');
        }
      })
      .catch(() => {
        if (!active) return;
        setUser(null);
        setStatus('unauthenticated');
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (input: LoginInput) => {
    const data = await authRepository.login(input);
    setSessionNotice(null);
    setUser(data.user);
    setStatus('authenticated');
    return data.user;
  }, []);

  const register = useCallback(async (input: RegisterInput) => {
    const data = await authRepository.register(input);
    setSessionNotice(null);
    setUser(data.user);
    setStatus('authenticated');
    return data.user;
  }, []);

  const refreshProfile = useCallback(async () => {
    const fresh = await authRepository.getMe();
    setUser(fresh);
    return fresh;
  }, []);

  const logout = useCallback((options?: { clearPendingQueue?: boolean }) => {
    authRepository.logout();
    if (options?.clearPendingQueue) {
      writeQueueStore.clear();
    }
    setUser(null);
    setStatus('unauthenticated');
  }, []);

  const clearSessionNotice = useCallback(() => {
    setSessionNotice(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        status,
        user,
        sessionNotice,
        clearSessionNotice,
        login,
        register,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
