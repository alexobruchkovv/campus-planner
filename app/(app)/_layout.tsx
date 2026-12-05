import React from 'react';
import { Redirect, Stack } from 'expo-router';
import { useAuth } from '../../src/hooks/useAuth';
import { useTheme } from '../../src/hooks/useTheme';
import { routes } from '../../src/types/navigation';

/**
 * Защищённая группа. Любой маршрут внутри (app) — в том числе открытый напрямую по ссылке,
 * например /task/123 — сначала проходит через этот layout. Без сессии отправляем на вход.
 * Корневой layout рендерит группы только после восстановления сессии, поэтому здесь isLoading уже false.
 */
export default function AppLayout() {
  const { isAuthenticated } = useAuth();
  const { colors } = useTheme();

  if (!isAuthenticated) return <Redirect href={routes.login} />;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.card },
        headerTintColor: colors.text,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Задачи' }} />
      <Stack.Screen name="task/new" options={{ title: 'Новая задача' }} />
      <Stack.Screen name="task/[id]" options={{ title: 'Детали задачи' }} />
      <Stack.Screen name="task/edit/[id]" options={{ title: 'Редактирование' }} />
      <Stack.Screen name="settings" options={{ title: 'Настройки' }} />
    </Stack>
  );
}
