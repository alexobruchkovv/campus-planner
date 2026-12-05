import * as SecureStore from 'expo-secure-store';

/**
 * Access token хранится ТОЛЬКО в SecureStore (Keychain на iOS, Keystore на Android).
 * В AsyncStorage, параметрах маршрута и логах его быть не должно.
 *
 * Ключ SecureStore может содержать только буквы, цифры и символы `.`, `-`, `_`,
 * поэтому вместо `@campus-planner/access-token` используем точку.
 */
const TOKEN_KEY = 'campus-planner.access-token';

export function saveToken(token: string): Promise<void> {
  return SecureStore.setItemAsync(TOKEN_KEY, token);
}

export function readToken(): Promise<string | null> {
  return SecureStore.getItemAsync(TOKEN_KEY);
}

export function removeToken(): Promise<void> {
  return SecureStore.deleteItemAsync(TOKEN_KEY);
}
