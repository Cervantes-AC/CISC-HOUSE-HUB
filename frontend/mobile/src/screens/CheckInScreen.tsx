import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../api';
import { explainFailure, submitCheckIn } from '../checkin';
import type { Attendance, FailureInfo } from '../checkin';
import ManualEntry from '../components/ManualEntry';
import { Button, Loading } from '../components/ui';
import { getCurrentPosition } from '../location';
import { parseCheckinQr } from '../qr';
import type { CheckinCode } from '../qr';
import { colors, fonts, radius } from '../theme';
import type { EventItem } from '../types';

type Phase =
  | { name: 'scan' }
  | { name: 'working'; step: 'location' | 'sending' }
  | { name: 'success'; attendance: Attendance; event: EventItem | null }
  | { name: 'failed'; info: FailureInfo };

export default function CheckInScreen({ onClose }: { onClose: () => void }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [phase, setPhase] = useState<Phase>({ name: 'scan' });
  const [hint, setHint] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const handled = useRef(false); // the camera reports the same code many times

  // Android back button closes the scanner instead of leaving the app.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

  async function run(code: CheckinCode) {
    setPhase({ name: 'working', step: 'location' });
    try {
      const position = await getCurrentPosition();
      setPhase({ name: 'working', step: 'sending' });
      const attendance = await submitCheckIn(code, position);
      const event = await api<EventItem>(`/events/${code.eventId}`).catch(() => null);
      setPhase({ name: 'success', attendance, event });
    } catch (error) {
      setPhase({ name: 'failed', info: explainFailure(error) });
    }
  }

  function startCheckIn(code: CheckinCode) {
    if (handled.current) return;
    handled.current = true;
    setHint(null);
    void run(code);
  }

  function handleScanned(value: string) {
    if (handled.current) return;
    const code = parseCheckinQr(value);
    if (!code) {
      setHint('That is not a House Hub check-in code.');
      return;
    }
    startCheckIn(code);
  }

  function scanAgain() {
    handled.current = false;
    setHint(null);
    setPhase({ name: 'scan' });
  }

  // ---- result and progress screens -------------------------------------------------

  if (phase.name === 'working') {
    return (
      <Plain>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.workingText}>
          {phase.step === 'location' ? 'Getting your location…' : 'Checking you in…'}
        </Text>
      </Plain>
    );
  }

  if (phase.name === 'success') {
    const distance =
      phase.attendance.distance_m === null ? null : Math.round(Number(phase.attendance.distance_m));
    return (
      <Plain>
        <View style={[styles.badge, { backgroundColor: colors.primary }]}>
          <Text style={styles.badgeText}>✓</Text>
        </View>
        <Text style={styles.resultTitle}>You are checked in</Text>
        {phase.event ? <Text style={styles.eventName}>{phase.event.title}</Text> : null}
        {phase.event ? <Text style={styles.resultText}>{phase.event.venue_name}</Text> : null}
        {distance !== null && !Number.isNaN(distance) ? (
          <Text style={styles.resultText}>{distance} m from the venue</Text>
        ) : null}
        <Button label="Done" onPress={onClose} style={styles.stretch} />
      </Plain>
    );
  }

  if (phase.name === 'failed') {
    const { info } = phase;
    const color = info.tone === 'info' ? colors.primary : colors.destructive;
    return (
      <Plain>
        <View style={[styles.badge, { backgroundColor: color }]}>
          <Text style={styles.badgeText}>{info.tone === 'info' ? 'i' : '!'}</Text>
        </View>
        <Text style={styles.resultTitle}>{info.title}</Text>
        <Text style={styles.resultText}>{info.message}</Text>
        {info.detail ? <Text style={styles.detail}>Details: {info.detail}</Text> : null}
        {info.openSettings ? (
          <Button label="Open Settings" onPress={() => void Linking.openSettings()} style={styles.stretch} />
        ) : null}
        {info.canRetry ? (
          <Button
            label="Try again"
            variant={info.openSettings ? 'secondary' : 'primary'}
            onPress={scanAgain}
            style={styles.stretch}
          />
        ) : null}
        <Button label="Close" variant="secondary" onPress={onClose} style={styles.stretch} />
      </Plain>
    );
  }

  // ---- scanning --------------------------------------------------------------------

  if (!permission) return <Loading />;

  if (!permission.granted) {
    return (
      <Plain>
        <Text style={styles.resultTitle}>Camera access needed</Text>
        <Text style={styles.resultText}>
          The camera is only used to scan the check-in code shown at the event.
        </Text>
        {permission.canAskAgain ? (
          <Button label="Allow camera" onPress={() => void requestPermission()} style={styles.stretch} />
        ) : (
          <Button label="Open Settings" onPress={() => void Linking.openSettings()} style={styles.stretch} />
        )}
        <ManualEntry onSubmit={startCheckIn} onDark={false} />
        <Button label="Close" variant="secondary" onPress={onClose} style={styles.stretch} />
      </Plain>
    );
  }

  return (
    <View style={styles.cameraScreen}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => handleScanned(data)}
      />

      <SafeAreaView style={styles.overlay} pointerEvents="box-none">
        <Pressable accessibilityRole="button" style={styles.closeButton} onPress={onClose}>
          <Text style={styles.closeText}>Close</Text>
        </Pressable>

        <View style={styles.frame} pointerEvents="none" />

        <View style={styles.bottom}>
          <Text style={styles.instruction}>Point the camera at the event&apos;s check-in code</Text>
          {hint ? <Text style={styles.hint}>{hint}</Text> : null}
          {typing ? (
            <ManualEntry onSubmit={startCheckIn} onDark />
          ) : (
            <Pressable accessibilityRole="button" onPress={() => setTyping(true)} style={styles.linkTarget}>
              <Text style={styles.link}>Can&apos;t scan? Enter the code</Text>
            </Pressable>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  plain: { flex: 1, backgroundColor: colors.background },
  plainBody: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  stretch: { alignSelf: 'stretch' },
  workingText: { fontFamily: fonts.text, fontSize: 17, color: colors.foreground, textAlign: 'center' },
  badge: { width: 72, height: 72, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontFamily: fonts.displayBold, fontSize: 36, color: colors.primaryForeground },
  resultTitle: { fontFamily: fonts.displayBold, fontSize: 26, color: colors.foreground, textAlign: 'center' },
  eventName: { fontFamily: fonts.display, fontSize: 19, color: colors.foreground, textAlign: 'center' },
  resultText: { fontFamily: fonts.text, fontSize: 16, color: colors.mutedForeground, textAlign: 'center' },
  detail: { fontFamily: fonts.text, fontSize: 13, color: colors.mutedForeground, textAlign: 'center' },
  // The camera screen stays black and white so the code in view is the only colour.
  cameraScreen: { flex: 1, backgroundColor: '#000000' },
  overlay: { flex: 1, justifyContent: 'space-between', alignItems: 'center' },
  closeButton: {
    alignSelf: 'flex-start',
    minHeight: 44,
    justifyContent: 'center',
    margin: 16,
    paddingHorizontal: 18,
    borderRadius: radius.control,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  closeText: { fontFamily: fonts.semibold, fontSize: 16, color: '#ffffff' },
  frame: {
    width: 240,
    height: 240,
    borderRadius: radius.panel,
    borderWidth: 3,
    borderColor: '#ffffff',
  },
  bottom: {
    alignSelf: 'stretch',
    padding: 16,
    gap: 10,
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.7)',
  },
  instruction: { fontFamily: fonts.text, fontSize: 16, color: '#ffffff', textAlign: 'center' },
  hint: { fontFamily: fonts.semibold, fontSize: 15, color: colors.warningWash, textAlign: 'center' },
  linkTarget: { minHeight: 44, justifyContent: 'center' },
  link: { fontFamily: fonts.semibold, fontSize: 16, color: '#ffffff', textDecorationLine: 'underline' },
});

/** A centred message screen that scrolls, so large text never pushes a button off screen. */
function Plain({ children }: { children: ReactNode }) {
  return (
    <SafeAreaView style={styles.plain}>
      <ScrollView contentContainerStyle={styles.plainBody} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
