import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from '../src/api/queryClient';
import { AuthProvider } from '../src/auth/AuthContext';
import { ThemeProvider } from '../src/context/ThemeContext';
import { useAuth } from '../src/hooks/useAuth';
import { useTheme } from '../src/hooks/useTheme';

// Один QueryClient на всё приложение. Создаётся на уровне модуля, а НЕ внутри компонента:
// `new QueryClient()` в теле функции пересоздавался бы при каждом рендере и терял кэш.
const queryClient = createQueryClient();

function RootLayoutNav() {
  const { theme, colors } = useTheme();
  const { isLoading } = useAuth();

  // Пока сессия восстанавливается, не показываем ни (auth), ни (app):
  // иначе пользователь на долю секунды увидит экран входа, а потом его «перекинет».
  if (isLoading) {
    return (
      <View style={[styles.splash, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Проверка сессии" />
      </View>
    );
  }

  return (
    <>
      <StatusBar style={theme === 'dark' ? 'light' : 'dark'} />
      {/* Заголовки рисуют вложенные Stack внутри групп; переадресацию делают их layout'ы. */}
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Screen name="(app)" />
        <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    // Корневой контейнер жестов: без него GestureDetector не получает касаний.
    // Он должен быть как можно выше в дереве и растянут на весь экран.
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider>
          {/* QueryClientProvider снаружи AuthProvider: при выходе AuthContext очищает кэш запросов. */}
          <QueryClientProvider client={queryClient}>
            <AuthProvider>
              <RootLayoutNav />
            </AuthProvider>
          </QueryClientProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  splash: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});
