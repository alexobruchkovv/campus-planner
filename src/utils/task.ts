import {
  CreateTaskInput,
  Task,
  TaskDraft,
  TaskDraftErrors,
  TaskPriority,
  TaskSortMode,
  TaskStats,
  TaskStatus,
  TaskStatusFilter,
} from '../types/task';
import { isValidDateKey, parseDateKey, startOfDay } from './date';

// ---------- Справочники ----------

export const taskPriorities: readonly TaskPriority[] = ['low', 'medium', 'high'];
export const taskStatusFilters: readonly TaskStatusFilter[] = ['all', 'active', 'completed'];

export const priorityLabels: Record<TaskPriority, string> = {
  low: 'Низкий',
  medium: 'Средний',
  high: 'Высокий',
};

export const statusLabels: Record<TaskStatus, string> = {
  active: 'В процессе',
  completed: 'Выполнено',
};

export const statusFilterLabels: Record<TaskStatusFilter, string> = {
  all: 'Все',
  active: 'Активные',
  completed: 'Готовые',
};

/** Чем меньше число, тем выше задача в списке. */
const priorityRank: Record<TaskPriority, number> = {
  high: 0,
  medium: 1,
  low: 2,
};

// ---------- Подсчёт, сортировка, фильтрация ----------

export function countTasks(tasks: readonly Task[]): TaskStats {
  const completed = tasks.filter((task) => task.status === 'completed').length;
  return { total: tasks.length, active: tasks.length - completed, completed };
}

/** Сортирует по убыванию приоритета; при равном приоритете сохраняет исходный порядок. */
export function sortByPriority(tasks: readonly Task[]): Task[] {
  return [...tasks].sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority]);
}

/**
 * ЛР №8, собственная функция: сортировка по сроку сдачи.
 * Ближайшие (и просроченные) сроки — сверху, задачи без срока — в конце.
 * При одинаковом сроке выше задача с бо́льшим приоритетом.
 * Даты в формате ГГГГ-ММ-ДД можно сравнивать как строки: '2026-12-01' < '2026-12-15'.
 */
export function sortByDueDate(tasks: readonly Task[]): Task[] {
  return [...tasks].sort((a, b) => {
    if (a.dueDate !== b.dueDate) {
      if (!a.dueDate) return 1; // без срока — вниз
      if (!b.dueDate) return -1;
      return a.dueDate < b.dueDate ? -1 : 1;
    }
    return priorityRank[a.priority] - priorityRank[b.priority];
  });
}

/**
 * Сортировка по названию в алфавитном порядке (А→Я).
 * localeCompare с 'ru' правильно сравнивает русские буквы (например, «ё»),
 * а sensitivity: 'base' не различает заглавные и строчные.
 */
export function sortByTitle(tasks: readonly Task[]): Task[] {
  return [...tasks].sort((a, b) => a.title.localeCompare(b.title, 'ru', { sensitivity: 'base' }));
}

export const taskSortModes: readonly TaskSortMode[] = ['priority', 'dueDate', 'title'];

// Подписи короткие: три кнопки должны поместиться в одну строку.
export const sortModeLabels: Record<TaskSortMode, string> = {
  priority: 'Приоритет',
  dueDate: 'Срок',
  title: 'Название',
};

const sorters: Record<TaskSortMode, (tasks: readonly Task[]) => Task[]> = {
  priority: sortByPriority,
  dueDate: sortByDueDate,
  title: sortByTitle,
};

export function filterByStatus(tasks: readonly Task[], filter: TaskStatusFilter): Task[] {
  if (filter === 'all') return [...tasks];
  return tasks.filter((task) => task.status === filter);
}

/** Поиск по названию или предмету без учёта регистра. Пустой запрос возвращает все задачи. */
export function filterTasks(tasks: readonly Task[], query: string): Task[] {
  const normalized = query.trim().toLocaleLowerCase();
  if (!normalized) return [...tasks];

  return tasks.filter(
    (task) =>
      task.title.toLocaleLowerCase().includes(normalized) ||
      task.subject.toLocaleLowerCase().includes(normalized)
  );
}

export interface TaskListQuery {
  search: string;
  status: TaskStatusFilter;
  sort: TaskSortMode;
}

/** Задачи, которые нужно показать в списке: фильтр по статусу → поиск → сортировка. */
export function selectVisibleTasks(tasks: readonly Task[], { search, status, sort }: TaskListQuery): Task[] {
  const filtered = filterTasks(filterByStatus(tasks, status), search);
  return sorters[sort](filtered);
}

/** Задача просрочена, если она не выполнена, а срок сдачи (включительно) уже прошёл. */
export function isTaskOverdue(task: Pick<Task, 'status' | 'dueDate'>, now: Date = new Date()): boolean {
  if (task.status === 'completed' || !task.dueDate) return false;
  const due = parseDateKey(task.dueDate);
  if (!due) return false;
  return due.getTime() < startOfDay(now).getTime();
}

// ---------- Изменение ----------

export function getNextStatus(status: TaskStatus): TaskStatus {
  return status === 'active' ? 'completed' : 'active';
}

/** Данные для повторного создания удалённой задачи (кнопка «Отменить»). id и даты назначит сервер. */
export function taskToInput(task: Task): CreateTaskInput {
  return {
    title: task.title,
    subject: task.subject,
    priority: task.priority,
    dueDate: task.dueDate,
    status: task.status,
  };
}

// ---------- Форма ----------

export function inputToDraft(values?: Partial<CreateTaskInput>): TaskDraft {
  return {
    title: values?.title ?? '',
    subject: values?.subject ?? '',
    priority: values?.priority ?? 'medium',
    dueDate: values?.dueDate ?? '',
  };
}

export function validateTaskDraft(draft: TaskDraft): TaskDraftErrors {
  const errors: TaskDraftErrors = {};

  if (!draft.title.trim()) errors.title = 'Введите название задачи';
  if (!draft.subject.trim()) errors.subject = 'Введите предмет';

  const dueDate = draft.dueDate.trim();
  if (dueDate && !isValidDateKey(dueDate)) {
    errors.dueDate = 'Укажите дату в формате ГГГГ-ММ-ДД';
  }

  return errors;
}

export function hasErrors(errors: TaskDraftErrors): boolean {
  return Object.values(errors).some(Boolean);
}

export function draftToInput(draft: TaskDraft): CreateTaskInput {
  const dueDate = draft.dueDate.trim();
  return {
    title: draft.title.trim(),
    subject: draft.subject.trim(),
    priority: draft.priority,
    // Именно null, а не undefined: JSON.stringify выбрасывает undefined,
    // и PATCH тогда не очистил бы срок, который пользователь стёр в форме.
    dueDate: dueDate || null,
  };
}

// ---------- Прогресс и анимации ----------

/** Доля выполненных задач в диапазоне [0, 1]. Пустой список — нулевой прогресс. */
export function getCompletionRatio({ total, completed }: Pick<TaskStats, 'total' | 'completed'>): number {
  if (total <= 0) return 0;
  return Math.min(Math.max(completed / total, 0), 1);
}

/** Задача создана только что — карточку стоит кратко подсветить при появлении. */
export function isRecentlyCreated(
  task: Pick<Task, 'createdAt'>,
  now: Date = new Date(),
  windowMs = 3000
): boolean {
  const created = new Date(task.createdAt).getTime();
  if (Number.isNaN(created)) return false;
  const age = now.getTime() - created;
  return age >= 0 && age <= windowMs;
}
