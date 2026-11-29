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
const { AttendancePage } = require("../src/renderer/src/pages/AttendancePage.tsx");
const { allPages } = require("../src/shared/allPages.ts");
const { resolveApiConfig } = require("../src/main/api/apiConfig.ts");

const paged = (rows, perPage) => async (page) => ({
  data: rows.slice((page - 1) * perPage, page * perPage),
  meta: { current_page: page, last_page: Math.max(1, Math.ceil(rows.length / perPage)), total: rows.length },
});

test("allPages returns every row, in order, and stops after the last page", async () => {
  const rows = Array.from({ length: 7 }, (_, i) => i);
  let calls = 0;
  const load = paged(rows, 3);
  assert.deepEqual(await allPages((page) => { calls += 1; return load(page); }), rows);
  assert.equal(calls, 3);
  assert.deepEqual(await allPages(paged([], 3)), []);
});

test("manual attendance offers events and students beyond the first page", async (t) => {
  const events = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, title: `Event ${i + 1}`, venue_name: "Hall", status: "ongoing", starts_at: "2026-12-01T00:00:00Z", ends_at: "2026-12-01T01:00:00Z" }));
  const students = Array.from({ length: 150 }, (_, i) => ({ id: i + 1, student_number: `S${i + 1}`, full_name: `Student ${i + 1}`, first_name: "S", last_name: `${i + 1}`, is_active: true }));
  window.desktop = {
    listEvents: ({ page }) => paged(events, 25)(page),
    listStudents: ({ page, per_page }) => paged(students, per_page)(page),
    listAttendance: async () => ({ data: [], meta: { current_page: 1, last_page: 1, total: 0 } }),
    getAttendanceSummary: async () => ({ event_id: 1, total: 0, by_house: [] }),
  };
  render(React.createElement(AttendancePage, { canManage: true }));
  t.after(() => cleanup());

  assert.ok(await screen.findByRole("option", { name: /Event 30\b/ }));
  assert.ok(await screen.findByRole("option", { name: /Student 150\b/ }));
});

test("the packaged app refuses to send the admin token over plain http to another computer", () => {
  const env = (url) => ({ DESKTOP_API_BASE_URL: url });
  assert.throws(() => resolveApiConfig(true, env("http://hub.example.edu")), /https/i);
  assert.throws(() => resolveApiConfig(true, env("http://192.168.1.10:8000")), /https/i);
  for (const url of ["https://hub.example.edu", "http://127.0.0.1:8000", "http://localhost:8000", "http://[::1]:8000"]) {
    assert.ok(resolveApiConfig(true, env(url)).baseUrl);
  }
  // Development builds may still point at a LAN server.
  assert.ok(resolveApiConfig(false, env("http://192.168.1.10:8000")).baseUrl);
});
