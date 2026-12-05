import { useMutation, useMutationState, useQueryClient } from '@tanstack/react-query';
import { createTask, deleteTask, updateTask } from '../../api/tasks';
import { useAuth } from '../../hooks/useAuth';
import { CreateTaskInput, UpdateTaskInput } from '../../types/task';
import { taskKeys, taskMutationKeys } from './taskKeys';

/**
 * Мутации задач. Общая схема:
 *   mutationFn — запрос к серверу через withAuth (токен + выход при 401);
 *   onSuccess  — инвалидация кэша этого пользователя, чтобы списки перезагрузились.
 *
 * onSuccess возвращает промис инвалидации: мутация остаётся в состоянии pending,
 * пока свежий список не придёт с сервера. Поэтому кнопка «Сохранение…» не гаснет раньше,
 * чем пользователь увидит обновлённые данные.
 */

export function useCreateTask() {
  const { user, withAuth } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: taskMutationKeys.create,
    mutationFn: (input: CreateTaskInput) => withAuth((token) => createTask(input, token)),
    onSuccess: () => {
      if (!user) return;
      // Новая задача появится во всех списках, где она должна быть.
      return queryClient.invalidateQueries({ queryKey: taskKeys.lists(user.id) });
    },
  });
}

export interface UpdateTaskVariables {
  id: string;
  input: UpdateTaskInput;
}

export function useUpdateTask() {
  const { user, withAuth } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: taskMutationKeys.update,
    mutationFn: ({ id, input }: UpdateTaskVariables) => withAuth((token) => updateTask(id, input, token)),
    onSuccess: (_task, { id }) => {
      if (!user) return;
      return Promise.all([
        queryClient.invalidateQueries({ queryKey: taskKeys.lists(user.id) }),
        // Изменилась одна задача — инвалидируем и её ключ деталей.
        queryClient.invalidateQueries({ queryKey: taskKeys.detail(user.id, id) }),
      ]);
    },
  });
}

export function useDeleteTask() {
  const { user, withAuth } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: taskMutationKeys.delete,
    mutationFn: (id: string) => withAuth((token) => deleteTask(id, token)),
    onSuccess: (_result, id) => {
      if (!user) return;
      // Деталь удалённой задачи помечаем устаревшей, но НЕ перезапрашиваем (refetchType: 'none'):
      // экран деталей может быть ещё открыт, и повторный GET вернул бы 404.
      // Если задачу когда-нибудь откроют снова, запрос уйдёт заново и покажет «Задача не найдена».
      void queryClient.invalidateQueries({ queryKey: taskKeys.detail(user.id, id), refetchType: 'none' });
      return queryClient.invalidateQueries({ queryKey: taskKeys.lists(user.id) });
    },
  });
}

/**
 * id задач, которые прямо сейчас сохраняются или удаляются.
 * useMutationState видит мутации из любых компонентов — экрану не нужно хранить это вручную.
 */
export function usePendingTaskIds(): Set<string> {
  const updating = useMutationState({
    filters: { mutationKey: taskMutationKeys.update, status: 'pending' },
    select: (mutation) => (mutation.state.variables as UpdateTaskVariables | undefined)?.id,
  });
  const deleting = useMutationState({
    filters: { mutationKey: taskMutationKeys.delete, status: 'pending' },
    select: (mutation) => mutation.state.variables as string | undefined,
  });

  return new Set([...updating, ...deleting].filter((id): id is string => Boolean(id)));
}
