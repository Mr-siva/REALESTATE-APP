import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { User } from '@srinivasa/shared';
import { api, loadTokens, onTokensChange, tokenStore } from './api';

interface AuthState {
  user: User | null;
  ready: boolean;
  setUser: (u: User | null) => void;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      await loadTokens();
      if (tokenStore.getRefresh()) {
        try {
          const { user } = await api.auth.me();
          if (alive) setUser(user);
        } catch {
          /* expired session: stay logged out */
        }
      }
      if (alive) setReady(true);
    })();
    const off = onTokensChange(() => {
      if (!tokenStore.getRefresh()) setUser(null);
    });
    return () => {
      alive = false;
      off();
    };
  }, []);

  const logout = useCallback(async () => {
    await api.auth.logout().catch(() => undefined);
    setUser(null);
  }, []);

  const value = useMemo(() => ({ user, ready, setUser, logout }), [user, ready, logout]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth outside AuthProvider');
  return v;
}
