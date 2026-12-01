// node --test; transpiles the mobile source with the installed TypeScript compiler.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test, afterEach } = require('node:test');
const ts = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const out = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  module._compile(out, filename);
};

process.env.EXPO_PUBLIC_API_URL = 'http://api.test';
const { setAuthToken } = require('../src/api.ts');
const forms = require('../src/forms.ts');
const officer = require('../src/officer.ts');

const realFetch = global.fetch;
afterEach(() => {
  global.fetch = realFetch;
  setAuthToken(null);
});

function record(reply = { data: {} }, status = 200) {
  const calls = [];
  global.fetch = async (url, init) => {
    calls.push({ url: String(url).replace('http://api.test/api/v1', ''), method: init.method, body: init.body ? JSON.parse(init.body) : undefined });
    return new Response(JSON.stringify(reply), { status });
  };
  return calls;
}

// ---------------------------------------------------------------- date entry
test('a Manila date and time becomes the matching UTC instant', () => {
  assert.equal(forms.parseManilaDateTime('2026-12-05 14:30'), '2026-12-05T06:30:00.000Z');
  assert.equal(forms.parseManilaDateTime('2026-12-05T07:05'), '2026-12-04T23:05:00.000Z');
});

test('impossible or badly written dates are refused', () => {
  for (const text of ['', 'tomorrow', '2026-02-31 10:00', '2026-13-01 10:00', '2026-12-05 25:00', '2026-12-05 10:61', '05/12/2026 10:00']) {
    assert.equal(forms.parseManilaDateTime(text), null, text);
  }
});

test('an instant is shown back in the same form the person types', () => {
  assert.equal(forms.formatManilaInput('2026-12-05T06:30:00+00:00'), '2026-12-05 14:30');
  assert.equal(forms.parseManilaDateTime(forms.formatManilaInput('2026-12-05T06:30:00Z')), '2026-12-05T06:30:00.000Z');
});

// ---------------------------------------------------------------- events
const goodEvent = { title: 'House Quiz', venue: 'Commons', startsAt: '2026-12-05 14:00', endsAt: '2026-12-05 16:00', latitude: '', longitude: '', radius: '' };

test('an event without a location builds a body for the officer\'s own house', () => {
  const result = forms.buildEventBody(goodEvent, 3);
  assert.equal(result.ok, true);
  assert.deepEqual(result.body, {
    title: 'House Quiz', venue_name: 'Commons', house_ids: [3],
    starts_at: '2026-12-05T06:00:00.000Z', ends_at: '2026-12-05T08:00:00.000Z',
  });
});

test('an event with a geofence needs all three location values, in range', () => {
  const full = forms.buildEventBody({ ...goodEvent, latitude: '8.0', longitude: '125.0', radius: '60' }, 3);
  assert.deepEqual([full.body.venue_latitude, full.body.venue_longitude, full.body.geofence_radius_m], [8, 125, 60]);

  const partial = forms.buildEventBody({ ...goodEvent, latitude: '8.0' }, 3);
  assert.equal(partial.ok, false);
  assert.match(partial.errors.geofence, /all three/i);

  assert.match(forms.buildEventBody({ ...goodEvent, latitude: '95', longitude: '125', radius: '60' }, 3).errors.latitude, /-90 and 90/);
  assert.match(forms.buildEventBody({ ...goodEvent, latitude: '8', longitude: '125', radius: '5' }, 3).errors.radius, /10 and 5000/);
});

test('an event must have a title, a venue and an end after its start', () => {
  const errors = forms.buildEventBody({ ...goodEvent, title: ' ', venue: '', endsAt: '2026-12-05 13:00' }, 3).errors;
  assert.ok(errors.title && errors.venue && errors.endsAt);
  assert.ok(forms.buildEventBody({ ...goodEvent, startsAt: 'soon' }, 3).errors.startsAt);
});

// ---------------------------------------------------------------- other forms
test('a point award needs a non-zero whole number, a remark and a source', () => {
  assert.deepEqual(forms.buildAward({ points: '-3', remarks: ' late ', eventId: 4, ruleId: null }, 2).body,
    { house_id: 2, event_id: 4, rule_id: null, points: -3, remarks: 'late' });
  for (const bad of [{ points: '0' }, { points: '2.5' }, { points: 'many' }, { remarks: '' }, { eventId: null, ruleId: null }]) {
    assert.equal(forms.buildAward({ points: '5', remarks: 'ok', eventId: 4, ruleId: null, ...bad }, 2).ok, false, JSON.stringify(bad));
  }
});

