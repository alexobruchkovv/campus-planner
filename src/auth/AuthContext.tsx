import React, { createContext, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { getCurrentUser, signIn as requestSignIn } from '../api/auth';
import { ApiError, isApiError } from '../api/client';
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
  /** Выход: удаляет токен, очищает user и кэш запросов (данные прошлого пользователя не должны остаться). */
  signOut: () => Promise<void>;
  /** Повторить проверку сохранённого токена (после ошибки сети). */
  retryRestore: () => void;
  /**
   * Выполняет запрос к защищённому API с текущим токеном.
   * Если сервер ответил 401 — сессия завершается. Сеть, 400, 404, 500 к выходу НЕ приводят:
   * ошибка просто пробрасывается дальше и показывается экраном.
   *
   * Пример: `withAuth((token) => getTasks(token))`.
   */
  withAuth: <T>(request: (token: string) => Promise<T>) => Promise<T>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

interface Session {
  user: User;
  accessToken: string;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // AuthProvider лежит внутри QueryClientProvider (app/_layout.tsx), поэтому клиент доступен.
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  // Актуальный токен для withAuth, чтобы функция не пересоздавалась при каждой смене сессии.
  // Обновляем ref синхронно вместе с состоянием, а не в useEffect: эффекты детей
  // (например, первый запрос задач) выполняются раньше эффектов родителя и увидели бы старое значение.
  const tokenRef = useRef<string | null>(null);
  const applySession = useCallback((next: Session | null) => {
    tokenRef.current = next?.accessToken ?? null;
    setSession(next);
  }, []);

  const signOut = useCallback(async () => {
    applySession(null);
    // Кэш задач принадлежал этому пользователю — следующий вошедший не должен его увидеть.
    queryClient.clear();
    try {
      await removeToken();
    } catch {
      // Если удалить не удалось, при следующем запуске /auth/me всё равно вернёт 401 для истёкшего токена.
      console.warn('Не удалось удалить токен из SecureStore');
    }
  }, [applySession, queryClient]);

  const restoreSession = useCallback(async () => {
    setIsLoading(true);
    setRestoreError(null);
    try {
      const token = await readToken();
      if (!token) return;

      // Наличие строки токена ещё не значит, что вход выполнен: проверяем его на сервере.
      const user = await getCurrentUser(token);
      applySession({ user, accessToken: token });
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
  }, [applySession]);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  const signIn = useCallback(
    async ({ login, password }: LoginInput) => {
      const response = await requestSignIn({ login: login.trim(), password });
      await saveToken(response.accessToken);
      setRestoreError(null);
      applySession({ user: response.user, accessToken: response.accessToken });
    },
    [applySession]
  );

  const withAuth = useCallback(
    async <T,>(request: (token: string) => Promise<T>): Promise<T> => {
      const token = tokenRef.current;
      if (!token) throw new ApiError(401, 'Требуется авторизация.');
      try {
        return await request(token);
      } catch (error) {
        // Выходим ТОЛЬКО при 401. Сеть и 500 не означают, что токен недействителен.
        // Проверяем, что токен не сменился, пока шёл запрос: иначе ответ на старый
        // токен мог бы «выкинуть» пользователя, который уже вошёл заново.
        if (isApiError(error) && error.isUnauthorized && tokenRef.current === token) {
          await signOut();
        }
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
      withAuth,
    }),
    [session, isLoading, restoreError, signIn, signOut, restoreSession, withAuth]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
