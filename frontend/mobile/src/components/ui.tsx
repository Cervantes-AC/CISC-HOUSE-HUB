import type { ReactNode } from 'react';
import { ActivityIndicator, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import Svg, { Polygon } from 'react-native-svg';
import { colors, fonts, houseTheme, radius } from '../theme';

const CRESTS = {
  java: require('../../assets/branding/house-java-crest.webp'),
  python: require('../../assets/branding/house-python-crest.webp'),
  perl: require('../../assets/branding/house-perl-crest.webp'),
};

export function Loading() {
  return (
    <View style={styles.center}>
      <ActivityIndicator size="large" color={colors.primary} />
    </View>
  );
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled = false,
  busy = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'onField';
  disabled?: boolean;
  busy?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, busy }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, styles[variant], (pressed || disabled) && styles.faded, style]}
    >
      {busy ? (
        <ActivityIndicator color={variant === 'primary' ? colors.primaryForeground : colors.primary} />
      ) : (
        <Text style={[styles.buttonText, styles[`${variant}Text`]]}>{label}</Text>
      )}
    </Pressable>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={styles.center}>
      <Text style={styles.errorText}>{message}</Text>
      <Button label="Try again" onPress={onRetry} />
    </View>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <View style={styles.center}>
      <Text style={styles.emptyTitle}>{title}</Text>
      {hint ? <Text style={styles.emptyHint}>{hint}</Text> : null}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

const TONES = {
  warn: { backgroundColor: colors.warningWash, color: colors.warning },
  ok: { backgroundColor: colors.accent, color: colors.accentForeground },
  neutral: { backgroundColor: colors.surface3, color: colors.mutedForeground },
};

export function StatusBadge({ label, tone }: { label: string; tone: keyof typeof TONES }) {
  return (
    <View style={[styles.status, { backgroundColor: TONES[tone].backgroundColor }]}>
      <Text style={[styles.statusText, { color: TONES[tone].color }]}>{label}</Text>
    </View>
  );
}

/** A house-coloured diamond and the name: never colour alone. */
export function HouseBadge({
  name,
  colorHex,
  strong = false,
}: {
  name: string;
  colorHex?: string | null;
  strong?: boolean;
}) {
  const color = colorHex ?? houseTheme(name)?.cloth ?? colors.primary;
  return (
    <View style={styles.houseBadge}>
      <View style={[styles.diamond, { backgroundColor: color }]} />
      <Text style={[styles.houseBadgeText, strong && styles.strong]}>{name}</Text>
    </View>
  );
}

const BANNER_WIDTH = 148;
const TAIL = 24;

/** One house standard: a swallowtail banner on a gold rail, as on web. */
export function HouseStandard({ name, points, place }: { name: string; points: number; place: string }) {
  const theme = houseTheme(name);
  const cloth = theme?.cloth ?? colors.primary;
  return (
    <View style={styles.standard} accessible accessibilityLabel={`${name}, ${points} points, ${place}`}>
      <View style={styles.rail} />
      <View style={[styles.cloth, { backgroundColor: cloth, borderTopColor: theme?.trim ?? colors.ciscYellow }]}>
        {theme ? (
          <View style={styles.plate}>
            <Image source={CRESTS[theme.slug]} style={styles.crest} resizeMode="contain" />
          </View>
        ) : null}
        <Text style={styles.standardName}>{name}</Text>
        <Text style={styles.standardPoints} numberOfLines={1} adjustsFontSizeToFit>{points}</Text>
        <Text style={styles.standardPlace}>{place}</Text>
      </View>
      <Svg width={BANNER_WIDTH} height={TAIL}>
        <Polygon
          points={`0,0 ${BANNER_WIDTH},0 ${BANNER_WIDTH},${TAIL} ${BANNER_WIDTH / 2},4 0,${TAIL}`}
          fill={cloth}
        />
      </Svg>
    </View>
  );
}

/** The CISC logo, unchanged. On the green field it sits on a white tile. */
export function CiscLogo({ size = 64 }: { size?: number }) {
  return (
    <Image
      source={require('../../assets/branding/cisc-logo.png')}
      style={{ width: size, height: size }}
      resizeMode="contain"
      accessibilityLabel="CISC logo"
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  errorText: { color: colors.destructive, fontFamily: fonts.text, fontSize: 16, textAlign: 'center' },
  emptyTitle: { fontFamily: fonts.display, fontSize: 18, color: colors.foreground, textAlign: 'center' },
  emptyHint: { fontFamily: fonts.text, fontSize: 15, color: colors.mutedForeground, textAlign: 'center' },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.panel,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    gap: 4,
  },
  button: {
    minHeight: 44,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: radius.control,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { backgroundColor: colors.primary, borderColor: colors.primary },
  secondary: { backgroundColor: colors.card, borderColor: colors.input },
  onField: { backgroundColor: colors.ciscYellow, borderColor: colors.ciscYellow },
  faded: { opacity: 0.6 },
  buttonText: { fontFamily: fonts.bold, fontSize: 17, textAlign: 'center' },
  primaryText: { color: colors.primaryForeground },
  secondaryText: { color: colors.primary },
  onFieldText: { color: colors.field },
  status: { alignSelf: 'flex-start', borderRadius: radius.control, paddingHorizontal: 8, paddingVertical: 3 },
  statusText: { fontFamily: fonts.semibold, fontSize: 13 },
  houseBadge: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  diamond: { width: 9, height: 9, transform: [{ rotate: '45deg' }] },
  houseBadgeText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.foreground },
  strong: { fontFamily: fonts.bold },
  standard: { width: BANNER_WIDTH, alignItems: 'center' },
  rail: { width: BANNER_WIDTH + 14, height: 5, borderRadius: radius.pill, backgroundColor: colors.ciscYellow },
  cloth: {
    width: BANNER_WIDTH,
    borderTopWidth: 3,
    alignItems: 'center',
    paddingTop: 10,
    paddingHorizontal: 8,
    paddingBottom: 6,
  },
  plate: { backgroundColor: colors.surface2, borderRadius: radius.panel, padding: 6, marginBottom: 6 },
  crest: { width: 64, height: 64 },
  // Text on house cloth is white in every house colour.
  standardName: { fontFamily: fonts.display, fontSize: 18, color: colors.card, textAlign: 'center' },
  standardPoints: { fontFamily: fonts.displayBold, fontSize: 36, color: colors.card },
  standardPlace: { fontFamily: fonts.semibold, fontSize: 14, color: colors.card, textAlign: 'center' },
});
