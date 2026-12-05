import React from 'react';
import { useRouter } from 'expo-router';
import { getErrorMessage, isApiError } from '../../../src/api/client';
import TaskForm from '../../../src/components/task/TaskForm';
import Screen from '../../../src/components/ui/Screen';
import { useCreateTask } from '../../../src/features/tasks/useTaskMutations';
import { routes } from '../../../src/types/navigation';
import { CreateTaskInput } from '../../../src/types/task';

export default function NewTaskScreen() {
  const router = useRouter();
  const createTask = useCreateTask();

  const handleSubmit = (input: CreateTaskInput) =>
    createTask.mutate(input, {
      // К списку возвращаемся, когда задача создана на сервере и список уже перезагружен.
      onSuccess: () => (router.canGoBack() ? router.back() : router.replace(routes.home)),
    });

  // 401 не показываем в форме: сессия уже завершена, сейчас откроется экран входа.
  const submitError =
    createTask.isError && !(isApiError(createTask.error) && createTask.error.isUnauthorized)
      ? getErrorMessage(createTask.error)
      : null;

  return (
    <Screen scroll>
      <TaskForm
        submitLabel="Создать задачу"
        onSubmit={handleSubmit}
        isSubmitting={createTask.isPending}
        submitError={submitError}
      />
    </Screen>
  );
}
