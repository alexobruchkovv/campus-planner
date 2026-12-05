import { TaskStatusFilter } from '../../types/task';

/**
 * Ключи кэша TanStack Query для задач — собраны в одном месте («фабрика ключей»),
 * чтобы экраны и мутации не собирали массивы вручную и не ошибались в порядке элементов.
 *
 * Все ключи начинаются с ['tasks', userId]: у каждого пользователя свой кэш,
 * а инвалидация по префиксу задевает только данные этого пользователя.
 *
 *   ['tasks', userId]                              — всё, что связано с задачами пользователя
 *   ['tasks', userId, 'list']                      — все списки (с любым фильтром)
 *   ['tasks', userId, 'list', { status: 'active' }] — список с конкретным фильтром (доп. задание)
 *   ['tasks', userId, 'detail', id]                — одна задача
 */
export const taskKeys = {
  all: (userId: string) => ['tasks', userId] as const,
  lists: (userId: string) => [...taskKeys.all(userId), 'list'] as const,
  list: (userId: string, status: TaskStatusFilter) => [...taskKeys.lists(userId), { status }] as const,
  detail: (userId: string, id: string) => [...taskKeys.all(userId), 'detail', id] as const,
};

/**
 * Ключи мутаций: по ним экран списка через useMutationState узнаёт,
 * какие карточки сейчас сохраняются или удаляются.
 */
export const taskMutationKeys = {
  create: ['task-mutation', 'create'] as const,
  update: ['task-mutation', 'update'] as const,
  delete: ['task-mutation', 'delete'] as const,
};
