import React, { useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import AppButton from '../../src/components/ui/AppButton';
import AppInput, { AppInputHandle } from '../../src/components/ui/AppInput';
import Card from '../../src/components/ui/Card';
import Screen from '../../src/components/ui/Screen';
import { isApiError } from '../../src/api/client';
import { useAuth } from '../../src/hooks/useAuth';
import { useTheme } from '../../src/hooks/useTheme';
import { fontSize, spacing } from '../../src/theme/spacing';

interface FieldErrors {
  login?: string;
  password?: string;
}

function validate(login: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!login.trim()) errors.login = 'Введите логин';
  if (!password.trim()) errors.password = 'Введите пароль';
  return errors;
}

function toMessage(error: unknown): string {
  if (isApiError(error)) {
    if (error.isUnauthorized) return 'Неверный логин или пароль.';
    return error.message;
  }
  return 'Не удалось войти. Попробуйте ещё раз.';
}

export default function LoginScreen() {
  const { signIn, restoreError, retryRestore } = useAuth();
  const { colors } = useTheme();
  const passwordRef = useRef<AppInputHandle>(null);

  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // setState асинхронный: два быстрых нажатия успели бы проскочить проверку isSubmitting.
  // ref меняется сразу, поэтому надёжно блокирует повторную отправку.
  const submittingRef = useRef(false);

  const handleSubmit = async () => {
    if (submittingRef.current) return;

    const errors = validate(login, password);
    setFieldErrors(errors);
    setFormError(null);
    if (errors.login || errors.password) return;

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      await signIn({ login, password });
      // Успех: layout группы (auth) сам перенаправит в (app), экран размонтируется.
    } catch (error) {
      setFormError(toMessage(error));
      submittingRef.current = false;
      setIsSubmitting(false);
    } finally {
      // Пароль не держим в состоянии дольше, чем нужно для одного запроса.
      setPassword('');
    }
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen scroll contentStyle={styles.content}>
        <Text style={[styles.title, { color: colors.text }]}>Campus Planner</Text>
        <Text style={[styles.subtitle, { color: colors.subtitle }]}>
          Войдите с учётной записью, выданной преподавателем.
        </Text>

        {restoreError ? (
          <Card style={[styles.banner, { borderColor: colors.warning }]}>
            <Text style={{ color: colors.text }}>Не удалось проверить сохранённую сессию: {restoreError}</Text>
            <AppButton title="Повторить проверку" variant="secondary" size="sm" onPress={retryRestore} />
          </Card>
        ) : null}

        <Card>
          <AppInput
            label="Логин"
            value={login}
            onChangeText={(text) => {
              setLogin(text);
              if (fieldErrors.login) setFieldErrors((prev) => ({ ...prev, login: undefined }));
            }}
            error={fieldErrors.login}
            placeholder="student01"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            textContentType="username"
            returnKeyType="next"
            editable={!isSubmitting}
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
          <AppInput
            ref={passwordRef}
            label="Пароль"
            value={password}
            onChangeText={(text) => {
              setPassword(text);
              if (fieldErrors.password) setFieldErrors((prev) => ({ ...prev, password: undefined }));
            }}
            error={fieldErrors.password}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="password"
            textContentType="password"
            returnKeyType="done"
            editable={!isSubmitting}
            onSubmitEditing={handleSubmit}
          />

          {formError ? (
            <Text style={[styles.formError, { color: colors.danger }]} accessibilityLiveRegion="polite">
              {formError}
            </Text>
          ) : null}

          <View>
            <AppButton title={isSubmitting ? 'Вход…' : 'Войти'} onPress={handleSubmit} disabled={isSubmitting} />
            {isSubmitting ? <ActivityIndicator style={styles.spinner} color={colors.onPrimary} /> : null}
          </View>
        </Card>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { justifyContent: 'center', gap: spacing.md },
  title: { fontSize: fontSize.subtitle + 10, fontWeight: '700', textAlign: 'center' },
  subtitle: { fontSize: fontSize.body, textAlign: 'center' },
  banner: { gap: spacing.sm },
  formError: { fontSize: fontSize.body, marginBottom: spacing.sm },
  spinner: { position: 'absolute', right: spacing.md, top: 0, bottom: 0 },
});
