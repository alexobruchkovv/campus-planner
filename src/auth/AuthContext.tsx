import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getCurrentUser, signIn as requestSignIn } from '../api/auth';
import { ApiError, ApiRequestOptions, authorizedFetch, isApiError } from '../api/client';
import { LoginInput, User } from '../types/auth';
import { readToken, removeToken, saveToken } from './authStorage';

export interface AuthContextValue {
  user: User | null;
  /** Токен живёт в памяти приложения; на диске он только в SecureStore. */
  accessToken: string | null;
  /** Идёт восстановление сессии при запуске — маршруты ещё не выбираем. */
  isLoading: boolean;
  isAuthenticated: boolean;
  /**
   * Сохранённую сессию не удалось проверить из-за сети или ошибки сервера.
   * Токен при этом НЕ удаляется: он может быть действителен, просто сервер недоступен.
   */
  restoreError: string | null;
  signIn: (credentials: LoginInput) => Promise<void>;
  signOut: () => Promise<void>;
  /** Повторить проверку сохранённого токена (после ошибки сети). */
  retryRestore: () => void;
  /** Запрос к защищённому маршруту с текущим токеном; при 401 сессия завершается. */
  authFetch: <T>(path: string, options?: ApiRequestOptions) => Promise<T>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

interface Session {
  user: User;
  accessToken: string;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  // Актуальный токен для authFetch, чтобы функция не пересоздавалась при каждой смене сессии.
  const tokenRef = useRef<string | null>(null);
  useEffect(() => {
    tokenRef.current = session?.accessToken ?? null;
  }, [session]);

  const signOut = useCallback(async () => {
    tokenRef.current = null;
    setSession(null);
    try {
      await removeToken();
    } catch {
      // Если удалить не удалось, при следующем запуске /auth/me всё равно вернёт 401 для истёкшего токена.
      console.warn('Не удалось удалить токен из SecureStore');
    }
  }, []);

  const restoreSession = useCallback(async () => {
    setIsLoading(true);
    setRestoreError(null);
    try {
      const token = await readToken();
      if (!token) return;

      // Наличие строки токена ещё не значит, что вход выполнен: проверяем его на сервере.
      const user = await getCurrentUser(token);
      setSession({ user, accessToken: token });
    } catch (error) {
      if (isApiError(error) && error.isUnauthorized) {
        // Токен истёк или повреждён — удаляем его, пользователь увидит экран входа.
        await removeToken().catch(() => undefined);
      } else {
        setRestoreError(
          isApiError(error) ? error.message : 'Не удалось прочитать сохранённую сессию.'
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  const signIn = useCallback(async ({ login, password }: LoginInput) => {
    const response = await requestSignIn({ login: login.trim(), password });
    await saveToken(response.accessToken);
    setRestoreError(null);
    setSession({ user: response.user, accessToken: response.accessToken });
  }, []);

  const authFetch = useCallback(
    async <T,>(path: string, options?: ApiRequestOptions): Promise<T> => {
      const token = tokenRef.current;
      if (!token) throw new ApiError(401, 'Требуется авторизация.');
      try {
        return await authorizedFetch<T>(path, token, options);
      } catch (error) {
        // Выходим ТОЛЬКО при 401. Сеть и 500 не означают, что токен недействителен.
        if (isApiError(error) && error.isUnauthorized) await signOut();
        throw error;
      }
    },
    [signOut]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      accessToken: session?.accessToken ?? null,
      isLoading,
      isAuthenticated: session !== null,
      restoreError,
      signIn,
      signOut,
      retryRestore: () => void restoreSession(),
      authFetch,
    }),
    [session, isLoading, restoreError, signIn, signOut, restoreSession, authFetch]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
