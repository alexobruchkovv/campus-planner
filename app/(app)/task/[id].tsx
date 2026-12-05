import React from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { getErrorMessage, isApiError } from '../../../src/api/client';
import TaskDetailsCard from '../../../src/components/task/TaskDetailsCard';
import TaskNotFound from '../../../src/components/task/TaskNotFound';
import AppButton from '../../../src/components/ui/AppButton';
import EmptyState from '../../../src/components/ui/EmptyState';
import LoadingState from '../../../src/components/ui/LoadingState';
import Screen from '../../../src/components/ui/Screen';
import { useDeleteTask, useUpdateTask } from '../../../src/features/tasks/useTaskMutations';
import { useTaskQuery } from '../../../src/features/tasks/useTasksQuery';
import { confirmAction, showRequestError } from '../../../src/services/dialogs';
import { routes, TaskRouteParams } from '../../../src/types/navigation';
import { getNextStatus } from '../../../src/utils/task';

export default function TaskDetailsScreen() {
  const { id } = useLocalSearchParams<TaskRouteParams>();
  const router = useRouter();
  const taskQuery = useTaskQuery(id);
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();

  // Экран могли открыть по прямой ссылке — тогда возвращаться некуда, идём к списку.
  const goBack = () => (router.canGoBack() ? router.back() : router.replace(routes.home));

  if (taskQuery.isPending) {
    return (
      <Screen>
        <LoadingState label="Загрузка задачи…" />
      </Screen>
    );
  }

  if (taskQuery.isError && !taskQuery.data) {
    // 404 — задачи нет (удалена или чужая). Остальные ошибки можно повторить.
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

  const isCompleted = task.status === 'completed';
  const isBusy = updateTask.isPending || deleteTask.isPending;

  const handleToggleStatus = () =>
    updateTask.mutate(
      { id: task.id, input: { status: getNextStatus(task.status) } },
      { onError: (error) => showRequestError('Не удалось изменить статус', error) }
    );

  const handleDelete = () =>
    confirmAction(
      {
        title: 'Удалить задачу?',
        message: `«${task.title}» будет удалена без возможности отмены.`,
        confirmLabel: 'Удалить',
        destructive: true,
      },
      () =>
        deleteTask.mutate(task.id, {
          onSuccess: goBack,
          onError: (error) => showRequestError('Не удалось удалить задачу', error),
        })
    );

  const toggleTitle = updateTask.isPending
    ? 'Сохранение…'
    : isCompleted
      ? 'Отметить как невыполненное'
      : 'Отметить как выполненное';

  return (
    <Screen scroll>
      <TaskDetailsCard task={task}>
        <AppButton title={toggleTitle} onPress={handleToggleStatus} disabled={isBusy} />
        <AppButton
          title="Редактировать"
          variant="secondary"
          onPress={() => router.push(routes.editTask(task.id))}
          disabled={isBusy}
        />
        <AppButton
          title={deleteTask.isPending ? 'Удаление…' : 'Удалить задачу'}
          variant="danger"
          onPress={handleDelete}
          disabled={isBusy}
        />
      </TaskDetailsCard>
    </Screen>
  );
}
