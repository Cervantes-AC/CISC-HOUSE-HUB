import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { formatDateTime, formatDayParts, formatTimeRange } from '../format';
import { colors, fonts, radius } from '../theme';
import type { EventItem } from '../types';

/** One line of an event agenda: the date block, the details, then its status. */
export default function EventRow({ event, status }: { event: EventItem; status: ReactNode }) {
  const date = formatDayParts(event.starts_at);
  return (
    <View style={styles.row}>
      {date ? (
        <View style={styles.date} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
          <Text style={styles.day}>{date.day}</Text>
          <Text style={styles.month}>{date.month}</Text>
        </View>
      ) : null}
      <View style={styles.details}>
        <Text style={styles.title}>{event.title}</Text>
        <Text style={styles.meta}>{event.venue_name}</Text>
        <Text style={styles.meta}>{formatDateTime(event.starts_at)}</Text>
        <Text style={styles.meta}>{formatTimeRange(event.starts_at, event.ends_at)}</Text>
        <View style={styles.status}>{status}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 14,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  date: {
    alignSelf: 'flex-start',
    minWidth: 52,
    paddingVertical: 6,
    paddingHorizontal: 8,
    alignItems: 'center',
    borderRadius: radius.control,
    backgroundColor: colors.field,
  },
  day: { fontFamily: fonts.displayBold, fontSize: 22, color: colors.fieldInk },
  month: { fontFamily: fonts.semibold, fontSize: 13, color: colors.fieldDim },
  details: { flex: 1, gap: 2 },
  title: { fontFamily: fonts.display, fontSize: 18, color: colors.foreground },
  meta: { fontFamily: fonts.text, fontSize: 15, color: colors.mutedForeground },
  status: { marginTop: 6 },
});
