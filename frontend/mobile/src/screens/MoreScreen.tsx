import { useState } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { useAuth } from '../auth';
import { ConfirmPrompt, Row } from '../components/form';
import { Button, Card } from '../components/ui';
import { colors, fonts } from '../theme';
import { ManageAnnouncementsScreen, ManageEventsScreen, ManagePointsScreen, RosterScreen } from './OfficerScreens';
import ProfileScreen from './ProfileScreen';
import { HousePointsScreen, MyAttendanceScreen } from './StudentHistoryScreens';

type Page = 'profile' | 'events' | 'points' | 'announcements' | 'roster' | 'attendance' | 'ledger';

export default function MoreScreen() {
  const { user, signOut } = useAuth();
  const [page, setPage] = useState<Page | null>(null);
  const [leaving, setLeaving] = useState(false);
  if (!user) return null;

  const back = () => setPage(null);
  const isOfficer = user.role === 'house_officer';
  const houseId = isOfficer ? user.officer_house_id : (user.student?.house?.house_id ?? null);

  if (page === 'profile') return <ProfileScreen onBack={back} />;
  if (page === 'attendance') return <MyAttendanceScreen onBack={back} />;
  if (houseId !== null) {
    if (page === 'ledger') return <HousePointsScreen houseId={houseId} onBack={back} />;
    if (isOfficer) {
      if (page === 'events') return <ManageEventsScreen houseId={houseId} onBack={back} />;
      if (page === 'points') return <ManagePointsScreen houseId={houseId} onBack={back} />;
      if (page === 'announcements') return <ManageAnnouncementsScreen houseId={houseId} onBack={back} />;
      if (page === 'roster') return <RosterScreen houseId={houseId} onBack={back} />;
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.body}>
      <Text style={styles.title}>More</Text>
      <Card>
        <Row title="Profile and password" subtitle={user.full_name} onPress={() => setPage('profile')} />
        {isOfficer ? null : <Row title="My attendance" subtitle="Events you checked in to" onPress={() => setPage('attendance')} />}
        {houseId !== null ? <Row title="House points" subtitle="Every award and deduction" onPress={() => setPage('ledger')} /> : null}
      </Card>
      {isOfficer && houseId !== null ? (
        <Card>
          <Row title="Manage events" subtitle="Create, schedule, start and complete" onPress={() => setPage('events')} />
          <Row title="Award points" subtitle="Award, deduct or void" onPress={() => setPage('points')} />
          <Row title="Announcements" subtitle="Write, publish and archive" onPress={() => setPage('announcements')} />
          <Row title="House roster" subtitle="Members of your house" onPress={() => setPage('roster')} />
        </Card>
      ) : null}
      {leaving ? (
        <ConfirmPrompt
          title="Sign out?"
          message="You will need your email and password to sign in again on this phone."
          confirmLabel="Sign out"
          onCancel={() => setLeaving(false)}
          onConfirm={() => void signOut()}
        />
      ) : (
        <Button label="Sign out" variant="secondary" onPress={() => setLeaving(true)} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { padding: 16, gap: 14 },
  title: { fontFamily: fonts.displayBold, fontSize: 26, color: colors.foreground },
});
