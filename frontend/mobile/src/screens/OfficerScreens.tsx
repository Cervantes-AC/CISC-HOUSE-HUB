import { useState } from 'react';
import { Text, View } from 'react-native';
import { ConfirmPrompt, Notice, Page, ReasonPrompt, Row, TextField, useAction } from '../components/form';
import { Button, Card, EmptyState, ErrorState, Loading, StatusBadge } from '../components/ui';
import { buildAnnouncement, buildAward, buildEventBody, checkReason, formatManilaInput } from '../forms';
import { formatDateTime } from '../format';
import {
  announcementAction, awardPoints, changeEventStatus, correctAttendance, createEvent, listEventAttendance,
  listHouseAwards, listHouseEvents, listPointRules, listRoster, listAnnouncementsForHouse, recordAttendance,
  saveAnnouncement, updateEvent, voidAward,
} from '../officer';
import type { EventStatus } from '../types';
import type { EventItem } from '../types';
import { useLoad } from '../useLoad';
import { colors, fonts } from '../theme';

const NEXT: Record<EventStatus, { to: EventStatus; label: string }[]> = {
  draft: [{ to: 'scheduled', label: 'Schedule' }, { to: 'cancelled', label: 'Cancel event' }],
  scheduled: [{ to: 'ongoing', label: 'Start event' }, { to: 'cancelled', label: 'Cancel event' }],
  ongoing: [{ to: 'completed', label: 'Complete' }, { to: 'cancelled', label: 'Cancel event' }],
  completed: [],
  cancelled: [],
};

const STATUS_TONE = (s: EventStatus) => (s === 'ongoing' ? 'ok' : s === 'cancelled' ? 'warn' : 'neutral');

// ---------------------------------------------------------------- events
export function ManageEventsScreen({ houseId, onBack }: { houseId: number; onBack: () => void }) {
  const { data, error, loading, reload } = useLoad(listHouseEvents);
  const [open, setOpen] = useState<EventItem | 'new' | null>(null);

  if (open === 'new') return <EventForm houseId={houseId} event={null} onDone={() => { setOpen(null); void reload(); }} onBack={() => setOpen(null)} />;
  if (open) return <EventDetail event={open} houseId={houseId} onChanged={reload} onBack={() => setOpen(null)} />;

  return (
    <Page title="Manage events" onBack={onBack}>
      <Button label="New event" onPress={() => setOpen('new')} />
      {loading ? <Loading /> : error ? <ErrorState message={error} onRetry={reload} /> : !data || data.length === 0 ? (
        <EmptyState title="No events yet" />
      ) : (
        <Card>
          {data.map((e) => (
            <Row key={e.id} title={e.title} subtitle={`${e.venue_name} · ${formatDateTime(e.starts_at)}`}
              right={<StatusBadge label={e.status} tone={STATUS_TONE(e.status)} />} onPress={() => setOpen(e)} />
          ))}
        </Card>
      )}
    </Page>
  );
}

