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
const { cleanup, render, screen } = require("@testing-library/react");
const { AdminWorkspace } = require("../src/renderer/src/layouts/AdminWorkspace.tsx");
const { LoginPage } = require("../src/renderer/src/pages/LoginPage.tsx");
const { DESKTOP_PERMISSIONS } = require("../src/shared/api.ts");

const user = { id: 1, full_name: "Ana Cruz", email: "ana@school.edu", role: "admin", is_active: true };
const empty = async () => ({ data: [], meta: { current_page: 1, last_page: 1, total: 0 } });

function workspace(t, permissions) {
  window.desktop = {
    listStudents: empty, listHouses: empty, listEvents: empty, listAnnouncements: empty, listUsers: empty,
    listRankings: async () => [], listNotifications: async () => ({ data: [], meta: { current_page: 1, last_page: 1, total: 0, unread_count: 0 } }),
  };
  const view = render(React.createElement(AdminWorkspace, { user, permissions, onLogout() {} }));
  t.after(() => cleanup());
  return view;
}

const texts = (container, selector) => [...container.querySelectorAll(selector)].map((n) => n.textContent);

test("sidebar groups sections like the web", (t) => {
  const { container } = workspace(t, [...DESKTOP_PERMISSIONS]);
  assert.deepEqual(texts(container, ".workspace-nav-group"), ["Overview", "Records", "Communication", "Administration", "Account"]);
  assert.deepEqual(texts(container, ".workspace-sidebar nav li"), [
    "Dashboard", "Notifications", "Points", "Students", "Houses", "House assignments", "Events", "Attendance",
    "Announcements", "Reports", "Analytics", "Audit Logs", "User Accounts", "Profile",
  ]);
});

test("a group with no permitted section is hidden", (t) => {
  const { container } = workspace(t, ["students.view", "reports.view"]);
  assert.deepEqual(texts(container, ".workspace-nav-group"), ["Overview", "Records", "Administration", "Account"]);
});

test("the dashboard is the first section shown", (t) => {
  workspace(t, [...DESKTOP_PERMISSIONS]);
  assert.equal(screen.getByRole("button", { name: "Dashboard" }).getAttribute("aria-current"), "page");
});

test("the sidebar shows the CISC logo and keeps long account text reachable", (t) => {
  const { container } = workspace(t, ["students.view"]);
  assert.equal(screen.getAllByRole("img", { name: "CISC House Hub logo" }).length, 1);
  assert.equal(container.querySelector(".workspace-email").getAttribute("title"), user.email);
  assert.equal(container.querySelector(".workspace-user").getAttribute("title"), user.full_name);
});

test("sign-in shows the CISC logo and no house art", (t) => {
  render(React.createElement(LoginPage, { apiStatus: { status: "checking" }, onLogin: async () => ({}) }));
  t.after(() => cleanup());
  assert.equal(screen.getAllByRole("img", { name: "CISC House Hub logo" }).length, 1);
  assert.equal(screen.queryByRole("img", { name: /crest/i }), null);
});
