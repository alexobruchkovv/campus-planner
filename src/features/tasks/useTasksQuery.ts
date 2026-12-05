import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getTaskById, getTasks } from '../../api/tasks';
import { useAuth } from '../../hooks/useAuth';
import { Task, TaskStatusFilter } from '../../types/task';
import { taskKeys } from './taskKeys';

/**
 * Список задач текущего пользователя.
 *
 * Доп. задание: фильтр по статусу выполняет сервер (`GET /tasks?status=active`),
 * а сам фильтр входит в queryKey — у «Все», «Активные» и «Готовые» разные записи кэша.
 */
export function useTasksQuery(status: TaskStatusFilter = 'all') {
  const { user, accessToken, withAuth } = useAuth();
  const queryClient = useQueryClient();
  // Без пользователя запрос выключен (enabled: false), поэтому ключ с пустым id никогда не загружается.
  const userId = user?.id ?? '';

  return useQuery({
    queryKey: taskKeys.list(userId, status),
    // withAuth подставляет токен и при ответе 401 завершает сессию.
    queryFn: () => withAuth((token) => getTasks(token, status === 'all' ? {} : { status })),
    // Запрос выполняется, только когда токен и пользователь уже известны.
    enabled: Boolean(accessToken && user),
    // Пока сервер отвечает на отфильтрованный запрос, показываем то, что уже знаем:
    // задачи из кэша «Все», отфильтрованные на клиенте. Это не данные кэша, а временная подстановка —
    // в кэш её TanStack Query не записывает (isPlaceholderData = true).
    placeholderData:
      status === 'all'
        ? undefined
        : () =>
            queryClient
              .getQueryData<Task[]>(taskKeys.list(userId, 'all'))
              ?.filter((task) => task.status === status),
  });
}

/** Ищет задачу в уже загруженных списках — чтобы экран деталей открылся мгновенно. */
function findTaskInLists(queryClient: ReturnType<typeof useQueryClient>, userId: string, id: string) {
  for (const [, tasks] of queryClient.getQueriesData<Task[]>({ queryKey: taskKeys.lists(userId) })) {
    const task = tasks?.find((item) => item.id === id);
    if (task) return task;
  }
  return undefined;
}

/** Одна задача по id: `GET /tasks/:id`, ключ ['tasks', userId, 'detail', id]. */
export function useTaskQuery(id: string | undefined) {
  const { user, accessToken, withAuth } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id ?? '';
  const taskId = id ?? '';

  return useQuery({
    queryKey: taskKeys.detail(userId, taskId),
    queryFn: () => withAuth((token) => getTaskById(taskId, token)),
    enabled: Boolean(accessToken && user && id),
    // Если задача уже есть в списке, сразу показываем её, а свежую версию догружаем с сервера.
    placeholderData: () => findTaskInLists(queryClient, userId, taskId),
  });
}
