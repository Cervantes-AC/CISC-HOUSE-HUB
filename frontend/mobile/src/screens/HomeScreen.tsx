import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { useAuth } from '../auth';
import { StatusBadge, Card, ErrorState, Loading } from '../components/ui';
import { loadUpcomingEvents } from '../events';
import { formatDateTime } from '../format';
import { colors } from '../theme';
import type { EventItem, House, Ranking } from '../types';
import { useLoad } from '../useLoad';

interface HomeData {
  rankings: Ranking[];
  houses: House[];
  events: EventItem[];
}

export default function HomeScreen({
  action,
}: {
  action?: { label: string; onPress: () => void };
}) {
  const { user, signOut } = useAuth();
  const houseId = user?.student?.house?.house_id ?? user?.officer_house_id ?? null;

  const { data, error, loading, refreshing, reload, refresh } = useLoad<HomeData>(async () => {
    const [rankings, houses, events] = await Promise.all([
      api<Ranking[]>('/rankings'),
      api<House[]>('/houses'),
      loadUpcomingEvents(houseId),
    ]);
    return { rankings, houses, events };
  });

  if (loading) return <Loading />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;
  if (!data || !user) return null;

  const mine = data.rankings.find((r) => r.house_id === houseId);
  const myHouse = data.houses.find((h) => h.id === houseId);
  const accent = myHouse?.color_hex ?? colors.primary;
  const next = data.events[0];
  const firstName = user.full_name.split(' ')[0];

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
    >
      <Text style={styles.greeting}>Hi, {firstName}</Text>

      {mine ? (
        <Card style={{ borderLeftWidth: 6, borderLeftColor: accent }}>
          <Text style={styles.label}>Your house</Text>
          <Text style={styles.houseName}>{mine.name}</Text>
          {myHouse?.motto ? <Text style={styles.muted}>{myHouse.motto}</Text> : null}
          <View style={styles.statsRow}>
            <View>
              <Text style={styles.statValue}>#{mine.rank}</Text>
              <Text style={styles.muted}>Rank</Text>
            </View>
            <View>
              <Text style={styles.statValue}>{mine.total_points}</Text>
              <Text style={styles.muted}>Points</Text>
            </View>
          </View>
        </Card>
      ) : (
        <Card>
          <Text style={styles.houseName}>No house yet</Text>
          <Text style={styles.muted}>
            Your account is not assigned to a house. Ask an administrator to assign you.
          </Text>
        </Card>
      )}

      {action ? (
        <Pressable accessibilityRole="button" style={styles.checkIn} onPress={action.onPress}>
          <Text style={styles.checkInText}>{action.label}</Text>
        </Pressable>
      ) : null}

      <Text style={styles.sectionTitle}>Next event</Text>
      {next ? (
        <Card>
          <Text style={styles.eventTitle}>{next.title}</Text>
          <Text style={styles.muted}>{next.venue_name}</Text>
          <Text style={styles.muted}>{formatDateTime(next.starts_at)}</Text>
          {next.status === 'ongoing' ? <StatusBadge label="Happening now" tone="warn" /> : null}
        </Card>
      ) : (
        <Card>
          <Text style={styles.muted}>No upcoming events.</Text>
        </Card>
      )}

      <Text style={styles.sectionTitle}>House standings</Text>
      <Card>
        {data.rankings.map((r) => (
          <View key={r.house_id} style={styles.rankRow}>
            <Text style={[styles.rankNo, r.house_id === houseId && styles.bold]}>#{r.rank}</Text>
            <Text style={[styles.rankName, r.house_id === houseId && styles.bold]}>{r.name}</Text>
            <Text style={[styles.rankPoints, r.house_id === houseId && styles.bold]}>
              {r.total_points} pts
            </Text>
          </View>
        ))}
      </Card>

      <Text style={styles.account}>
        {user.email} · {user.role}
      </Text>
      <Text accessibilityRole="button" style={styles.signOut} onPress={() => void signOut()}>
        Sign out
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12 },
  greeting: { fontSize: 26, fontWeight: '700', color: colors.foreground },
  label: { fontSize: 12, color: colors.mutedForeground, textTransform: 'uppercase' },
  houseName: { fontSize: 24, fontWeight: '700', color: colors.foreground },
  muted: { fontSize: 14, color: colors.mutedForeground },
  statsRow: { flexDirection: 'row', gap: 32, marginTop: 8 },
  statValue: { fontSize: 28, fontWeight: '700', color: colors.foreground },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.foreground, marginTop: 8 },
  eventTitle: { fontSize: 17, fontWeight: '600', color: colors.foreground },
  rankRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: 12 },
  rankNo: { width: 36, fontSize: 15, color: colors.mutedForeground },
  rankName: { flex: 1, fontSize: 15, color: colors.foreground },
  rankPoints: { fontSize: 15, color: colors.foreground },
  bold: { fontWeight: '700' },
  account: { textAlign: 'center', color: colors.mutedForeground, fontSize: 12, marginTop: 16 },
  signOut: {
    textAlign: 'center',
    color: colors.destructive,
    fontWeight: '600',
    fontSize: 15,
    padding: 8,
  },
  checkIn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  checkInText: { color: colors.primaryForeground, fontSize: 17, fontWeight: '700' },
});