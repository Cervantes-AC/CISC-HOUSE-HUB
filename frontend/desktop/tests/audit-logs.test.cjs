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
const { AuditLogsPage } = require("../src/renderer/src/pages/AuditLogsPage.tsx");

const log = {
  id: 21,
  action: "user.approved",
  entity_type: "user",
  entity_id: 8,
  actor: { full_name: "Admin", email: "admin@example.test" },
  actor_user_id: 1,
  old_values: { account_status: "pending" },
  new_values: { account_status: "active", is_active: true },
  ip_address: "127.0.0.1",
  client_platform: "desktop",
  created_at: "2026-11-28T10:00:00Z",
};

test("audit filters reach the API and details show immutable before/after values", async (t) => {
  const queries = [];
  let detailId;
  window.desktop = {
    listAuditLogs: async (query) => {
      queries.push(query);
      return { data: [log], meta: { current_page: query.page, last_page: 2, total: 26 } };
    },
    getAuditLog: async (id) => {
      detailId = id;
      return log;
    },
  };
  render(React.createElement(AuditLogsPage));
  t.after(() => cleanup());

  await screen.findByText("user.approved");
  fireEvent.change(screen.getByLabelText("Action"), { target: { value: "user.approved" } });
  fireEvent.change(screen.getByLabelText("Entity type"), { target: { value: "user" } });
  fireEvent.change(screen.getByLabelText("Entity ID"), { target: { value: "8" } });
  fireEvent.change(screen.getByLabelText("Actor user ID"), { target: { value: "1" } });
  fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-11-01" } });
  fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-11-30" } });
  fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));

  await waitFor(() => assert.deepEqual(queries.at(-1), {
    page: 1,
    per_page: 25,
    action: "user.approved",
    entity_type: "user",
    entity_id: 8,
    actor_user_id: 1,
    from: "2026-11-01T00:00:00.000Z",
    to: "2026-11-30T23:59:59.999Z",
  }));
  fireEvent.click(screen.getByRole("button", { name: "View details" }));
  assert.ok(await screen.findByText("Previous values"));
  await waitFor(() => assert.equal(detailId, 21));
  assert.ok(screen.getByText(/"account_status": "active"/));
});

test("audit filters reject reversed date ranges before requesting the API", async (t) => {
  let requestCount = 0;
  window.desktop = {
    listAuditLogs: async () => {
      requestCount += 1;
      return { data: [], meta: { current_page: 1, last_page: 1, total: 0 } };
    },
    getAuditLog: async () => log,
  };
  render(React.createElement(AuditLogsPage));
  t.after(() => cleanup());

  await screen.findByText("No audit entries match these filters.");
  fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-11-30" } });
  fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-11-01" } });
  fireEvent.click(screen.getByRole("button", { name: "Apply filters" }));

  assert.equal(requestCount, 1);
  assert.ok(await screen.findByText("The start date must be on or before the end date."));
});
