import React, { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import AppButton from '../../src/components/ui/AppButton';
import Card from '../../src/components/ui/Card';
import Screen from '../../src/components/ui/Screen';
import SegmentedControl, { SegmentOption } from '../../src/components/ui/SegmentedControl';
import { useAuth } from '../../src/hooks/useAuth';
import { useTheme } from '../../src/hooks/useTheme';
import { confirmAction } from '../../src/services/dialogs';
import { ThemeMode } from '../../src/theme/colors';
import { fontSize, spacing } from '../../src/theme/spacing';

const themeOptions: SegmentOption<ThemeMode>[] = [
  { value: 'light', label: 'Светлая' },
  { value: 'dark', label: 'Тёмная' },
];

export default function SettingsScreen() {
  const { theme, setTheme, colors } = useTheme();
  const { user, signOut } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);

  const handleSignOut = () =>
    confirmAction(
      {
        title: 'Выйти из аккаунта?',
        message: 'Для продолжения работы потребуется снова войти.',
        confirmLabel: 'Выйти',
        destructive: true,
      },
      async () => {
        setIsSigningOut(true);
        // signOut удаляет токен из SecureStore и очищает user/accessToken.
        // Экран входа откроет layout группы (app), увидев, что сессии больше нет.
        await signOut();
      }
    );

  return (
    <Screen scroll contentStyle={styles.content}>
      <Card>
        <Text style={[styles.header, { color: colors.text }]}>Тема оформления</Text>
        <SegmentedControl options={themeOptions} value={theme} onChange={setTheme} />
        <Text style={{ color: colors.subtitle }}>Тема применяется сразу и запоминается на устройстве.</Text>
      </Card>

      <Card style={styles.account}>
        <Text style={[styles.header, { color: colors.text }]}>Аккаунт</Text>
        {user ? (
          <>
            <Text style={[styles.name, { color: colors.text }]}>{user.name}</Text>
            <Text style={{ color: colors.subtitle }}>Логин: {user.login}</Text>
          </>
        ) : null}
        <AppButton title="Выйти" variant="danger" onPress={handleSignOut} disabled={isSigningOut} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  header: { fontSize: fontSize.subtitle + 2, fontWeight: '700', marginBottom: spacing.sm + spacing.xs },
  account: { gap: spacing.xs },
  name: { fontSize: fontSize.body + 1, fontWeight: '600' },
});
