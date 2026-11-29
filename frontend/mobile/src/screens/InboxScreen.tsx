import { useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { EmptyState, ErrorState, Loading, StatusBadge } from '../components/ui';
import { formatDate, formatDateTime } from '../format';
import { colors, fonts, radius } from '../theme';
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
          <Pressable
            accessibilityRole="button"
            accessibilityHint={unread ? 'Marks this notification as read' : undefined}
            onPress={() => void open(item)}
            style={[styles.item, unread && styles.unread]}
          >
            <View style={styles.row}>
              {unread ? <View style={styles.dot} accessibilityLabel="Unread" accessible /> : null}
              <Text style={[styles.title, styles.flex, unread && styles.titleUnread]}>{item.title}</Text>
            </View>
            {item.body ? <Text style={styles.body}>{item.body}</Text> : null}
            <Text style={styles.muted}>{formatDateTime(item.scheduled_for ?? item.created_at)}</Text>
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
        <View style={styles.item}>
          {item.is_pinned ? <StatusBadge label="Pinned" tone="warn" /> : null}
          <Text style={[styles.title, styles.titleUnread]}>{item.title}</Text>
          <Text style={styles.body}>{item.body}</Text>
          <Text style={styles.muted}>
            {item.house?.name ?? 'All houses'}, {formatDate(item.published_at)}
          </Text>
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  heading: { fontFamily: fonts.displayBold, fontSize: 28, color: colors.foreground, padding: 16, paddingBottom: 8 },
  segment: {
    flexDirection: 'row',
    marginHorizontal: 16,
    backgroundColor: colors.surface3,
    borderRadius: radius.panel,
    padding: 3,
  },
  segmentItem: {
    flex: 1,
    minHeight: 44,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.control,
  },
  segmentActive: { backgroundColor: colors.card },
  segmentText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.mutedForeground, textAlign: 'center' },
  segmentTextActive: { color: colors.foreground },
  list: { padding: 16, flexGrow: 1 },
  item: { paddingVertical: 14, paddingHorizontal: 8, gap: 4, borderBottomWidth: 1, borderBottomColor: colors.border },
  unread: { backgroundColor: colors.accent },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  flex: { flex: 1 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  title: { fontFamily: fonts.text, fontSize: 17, color: colors.foreground },
  titleUnread: { fontFamily: fonts.bold },
  body: { fontFamily: fonts.text, fontSize: 15, color: colors.foreground },
  muted: { fontFamily: fonts.text, fontSize: 13, color: colors.mutedForeground },
});
