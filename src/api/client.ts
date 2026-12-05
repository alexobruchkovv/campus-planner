/**
 * Общий HTTP-клиент учебного Campus API.
 *
 * Все запросы проходят через `apiRequest`, поэтому разбор ответа и ошибок описан в одном месте
 * (в том числе понятные тексты ошибок для пользователя):
 * - `fetch` НЕ бросает исключение на 400–500, поэтому проверяем `response.ok` сами;
 * - у ответа 204 нет тела — `response.json()` для него не вызываем;
 * - ошибка сети (нет интернета, таймаут) превращается в `ApiError` со статусом 0,
 *   чтобы вызывающий код мог отличить её от «настоящего» ответа сервера.
 */

const API_URL = process.env.EXPO_PUBLIC_API_URL;

/** Сколько ждём ответа сервера, прежде чем считать запрос неудачным. */
const REQUEST_TIMEOUT_MS = 15_000;

/** Статус 0 — запрос не дошёл до сервера (сеть, таймаут, неверный адрес). */
export const NETWORK_ERROR_STATUS = 0;

export class ApiError extends Error {
  readonly status: number;
  /**
   * Исходный текст ошибки от сервера (например, «Поле title должно быть строкой.»).
   * Пользователю его НЕ показываем — он технический; нужен только для отладки.
   */
  readonly details?: string;

  constructor(status: number, message: string, details?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }

  get isNetworkError(): boolean {
    return this.status === NETWORK_ERROR_STATUS;
  }
}

export const isApiError = (error: unknown): error is ApiError => error instanceof ApiError;

/** Текст ошибки для пользователя: сообщение сервера или общая фраза для неизвестных ошибок. */
export function getErrorMessage(error: unknown, fallback = 'Что-то пошло не так. Попробуйте ещё раз.'): string {
  return isApiError(error) ? error.message : fallback;
}

/**
 * Понятные пользователю сообщения по HTTP-статусу (ЛР №8: без технических текстов сервера).
 * Текст сервера сохраняется в ApiError.details для отладки.
 */
const userMessages: Record<number, string> = {
  400: 'Проверьте введённые данные и попробуйте снова.',
  401: 'Сессия истекла. Войдите снова.',
  403: 'Нет доступа к этой записи.',
  404: 'Запись не найдена. Возможно, она уже удалена.',
  429: 'Слишком много запросов. Подождите немного и повторите.',
};

function getUserMessage(status: number): string {
  if (status >= 500) return 'Сервер временно недоступен. Попробуйте позже.';
  return userMessages[status] ?? 'Не удалось выполнить запрос. Попробуйте позже.';
}

/** Текст `{ error }` из ответа сервера — только для ApiError.details. */
async function readServerError(response: Response): Promise<string | undefined> {
  try {
    const body: unknown = await response.json();
    if (body && typeof body === 'object' && 'error' in body && typeof body.error === 'string') {
      return body.error;
    }
  } catch {
    // Тело не JSON — подробностей нет.
  }
  return undefined;
}

export interface ApiRequestOptions extends Omit<RequestInit, 'body'> {
  /** Объект для JSON-тела. Заголовок Content-Type добавится автоматически. */
  json?: unknown;
}

/**
 * Выполняет запрос и возвращает разобранный JSON (или `undefined` для 204).
 * При любой неудаче бросает `ApiError` — с HTTP-статусом или со статусом 0 для ошибки сети.
 */
export async function apiRequest<T>(path: string, { json, headers, ...init }: ApiRequestOptions = {}): Promise<T> {
  if (!API_URL) {
    throw new ApiError(NETWORK_ERROR_STATUS, 'Не задан адрес API: добавьте EXPO_PUBLIC_API_URL в файл .env.');
  }

  const requestHeaders = new Headers(headers);
  if (json !== undefined) requestHeaders.set('Content-Type', 'application/json');

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...init,
      headers: requestHeaders,
      body: json !== undefined ? JSON.stringify(json) : undefined,
      signal: controller.signal,
    });
  } catch {
    // Сюда попадаем только если сервер вообще не ответил.
    throw new ApiError(NETWORK_ERROR_STATUS, 'Нет соединения с сервером. Проверьте интернет и попробуйте снова.');
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    throw new ApiError(response.status, getUserMessage(response.status), await readServerError(response));
  }

  if (response.status === 204) return undefined as T;

  try {
    return (await response.json()) as T;
  } catch {
    throw new ApiError(response.status, 'Сервер вернул ответ в неожиданном формате.');
  }
}

/**
 * Доп. задание: запрос к защищённому маршруту.
 * Добавляет `Authorization: Bearer <token>`; о статусе ответа сообщает через `ApiError.status`.
 * Решение «выходить из сессии или нет» принимает вызывающий код (AuthContext.withAuth) — и только при 401.
 */
export function authorizedFetch<T>(path: string, token: string, { headers, ...options }: ApiRequestOptions = {}) {
  const authHeaders = new Headers(headers);
  authHeaders.set('Authorization', `Bearer ${token}`);
  return apiRequest<T>(path, { ...options, headers: authHeaders });
}
