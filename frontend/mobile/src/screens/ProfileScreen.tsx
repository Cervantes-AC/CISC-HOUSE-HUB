import { useState } from 'react';
import { View } from 'react-native';
import { useAuth } from '../auth';
import { Notice, Page, Row, TextField, useAction } from '../components/form';
import { Button, Card } from '../components/ui';
import { checkPasswordChange } from '../forms';
import { changePassword, saveProfileName } from '../officer';

export default function ProfileScreen({ onBack }: { onBack: () => void }) {
  const { user, refreshUser } = useAuth();
  const [name, setName] = useState(user?.full_name ?? '');
  const [nameError, setNameError] = useState<string | undefined>();
  const profile = useAction();

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [passError, setPassError] = useState<string | undefined>();
  const password = useAction();

  if (!user) return null;

  const saveName = async () => {
    const value = name.trim();
    if (value.length < 2 || value.length > 150) return setNameError('Enter your name, 2 to 150 characters.');
    setNameError(undefined);
    if (await profile.run(() => saveProfileName(value), 'Name saved.')) await refreshUser().catch(() => undefined);
  };

  const savePassword = async () => {
    const check = checkPasswordChange(current, next, again);
    if (!check.ok) return setPassError(check.error);
    setPassError(undefined);
    const ok = await password.run(
      () => changePassword({ current_password: current, password: next, password_confirmation: again }),
      'Password changed. Your other devices were signed out.',
    );
    if (ok) {
      setCurrent('');
      setNext('');
      setAgain('');
    }
  };

  return (
    <Page title="Profile" onBack={onBack}>
      <Card>
        <Row title="Email" subtitle={user.email} />
        <Row title="Role" subtitle={user.role === 'house_officer' ? 'House officer' : 'Student'} />
        {user.student ? <Row title="Student number" subtitle={user.student.student_number} /> : null}
        {user.student?.house?.house_name ? <Row title="House" subtitle={user.student.house.house_name} /> : null}
      </Card>

      <Card>
        <View style={{ gap: 12 }}>
          <TextField label="Full name" value={name} onChangeText={setName} error={nameError} autoCapitalize="words" />
          {profile.error ? <Notice tone="err" text={profile.error} /> : null}
          {profile.done ? <Notice tone="ok" text={profile.done} /> : null}
          <Button label="Save name" busy={profile.busy} onPress={saveName} />
        </View>
      </Card>

      <Card>
        <View style={{ gap: 12 }}>
          <TextField label="Current password" value={current} onChangeText={setCurrent} secure />
          <TextField label="New password" value={next} onChangeText={setNext} secure hint="At least 8 characters, with a letter and a number." />
          <TextField label="Repeat new password" value={again} onChangeText={setAgain} secure error={passError} />
          {password.error ? <Notice tone="err" text={password.error} /> : null}
          {password.done ? <Notice tone="ok" text={password.done} /> : null}
          <Button label="Change password" busy={password.busy} onPress={savePassword} />
        </View>
      </Card>
    </Page>
  );
}
