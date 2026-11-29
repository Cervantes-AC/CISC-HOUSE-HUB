import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { StatusBadge, Card, EmptyState, ErrorState, Loading } from '../components/ui';
import { formatDate, formatDateTime } from '../format';
import { colors } from '../theme';
import type { Announcement, NotificationItem } from '../types';
import { useLoad } from '../useLoad';

type Tab = 'notifications' | 'announcements';

export default function InboxScreen() {
  const [tab, setTab] = useState<Tab>('notifications');

  return (
    <View style={styles.screen}>
      <Text style={styles.heading}>Inbox</Text>
      <View style={styles.segment}>
        {(['notifications', 'announcements'] as const).map((t) => (
          <Pressable accessibilityRole="tab"
            accessibilityState={{ selected: tab === t }}
            key={t}
            style={[styles.segmentItem, tab === t && styles.segmentActive]}
            onPress={() => setTab(t)}
          >
            <Text style={[styles.segmentText, tab === t && styles.segmentTextActive]}>
              {t === 'notifications' ? 'Notifications' : 'Announcements'}
            </Text>
          </Pressable>
        ))}
      </View>
      {tab === 'notifications' ? <Notifications /> : <Announcements />}
    </View>
  );
}

function Notifications() {
  const { data, error, loading, refreshing, reload, refresh } = useLoad(() =>
    api<NotificationItem[]>('/notifications?per_page=50'),
  );
  const [readIds, setReadIds] = useState<Set<number>>(new Set());

  if (loading) return <Loading />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;

  async function open(item: NotificationItem) {
    if (item.is_read || readIds.has(item.id)) return;
    setReadIds((s) => new Set(s).add(item.id));
    try {
      await api(`/notifications/${item.id}`, { method: 'PATCH', body: { read: true } });
    } catch {
      setReadIds((s) => {
        const next = new Set(s);
        next.delete(item.id);
        return next;
      });
    }
  }

  return (
    <FlatList
      data={data ?? []}
      keyExtractor={(n) => String(n.id)}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      ListEmptyComponent={<EmptyState title="No notifications yet" hint="Pull down to refresh." />}
      renderItem={({ item }) => {
        const unread = !item.is_read && !readIds.has(item.id);
        return (
          <Pressable accessibilityRole="button" onPress={() => void open(item)}>
            <Card style={unread ? styles.unreadCard : undefined}>
              <View style={styles.row}>
                {unread ? <View style={styles.dot} /> : null}
                <Text style={[styles.title, styles.flex]}>{item.title}</Text>
              </View>
              {item.body ? <Text style={styles.body}>{item.body}</Text> : null}
              <Text style={styles.muted}>{formatDateTime(item.scheduled_for ?? item.created_at)}</Text>
            </Card>
          </Pressable>
        );
      }}
    />
  );
}

function Announcements() {
  const { data, error, loading, refreshing, reload, refresh } = useLoad(() =>
    api<Announcement[]>('/announcements?per_page=50'),
  );

  if (loading) return <Loading />;
  if (error && !data) return <ErrorState message={error} onRetry={reload} />;

  return (
    <FlatList
      data={data ?? []}
      keyExtractor={(a) => String(a.id)}
      contentContainerStyle={styles.list}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      ListEmptyComponent={<EmptyState title="No announcements" hint="Pull down to refresh." />}
      renderItem={({ item }) => (
        <Card>
          {item.is_pinned ? <StatusBadge label="Pinned" tone="warn" /> : null}
          <Text style={styles.title}>{item.title}</Text>
          <Text style={styles.body}>{item.body}</Text>
          <Text style={styles.muted}>
            {item.house?.name ?? 'All houses'} · {formatDate(item.published_at)}
          </Text>
        </Card>
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  heading: { fontSize: 26, fontWeight: '700', color: colors.foreground, padding: 16, paddingBottom: 8 },
  segment: {
    flexDirection: 'row',
    marginHorizontal: 16,
    backgroundColor: colors.border,
    borderRadius: 10,
    padding: 3,
  },
  segmentItem: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
  segmentActive: { backgroundColor: colors.card },
  segmentText: { color: colors.mutedForeground, fontWeight: '600' },
  segmentTextActive: { color: colors.foreground },
  list: { padding: 16, gap: 12, flexGrow: 1 },
  unreadCard: { borderColor: colors.primary },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  title: { fontSize: 16, fontWeight: '600', color: colors.foreground },
  body: { fontSize: 14, color: colors.foreground },
  muted: { fontSize: 12, color: colors.mutedForeground },
});