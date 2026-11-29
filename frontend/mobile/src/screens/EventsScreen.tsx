import { FlatList, RefreshControl, StyleSheet, Text } from 'react-native';
import { useAuth } from '../auth';
import EventRow from '../components/EventRow';
import { EmptyState, ErrorState, Loading, StatusBadge } from '../components/ui';
import { loadUpcomingEvents } from '../events';
import { colors, fonts } from '../theme';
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
      ListEmptyComponent={<EmptyState title="No upcoming events" hint="Pull down to refresh." />}
      renderItem={({ item }) => (
        <EventRow
          event={item}
          status={
            item.status === 'ongoing' ? (
              <StatusBadge label="Happening now" tone="warn" />
            ) : (
              <StatusBadge label="Upcoming" tone="neutral" />
            )
          }
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, flexGrow: 1 },
  heading: { fontFamily: fonts.displayBold, fontSize: 28, color: colors.foreground, marginBottom: 4 },
});
