import { useCallback, useState } from 'react';
import type { ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import type { KeyboardTypeOptions } from 'react-native';
import { Button } from './ui';
import { colors, fonts, radius } from '../theme';

export function TextField({
  label,
  value,
  onChangeText,
  error,
  hint,
  multiline = false,
  secure = false,
  keyboardType,
  autoCapitalize = 'sentences',
}: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  error?: string;
  hint?: string;
  multiline?: boolean;
  secure?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words';
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        multiline={multiline}
        secureTextEntry={secure}
        keyboardType={keyboardType}
        autoCapitalize={secure ? 'none' : autoCapitalize}
        autoCorrect={false}
        placeholderTextColor={colors.mutedForeground}
        style={[styles.input, multiline && styles.multiline, error ? styles.inputError : null]}
      />
      {error ? <Text style={styles.error}>{error}</Text> : hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

/** Value is "YYYY-MM-DD HH:mm" (the Manila wall-clock the forms already use); the picker edits it as plain local fields. */
export function DateTimeField({ label, value, onChange, error }: { label: string; value: string; onChange: (v: string) => void; error?: string }) {
  const [iosOpen, setIosOpen] = useState(false);
  const m = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2})$/.exec(value);
  const date = m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) : new Date();
  const p2 = (n: number) => String(n).padStart(2, '0');
  const emit = (d: Date) => onChange(`${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())} ${p2(d.getHours())}:${p2(d.getMinutes())}`);
  const open = () => {
    if (Platform.OS !== 'android') return setIosOpen((o) => !o);
    // Android has no combined picker: date first, then time.
    DateTimePickerAndroid.open({ value: date, mode: 'date', onChange: (_, d) => {
      if (!d) return;
      DateTimePickerAndroid.open({ value: d, mode: 'time', is24Hour: true, onChange: (__, t) => t && emit(t) });
    } });
  };
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={open} style={[styles.input, error ? styles.inputError : null]}>
        <Text style={{ fontFamily: fonts.text, color: m ? colors.foreground : colors.mutedForeground }}>{m ? value : 'Pick date and time'}</Text>
      </Pressable>
      {iosOpen ? <DateTimePicker value={date} mode="datetime" display="inline" onChange={(_, d) => d && emit(d)} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

/** A page inside the More tab: a back button, a title, and scrolling content. */
export function Page({ title, onBack, children }: { title: string; onBack: () => void; children: ReactNode }) {
  return (
    <View style={styles.page}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={styles.back}>
        <Text style={styles.backText}>‹ Back</Text>
      </Pressable>
      <ScrollView contentContainerStyle={styles.pageBody} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{title}</Text>
        {children}
      </ScrollView>
    </View>
  );
}

export function Row({
  title,
  subtitle,
  right,
  onPress,
}: {
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
}) {
  const content = (
    <View style={styles.row}>
      <View style={styles.rowText}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title} onPress={onPress}>
      {content}
    </Pressable>
  ) : (
    content
  );
}

export function Notice({ tone, text }: { tone: 'ok' | 'err'; text: string }) {
  return (
    <View accessibilityRole={tone === 'err' ? 'alert' : undefined} style={[styles.notice, tone === 'err' ? styles.noticeErr : styles.noticeOk]}>
      <Text style={[styles.noticeText, { color: tone === 'err' ? colors.destructive : colors.accentForeground }]}>{text}</Text>
    </View>
  );
}

/** Asks for a reason before a change that is kept in the audit trail. */
export function ReasonPrompt({
  title,
  confirmLabel,
  busy,
  onConfirm,
  onCancel,
  check,
}: {
  title: string;
  confirmLabel: string;
  busy: boolean;
  onConfirm: (reason: string) => void;
  onCancel: () => void;
  check: (text: string) => { ok: true; value: string } | { ok: false; error: string };
}) {
  const [text, setText] = useState('');
  const [error, setError] = useState<string | undefined>();
  return (
    <View style={styles.prompt}>
      <Text style={styles.rowTitle}>{title}</Text>
      <TextField label="Reason" value={text} onChangeText={setText} error={error} />
      <View style={styles.buttons}>
        <Button
          label={confirmLabel}
          busy={busy}
          onPress={() => {
            const result = check(text);
            if (!result.ok) return setError(result.error);
            setError(undefined);
            onConfirm(result.value);
          }}
        />
        <Button label="Cancel" variant="secondary" disabled={busy} onPress={onCancel} />
      </View>
    </View>
  );
}

/** Says what will happen and asks before a change that cannot be taken back. */
export function ConfirmPrompt({
  title,
  message,
  confirmLabel,
  busy = false,
  danger = false,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  busy?: boolean;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <View accessibilityRole="alert" style={[styles.prompt, danger && { borderColor: colors.destructive }]}>
      <Text style={styles.rowTitle}>{title}</Text>
      <Text style={styles.rowSubtitle}>{message}</Text>
      <View style={styles.buttons}>
        <Button label={confirmLabel} busy={busy} onPress={onConfirm} />
        <Button label="Cancel" variant="secondary" disabled={busy} onPress={onCancel} />
      </View>
    </View>
  );
}

/** Runs one request at a time, and keeps its failure message for the screen to show. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const run = useCallback(async (work: () => Promise<unknown>, success: string): Promise<boolean> => {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      await work();
      setDone(success);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
      return false;
    } finally {
      setBusy(false);
    }
  }, []);

  return { busy, error, done, run, clear: () => { setError(null); setDone(null); } };
}

const styles = StyleSheet.create({
  field: { gap: 4 },
  label: { fontFamily: fonts.semibold, fontSize: 15, color: colors.foreground },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radius.control,
    backgroundColor: colors.card,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontFamily: fonts.text,
    fontSize: 16,
    color: colors.foreground,
  },
  multiline: { minHeight: 110, textAlignVertical: 'top' },
  inputError: { borderColor: colors.destructive },
  error: { fontFamily: fonts.text, fontSize: 14, color: colors.destructive },
  hint: { fontFamily: fonts.text, fontSize: 14, color: colors.mutedForeground },
  page: { flex: 1 },
  back: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center' },
  backText: { fontFamily: fonts.semibold, fontSize: 17, color: colors.primary },
  pageBody: { padding: 16, paddingTop: 0, gap: 14 },
  title: { fontFamily: fonts.displayBold, fontSize: 26, color: colors.foreground },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontFamily: fonts.display, fontSize: 17, color: colors.foreground },
  rowSubtitle: { fontFamily: fonts.text, fontSize: 15, color: colors.mutedForeground },
  notice: { borderRadius: radius.control, padding: 12 },
  noticeOk: { backgroundColor: colors.accent },
  noticeErr: { backgroundColor: colors.warningWash },
  noticeText: { fontFamily: fonts.semibold, fontSize: 15 },
  prompt: { gap: 10, padding: 12, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface2 },
  buttons: { gap: 8 },
});
