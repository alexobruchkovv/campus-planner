import React, { useEffect, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { getErrorMessage } from '../../src/api/client';
import SwipeableTaskCard from '../../src/components/task/SwipeableTaskCard';
import TaskProgress from '../../src/components/task/TaskProgress';
import TaskStatsBar from '../../src/components/task/TaskStatsBar';
import AppButton from '../../src/components/ui/AppButton';
import AppInput from '../../src/components/ui/AppInput';
import Card from '../../src/components/ui/Card';
import EmptyState from '../../src/components/ui/EmptyState';
import LoadingState from '../../src/components/ui/LoadingState';
import Screen from '../../src/components/ui/Screen';
import SegmentedControl, { SegmentOption } from '../../src/components/ui/SegmentedControl';
import UndoBar from '../../src/components/ui/UndoBar';
import {
  useCreateTask,
  useDeleteTask,
  usePendingTaskIds,
  useUpdateTask,
} from '../../src/features/tasks/useTaskMutations';
import { useTasksQuery } from '../../src/features/tasks/useTasksQuery';
import { useTheme } from '../../src/hooks/useTheme';
import { confirmAction, showRequestError } from '../../src/services/dialogs';
import { listAnimations, UNDO_TIMEOUT_MS } from '../../src/theme/motion';
import { fontSize, spacing } from '../../src/theme/spacing';
import { routes } from '../../src/types/navigation';
import { Task, TaskSortMode, TaskStatusFilter } from '../../src/types/task';
import {
  countTasks,
  getNextStatus,
  selectVisibleTasks,
  sortModeLabels,
  statusFilterLabels,
  taskSortModes,
  taskStatusFilters,
  taskToInput,
} from '../../src/utils/task';

const statusOptions: SegmentOption<TaskStatusFilter>[] = taskStatusFilters.map((status) => ({
  value: status,
  label: statusFilterLabels[status],
}));

const sortOptions: SegmentOption<TaskSortMode>[] = taskSortModes.map((mode) => ({
  value: mode,
  label: sortModeLabels[mode],
}));

/** Один и тот же пустой массив, чтобы useMemo не пересчитывался, пока данных нет. */
const NO_TASKS: Task[] = [];

export default function TaskListScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  // В Context больше нет задач: здесь только UI-состояние экрана (поиск, фильтр, плашка отмены).
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<TaskStatusFilter>('all');
  // ЛР №8, собственная функция: порядок списка — по приоритету или по сроку сдачи.
  const [sort, setSort] = useState<TaskSortMode>('priority');
  const [lastDeleted, setLastDeleted] = useState<DeletedTask | null>(null);
  // Отдельный флаг для pull-to-refresh: isRefetching стал бы true и после каждой мутации
  // (инвалидация тоже перезапрашивает список), и спиннер дёргался бы без жеста пользователя.
  const [isPullRefreshing, setIsPullRefreshing] = useState(false);

  // ---------- Серверные данные ----------

  // Все задачи — для счётчиков и прогресса (они не должны зависеть от выбранного фильтра).
  const allTasksQuery = useTasksQuery('all');
  // Задачи выбранного фильтра — сервер фильтрует сам: GET /tasks?status=… (доп. задание).
  // Для «Все» это тот же ключ кэша, поэтому второго запроса не будет.
  const listQuery = useTasksQuery(status);

  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTask();
  const createTask = useCreateTask();
  const pendingIds = usePendingTaskIds();

  const allTasks = allTasksQuery.data ?? NO_TASKS;
  const listTasks = listQuery.data ?? NO_TASKS;
  const stats = useMemo(() => countTasks(allTasks), [allTasks]);
  // Поиск и сортировка выполняются на клиенте.
  const visibleTasks = useMemo(
    () => selectVisibleTasks(listTasks, { search, status, sort }),
    [listTasks, search, status, sort]
  );
  // Пустое состояние собственной функции: сортировать по сроку нечего, если сроков нет ни у одной задачи.
  const noDueDates = sort === 'dueDate' && visibleTasks.length > 0 && visibleTasks.every((task) => !task.dueDate);

  // ---------- Действия ----------

  // Через 5 секунд плашка «Отменить» исчезает. Новое удаление меняет key — таймер перезапускается.
  useEffect(() => {
    if (!lastDeleted) return;
    const timer = setTimeout(() => setLastDeleted(null), UNDO_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [lastDeleted]);

  const handleToggleStatus = (id: string) => {
    if (pendingIds.has(id)) return; // предыдущий запрос по этой задаче ещё идёт
    const task = listTasks.find((item) => item.id === id);
    if (!task) return;
    updateTask.mutate(
      { id, input: { status: getNextStatus(task.status) } },
      { onError: (error) => showRequestError('Не удалось изменить статус', error) }
    );
  };

  const handleDelete = (task: Task) =>
    confirmAction(
      {
        title: 'Удалить задачу?',
        message: `«${task.title}» будет удалена. Отменить можно в течение 5 секунд.`,
        confirmLabel: 'Удалить',
        destructive: true,
      },
      () =>
        deleteTask.mutate(task.id, {
          // Плашку показываем только после ответа сервера: задача действительно удалена.
          onSuccess: () => setLastDeleted({ task, key: Date.now() }),
          onError: (error) => showRequestError('Не удалось удалить задачу', error),
        })
    );

  // Доп. задание ЛР №5 на сервере: «отмена» удаления = повторное создание задачи с теми же данными.
  // id и дата создания у неё будут новые — их назначает сервер.
  const handleUndo = () => {
    if (!lastDeleted) return;
    const { task } = lastDeleted;
    setLastDeleted(null);
    createTask.mutate(taskToInput(task), {
      onError: (error) => showRequestError('Не удалось вернуть задачу', error),
    });
  };

  const handleRefresh = async () => {
    setIsPullRefreshing(true);
    try {
      // refetch не бросает исключений: ошибка попадёт в состояние запроса и покажется на экране.
      await Promise.all(status === 'all' ? [listQuery.refetch()] : [listQuery.refetch(), allTasksQuery.refetch()]);
    } finally {
      setIsPullRefreshing(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setStatus('all');
  };

  // ---------- Состояния списка ----------

  const renderEmpty = () => {
    // 1. Первая загрузка: данных ещё нет ни в кэше, ни в подстановке.
    if (listQuery.isPending) return <LoadingState label="Загрузка задач…" />;

    // 2. Ошибка без данных: показываем текст и кнопку повторной попытки.
    if (listQuery.isError) {
      return (
        <EmptyState
          icon="⚠️"
          title="Не удалось загрузить задачи"
          description={getErrorMessage(listQuery.error)}
          actionLabel="Повторить"
          onAction={() => void listQuery.refetch()}
        />
      );
    }

    // 3. Пустой список: у пользователя на сервере нет ни одной задачи.
    if (allTasksQuery.isSuccess && allTasks.length === 0) {
      return (
        <EmptyState
          icon="📋"
          title="Список пока пуст"
          description="Добавьте первую задачу, чтобы ничего не забыть."
          actionLabel="Добавить задачу"
          onAction={() => router.push(routes.newTask)}
        />
      );
    }

    // 4. Задачи есть, но под фильтр или поиск ничего не подошло.
    return (
      <EmptyState
        icon="🔍"
        title="Ничего не найдено"
        description="Попробуйте изменить запрос или фильтр."
        actionLabel="Сбросить фильтры"
        onAction={resetFilters}
      />
    );
  };

  // Данные уже есть, но фоновое обновление не удалось — показываем старый список и предупреждение.
  const refreshFailed = listQuery.isError && listQuery.data !== undefined;

  return (
    <Screen padded={false}>
      <View style={styles.controls}>
        <View style={styles.headerRow}>
          <Text style={[styles.header, { color: colors.text }]}>Campus Planner</Text>
          <AppButton title="Настройки" variant="secondary" size="sm" onPress={() => router.push(routes.settings)} />
        </View>

        <TaskStatsBar stats={stats} />
        <TaskProgress stats={stats} />

        <AppButton title="+ Добавить задачу" onPress={() => router.push(routes.newTask)} style={styles.addButton} />

        <AppInput
          value={search}
          onChangeText={setSearch}
          placeholder="Поиск по названию или предмету"
          accessibilityLabel="Поиск задач"
          autoCorrect={false}
          clearButtonMode="while-editing"
          returnKeyType="search"
        />
        <SegmentedControl options={statusOptions} value={status} onChange={setStatus} />
        <SegmentedControl options={sortOptions} value={sort} onChange={setSort} />
        {noDueDates ? (
          <Text style={[styles.hint, { color: colors.subtitle }]}>
            Ни у одной задачи не указан срок сдачи — добавьте его при редактировании, и список выстроится по дедлайнам.
          </Text>
        ) : null}

        {refreshFailed ? (
          <Card style={[styles.banner, { borderColor: colors.warning }]}>
            <Text style={[styles.bannerText, { color: colors.text }]}>
              Не удалось обновить список: {getErrorMessage(listQuery.error)}
            </Text>
            <AppButton title="Повторить" variant="secondary" size="sm" onPress={() => void listQuery.refetch()} />
          </Card>
        ) : null}
      </View>

      <Animated.FlatList
        data={visibleTasks}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          // Layout-анимации появления/удаления (ЛР №4): карточка исчезает,
          // когда после успешного DELETE и инвалидации приходит новый список без неё.
          <Animated.View entering={listAnimations.entering} exiting={listAnimations.exiting}>
            {/* Свайп вправо — статус, влево — удаление с подтверждением (ЛР №5). */}
            <SwipeableTaskCard
              task={item}
              isBusy={pendingIds.has(item.id)}
              onOpen={(id) => router.push(routes.taskDetails(id))}
              onEdit={(id) => router.push(routes.editTask(id))}
              onToggleStatus={handleToggleStatus}
              onDelete={handleDelete}
            />
          </Animated.View>
        )}
        // Соседние карточки плавно сдвигаются на место удалённой.
        itemLayoutAnimation={listAnimations.layout}
        skipEnteringExitingAnimations
        ListEmptyComponent={renderEmpty}
        // Pull-to-refresh: потянуть список вниз → refetch.
        refreshControl={
          <RefreshControl
            refreshing={isPullRefreshing}
            onRefresh={handleRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
        // Пока видна плашка «Отменить», добавляем место снизу, чтобы она не закрывала последнюю карточку.
        contentContainerStyle={[styles.listContent, lastDeleted && styles.listContentWithUndo]}
        keyboardShouldPersistTaps="handled"
      />

      {lastDeleted && (
        <UndoBar
          key={lastDeleted.key}
          message={`Задача «${lastDeleted.task.title}» удалена`}
          duration={UNDO_TIMEOUT_MS}
          onUndo={handleUndo}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  controls: { paddingHorizontal: spacing.md, paddingTop: spacing.sm + spacing.xs },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm + spacing.xs,
  },
  header: { fontSize: fontSize.heading, fontWeight: '700' },
  addButton: { marginBottom: spacing.sm + spacing.xs },
  hint: { fontSize: fontSize.caption + 1, marginBottom: spacing.sm },
  banner: { gap: spacing.sm, marginTop: spacing.sm },
  bannerText: { fontSize: fontSize.body },
  listContent: { flexGrow: 1, paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  listContentWithUndo: { paddingBottom: 96 },
});

interface DeletedTask {
  /** Копия удалённой задачи — из неё создаём новую при «Отменить». */
  task: Task;
  /** Уникален для каждого удаления: перезапускает таймер и анимацию плашки. */
  key: number;
}
