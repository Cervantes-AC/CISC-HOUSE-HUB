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
const { AttendancePage } = require("../src/renderer/src/pages/AttendancePage.tsx");

const event = {
  id: 4,
  title: "Spring Gathering",
  description: null,
  venue_name: "Main Hall",
  starts_at: "2026-12-01T10:00:00+08:00",
  ends_at: "2026-12-01T12:00:00+08:00",
  status: "scheduled",
  houses: [{ id: 1, name: "Java", color_hex: "#E76F51", motto: null, description: null }],
};
const student = {
  id: 8,
  student_number: "2026-008",
  first_name: "Mika",
  middle_name: null,
  last_name: "Santos",
  full_name: "Mika Santos",
  course: "BS Computer Science",
  year_level: 1,
  is_active: true,
};
const record = {
  id: 9,
  event_id: 4,
  student_id: 8,
  house_id: 1,
  method: "manual",
  checked_in_at: "2026-12-01T10:05:00+08:00",
  manual_reason: "Late arrival",
  student: { student_number: student.student_number, name: student.full_name },
  house: event.houses[0],
};

function installDesktop(overrides = {}) {
  window.desktop = {
    listEvents: async () => ({ data: [event], meta: { current_page: 1, last_page: 1, total: 1 } }),
    listStudents: async () => ({ data: [student], meta: { current_page: 1, last_page: 1, total: 1 } }),
    listAttendance: async () => ({ data: [record], meta: { current_page: 1, last_page: 1, total: 1 } }),
    getAttendanceSummary: async () => ({ event_id: 4, total: 1, by_house: [{ house_id: 1, present: 1 }] }),
    recordAttendance: async () => record,
    correctAttendance: async () => undefined,
    ...overrides,
  };
}

test("attendance records require a reason and corrections are explicitly audited", async (t) => {
  let recorded;
  let correction;
  installDesktop({
    recordAttendance: async (eventId, input) => {
      recorded = { eventId, input };
      return record;
    },
    correctAttendance: async (id, reason) => {
      correction = { id, reason };
    },
  });
  render(React.createElement(AttendancePage, { canManage: true }));
  t.after(() => cleanup());

  await screen.findByText("Spring Gathering · scheduled");
  fireEvent.change(screen.getByLabelText("Active student"), { target: { value: "8" } });
  fireEvent.change(screen.getByLabelText("Reason (required)"), { target: { value: "Late arrival" } });
  fireEvent.click(screen.getByRole("button", { name: "Record attendance" }));
  await waitFor(() => assert.deepEqual(recorded, {
    eventId: 4,
    input: { student_id: 8, reason: "Late arrival" },
  }));
  assert.ok(await screen.findByText("Manual attendance recorded and audit-logged."));

  await screen.findByRole("button", { name: "Correct" });
  fireEvent.click(screen.getByRole("button", { name: "Correct" }));
  fireEvent.change(screen.getByLabelText("Correction reason"), { target: { value: "Duplicate entry" } });
  fireEvent.click(screen.getByRole("button", { name: "Confirm correction" }));
  await waitFor(() => assert.deepEqual(correction, { id: 9, reason: "Duplicate entry" }));
});

test("attendance write controls are hidden without manage permission", async (t) => {
  installDesktop();
  render(React.createElement(AttendancePage, { canManage: false }));
  t.after(() => cleanup());

  await screen.findByText("Mika Santos · 2026-008");
  assert.equal(screen.queryByRole("button", { name: "Record attendance" }), null);
  assert.equal(screen.queryByRole("button", { name: "Correct" }), null);
});
