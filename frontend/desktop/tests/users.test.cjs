require("./register-typescript.cjs");

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { JSDOM } = require("jsdom");

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  pretendToBeVisual: true,
});
global.window = dom.window;
global.document = dom.window.document;
global.HTMLElement = dom.window.HTMLElement;
global.Event = dom.window.Event;
global.IS_REACT_ACT_ENVIRONMENT = true;
Object.defineProperty(global, "navigator", {
  configurable: true,
  value: dom.window.navigator,
});

const React = require("react");
const { cleanup, fireEvent, render, screen, waitFor } = require("@testing-library/react");
const { UsersPage } = require("../src/renderer/src/pages/UsersPage.tsx");

const pendingUser = {
  id: 8,
  full_name: "New Member",
  email: "member@example.test",
  role: "student",
  officer_house_id: null,
  is_active: false,
  account_status: "pending",
  status_reason: null,
  last_login_at: null,
  created_at: "2026-11-28T10:00:00Z",
};

function installDesktop(overrides = {}) {
  window.desktop = {
    listUsers: async () => ({ data: [pendingUser], meta: { current_page: 1, last_page: 1, total: 1 } }),
    listHouses: async () => ({
      data: [{ id: 3, name: "Java", color_hex: "#E76F51", motto: null, description: null }],
      meta: { current_page: 1, last_page: 1, total: 1 },
    }),
    createUser: async () => pendingUser,
    updateUser: async () => pendingUser,
    approveUser: async () => ({ ...pendingUser, account_status: "active", is_active: true }),
    rejectUser: async () => ({ ...pendingUser, account_status: "deactivated" }),
    suspendUser: async () => ({ ...pendingUser, account_status: "suspended" }),
    reactivateUser: async () => ({ ...pendingUser, account_status: "active", is_active: true }),
    sendUserPasswordReset: async () => "A password reset link has been sent to the account holder.",
    ...overrides,
  };
}

test("user creation leaves the account pending and never accepts a password", async (t) => {
  let created;
  installDesktop({
    createUser: async (input) => {
      created = input;
      return pendingUser;
    },
  });
  render(React.createElement(UsersPage, { canManage: true, currentUserId: 99 }));
  t.after(() => cleanup());

  await screen.findByText("New Member");
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "Sample Student" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "sample@example.test" } });
  fireEvent.click(screen.getByRole("button", { name: "Save account" }));

  await waitFor(() => assert.deepEqual(created, {
    full_name: "Sample Student",
    email: "sample@example.test",
    role: "student",
    officer_house_id: null,
  }));
  assert.ok(await screen.findByText(/created in pending status/i));
});

test("user lifecycle changes require confirmation and mandatory reasons", async (t) => {
  let approvedId;
  let rejected;
  installDesktop({
    approveUser: async (id) => {
      approvedId = id;
      return { ...pendingUser, account_status: "active", is_active: true };
    },
    rejectUser: async (id, reason) => {
      rejected = { id, reason };
      return { ...pendingUser, account_status: "deactivated" };
    },
  });
  render(React.createElement(UsersPage, { canManage: true, currentUserId: 99 }));
  t.after(() => cleanup());

  await screen.findByText("New Member");
  fireEvent.click(screen.getByRole("button", { name: "Approve" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
  await waitFor(() => assert.equal(approvedId, 8));

  fireEvent.click(screen.getByRole("button", { name: "Reject" }));
  assert.equal(screen.getByRole("button", { name: "Confirm" }).disabled, true);
  fireEvent.change(screen.getByLabelText("Reason"), { target: { value: "Duplicate registration" } });
  fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
  await waitFor(() => assert.deepEqual(rejected, { id: 8, reason: "Duplicate registration" }));
});

test("account write controls are hidden without manage permission", async (t) => {
  installDesktop();
  render(React.createElement(UsersPage, { canManage: false, currentUserId: 99 }));
  t.after(() => cleanup());

  await screen.findByText("New Member");
  assert.equal(screen.queryByRole("button", { name: "Create account" }), null);
  assert.equal(screen.queryByRole("button", { name: "Approve" }), null);
  assert.equal(screen.queryByRole("button", { name: "Reject" }), null);
});
