import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { useAuth } from '../auth';
import { Button, Card, ErrorState, HouseBadge, HouseStandard, Loading, StatusBadge } from '../components/ui';
import { isOpenNow, loadUpcomingEvents } from '../events';
import { formatDateTime } from '../format';
import { houseHeadline, placeLabel } from '../standings';
import { colors, fonts, houseTheme, radius } from '../theme';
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
  const headline = houseHeadline(data.rankings, houseId);
  // The ticket shows the event that is open for check-in, otherwise the next one.
  const ticket = data.events.find((e) => isOpenNow(e)) ?? data.events[0];
  const firstName = user.full_name.split(' ')[0];
  // Bars are true to scale; only the banners have a minimum length.
  const best = Math.max(0, ...data.rankings.map((r) => r.total_points));

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
    >
      <Text style={styles.greeting}>Hi, {firstName}</Text>

      {mine ? (
        <View style={styles.mine}>
          {headline ? (
            <>
              <Text style={styles.headline}>{headline.title}</Text>
              {headline.detail ? <Text style={styles.centered}>{headline.detail}</Text> : null}
            </>
          ) : null}
          <View style={styles.banner}>
            <HouseStandard name={mine.name} points={mine.total_points} place={placeLabel(mine, data.rankings)} />
          </View>
          {myHouse?.motto ? <Text style={styles.centered}>{myHouse.motto}</Text> : null}
        </View>
      ) : (
        <Card>
          <Text style={styles.sectionTitle}>No house yet</Text>
          <Text style={styles.muted}>
            Your account is not assigned to a house. Ask an administrator to assign you.
          </Text>
        </Card>
      )}

      <View style={styles.ticket}>
        {ticket ? (
          <>
            {ticket.status === 'ongoing' ? <StatusBadge label="Happening now" tone="warn" /> : null}
            <Text style={styles.ticketLead}>{isOpenNow(ticket) ? 'Check-in is open' : 'Next event'}</Text>
            <Text style={styles.ticketTitle}>{ticket.title}</Text>
            <Text style={styles.ticketMeta}>{ticket.venue_name}</Text>
            <Text style={styles.ticketMeta}>{formatDateTime(ticket.starts_at)}</Text>
          </>
        ) : (
          <Text style={styles.ticketTitle}>No upcoming events.</Text>
        )}
        {action ? (
          <>
            <View style={styles.tear} />
            <Button label={action.label} onPress={action.onPress} variant="onField" />
          </>
        ) : null}
      </View>

      <Text style={styles.sectionTitle}>House standings</Text>
      <Card style={styles.standings}>
        {data.rankings.length === 0 ? <Text style={styles.muted}>No houses yet.</Text> : null}
        {data.rankings.map((r) => {
          const apiColor = data.houses.find((h) => h.id === r.house_id)?.color_hex;
          const color = houseTheme(r.name)?.cloth ?? apiColor ?? colors.primary;
          return (
            <View key={r.house_id} style={styles.rank}>
              <View style={styles.rankLine}>
                <HouseBadge name={r.name} colorHex={color} strong={r.house_id === houseId} />
                <Text style={[styles.rankPoints, r.house_id === houseId && styles.bold]}>
                  {placeLabel(r, data.rankings)}, {r.total_points} pts
                </Text>
              </View>
              <View style={styles.track}>
                {r.total_points > 0 ? (
                  <View
                    style={[
                      styles.fill,
                      { width: `${(r.total_points / best) * 100}%`, backgroundColor: color },
                    ]}
                  />
                ) : null}
              </View>
            </View>
          );
        })}
      </Card>

      <Text style={styles.account}>{user.email}</Text>
      <Text style={styles.account}>{user.role === 'house_officer' ? 'House officer' : 'Student'}</Text>
      <Pressable accessibilityRole="button" style={styles.signOut} onPress={() => void signOut()}>
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14 },
  greeting: { fontFamily: fonts.displayBold, fontSize: 28, color: colors.foreground },
  mine: { alignItems: 'center', gap: 4 },
  headline: { fontFamily: fonts.display, fontSize: 21, color: colors.foreground, textAlign: 'center' },
  centered: { fontFamily: fonts.text, fontSize: 15, color: colors.mutedForeground, textAlign: 'center' },
  banner: { marginTop: 10, marginBottom: 6 },
  muted: { fontFamily: fonts.text, fontSize: 15, color: colors.mutedForeground },
  ticket: { backgroundColor: colors.field, borderRadius: radius.panel, padding: 16, gap: 4 },
  ticketLead: { fontFamily: fonts.semibold, fontSize: 15, color: colors.ciscYellow, marginTop: 4 },
  ticketTitle: { fontFamily: fonts.display, fontSize: 20, color: colors.fieldInk },
  ticketMeta: { fontFamily: fonts.text, fontSize: 15, color: colors.fieldDim },
  tear: { borderTopWidth: 1, borderStyle: 'dashed', borderColor: colors.fieldDim, marginVertical: 12 },
  sectionTitle: { fontFamily: fonts.display, fontSize: 19, color: colors.foreground },
  standings: { gap: 14 },
  rank: { gap: 6 },
  rankLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  rankPoints: { fontFamily: fonts.text, fontSize: 15, color: colors.foreground, fontVariant: ['tabular-nums'] },
  bold: { fontFamily: fonts.bold },
  track: { height: 8, borderRadius: radius.pill, backgroundColor: colors.surface3, overflow: 'hidden' },
  fill: { height: 8, borderRadius: radius.pill },
  account: { textAlign: 'center', fontFamily: fonts.text, color: colors.mutedForeground, fontSize: 14 },
  signOut: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  signOutText: { fontFamily: fonts.semibold, fontSize: 16, color: colors.destructive },
});