function EventForm({ houseId, event, onDone, onBack }: { houseId: number; event: EventItem | null; onDone: () => void; onBack: () => void }) {
  const [f, setF] = useState({
    title: event?.title ?? '',
    venue: event?.venue_name ?? '',
    startsAt: event ? formatManilaInput(event.starts_at) : '',
    endsAt: event ? formatManilaInput(event.ends_at) : '',
    latitude: event?.venue_latitude != null ? String(event.venue_latitude) : '',
    longitude: event?.venue_longitude != null ? String(event.venue_longitude) : '',
    radius: event?.geofence_radius_m != null ? String(event.geofence_radius_m) : '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const act = useAction();
  const set = (k: keyof typeof f) => (v: string) => setF((s) => ({ ...s, [k]: v }));

  const submit = async () => {
    const built = buildEventBody(f, houseId);
    if (!built.ok) return setErrors(built.errors);
    setErrors({});
    const ok = await act.run(() => (event ? updateEvent(event.id, built.body) : createEvent(built.body)), 'Saved.');
    if (ok) onDone();
  };

  return (
    <Page title={event ? 'Edit event' : 'New event'} onBack={onBack}>
      <TextField label="Title" value={f.title} onChangeText={set('title')} error={errors.title} />
      <TextField label="Venue" value={f.venue} onChangeText={set('venue')} error={errors.venue} />
      <TextField label="Starts (Manila time)" value={f.startsAt} onChangeText={set('startsAt')} error={errors.startsAt} hint="2026-12-05 14:30" autoCapitalize="none" />
      <TextField label="Ends (Manila time)" value={f.endsAt} onChangeText={set('endsAt')} error={errors.endsAt} hint="2026-12-05 16:00" autoCapitalize="none" />
      <Text style={{ fontFamily: fonts.semibold, color: colors.mutedForeground }}>Location check (optional, all three or none)</Text>
      <TextField label="Latitude" value={f.latitude} onChangeText={set('latitude')} error={errors.latitude} keyboardType="numbers-and-punctuation" />
      <TextField label="Longitude" value={f.longitude} onChangeText={set('longitude')} error={errors.longitude} keyboardType="numbers-and-punctuation" />
      <TextField label="Radius (metres)" value={f.radius} onChangeText={set('radius')} error={errors.radius} keyboardType="number-pad" />
      {errors.geofence ? <Notice tone="err" text={errors.geofence} /> : null}
      {act.error ? <Notice tone="err" text={act.error} /> : null}
      <Button label={event ? 'Save changes' : 'Create event'} busy={act.busy} onPress={submit} />
    </Page>
  );
}

function EventDetail({ event, houseId, onChanged, onBack }: { event: EventItem; houseId: number; onChanged: () => void; onBack: () => void }) {
  const [current, setCurrent] = useState(event);
  const [mode, setMode] = useState<'view' | 'edit' | 'attendance'>('view');
  const act = useAction();
  const [asking, setAsking] = useState<{ to: EventStatus; label: string } | null>(null);

  if (mode === 'edit') return <EventForm houseId={houseId} event={current} onDone={() => { onChanged(); onBack(); }} onBack={() => setMode('view')} />;
  if (mode === 'attendance') return <AttendanceScreen event={current} houseId={houseId} onBack={() => setMode('view')} />;

  const move = async (to: EventStatus) => {
    const ok = await act.run(async () => { setCurrent(await changeEventStatus(current.id, to)); }, `Event is now ${to}.`);
    if (ok) onChanged();
  };

  return (
    <Page title={current.title} onBack={onBack}>
      <Card>
        <Row title="Status" right={<StatusBadge label={current.status} tone={STATUS_TONE(current.status)} />} />
        <Row title="Venue" subtitle={current.venue_name} />
        <Row title="When" subtitle={formatDateTime(current.starts_at)} />
      </Card>
      {act.error ? <Notice tone="err" text={act.error} /> : null}
      {act.done ? <Notice tone="ok" text={act.done} /> : null}
      {asking ? (
        <ConfirmPrompt
          title={`${asking.label}?`}
          message={
            asking.to === 'cancelled'
              ? 'Students will no longer be able to check in. A cancelled event cannot be reopened.'
              : asking.to === 'completed'
                ? 'Check-in closes. A completed event cannot be reopened.'
                : `The event moves to ${asking.to}.`
          }
          confirmLabel={asking.label}
          danger={asking.to === 'cancelled'}
          busy={act.busy}
          onCancel={() => setAsking(null)}
          onConfirm={async () => { await move(asking.to); setAsking(null); }}
        />
      ) : (
        NEXT[current.status].map((n) => (
          <Button key={n.to} label={n.label} variant={n.to === 'cancelled' ? 'secondary' : 'primary'} onPress={() => setAsking(n)} />
        ))
      )}
      <Button label="Attendance" variant="secondary" onPress={() => setMode('attendance')} />
      {current.status === 'draft' || current.status === 'scheduled' ? <Button label="Edit details" variant="secondary" onPress={() => setMode('edit')} /> : null}
    </Page>
  );
}

// ---------------------------------------------------------------- attendance
function AttendanceScreen({ event, houseId, onBack }: { event: EventItem; houseId: number; onBack: () => void }) {
  const list = useLoad(() => listEventAttendance(event.id));
  const [search, setSearch] = useState('');
  const roster = useLoad(() => listRoster(houseId, search));
  const [picked, setPicked] = useState<{ kind: 'add' | 'remove'; id: number; name: string } | null>(null);
  const act = useAction();

  const submit = async (reason: string) => {
    if (!picked) return;
    const ok = await act.run(
      () => (picked.kind === 'add' ? recordAttendance(event.id, picked.id, reason) : correctAttendance(picked.id, reason)),
      picked.kind === 'add' ? 'Attendance recorded.' : 'Attendance removed.',
    );
    if (ok) { setPicked(null); void list.reload(); }
  };

  return (
    <Page title="Attendance" onBack={onBack}>
      {act.error ? <Notice tone="err" text={act.error} /> : null}
      {act.done ? <Notice tone="ok" text={act.done} /> : null}
      {picked ? (
        <ReasonPrompt title={`${picked.kind === 'add' ? 'Record' : 'Remove'}: ${picked.name}`} confirmLabel="Confirm" busy={act.busy}
          check={checkReason} onConfirm={submit} onCancel={() => setPicked(null)} />
      ) : null}
      <Text style={{ fontFamily: fonts.display, fontSize: 18, color: colors.foreground }}>Checked in</Text>
      {list.loading ? <Loading /> : list.error ? <ErrorState message={list.error} onRetry={list.reload} /> : !list.data || list.data.length === 0 ? (
        <EmptyState title="Nobody yet" />
      ) : (
        <Card>
          {list.data.map((a) => (
            <Row key={a.id} title={a.student?.name ?? `Student ${a.student_id}`} subtitle={`${a.student?.student_number ?? ''} · ${a.method ?? ''}`}
              onPress={() => setPicked({ kind: 'remove', id: a.id, name: a.student?.name ?? 'student' })} />
          ))}
        </Card>
      )}
      <Text style={{ fontFamily: fonts.display, fontSize: 18, color: colors.foreground }}>Record by hand</Text>
      <TextField label="Find a student" value={search} onChangeText={setSearch} autoCapitalize="none" />
      <Button label="Search" variant="secondary" onPress={() => void roster.reload()} />
      {roster.data?.map((s) => (
        <Row key={s.id} title={s.full_name} subtitle={s.student_number} onPress={() => setPicked({ kind: 'add', id: s.id, name: s.full_name })} />
      ))}
    </Page>
  );
}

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
