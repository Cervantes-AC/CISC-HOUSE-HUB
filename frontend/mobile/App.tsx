import { useCallback, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './src/auth';
import { ErrorState, Loading } from './src/components/ui';
import CheckInScreen from './src/screens/CheckInScreen';
import EventsScreen from './src/screens/EventsScreen';
import HomeScreen from './src/screens/HomeScreen';
import InboxScreen from './src/screens/InboxScreen';
import ShowQrScreen from './src/screens/ShowQrScreen';
import SignInScreen from './src/screens/SignInScreen';
import { colors } from './src/theme';

type TabKey = 'home' | 'events' | 'inbox';

function Root() {
  const { user, loading, restoreError, retryRestore } = useAuth();
  const [tab, setTab] = useState<TabKey>('home');
  const [scanning, setScanning] = useState(false);
  const closeScanner = useCallback(() => setScanning(false), []);

  if (loading) return <Loading />;
  if (restoreError) return <ErrorState message={restoreError} onRetry={retryRestore} />;
  if (!user) return <SignInScreen />;

  // Two roles only. A student scans or types a code to check in. A house officer
  // views events and shows the code for students; the app never changes data for them.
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

  const tabs: { key: TabKey | 'scan'; label: string }[] = [
    { key: 'home', label: 'Home' },
    { key: 'events', label: 'Events' },
    { key: 'scan', label: action.label },
    { key: 'inbox', label: 'Inbox' },
  ];

  return (
    <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
      <View style={styles.content}>
        {tab === 'home' && (
          <HomeScreen action={{ label: action.home, onPress: () => setScanning(true) }} />
        )}
        {tab === 'events' && <EventsScreen />}
        {tab === 'inbox' && <InboxScreen />}
      </View>

      <View style={styles.tabBar}>
        {tabs.map((t) => {
          if (t.key === 'scan') {
            return (
              <Pressable accessibilityRole="button" key={t.key} style={styles.tab} onPress={() => setScanning(true)}>
                <Text style={styles.scanText}>{t.label}</Text>
              </Pressable>
            );
          }
          const key = t.key;
          return (
            <Pressable accessibilityRole="tab" accessibilityState={{ selected: tab === key }} key={key} style={styles.tab} onPress={() => setTab(key)}>
              <Text style={[styles.tabText, tab === key && styles.tabTextActive]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

export default function App() {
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
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { flex: 1 },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.card,
  },
  tab: { flex: 1, paddingVertical: 14, alignItems: 'center' },
  tabText: { fontSize: 14, color: colors.muted, fontWeight: '600' },
  tabTextActive: { color: colors.primary },
  scanText: { fontSize: 14, color: colors.primary, fontWeight: '700' },
});