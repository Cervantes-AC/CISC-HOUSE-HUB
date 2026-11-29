import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useAuth } from '../auth';
import { isOpenNow, loadUpcomingEvents } from '../events';
import { formatTimeRange } from '../format';
import { parseShortCode } from '../qr';
import type { CheckinCode } from '../qr';
import { colors, fonts, radius } from '../theme';
import { useLoad } from '../useLoad';
import { Button } from './ui';

/**
 * Check in without the camera: pick the event (automatic when only one is open),
 * then type the six-digit code shown under the QR at the venue.
 */
export default function ManualEntry({
  onSubmit,
  onDark,
}: {
  onSubmit: (code: CheckinCode) => void;
  onDark: boolean;
}) {
  const { user } = useAuth();
  const houseId = user?.student?.house?.house_id ?? null;

  const { data, error, loading, reload } = useLoad(async () =>
    (await loadUpcomingEvents(houseId)).filter((e) => isOpenNow(e)),
  );
  const [picked, setPicked] = useState<number | null>(null);
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  const open = data ?? [];
  const eventId = picked ?? (open.length === 1 ? open[0].id : null);
  // Over the camera the text sits on a dark scrim.
  const labelColor = onDark ? colors.card : colors.mutedForeground;

  function submit() {
    const code = parseShortCode(text);
    if (!code) {
      setProblem('Enter the 6-digit code shown at the event.');
      return;
    }
    if (eventId === null) {
      setProblem('Choose the event first.');
      return;
    }
    setProblem(null);
    onSubmit({ eventId, token: code });
  }

  return (
    <View style={styles.box}>
      <Text style={[styles.label, { color: labelColor }]}>Can&apos;t scan? Enter the 6-digit code</Text>

      {loading ? (
        <ActivityIndicator color={labelColor} />
      ) : error && !data ? (
        <Pressable accessibilityRole="button" onPress={reload} style={styles.retry}>
          <Text style={[styles.note, { color: labelColor }]}>Could not load events. Tap to retry.</Text>
        </Pressable>
      ) : open.length === 0 ? (
        <Text style={[styles.note, { color: labelColor }]}>
          No event is open for check-in right now.
        </Text>
      ) : open.length === 1 ? (
        <Text style={[styles.note, { color: labelColor }]}>Event: {open[0].title}</Text>
      ) : (
        <View style={styles.list}>
          {open.map((e) => (
            <Pressable accessibilityRole="button"
              accessibilityState={{ selected: eventId === e.id }}
              key={e.id}
              style={[styles.option, eventId === e.id && styles.optionSelected]}
              onPress={() => setPicked(e.id)}
            >
              <Text style={styles.optionTitle}>{e.title}</Text>
              <Text style={styles.optionTime}>{formatTimeRange(e.starts_at, e.ends_at)}</Text>
            </Pressable>
          ))}
        </View>
      )}

      <TextInput
        accessibilityLabel="6-digit check-in code"
        style={styles.input}
        placeholder="000 000"
        placeholderTextColor={colors.inkSubtle}
        keyboardType="number-pad"
        maxLength={7}
        value={text}
        onChangeText={setText}
        onSubmitEditing={submit}
      />
      {problem ? (
        <Text style={[styles.problem, { color: onDark ? colors.warningWash : colors.destructive }]}>
          {problem}
        </Text>
      ) : null}

      <Button
        label="Check in"
        onPress={submit}
        disabled={text.trim() === ''}
        variant={onDark ? 'onField' : 'primary'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignSelf: 'stretch', gap: 8 },
  label: { fontFamily: fonts.semibold, fontSize: 15, textAlign: 'center' },
  note: { fontFamily: fonts.text, fontSize: 15, textAlign: 'center' },
  retry: { minHeight: 44, justifyContent: 'center' },
  list: { gap: 6 },
  option: {
    minHeight: 44,
    backgroundColor: colors.card,
    borderWidth: 2,
    borderColor: colors.border,
    borderRadius: radius.control,
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  optionSelected: { borderColor: colors.primary, backgroundColor: colors.accent },
  optionTitle: { fontFamily: fonts.semibold, fontSize: 16, color: colors.foreground },
  optionTime: { fontFamily: fonts.text, fontSize: 14, color: colors.mutedForeground },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.input,
    borderRadius: radius.control,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: fonts.semibold,
    fontSize: 24,
    letterSpacing: 4,
    textAlign: 'center',
    color: colors.foreground,
  },
  problem: { fontFamily: fonts.text, fontSize: 14, textAlign: 'center' },
});
