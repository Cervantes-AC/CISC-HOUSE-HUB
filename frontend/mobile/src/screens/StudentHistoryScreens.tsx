import { ScrollView, Text, View } from 'react-native';
import { Page, Row } from '../components/form';
import { Card, EmptyState, ErrorState, Loading, StatusBadge } from '../components/ui';
import { formatDateTime } from '../format';
import { listHouseAwards, listMyAttendance } from '../officer';
import { useLoad } from '../useLoad';
import { colors, fonts } from '../theme';

export function MyAttendanceScreen({ onBack }: { onBack: () => void }) {
  const { data, error, loading, reload } = useLoad(listMyAttendance);
  return (
    <Page title="My attendance" onBack={onBack}>
      {loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : !data || data.length === 0 ? (
        <EmptyState title="No check-ins yet" hint="Events you check in to will appear here." />
      ) : (
        <Card>
          {data.map((a) => (
            <Row
              key={a.id}
              title={a.event?.title ?? 'Event'}
              subtitle={`${a.event?.venue_name ?? ''} · ${formatDateTime(a.checked_in_at)}`}
              right={<StatusBadge label={a.method === 'manual' ? 'Recorded' : 'Checked in'} tone="ok" />}
            />
          ))}
        </Card>
      )}
    </Page>
  );
}

export function HousePointsScreen({ houseId, onBack }: { houseId: number; onBack: () => void }) {
  const { data, error, loading, reload } = useLoad(() => listHouseAwards(houseId));
  return (
    <Page title="House points" onBack={onBack}>
      {loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : !data || data.length === 0 ? (
        <EmptyState title="No points yet" />
      ) : (
        <ScrollView>
          <Card>
            {data.map((p) => (
              <Row
                key={p.id}
                title={p.remarks}
                subtitle={`${p.event?.title ?? p.rule?.name ?? 'Award'} · ${formatDateTime(p.awarded_at)}${p.voided_at ? ' · voided' : ''}`}
                right={
                  <View>
                    <Text style={{ fontFamily: fonts.displayBold, fontSize: 18, color: p.voided_at ? colors.mutedForeground : p.points < 0 ? colors.destructive : colors.primary }}>
                      {p.points > 0 ? `+${p.points}` : p.points}
                    </Text>
                  </View>
                }
              />
            ))}
          </Card>
        </ScrollView>
      )}
    </Page>
  );
}
