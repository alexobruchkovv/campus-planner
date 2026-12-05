import { QueryClient } from '@tanstack/react-query';
import { isApiError } from './client';

/** Сколько раз повторять запрос, который не дошёл до сервера или упал с 5xx. */
const MAX_RETRIES = 2;

/**
 * Повторять имеет смысл только «временные» ошибки: сеть и 5xx.
 * 400/404 при повторе не исправятся, а 401 означает выход из сессии — его не повторяем.
 */
function shouldRetry(failureCount: number, error: unknown): boolean {
  if (!isApiError(error)) return false;
  const isTemporary = error.isNetworkError || error.status >= 500;
  return isTemporary && failureCount < MAX_RETRIES;
}

/**
 * Настройки по умолчанию для всех запросов приложения.
 * Сам клиент создаётся ОДИН раз — на уровне модуля в app/_layout.tsx, а не внутри компонента:
 * `new QueryClient()` при каждом рендере уничтожал бы кэш.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: shouldRetry,
        // 30 секунд данные считаются свежими: при повторном открытии экрана
        // список берётся из кэша без нового запроса. После мутаций кэш обновляет invalidateQueries.
        staleTime: 30_000,
      },
      mutations: {
        // Мутации не повторяем автоматически: повторный POST создал бы задачу дважды.
        retry: false,
      },
    },
  });
}
