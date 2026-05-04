import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, setToken as setApiToken } from '../../api/client';

interface Session {
  token: string;
  email: string;
}

interface AuthContextValue {
  token: string | null;
  email: string | null;
  setSession: (s: Session) => void;
  clearSession: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const TOKEN_KEY = 'todo_token';
const EMAIL_KEY = 'todo_email';

function readPersistedSession(): Session | null {
  const token = localStorage.getItem(TOKEN_KEY);
  const email = localStorage.getItem(EMAIL_KEY);
  return token && email ? { token, email } : null;
}

function persistSession(s: Session | null) {
  if (s) {
    localStorage.setItem(TOKEN_KEY, s.token);
    localStorage.setItem(EMAIL_KEY, s.email);
  } else {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(EMAIL_KEY);
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSessionState] = useState<Session | null>(() => {
    const initial = readPersistedSession();
    setApiToken(initial?.token ?? null);
    return initial;
  });

  const setSession = useCallback((s: Session) => {
    setSessionState(s);
    persistSession(s);
    setApiToken(s.token);
  }, []);

  const clearSession = useCallback(() => {
    setSessionState(null);
    persistSession(null);
    setApiToken(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      token: session?.token ?? null,
      email: session?.email ?? null,
      setSession,
      clearSession,
    }),
    [session, setSession, clearSession]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthState() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuthState must be used inside AuthProvider');
  return ctx;
}

export function useLogin() {
  const { setSession } = useAuthState();
  return useMutation({
    mutationFn: (vars: { email: string; password: string }) => api.login(vars),
    onSuccess: (res) => setSession({ token: res.token, email: res.email }),
  });
}

export function useRegister() {
  const { setSession } = useAuthState();
  return useMutation({
    mutationFn: (vars: { email: string; password: string }) => api.register(vars),
    onSuccess: (res) => setSession({ token: res.token, email: res.email }),
  });
}

export function useLogout() {
  const { clearSession } = useAuthState();
  const qc = useQueryClient();
  return useCallback(() => {
    clearSession();
    qc.clear();
  }, [clearSession, qc]);
}
