require("./register-typescript.cjs");

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { JSDOM } = require("jsdom");

const dom = new JSDOM("<!doctype html><html><body></body></html>", { pretendToBeVisual: true });
global.window = dom.window;
global.document = dom.window.document;
global.HTMLElement = dom.window.HTMLElement;
global.Event = dom.window.Event;
global.IS_REACT_ACT_ENVIRONMENT = true;
Object.defineProperty(global, "navigator", { configurable: true, value: dom.window.navigator });

const React = require("react");
const { cleanup, fireEvent, render, screen, waitFor } = require("@testing-library/react");
const { DashboardPage } = require("../src/renderer/src/pages/DashboardPage.tsx");
const { NotificationsPage } = require("../src/renderer/src/pages/NotificationsPage.tsx");
const { ProfilePage } = require("../src/renderer/src/pages/ProfilePage.tsx");

const user = { id: 1, full_name: "Ana Cruz", email: "ana@school.edu", role: "admin", is_active: true };
const meta = (total, extra = {}) => ({ current_page: 1, last_page: 1, total, ...extra });
const note = (id, read) => ({
  id, type: "announcement", title: `Notice ${id}`, body: "Body text", announcement_id: null, event_id: null,
  scheduled_for: "2026-12-01T01:00:00Z", read_at: read ? "2026-12-01T02:00:00Z" : null, is_read: read,
  created_at: "2026-12-01T01:00:00Z",
});

// ---------------------------------------------------------------- dashboard
const rankings = [
  { rank: 1, house_id: 1, name: "Java", total_points: 195 },
  { rank: 1, house_id: 2, name: "Python", total_points: 195 },
  { rank: 3, house_id: 3, name: "Perl", total_points: 170 },
];
const live = { id: 5, title: "Quiz Bowl", description: null, venue_name: "Commons", status: "ongoing",
  starts_at: "2026-12-01T01:00:00Z", ends_at: "2026-12-01T05:00:00Z" };
const soon = { ...live, id: 6, title: "Parade", status: "scheduled", starts_at: "2026-12-07T01:00:00Z", ends_at: "2026-12-07T05:00:00Z" };
const draft = { ...live, id: 7, title: "Secret draft", status: "draft" };

test("the dashboard shows standings, live and coming events, pending accounts and the unread count", async (t) => {
  window.desktop = {
    listRankings: async () => rankings,
    listEvents: async () => ({ data: [draft, soon, live], meta: meta(3) }),
    listUsers: async () => ({ data: [], meta: meta(4) }),
    listNotifications: async () => ({ data: [], meta: meta(9, { unread_count: 3 }) }),
  };
  const opened = [];
  render(React.createElement(DashboardPage, {
    permissions: ["points.view", "events.view", "users.view"], onOpen: (id) => opened.push(id),
  }));
  t.after(() => cleanup());

  assert.ok(await screen.findByText(/tied for first/i));
  assert.ok(screen.getByText("Quiz Bowl"));
  assert.ok(screen.getByText("Parade"));
  assert.equal(screen.queryByText("Secret draft"), null, "drafts are not live or coming up");
  assert.ok(screen.getByText("4 accounts waiting for approval"));
  fireEvent.click(screen.getByRole("button", { name: /3 unread notifications/i }));
  assert.deepEqual(opened, ["notifications"]);
});

test("the dashboard leaves out what the administrator may not see, and one failure does not hide the rest", async (t) => {
  window.desktop = {
    listRankings: async () => { throw new Error("Points are unavailable."); },
    listNotifications: async () => ({ data: [], meta: meta(0, { unread_count: 0 }) }),
    listEvents: async () => { throw new Error("must not be called without events.view"); },
    listUsers: async () => { throw new Error("must not be called without users.view"); },
  };
  render(React.createElement(DashboardPage, { permissions: ["points.view"], onOpen() {} }));
  t.after(() => cleanup());

  assert.ok(await screen.findByText("Points are unavailable."));
  assert.ok(await screen.findByText(/no unread notifications/i));
  assert.equal(screen.queryByText(/accounts waiting/i), null);
});

