import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { authApi } from '../api/endpoints';
import { http } from '../api/httpClient';
import { User } from '../api/types';

const TOKEN_KEY = 'taskforge.token';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  initializing: boolean;
  login(email: string, password: string): Promise<void>;
  register(name: string, email: string, password: string): Promise<void>;
  logout(): void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Oturum durumunu uygulama genelinde paylaşan sağlayıcı (Provider deseni).
 * Belirteç localStorage'da saklanır; sayfa yenilendiğinde /auth/me ile doğrulanır.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(Boolean(token));

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    http.configure(() => localStorage.getItem(TOKEN_KEY), logout);
  }, [logout]);

  useEffect(() => {
    if (!token || user) return;
    authApi
      .me()
      .then(setUser)
      .catch(logout)
      .finally(() => setInitializing(false));
  }, [token, user, logout]);

  const accept = useCallback((result: { user: User; token: string }) => {
    localStorage.setItem(TOKEN_KEY, result.token);
    setToken(result.token);
    setUser(result.user);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      initializing,
      login: async (email, password) => accept(await authApi.login(email, password)),
      register: async (name, email, password) => accept(await authApi.register(name, email, password)),
      logout,
    }),
    [user, token, initializing, accept, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth, AuthProvider içinde kullanılmalıdır.');
  return ctx;
}
