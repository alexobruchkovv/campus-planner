import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { useTheme } from '../../hooks/useTheme';
import { fontSize, spacing } from '../../theme/spacing';
import { CreateTaskInput, TaskDraft, TaskDraftErrors, TaskPriority } from '../../types/task';
import { draftToInput, hasErrors, inputToDraft, priorityLabels, taskPriorities, validateTaskDraft } from '../../utils/task';
import AppButton from '../ui/AppButton';
import AppInput from '../ui/AppInput';
import Card from '../ui/Card';
import SegmentedControl, { SegmentOption } from '../ui/SegmentedControl';

interface TaskFormProps {
  initialValues?: Partial<CreateTaskInput>;
  submitLabel: string;
  onSubmit: (input: CreateTaskInput) => void;
  /** Идёт запрос к серверу: кнопка показывает «Сохранение…», поля заблокированы. */
  isSubmitting?: boolean;
  /** Ошибка сервера после неудачной отправки (сеть, 400, 500). */
  submitError?: string | null;
}

const priorityOptions: SegmentOption<TaskPriority>[] = taskPriorities.map((priority) => ({
  value: priority,
  label: priorityLabels[priority],
}));

export default function TaskForm({
  initialValues,
  submitLabel,
  onSubmit,
  isSubmitting = false,
  submitError,
}: TaskFormProps) {
  const { colors } = useTheme();
  const [draft, setDraft] = useState<TaskDraft>(() => inputToDraft(initialValues));
  const [errors, setErrors] = useState<TaskDraftErrors>({});

  // isSubmitting приходит из useMutation и обновляется только после ре-рендера:
  // два быстрых нажатия успели бы отправить задачу дважды. ref блокирует сразу.
  const lockRef = useRef(false);
  useEffect(() => {
    if (!isSubmitting) lockRef.current = false; // запрос завершился (обычно ошибкой) — можно пробовать снова
  }, [isSubmitting]);

  const setField = <K extends keyof TaskDraft>(field: K, value: TaskDraft[K]) => {
    setDraft((prev) => ({ ...prev, [field]: value }));
    // Ошибка поля исчезает, как только пользователь начинает его исправлять.
    if (field in errors) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleSubmit = () => {
    if (lockRef.current || isSubmitting) return;
    const nextErrors = validateTaskDraft(draft);
    setErrors(nextErrors);
    if (hasErrors(nextErrors)) return;
    lockRef.current = true;
    onSubmit(draftToInput(draft));
  };

  return (
    <Card>
      <AppInput
        label="Название задачи"
        value={draft.title}
        onChangeText={(text) => setField('title', text)}
        placeholder="Например: Подготовить доклад"
        error={errors.title}
        editable={!isSubmitting}
      />
      <AppInput
        label="Предмет"
        value={draft.subject}
        onChangeText={(text) => setField('subject', text)}
        placeholder="Например: Сети ЭВМ"
        error={errors.subject}
        editable={!isSubmitting}
      />
      <AppInput
        label="Срок сдачи (необязательно)"
        value={draft.dueDate}
        onChangeText={(text) => setField('dueDate', text)}
        placeholder="ГГГГ-ММ-ДД"
        keyboardType="numbers-and-punctuation"
        maxLength={10}
        error={errors.dueDate}
        hint="Например: 2026-12-01"
        editable={!isSubmitting}
      />
      <SegmentedControl
        label="Приоритет"
        options={priorityOptions}
        value={draft.priority}
        onChange={(priority) => setField('priority', priority)}
      />

      {submitError ? (
        <Text style={[styles.submitError, { color: colors.danger }]} accessibilityLiveRegion="polite">
          {submitError}
        </Text>
      ) : null}

      <AppButton
        title={isSubmitting ? 'Сохранение…' : submitLabel}
        onPress={handleSubmit}
        disabled={isSubmitting}
        style={styles.submit}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  submit: { marginTop: spacing.xs },
  submitError: { fontSize: fontSize.body, marginBottom: spacing.sm },
});