// ------------------------------------------------------------ notifications
test("the inbox marks one notice read and then all of them", async (t) => {
  let rows = [note(1, false), note(2, false), note(3, true)];
  const calls = [];
  window.desktop = {
    listNotifications: async (query) => {
      calls.push(["list", query]);
      const shown = query.unread ? rows.filter((r) => !r.is_read) : rows;
      return { data: shown, meta: meta(shown.length, { unread_count: rows.filter((r) => !r.is_read).length }) };
    },
    markNotificationRead: async (id) => {
      calls.push(["read", id]);
      rows = rows.map((r) => (r.id === id ? note(id, true) : r));
      return note(id, true);
    },
    markAllNotificationsRead: async () => {
      calls.push(["all"]);
      rows = rows.map((r) => note(r.id, true));
    },
  };
  render(React.createElement(NotificationsPage, { onUnreadChange() {} }));
  t.after(() => cleanup());

  await screen.findByText("Notice 1");
  fireEvent.click(screen.getAllByRole("button", { name: "Mark read" })[0]);
  await waitFor(() => assert.deepEqual(calls.filter((c) => c[0] === "read"), [["read", 1]]));
  fireEvent.click(await screen.findByRole("button", { name: "Mark all read" }));
  await waitFor(() => assert.ok(calls.some((c) => c[0] === "all")));
  await waitFor(() => assert.equal(screen.queryAllByRole("button", { name: "Mark read" }).length, 0));
});

test("the unread filter asks the server for unread notices only", async (t) => {
  const queries = [];
  window.desktop = {
    listNotifications: async (query) => { queries.push(query); return { data: [], meta: meta(0, { unread_count: 0 }) }; },
  };
  render(React.createElement(NotificationsPage, { onUnreadChange() {} }));
  t.after(() => cleanup());

  await screen.findByText(/no notifications/i);
  fireEvent.click(screen.getByRole("button", { name: "Unread" }));
  await waitFor(() => assert.equal(queries.at(-1).unread, true));
});

// ------------------------------------------------------------------ profile
test("the profile saves a new name and reports it to the app", async (t) => {
  const saved = [];
  const changed = [];
  window.desktop = {
    updateProfile: async (name) => { saved.push(name); return { ...user, full_name: name }; },
    changePassword: async () => {},
  };
  render(React.createElement(ProfilePage, { user, onUserChange: (u) => changed.push(u) }));
  t.after(() => cleanup());

  fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Ana Marie Cruz" } });
  fireEvent.click(screen.getByRole("button", { name: "Save name" }));

  await waitFor(() => assert.deepEqual(saved, ["Ana Marie Cruz"]));
  assert.equal(changed[0].full_name, "Ana Marie Cruz");
  assert.ok(await screen.findByText("Name saved."));
  assert.ok(screen.getByText(user.email));
});

test("the profile never sends a short name or mismatched passwords", async (t) => {
  let sent = 0;
  window.desktop = { updateProfile: async () => { sent += 1; return user; }, changePassword: async () => { sent += 1; } };
  render(React.createElement(ProfilePage, { user, onUserChange() {} }));
  t.after(() => cleanup());

  fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "A" } });
  fireEvent.click(screen.getByRole("button", { name: "Save name" }));
  assert.ok(await screen.findByText("Enter your full name."));

  fireEvent.change(screen.getByLabelText("Current password"), { target: { value: "old-password1" } });
  fireEvent.change(screen.getByLabelText("New password"), { target: { value: "Brand-new-1" } });
  fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "Different-1" } });
  fireEvent.click(screen.getByRole("button", { name: "Change password" }));
  assert.ok(await screen.findByText("Passwords do not match."));
  assert.equal(sent, 0);
});

test("changing the password clears the fields and shows the server's reason on failure", async (t) => {
  let fail = true;
  const sent = [];
  window.desktop = {
    updateProfile: async () => user,
    changePassword: async (input) => {
      sent.push(input);
      if (fail) throw new Error("The current password is incorrect.");
    },
  };
  render(React.createElement(ProfilePage, { user, onUserChange() {} }));
  t.after(() => cleanup());

  const fill = () => {
    fireEvent.change(screen.getByLabelText("Current password"), { target: { value: "old-password1" } });
    fireEvent.change(screen.getByLabelText("New password"), { target: { value: "Brand-new-1" } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "Brand-new-1" } });
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
  };

  fill();
  assert.ok(await screen.findByText("The current password is incorrect."));

  fail = false;
  fill();
  assert.ok(await screen.findByText(/password has been changed/i));
  assert.equal(screen.getByLabelText("Current password").value, "");
  assert.deepEqual(sent.at(-1), { current_password: "old-password1", password: "Brand-new-1", password_confirmation: "Brand-new-1" });
});
