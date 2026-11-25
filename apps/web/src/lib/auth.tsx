import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import type { User } from '@aurelia/shared';
import { api, onTokensChange, tokenStore } from './api';

interface AuthState {
  user: User | null;
  loading: boolean;
  setUser: (u: User | null) => void;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!tokenStore.getRefresh()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const { user } = await api.auth.me();
      setUser(user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    return onTokensChange(() => {
      if (!tokenStore.getRefresh()) setUser(null);
    });
  }, [refresh]);

  const logout = useCallback(async () => {
    await api.auth.logout().catch(() => undefined);
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, loading, setUser, logout, refresh }), [user, loading, logout, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}

export function RequireAuth({ children, role }: { children: ReactNode; role?: 'ADMIN' }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <div className="grid min-h-[50vh] place-items-center text-slate-aurelia">Loading…</div>;
  if (!user) return <Navigate to={role === 'ADMIN' ? '/admin/login' : `/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (role === 'ADMIN' && user.role !== 'ADMIN') return <Navigate to="/admin/login?denied=1" replace />;
  return <>{children}</>;
}
