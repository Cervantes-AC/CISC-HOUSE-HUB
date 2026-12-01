import { useCallback, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { BricolageGrotesque_600SemiBold } from '@expo-google-fonts/bricolage-grotesque/600SemiBold';
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold';
import { SourceSans3_400Regular } from '@expo-google-fonts/source-sans-3/400Regular';
import { SourceSans3_600SemiBold } from '@expo-google-fonts/source-sans-3/600SemiBold';
import { SourceSans3_700Bold } from '@expo-google-fonts/source-sans-3/700Bold';
import { Bell, Calendar, Ellipsis, House, QrCode } from 'lucide-react-native';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './src/auth';
import { ErrorState, Loading } from './src/components/ui';
import CheckInScreen from './src/screens/CheckInScreen';
import EventsScreen from './src/screens/EventsScreen';
import HomeScreen from './src/screens/HomeScreen';
import InboxScreen from './src/screens/InboxScreen';
import MoreScreen from './src/screens/MoreScreen';
import ShowQrScreen from './src/screens/ShowQrScreen';
import SignInScreen from './src/screens/SignInScreen';
import { colors, fonts } from './src/theme';

type TabKey = 'home' | 'events' | 'inbox' | 'more';

function Root() {
  const { user, loading, restoreError, retryRestore } = useAuth();
  const [tab, setTab] = useState<TabKey>('home');
  const [scanning, setScanning] = useState(false);
  const closeScanner = useCallback(() => setScanning(false), []);

  if (loading) return <Loading />;
  if (restoreError) return <ErrorState message={restoreError} onRetry={retryRestore} />;
  if (!user) return <SignInScreen />;

  // Two roles only. A student scans or types a code to check in. A house officer shows
  // the code and, under More, manages their own house's events, points and announcements.
  const isOfficer = user.role === 'house_officer';

  if (scanning) {
    return isOfficer ? (
      <ShowQrScreen onClose={closeScanner} />
    ) : (
      <CheckInScreen onClose={closeScanner} />
    );
  }

  const action = isOfficer
    ? { label: 'Show QR', home: 'Show check-in QR' }
    : { label: 'Check in', home: 'Scan to check in' };

  const tabs: { key: TabKey | 'scan'; label: string; Icon: typeof House }[] = [
    { key: 'home', label: 'Home', Icon: House },
    { key: 'events', label: 'Events', Icon: Calendar },
    { key: 'scan', label: action.label, Icon: QrCode },
    { key: 'inbox', label: 'Inbox', Icon: Bell },
    { key: 'more', label: 'More', Icon: Ellipsis },
  ];

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.content}>
        {tab === 'home' && (
          <HomeScreen action={{ label: action.home, onPress: () => setScanning(true) }} />
        )}
        {tab === 'events' && <EventsScreen />}
        {tab === 'inbox' && <InboxScreen />}
        {tab === 'more' && <MoreScreen />}
      </View>

      <View style={styles.tabBar}>
        {tabs.map((t) => {
          if (t.key === 'scan') {
            return (
              <Pressable accessibilityRole="button" key={t.key} style={styles.tab} onPress={() => setScanning(true)}>
                <t.Icon size={22} color={colors.primary} />
                <Text style={styles.scanText}>{t.label}</Text>
              </Pressable>
            );
          }
          const key = t.key;
          const selected = tab === key;
          return (
            <Pressable accessibilityRole="tab" accessibilityState={{ selected }} key={key} style={styles.tab} onPress={() => setTab(key)}>
              {selected ? <View style={styles.marker} /> : null}
              <t.Icon size={22} color={selected ? colors.primary : colors.mutedForeground} />
              <Text style={[styles.tabText, selected && styles.tabTextActive]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  const [fontsLoaded, fontError] = useFonts({
    BricolageGrotesque_600SemiBold,
    BricolageGrotesque_700Bold,
    SourceSans3_400Regular,
    SourceSans3_600SemiBold,
    SourceSans3_700Bold,
  });
  // A font that fails to load falls back to the system face; it must not block sign-in.
  if (!fontsLoaded && !fontError) return <Loading />;

  return (
    <SafeAreaProvider>
      <AuthProvider>
        <StatusBar style="dark" />
        <Root />
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1 },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.card,
  },
  tab: { flex: 1, minHeight: 56, paddingVertical: 8, alignItems: 'center', justifyContent: 'center', gap: 3 },
  marker: { position: 'absolute', top: 0, width: 32, height: 3, backgroundColor: colors.ciscYellow },
  tabText: { fontSize: 13, color: colors.mutedForeground, fontFamily: fonts.semibold, textAlign: 'center' },
  tabTextActive: { color: colors.primary },
  scanText: { fontSize: 13, color: colors.primary, fontFamily: fonts.bold, textAlign: 'center' },
});
