import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { onUnauthorized, tokenStore } from '@/api/client';
import { authApi } from '@/api/endpoints';
import type { TokenResponse, User } from '@/api/types';

interface AuthState {
  user: User | null;
  status: 'loading' | 'authenticated' | 'anonymous';
  signIn: (res: TokenResponse) => void;
  /** 사용자가 직접 로그아웃한다. */
  signOut: () => void;
  /** 직접 로그아웃한 상태. 세션 만료와 달리 다음 로그인에서 보던 곳으로 보내지 않는다. */
  signedOut: boolean;
  updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthState['status']>(() =>
    tokenStore.get() || tokenStore.getRefresh() ? 'loading' : 'anonymous',
  );

  const [signedOut, setSignedOut] = useState(false);

  const endSession = useCallback(() => {
    tokenStore.clear();
    setUser(null);
    setStatus('anonymous');
    queryClient.clear();
  }, [queryClient]);

  const signOut = useCallback(() => {
    setSignedOut(true);
    endSession();
  }, [endSession]);

  const signIn = useCallback((res: TokenResponse) => {
    tokenStore.set(res.accessToken, res.refreshToken);
    setUser(res.user);
    setSignedOut(false);
    setStatus('authenticated');
  }, []);

  useEffect(() => {
    const off = onUnauthorized(endSession);
    return () => {
      off();
    };
  }, [endSession]);

  useEffect(() => {
    if (status !== 'loading') return;
    let cancelled = false;
    authApi
      .me()
      .then((me) => {
        if (cancelled) return;
        setUser(me);
        setStatus('authenticated');
      })
      .catch(() => {
        if (!cancelled) endSession();
      });
    return () => {
      cancelled = true;
    };
  }, [status, endSession]);

  const value = useMemo(() => ({ user, status, signIn, signOut, signedOut, updateUser: setUser }), [user, status, signIn, signOut, signedOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('AuthProvider 안에서 사용해야 합니다.');
  return ctx;
}
