import { Alert, Platform } from 'react-native';
import { getErrorMessage, isApiError } from '../api/client';

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
}

/**
 * Диалог подтверждения. На iOS/Android — системный Alert,
 * в браузере — window.confirm, потому что Alert с кнопками там не работает.
 */
export function confirmAction(options: ConfirmOptions, onConfirm: () => void): void {
  const { title, message, confirmLabel, cancelLabel = 'Отмена', destructive = false } = options;

  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n\n${message}`)) onConfirm();
    return;
  }

  Alert.alert(title, message, [
    { text: cancelLabel, style: 'cancel' },
    { text: confirmLabel, style: destructive ? 'destructive' : 'default', onPress: onConfirm },
  ]);
}

/** Сообщение об ошибке с одной кнопкой «OK» (например, не удалось удалить задачу). */
export function showError(title: string, message: string): void {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
    return;
  }
  Alert.alert(title, message);
}

/**
 * Показывает ошибку запроса к серверу.
 * 401 не показываем: AuthContext уже завершил сессию, и пользователь сейчас окажется на экране входа.
 */
export function showRequestError(title: string, error: unknown): void {
  if (isApiError(error) && error.isUnauthorized) return;
  showError(title, getErrorMessage(error));
}
