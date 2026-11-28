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
const { AssignmentsPage } = require("../src/renderer/src/pages/AssignmentsPage.tsx");

const student = {
  id: 8,
  student_number: "2026-008",
  full_name: "Mika Santos",
  first_name: "Mika",
  middle_name: null,
  last_name: "Santos",
  course: "BS Computer Science",
  year_level: 1,
  is_active: true,
};
const houses = [
  { id: 1, name: "Java", color_hex: "#E76F51", motto: null, description: null },
  { id: 2, name: "Python", color_hex: "#2A9D8F", motto: null, description: null },
];
const previousAssignment = {
  id: 14,
  student_id: 8,
  house_id: 1,
  house_name: "Java",
  assigned_at: "2026-01-10T00:00:00+08:00",
  ended_at: null,
  reason: null,
  is_current: true,
};

function installDesktop(overrides = {}) {
  window.desktop = {
    listStudents: async () => ({
      data: [student],
      meta: { current_page: 1, last_page: 1, total: 1 },
    }),
    listHouses: async () => ({
      data: houses,
      meta: { current_page: 1, last_page: 1, total: houses.length },
    }),
    listStudentAssignments: async () => ({
      data: [previousAssignment],
      meta: { current_page: 1, last_page: 1, total: 1 },
    }),
    assignHouse: async () => ({ ...previousAssignment, id: 15 }),
    ...overrides,
  };
}

test("house transfer requires confirmation and records the selected destination", async (t) => {
  let submitted;
  installDesktop({
    assignHouse: async (input) => {
      submitted = input;
      return previousAssignment;
    },
  });
  render(React.createElement(AssignmentsPage, { canCreate: true }));
  t.after(() => cleanup());

  await screen.findByRole("option", { name: /Mika Santos/ });
  fireEvent.change(await screen.findByLabelText("Active student"), {
    target: { value: "8" },
  });
  await screen.findByRole("button", { name: "Transfer student" });
  fireEvent.change(screen.getByLabelText("Destination house"), {
    target: { value: "2" },
  });
  fireEvent.change(screen.getByLabelText("Reason (optional)"), {
    target: { value: "Student request" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Transfer student" }));

  assert.ok(await screen.findByRole("alertdialog"));
  fireEvent.click(screen.getByRole("button", { name: "Confirm transfer" }));
  await waitFor(() => assert.deepEqual(submitted, {
    student_id: 8,
    house_id: 2,
    reason: "Student request",
  }));
  assert.ok(await screen.findByText("House transfer completed."));
});

test("assignment history remains visible when assignment permissions are absent", async (t) => {
  installDesktop();
  render(React.createElement(AssignmentsPage, { canCreate: false }));
  t.after(() => cleanup());

  await screen.findByRole("option", { name: /Mika Santos/ });
  fireEvent.change(await screen.findByLabelText("Active student"), {
    target: { value: "8" },
  });
  assert.ok(await screen.findByText("Current"));
  assert.equal(screen.queryByRole("button", { name: "Transfer student" }), null);
});
