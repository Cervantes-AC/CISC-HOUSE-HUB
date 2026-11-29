import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../auth';
import { Button, CiscLogo } from '../components/ui';
import { API_CONFIGURED, API_URL } from '../config';
import { colors, fonts, radius } from '../theme';

export default function SignInScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = email.trim().length > 0 && password.length >= 8 && !busy;

  async function submit() {
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      await signIn(email, password);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SafeAreaView style={styles.screen}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {/* Scrolls so large text and a small screen never hide the button. */}
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            <CiscLogo size={96} />
            <Text style={styles.title}>CISC House Hub</Text>
            <Text style={styles.subtitle}>Sign in to check in to house events.</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.ribbon} />
            <View style={styles.form}>
              {!API_CONFIGURED && (
                <Text style={styles.warning}>
                  EXPO_PUBLIC_API_URL is not set. Add it to .env and restart Expo.
                </Text>
              )}

              <TextInput
                style={styles.input}
                accessibilityLabel="Email"
                placeholder="Email"
                placeholderTextColor={colors.inkSubtle}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="username"
                value={email}
                onChangeText={setEmail}
                editable={!busy}
              />
              <TextInput
                style={styles.input}
                accessibilityLabel="Password"
                placeholder="Password"
                placeholderTextColor={colors.inkSubtle}
                secureTextEntry
                autoCapitalize="none"
                textContentType="password"
                value={password}
                onChangeText={setPassword}
                onSubmitEditing={submit}
                editable={!busy}
              />

              {error && <Text style={styles.error}>{error}</Text>}

              <Button label="Sign in" onPress={() => void submit()} disabled={!canSubmit} busy={busy} />
            </View>
          </View>

          <Text style={styles.footer}>Server: {API_URL || 'not set'}</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  body: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 20 },
  brand: { alignItems: 'center', gap: 6 },
  title: { fontFamily: fonts.displayBold, fontSize: 28, color: colors.foreground, textAlign: 'center' },
  subtitle: { fontFamily: fonts.text, fontSize: 16, color: colors.mutedForeground, textAlign: 'center' },
  card: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.panel,
    overflow: 'hidden',
  },
  ribbon: { height: 6, backgroundColor: colors.field, borderBottomWidth: 2, borderBottomColor: colors.ciscYellow },
  form: { padding: 16, gap: 12 },
  warning: { fontFamily: fonts.text, color: colors.destructive, fontSize: 14 },
  input: {
    minHeight: 48,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radius.control,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: fonts.text,
    fontSize: 17,
    color: colors.foreground,
  },
  error: { fontFamily: fonts.text, color: colors.destructive, fontSize: 15 },
  footer: { fontFamily: fonts.text, color: colors.mutedForeground, fontSize: 13, textAlign: 'center' },
});
