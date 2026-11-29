import { useEffect, useState } from 'react';
import {
  BackHandler,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { useKeepAwake } from 'expo-keep-awake';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ApiError } from '../api';
import { useAuth } from '../auth';
import { StatusBadge, Card, EmptyState, ErrorState, Loading } from '../components/ui';
import { isOpenNow, loadQrToken, loadUpcomingEvents } from '../events';
import { formatDateTime, formatTimeRange } from '../format';
import { formatCheckinQr, formatShortCode } from '../qr';
import { colors } from '../theme';
import type { EventItem, QrToken } from '../types';
import { useLoad } from '../useLoad';

export default function ShowQrScreen({ onClose }: { onClose: () => void }) {
  const [event, setEvent] = useState<EventItem | null>(null);

  // Android back: from the code, go back to the event list; from the list, close.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (event) setEvent(null);
      else onClose();
      return true;
    });
    return () => sub.remove();
  }, [event, onClose]);

  if (event) return <QrDisplay event={event} onBack={() => setEvent(null)} />;
  return <EventPicker onPick={setEvent} onClose={onClose} />;
}

// ---- step 1: pick the event ----

function EventPicker({ onPick, onClose }: { onPick: (e: EventItem) => void; onClose: () => void }) {
  const { user } = useAuth();
  const houseId = user?.officer_house_id ?? null;

  const { data, error, loading, refreshing, reload, refresh } = useLoad(() =>
    loadUpcomingEvents(houseId),
  );

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" onPress={onClose} hitSlop={12}>
          <Text style={styles.topLink}>Close</Text>
        </Pressable>
      </View>

      {loading ? (
        <Loading />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : (
        <FlatList
          data={data ?? []}
          keyExtractor={(e) => String(e.id)}
          contentContainerStyle={styles.list}
          refreshing={refreshing}
          onRefresh={refresh}
          ListHeaderComponent={
            <View style={styles.header}>
              <Text style={styles.heading}>Show check-in QR</Text>
              <Text style={styles.muted}>Pick the event students are checking in to.</Text>
            </View>
          }
          ListEmptyComponent={<EmptyState title="No upcoming events" hint="Pull down to refresh." />}
          renderItem={({ item }) => (
            <Pressable accessibilityRole="button" onPress={() => onPick(item)}>
              <Card>
                <Text style={styles.eventTitle}>{item.title}</Text>
                <Text style={styles.muted}>{item.venue_name}</Text>
                <Text style={styles.muted}>{formatDateTime(item.starts_at)}</Text>
                <Text style={styles.muted}>{formatTimeRange(item.starts_at, item.ends_at)}</Text>
                {isOpenNow(item) ? (
                  <StatusBadge label="Check-in open" tone="ok" />
                ) : (
                  <StatusBadge label="Check-in not open" tone="neutral" />
                )}
              </Card>
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

// ---- step 2: show the QR and the code ----

function QrDisplay({ event, onBack }: { event: EventItem; onBack: () => void }) {
  useKeepAwake(); // the screen must stay on while students scan

  const { width } = useWindowDimensions();
  const qrSize = Math.min(width - 64, 300);

  const [code, setCode] = useState<QrToken | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());

  // Fetch the current code, then fetch the next one when it expires.
  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function refreshCode() {
      try {
        const next = await loadQrToken(event.id);
        if (cancelled) return;
        setCode(next);
        setProblem(null);
        const untilExpiry = new Date(next.expires_at).getTime() - Date.now();
        const delay = Math.min(Math.max(untilExpiry + 500, 2000), next.rotation_secs * 1000);
        timer = setTimeout(() => void refreshCode(), delay);
      } catch (error) {
        if (cancelled) return;
        if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
          setBlocked(
            error.status === 403
              ? 'You can only show the code for events your house takes part in.'
              : 'This event could not be found.',
          );
          return;
        }
        setProblem(error instanceof Error ? error.message : 'Could not refresh the code.');
        timer = setTimeout(() => void refreshCode(), 5000);
      }
    }

    void refreshCode();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [event.id]);

  // One tick a second drives the countdown.
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);

  const expiresAt = code ? new Date(code.expires_at).getTime() : 0;
  const secondsLeft = code ? Math.max(0, Math.ceil((expiresAt - now) / 1000)) : 0;
  const stale = code !== null && now > expiresAt + 1000;

  const opensAt = new Date(event.checkin_opens_at ?? event.starts_at).getTime();
  const closesAt = new Date(event.checkin_closes_at ?? event.ends_at).getTime();
  const notice =
    event.status !== 'scheduled' && event.status !== 'ongoing'
      ? 'This event is not open for check-in.'
      : now < opensAt
        ? `Check-in opens ${formatDateTime(new Date(opensAt).toISOString())}. Students cannot check in yet.`
        : now > closesAt
          ? 'Check-in has closed for this event.'
          : null;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.topBar}>
        <Pressable accessibilityRole="button" onPress={onBack} hitSlop={12}>
          <Text style={styles.topLink}>Change event</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={styles.display}>
        <Text style={styles.heading}>{event.title}</Text>
        <Text style={styles.muted}>{event.venue_name}</Text>

        {notice ? <Text style={styles.notice}>{notice}</Text> : null}

        {blocked ? (
          <Text style={styles.error}>{blocked}</Text>
        ) : !code ? (
          problem ? <Text style={styles.error}>{problem}</Text> : <Loading />
        ) : (
          <>
            <View style={[styles.qrBox, stale && styles.dim]}>
              <QRCode value={formatCheckinQr(code.event_id, code.token)} size={qrSize} ecl="M" />
            </View>

            <Text style={styles.codeLabel}>Can&apos;t scan? Type this code</Text>
            <Text style={[styles.shortCode, stale && styles.dim]}>
              {formatShortCode(code.short_code)}
            </Text>

            <Text style={styles.muted}>
              {stale ? 'Code expired' : `New code in ${secondsLeft}s`}
            </Text>
            {problem ? (
              <Text style={styles.error}>
                {stale
                  ? 'Cannot get a new code. Check your connection; retrying.'
                  : 'Connection problem. Retrying.'}
              </Text>
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  topBar: { paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row' },
  topLink: { color: colors.primary, fontSize: 16, fontWeight: '600' },
  list: { padding: 16, gap: 12, flexGrow: 1 },
  header: { gap: 4, marginBottom: 4 },
  heading: { fontSize: 26, fontWeight: '700', color: colors.foreground, textAlign: 'center' },
  eventTitle: { fontSize: 17, fontWeight: '600', color: colors.foreground },
  muted: { fontSize: 14, color: colors.mutedForeground, textAlign: 'center' },
  display: { padding: 16, gap: 12, alignItems: 'center' },
  notice: {
    alignSelf: 'stretch',
    backgroundColor: '#fef3c7',
    color: '#92400e',
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    textAlign: 'center',
  },
  qrBox: { backgroundColor: '#ffffff', padding: 16, borderRadius: 16, marginTop: 8 },
  codeLabel: { fontSize: 14, color: colors.mutedForeground, marginTop: 8 },
  shortCode: {
    fontSize: 48,
    fontWeight: '700',
    color: colors.foreground,
    letterSpacing: 6,
    fontVariant: ['tabular-nums'],
  },
  error: { color: colors.destructive, fontSize: 14, textAlign: 'center' },
  dim: { opacity: 0.3 },
});