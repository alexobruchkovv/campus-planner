import React from 'react';
import { Redirect, Stack } from 'expo-router';
import { useAuth } from '../../src/hooks/useAuth';
import { useTheme } from '../../src/hooks/useTheme';
import { routes } from '../../src/types/navigation';

/** Публичная группа: авторизованному пользователю здесь делать нечего — отправляем к задачам. */
export default function AuthLayout() {
  const { isAuthenticated } = useAuth();
  const { colors } = useTheme();

  if (isAuthenticated) return <Redirect href={routes.home} />;

  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.card },
        headerTintColor: colors.text,
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="login" options={{ title: 'Вход' }} />
    </Stack>
  );
}
