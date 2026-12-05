import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getErrorMessage, isApiError } from '../../../../src/api/client';
import TaskForm from '../../../../src/components/task/TaskForm';
import TaskNotFound from '../../../../src/components/task/TaskNotFound';
import EmptyState from '../../../../src/components/ui/EmptyState';
import LoadingState from '../../../../src/components/ui/LoadingState';
import Screen from '../../../../src/components/ui/Screen';
import { useUpdateTask } from '../../../../src/features/tasks/useTaskMutations';
import { useTaskQuery } from '../../../../src/features/tasks/useTasksQuery';
import { routes, TaskRouteParams } from '../../../../src/types/navigation';
import { CreateTaskInput } from '../../../../src/types/task';

export default function EditTaskScreen() {
  const { id } = useLocalSearchParams<TaskRouteParams>();
  const router = useRouter();
  const taskQuery = useTaskQuery(id);
  const updateTask = useUpdateTask();

  if (taskQuery.isPending) {
    return (
      <Screen>
        <LoadingState label="Загрузка задачи…" />
      </Screen>
    );
  }

  if (taskQuery.isError && !taskQuery.data) {
    if (isApiError(taskQuery.error) && taskQuery.error.status === 404) {
      return <TaskNotFound onBack={() => router.replace(routes.home)} />;
    }
    return (
      <Screen>
        <EmptyState
          icon="⚠️"
          title="Не удалось загрузить задачу"
          description={getErrorMessage(taskQuery.error)}
          actionLabel="Повторить"
          onAction={() => void taskQuery.refetch()}
        />
      </Screen>
    );
  }

  const task = taskQuery.data;
  if (!task) return <TaskNotFound onBack={() => router.replace(routes.home)} />;

  const handleSubmit = (input: CreateTaskInput) =>
    updateTask.mutate(
      { id: task.id, input },
      // Возвращаемся только после ответа сервера и обновления кэша (см. onSuccess в useUpdateTask).
      { onSuccess: () => (router.canGoBack() ? router.back() : router.replace(routes.taskDetails(task.id))) }
    );

  // 401 не показываем в форме: сессия уже завершена, сейчас откроется экран входа.
  const submitError =
    updateTask.isError && !(isApiError(updateTask.error) && updateTask.error.isUnauthorized)
      ? getErrorMessage(updateTask.error)
      : null;

  return (
    <Screen scroll>
      {/* key: форма заполняется из task один раз — при смене задачи создаём её заново. */}
      <TaskForm
        key={task.id}
        initialValues={task}
        submitLabel="Сохранить изменения"
        onSubmit={handleSubmit}
        isSubmitting={updateTask.isPending}
        submitError={submitError}
      />
    </Screen>
  );
}