test('a reason must say something', () => {
  assert.equal(forms.checkReason('  ').ok, false);
  assert.equal(forms.checkReason('x'.repeat(301)).ok, false);
  assert.deepEqual(forms.checkReason(' phone died '), { ok: true, value: 'phone died' });
});

test('an announcement needs a title and a message', () => {
  assert.equal(forms.buildAnnouncement({ title: '', body: 'x' }, 3).ok, false);
  assert.deepEqual(forms.buildAnnouncement({ title: ' Practice ', body: ' Friday ' }, 3).body, { title: 'Practice', body: 'Friday', house_id: 3 });
});

test('the password rules match the server', () => {
  assert.equal(forms.checkPasswordChange('old-pass1', 'Brand-new-1', 'Brand-new-1').ok, true);
  assert.match(forms.checkPasswordChange('old-pass1', 'short1', 'short1').error, /8 characters/);
  assert.match(forms.checkPasswordChange('old-pass1', 'nodigitshere', 'nodigitshere').error, /number/);
  assert.match(forms.checkPasswordChange('old-pass1', 'Brand-new-1', 'Other-new-1').error, /do not match/);
  assert.match(forms.checkPasswordChange('same-pass1', 'same-pass1', 'same-pass1').error, /different/);
  assert.match(forms.checkPasswordChange('', 'Brand-new-1', 'Brand-new-1').error, /current/);
});

// ---------------------------------------------------------------- officer API calls
test('each officer action sends the request the server expects', async () => {
  const calls = record({ data: { id: 9 } });
  await officer.createEvent({ title: 't', venue_name: 'v', house_ids: [1], starts_at: 'a', ends_at: 'b' });
  await officer.updateEvent(9, { title: 'new' });
  await officer.changeEventStatus(9, 'scheduled');
  await officer.recordAttendance(9, 5, 'phone died');
  await officer.correctAttendance(70, 'wrong student');
  await officer.awardPoints({ house_id: 1, event_id: 9, rule_id: null, points: 5, remarks: 'won' });
  await officer.voidAward(11, 'mistake');
  await officer.saveAnnouncement(null, { title: 't', body: 'b', house_id: 1 });
  await officer.saveAnnouncement(12, { title: 't', body: 'b2', house_id: 1 });
  await officer.announcementAction(12, 'publish');
  await officer.markAllRead();
  await officer.saveProfileName('New Name');
  await officer.changePassword({ current_password: 'a', password: 'b', password_confirmation: 'b' });

  assert.deepEqual(calls.map((c) => `${c.method} ${c.url}`), [
    'POST /events', 'PATCH /events/9', 'PATCH /events/9/status', 'POST /events/9/attendance', 'DELETE /attendance/70',
    'POST /point-awards', 'POST /point-awards/11/void', 'POST /announcements', 'PATCH /announcements/12',
    'POST /announcements/12/publish', 'POST /notifications/mark-all-read', 'PATCH /auth/profile', 'POST /auth/change-password',
  ]);
  assert.deepEqual(calls[3].body, { student_id: 5, reason: 'phone died' });
  assert.deepEqual(calls[4].body, { reason: 'wrong student' });
  assert.deepEqual(calls[6].body, { void_reason: 'mistake' });
  assert.deepEqual(calls[2].body, { status: 'scheduled' });
});

test('list helpers ask for the right pages and filters', async () => {
  const calls = record({ data: [], meta: { total: 0 } });
  await officer.listHouseAwards(2);
  await officer.listRoster(2, 'ana');
  await officer.listMyAttendance();
  await officer.listEventAttendance(9);

  assert.deepEqual(calls.map((c) => c.url), [
    '/point-awards?house_id=2&per_page=50',
    '/students?house_id=2&per_page=100&search=ana&sort=last_name',
    '/attendance/mine?per_page=50',
    '/events/9/attendance?per_page=100',
  ]);
});
