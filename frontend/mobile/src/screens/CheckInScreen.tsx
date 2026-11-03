import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { SafeAreaView } from 'react-native-safe-area-context';
import { api } from '../api';
import { explainFailure, submitCheckIn } from '../checkin';
import type { Attendance, FailureInfo } from '../checkin';
import { Loading } from '../components/ui';
import { getCurrentPosition } from '../location';
import { parseCheckinQr } from '../qr';
import type { CheckinCode } from '../qr';
import { colors } from '../theme';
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
  const [typed, setTyped] = useState('');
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

  function handleValue(value: string) {
    if (handled.current) return;
    const code = parseCheckinQr(value);
    if (!code) {
      setHint('That is not a House Hub check-in code.');
      return;
    }
    handled.current = true;
    setHint(null);
    void run(code);
  }

  function scanAgain() {
    handled.current = false;
    setHint(null);
    setPhase({ name: 'scan' });
  }

  // ---- result and progress screens -------------------------------------------------

  if (phase.name === 'working') {
    return (
      <SafeAreaView style={styles.plain}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.workingText}>
          {phase.step === 'location' ? 'Getting your location…' : 'Checking you in…'}
        </Text>
      </SafeAreaView>
    );
  }

  if (phase.name === 'success') {
    const distance =
      phase.attendance.distance_m === null ? null : Math.round(Number(phase.attendance.distance_m));
    return (
      <SafeAreaView style={styles.plain}>
        <View style={[styles.badge, { backgroundColor: colors.success }]}>
          <Text style={styles.badgeText}>✓</Text>
        </View>
        <Text style={styles.resultTitle}>You are checked in</Text>
        {phase.event ? <Text style={styles.eventName}>{phase.event.title}</Text> : null}
        {phase.event ? <Text style={styles.resultText}>{phase.event.venue_name}</Text> : null}
        
        {distance !== null && !Number.isNaN(distance) ? (
          <Text style={styles.resultText}>{distance} m from the venue</Text>
        ) : null}
        <Pressable style={styles.primaryButton} onPress={onClose}>
          <Text style={styles.primaryText}>Done</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (phase.name === 'failed') {
    const { info } = phase;
    const color = info.tone === 'info' ? colors.primary : colors.danger;
    return (
      <SafeAreaView style={styles.plain}>
        <View style={[styles.badge, { backgroundColor: color }]}>
          <Text style={styles.badgeText}>{info.tone === 'info' ? 'i' : '!'}</Text>
        </View>
        <Text style={styles.resultTitle}>{info.title}</Text>
        <Text style={styles.resultText}>{info.message}</Text>
        {info.detail ? <Text style={styles.detail}>Details: {info.detail}</Text> : null}
        {info.openSettings ? (
          <Pressable style={styles.primaryButton} onPress={() => void Linking.openSettings()}>
            <Text style={styles.primaryText}>Open Settings</Text>
          </Pressable>
        ) : null}
        {info.canRetry ? (
          <Pressable
            style={info.openSettings ? styles.secondaryButton : styles.primaryButton}
            onPress={scanAgain}
          >
            <Text style={info.openSettings ? styles.secondaryText : styles.primaryText}>
              Try again
            </Text>
          </Pressable>
        ) : null}
        <Pressable style={styles.secondaryButton} onPress={onClose}>
          <Text style={styles.secondaryText}>Close</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  // ---- scanning --------------------------------------------------------------------

  const renderManual = (onDark: boolean) => (
    <View style={styles.manual}>
      <Text style={[styles.manualLabel, onDark && styles.manualLabelDark]}>
        Paste or type the check-in code
      </Text>
      <TextInput
        style={styles.input}
        placeholder="chub:v1:…"
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        autoCorrect={false}
        value={typed}
        onChangeText={setTyped}
      />
      <Pressable
        style={[styles.primaryButton, typed.trim() === '' && styles.disabled]}
        disabled={typed.trim() === ''}
        onPress={() => handleValue(typed)}
      >
        <Text style={styles.primaryText}>Check in</Text>
      </Pressable>
      {!onDark && hint ? <Text style={styles.hintDark}>{hint}</Text> : null}
    </View>
  );

  if (!permission) return <Loading />;

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.plain}>
        <Text style={styles.resultTitle}>Camera access needed</Text>
        <Text style={styles.resultText}>
          The camera is only used to scan the check-in code shown at the event.
        </Text>
        {permission.canAskAgain ? (
          <Pressable style={styles.primaryButton} onPress={() => void requestPermission()}>
            <Text style={styles.primaryText}>Allow camera</Text>
          </Pressable>
        ) : (
          <Pressable style={styles.primaryButton} onPress={() => void Linking.openSettings()}>
            <Text style={styles.primaryText}>Open Settings</Text>
          </Pressable>
        )}
        {renderManual(false)}
        <Pressable style={styles.secondaryButton} onPress={onClose}>
          <Text style={styles.secondaryText}>Close</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  return (
    <View style={styles.cameraScreen}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => handleValue(data)}
      />

      <SafeAreaView style={styles.overlay} pointerEvents="box-none">
        <Pressable style={styles.closeButton} onPress={onClose}>
          <Text style={styles.closeText}>Close</Text>
        </Pressable>

        <View style={styles.frame} pointerEvents="none" />

        <View style={styles.bottom}>
          <Text style={styles.instruction}>Point the camera at the event&apos;s check-in code</Text>
          {hint ? <Text style={styles.hint}>{hint}</Text> : null}
          {typing ? (
            renderManual(true)
          ) : (
            <Pressable onPress={() => setTyping(true)}>
              <Text style={styles.link}>Enter the code manually</Text>
            </Pressable>
          )}
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  plain: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  workingText: { fontSize: 16, color: colors.text },
  badge: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center' },
  badgeText: { color: '#ffffff', fontSize: 36, fontWeight: '700' },
  resultTitle: { fontSize: 24, fontWeight: '700', color: colors.text, textAlign: 'center' },
  eventName: { fontSize: 18, fontWeight: '600', color: colors.text, textAlign: 'center' },
  resultText: { fontSize: 15, color: colors.muted, textAlign: 'center' },
  detail: { fontSize: 12, color: colors.muted, textAlign: 'center' },
  primaryButton: {
    alignSelf: 'stretch',
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  primaryText: { color: colors.primaryText, fontSize: 16, fontWeight: '600' },
  secondaryButton: { alignSelf: 'stretch', paddingVertical: 12, alignItems: 'center' },
  secondaryText: { color: colors.primary, fontSize: 16, fontWeight: '600' },
  disabled: { opacity: 0.5 },
  cameraScreen: { flex: 1, backgroundColor: '#000000' },
  overlay: { flex: 1, justifyContent: 'space-between', alignItems: 'center' },
  closeButton: {
    alignSelf: 'flex-start',
    margin: 16,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  closeText: { color: '#ffffff', fontWeight: '600' },
  frame: {
    width: 240,
    height: 240,
    borderRadius: 16,
    borderWidth: 3,
    borderColor: '#ffffff',
  },
  bottom: {
    alignSelf: 'stretch',
    padding: 16,
    gap: 10,
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  instruction: { color: '#ffffff', fontSize: 15, textAlign: 'center' },
  hint: { color: '#fecaca', fontSize: 14, textAlign: 'center' },
  hintDark: { color: colors.danger, fontSize: 14, textAlign: 'center' },
  link: { color: '#ffffff', fontSize: 15, fontWeight: '600', textDecorationLine: 'underline' },
  manual: { alignSelf: 'stretch', gap: 8 },
  manualLabel: { color: colors.muted, fontSize: 13, textAlign: 'center' },
  manualLabelDark: { color: '#ffffff' },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.text,
  },
});