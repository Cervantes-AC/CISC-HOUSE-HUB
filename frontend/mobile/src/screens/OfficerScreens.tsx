import { useState } from 'react';
import { Text, View } from 'react-native';
import { ConfirmPrompt, Notice, Page, ReasonPrompt, Row, TextField, useAction } from '../components/form';
import { Button, Card, EmptyState, ErrorState, Loading, StatusBadge } from '../components/ui';
import { buildAnnouncement, buildAward, checkReason } from '../forms';
import { formatDateTime } from '../format';
import { announcementAction, awardPoints, listHouseAwards, listHouseEvents, listPointRules, listRoster, listAnnouncementsForHouse, saveAnnouncement, voidAward } from '../officer';
import { useLoad } from '../useLoad';
import { colors, fonts } from '../theme';

// ---------------------------------------------------------------- points
export function ManagePointsScreen({ houseId, onBack }: { houseId: number; onBack: () => void }) {
  const awards = useLoad(() => listHouseAwards(houseId));
  const rules = useLoad(listPointRules);
  const events = useLoad(listHouseEvents);
  const [f, setF] = useState({ points: '', remarks: '' });
  const [eventId, setEventId] = useState<number | null>(null);
  const [ruleId, setRuleId] = useState<number | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [voiding, setVoiding] = useState<number | null>(null);
  const act = useAction();

  const submit = async () => {
    const built = buildAward({ ...f, eventId, ruleId }, houseId);
    if (!built.ok) return setErrors(built.errors);
    setErrors({});
    if (await act.run(() => awardPoints(built.body), 'Points awarded.')) {
      setF({ points: '', remarks: '' });
      void awards.reload();
    }
  };

  return (
    <Page title="Points" onBack={onBack}>
      <Card>
        <View style={{ gap: 12 }}>
          <TextField label="Points (negative to deduct)" value={f.points} onChangeText={(v) => setF((s) => ({ ...s, points: v }))} error={errors.points} keyboardType="numbers-and-punctuation" />
          <TextField label="Remarks" value={f.remarks} onChangeText={(v) => setF((s) => ({ ...s, remarks: v }))} error={errors.remarks} />
          <Text style={{ fontFamily: fonts.semibold, color: colors.foreground }}>For which event?</Text>
          {events.data?.slice(0, 8).map((e) => (
            <Row key={e.id} title={e.title} right={eventId === e.id ? <StatusBadge label="Chosen" tone="ok" /> : undefined}
              onPress={() => setEventId(eventId === e.id ? null : e.id)} />
          ))}
          <Text style={{ fontFamily: fonts.semibold, color: colors.foreground }}>Or a point rule</Text>
          {rules.data?.filter((r) => r.is_active).map((r) => (
            <Row key={r.id} title={r.name} subtitle={`${r.points} points`} right={ruleId === r.id ? <StatusBadge label="Chosen" tone="ok" /> : undefined}
              onPress={() => setRuleId(ruleId === r.id ? null : r.id)} />
          ))}
          {errors.source ? <Notice tone="err" text={errors.source} /> : null}
          {act.error ? <Notice tone="err" text={act.error} /> : null}
          {act.done ? <Notice tone="ok" text={act.done} /> : null}
          <Button label="Award points" busy={act.busy} onPress={submit} />
        </View>
      </Card>
      <Text style={{ fontFamily: fonts.display, fontSize: 18, color: colors.foreground }}>Ledger</Text>
      {awards.loading ? <Loading /> : awards.error ? <ErrorState message={awards.error} onRetry={awards.reload} /> : (
        <Card>
          {awards.data?.map((p) => (
            <View key={p.id}>
              <Row title={`${p.points > 0 ? '+' : ''}${p.points}  ${p.remarks}`}
                subtitle={`${p.event?.title ?? p.rule?.name ?? ''} · ${formatDateTime(p.awarded_at)}${p.voided_at ? ' · voided' : ''}`}
                onPress={p.voided_at ? undefined : () => setVoiding(p.id)} />
              {voiding === p.id ? (
                <ReasonPrompt title="Void this award" confirmLabel="Void" busy={act.busy} check={checkReason} onCancel={() => setVoiding(null)}
                  onConfirm={async (reason) => { if (await act.run(() => voidAward(p.id, reason), 'Award voided.')) { setVoiding(null); void awards.reload(); } }} />
              ) : null}
            </View>
          ))}
        </Card>
      )}
    </Page>
  );
}

