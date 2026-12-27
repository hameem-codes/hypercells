import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ApiClientError, apiClient } from '../api/client';
import type {
  AuthSessionResponse,
  CompanyPublic,
  UserPublic,
  WorkspaceSummaryResponse,
} from '../api/types';
import { classifyAuthError } from './helpers';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated' | 'error';

interface AuthContextValue {
  status: AuthStatus;
  user: UserPublic | null;
  company: CompanyPublic | null;
  summary: WorkspaceSummaryResponse | null;
  summaryError: string | null;
  error: string | null;
  refreshSession: () => Promise<void>;
  refreshSummary: () => Promise<void>;
  login: (email: string, password: string) => Promise<AuthSessionResponse>;
  logout: () => Promise<void>;
  handleUnauthorized: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<UserPublic | null>(null);
  const [company, setCompany] = useState<CompanyPublic | null>(null);
  const [summary, setSummary] = useState<WorkspaceSummaryResponse | null>(null);
  const [summaryError, setSummaryError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const clearState = useCallback(() => {
    setUser(null);
    setCompany(null);
    setSummary(null);
    setSummaryError(null);
  }, []);

  const handleUnauthorized = useCallback(() => {
    clearState();
    setError(null);
    setStatus('unauthenticated');
  }, [clearState]);

  const refreshSummary = useCallback(async () => {
    try {
      const data = await apiClient.getWorkspaceSummary();
      setSummary(data);
      setSummaryError(null);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        handleUnauthorized();
        return;
      }
      setSummaryError(
        err instanceof Error ? err.message : 'Unable to load workspace summary.'
      );
    }
  }, [handleUnauthorized]);

  const refreshSession = useCallback(async () => {
    setStatus('loading');
    setError(null);
    try {
      const session = await apiClient.getMe();
      setUser(session.user);
      setCompany(session.company);
      setStatus('authenticated');
      void refreshSummary();
    } catch (err) {
      if (err instanceof ApiClientError) {
        const kind = classifyAuthError(err.status, err.code);
        if (kind === 'unauthorized') {
          clearState();
          setStatus('unauthenticated');
          return;
        }
        clearState();
        setError('Unable to reach the Hypercells API service.');
        setStatus('error');
        return;
      }
      clearState();
      setError('Unable to verify session status.');
      setStatus('error');
    }
  }, [clearState, refreshSummary]);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const login = useCallback(
    async (email: string, password: string): Promise<AuthSessionResponse> => {
      setError(null);
      const session = await apiClient.login({ email, password });
      setUser(session.user);
      setCompany(session.company);
      setStatus('authenticated');
      void refreshSummary();
      return session;
    },
    [refreshSummary]
  );

  const logout = useCallback(async () => {
    try {
      await apiClient.logout();
    } finally {
      clearState();
      setError(null);
      setStatus('unauthenticated');
    }
  }, [clearState]);

  return (
    <AuthContext.Provider
      value={{
        status,
        user,
        company,
        summary,
        summaryError,
        error,
        refreshSession,
        refreshSummary,
        login,
        logout,
        handleUnauthorized,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
