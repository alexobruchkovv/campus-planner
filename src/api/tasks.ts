/**
 * Все HTTP-обращения к задачам. Экраны не собирают URL, заголовки и не разбирают ответы —
 * они вызывают эти функции (через хуки TanStack Query в src/features/tasks).
 *
 * Каждая функция принимает access token: authorizedFetch добавляет `Authorization: Bearer <token>`.
 * При ошибке бросается ApiError со статусом (0 — сеть, 401 — сессия недействительна и т. д.).
 */
import { CreateTaskInput, Task, TaskStatus, UpdateTaskInput } from '../types/task';
import { authorizedFetch } from './client';

/** Ответы сервера обёрнуты: список — в `items`, одна задача — в `item`. */
interface TaskListResponse {
  items: Task[];
}

interface TaskResponse {
  item: Task;
}

export interface GetTasksParams {
  /** Доп. задание: серверная фильтрация `GET /tasks?status=…`. Без параметра — все задачи. */
  status?: TaskStatus;
}

/** id подставляется в путь, поэтому экранируем его (защита от `/` и `?` в строке). */
const taskPath = (id: string) => `/tasks/${encodeURIComponent(id)}`;

/** GET /tasks — задачи текущего пользователя (сервер определяет его по токену). */
export async function getTasks(token: string, { status }: GetTasksParams = {}): Promise<Task[]> {
  // Строку запроса собираем вручную: URLSearchParams в React Native реализован не полностью.
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  const body = await authorizedFetch<TaskListResponse>(`/tasks${query}`, token);
  return body.items;
}

/** GET /tasks/:id — одна задача. Чужая или несуществующая — ApiError 404. */
export async function getTaskById(id: string, token: string): Promise<Task> {
  const body = await authorizedFetch<TaskResponse>(taskPath(id), token);
  return body.item;
}

/** POST /tasks — создание. Сервер сам назначает id, status (если не передан) и даты. */
export async function createTask(input: CreateTaskInput, token: string): Promise<Task> {
  const body = await authorizedFetch<TaskResponse>('/tasks', token, { method: 'POST', json: input });
  return body.item;
}

/** PATCH /tasks/:id — частичное изменение. Возвращает задачу целиком, уже обновлённую. */
export async function updateTask(id: string, input: UpdateTaskInput, token: string): Promise<Task> {
  const body = await authorizedFetch<TaskResponse>(taskPath(id), token, { method: 'PATCH', json: input });
  return body.item;
}

/** DELETE /tasks/:id — удаление. Сервер отвечает 204 без тела. */
export async function deleteTask(id: string, token: string): Promise<void> {
  await authorizedFetch<void>(taskPath(id), token, { method: 'DELETE' });
}
