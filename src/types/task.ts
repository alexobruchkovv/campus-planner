export type TaskStatus = 'active' | 'completed';
export type TaskPriority = 'low' | 'medium' | 'high';

/**
 * Задача в том виде, в каком её возвращает Campus API.
 * Поля описания на сервере нет — он его не хранит, поэтому и в модели его нет (ЛР №7).
 */
export interface Task {
  id: string;
  title: string;
  subject: string;
  priority: TaskPriority;
  status: TaskStatus;
  /** Срок сдачи в формате ГГГГ-ММ-ДД; `null` — срок не указан. */
  dueDate: string | null;
  /** Дата создания в формате ISO 8601 (ставит сервер). */
  createdAt: string;
  /** Дата последнего изменения в формате ISO 8601 (ставит сервер). */
  updatedAt: string;
}

/** Тело POST /tasks. title, subject и priority обязательны. */
export interface CreateTaskInput {
  title: string;
  subject: string;
  priority: TaskPriority;
  dueDate?: string | null;
  /** Новая задача по умолчанию активна; статус передаём при восстановлении удалённой. */
  status?: TaskStatus;
}

/** Тело PATCH /tasks/:id — меняются только переданные поля. `dueDate: null` очищает срок. */
export type UpdateTaskInput = Partial<CreateTaskInput>;

/** Фильтр списка: конкретный статус или все задачи. */
export type TaskStatusFilter = TaskStatus | 'all';

/** Порядок задач в списке (ЛР №8): по приоритету, по сроку сдачи или по названию. */
export type TaskSortMode = 'priority' | 'dueDate' | 'title';

export interface TaskStats {
  total: number;
  active: number;
  completed: number;
}

/** Сырые значения формы: всё хранится строками, как их вводит пользователь. */
export interface TaskDraft {
  title: string;
  subject: string;
  priority: TaskPriority;
  dueDate: string;
}

export type TaskDraftErrors = Partial<Record<'title' | 'subject' | 'dueDate', string>>;
