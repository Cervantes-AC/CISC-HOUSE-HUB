import { FlatList, RefreshControl, StyleSheet, Text } from 'react-native';
import { useAuth } from '../auth';
import { StatusBadge, Card, EmptyState, ErrorState, Loading } from '../components/ui';
import { loadUpcomingEvents } from '../events';
import { formatDateTime, formatTimeRange } from '../format';
import { colors } from '../theme';
import { useLoad } from '../useLoad';

export default function EventsScreen() {
  const { user } = useAuth();
  const houseId = user?.student?.house?.house_id ?? user?.officer_house_id ?? null;

  const { data, error, loading, refreshing, reload, refresh } = useLoad(() =>
    loadUpcomingEvents(houseId),
  );

  if (loading) return <Loading />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;

  return (
    <FlatList
      data={data ?? []}
      keyExtractor={(e) => String(e.id)}
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      ListHeaderComponent={<Text style={styles.heading}>Upcoming events</Text>}
      ListEmptyComponent={
        <EmptyState title="No upcoming events" hint="Pull down to refresh." />
      }
      renderItem={({ item }) => (
        <Card style={styles.card}>
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.muted}>{item.venue_name}</Text>
          <Text style={styles.muted}>{formatDateTime(item.starts_at)}</Text>
          <Text style={styles.muted}>{formatTimeRange(item.starts_at, item.ends_at)}</Text>
          {item.status === 'ongoing' ? (
            <StatusBadge label="Happening now" tone="warn" />
          ) : (
            <StatusBadge label="Upcoming" tone="neutral" />
          )}
        </Card>
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 12, flexGrow: 1 },
  heading: { fontSize: 26, fontWeight: '700', color: colors.foreground, marginBottom: 4 },
  card: { gap: 4 },
  title: { fontSize: 17, fontWeight: '600', color: colors.foreground },
  muted: { fontSize: 14, color: colors.mutedForeground },
});