// ---------------------------------------------------------------- announcements
export function ManageAnnouncementsScreen({ houseId, onBack }: { houseId: number; onBack: () => void }) {
  const list = useLoad(listAnnouncementsForHouse);
  const [editing, setEditing] = useState<{ id: number | null; title: string; body: string } | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [asking, setAsking] = useState<{ id: number; action: 'publish' | 'archive' } | null>(null);
  const act = useAction();

  const save = async () => {
    if (!editing) return;
    const built = buildAnnouncement(editing, houseId);
    if (!built.ok) return setErrors(built.errors);
    setErrors({});
    if (await act.run(() => saveAnnouncement(editing.id, built.body), 'Saved as draft.')) { setEditing(null); void list.reload(); }
  };

  if (editing) {
    return (
      <Page title={editing.id ? 'Edit announcement' : 'New announcement'} onBack={() => setEditing(null)}>
        <TextField label="Title" value={editing.title} onChangeText={(v) => setEditing({ ...editing, title: v })} error={errors.title} />
        <TextField label="Message" value={editing.body} onChangeText={(v) => setEditing({ ...editing, body: v })} error={errors.body} multiline />
        {act.error ? <Notice tone="err" text={act.error} /> : null}
        <Button label="Save" busy={act.busy} onPress={save} />
      </Page>
    );
  }

  return (
    <Page title="Announcements" onBack={onBack}>
      <Button label="New announcement" onPress={() => setEditing({ id: null, title: '', body: '' })} />
      {act.error ? <Notice tone="err" text={act.error} /> : null}
      {act.done ? <Notice tone="ok" text={act.done} /> : null}
      {list.loading ? <Loading /> : list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : !list.data || list.data.length === 0 ? (
        <EmptyState title="No announcements" />
      ) : (
        list.data.map((a) => (
          <Card key={a.id}>
            <Row title={a.title} subtitle={a.published_at ? `Published ${formatDateTime(a.published_at)}` : 'Draft'} />
            <View style={{ gap: 8 }}>
              <Button label="Edit" variant="secondary" onPress={() => setEditing({ id: a.id, title: a.title, body: a.body })} />
              {asking?.id === a.id ? (
                <ConfirmPrompt
                  title={asking.action === 'publish' ? 'Publish this announcement?' : 'Archive this announcement?'}
                  message={asking.action === 'publish' ? 'Everyone in the house is notified.' : 'It disappears from the house feed.'}
                  confirmLabel={asking.action === 'publish' ? 'Publish' : 'Archive'}
                  busy={act.busy}
                  onCancel={() => setAsking(null)}
                  onConfirm={async () => {
                    if (await act.run(() => announcementAction(a.id, asking.action), asking.action === 'publish' ? 'Published.' : 'Archived.')) void list.reload();
                    setAsking(null);
                  }}
                />
              ) : !a.published_at ? (
                <Button label="Publish" onPress={() => setAsking({ id: a.id, action: 'publish' })} />
              ) : (
                <Button label="Archive" variant="secondary" onPress={() => setAsking({ id: a.id, action: 'archive' })} />
              )}
            </View>
          </Card>
        ))
      )}
    </Page>
  );
}

// ---------------------------------------------------------------- roster
export function RosterScreen({ houseId, onBack }: { houseId: number; onBack: () => void }) {
  const [search, setSearch] = useState('');
  const roster = useLoad(() => listRoster(houseId, search));
  return (
    <Page title="House roster" onBack={onBack}>
      <TextField label="Search by name or number" value={search} onChangeText={setSearch} autoCapitalize="none" />
      <Button label="Search" variant="secondary" onPress={() => void roster.reload()} />
      {roster.loading ? <Loading /> : roster.error ? <ErrorState message={roster.error} onRetry={roster.reload} /> : !roster.data || roster.data.length === 0 ? (
        <EmptyState title="No students found" />
      ) : (
        <Card>
          {roster.data.map((s) => (
            <Row key={s.id} title={s.full_name} subtitle={`${s.student_number}${s.course ? ` · ${s.course}` : ''}${s.year_level ? ` · Year ${s.year_level}` : ''}`} />
          ))}
        </Card>
      )}
    </Page>
  );
}
