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
const { StudentsPage } = require("../src/renderer/src/pages/StudentsPage.tsx");

const student = {
  id: 17,
  student_number: "2026-001",
  first_name: "Alex",
  middle_name: null,
  last_name: "Rivera",
  course: "BS Computer Science",
  year_level: 2,
  is_active: true,
  house: { house_id: 1, house_name: "Java" },
};

function installDesktop(overrides = {}) {
  window.desktop = {
    listStudents: async () => ({ data: [student], meta: { current_page: 1, last_page: 1, total: 1 } }),
    createStudent: async () => student,
    updateStudent: async () => student,
    deactivateStudent: async () => ({ ...student, is_active: false }),
    ...overrides,
  };
}

test("student list surfaces API failures instead of showing an empty roster", async (t) => {
  installDesktop({
    listStudents: async () => {
      throw new Error("Permission denied.");
    },
  });
  render(React.createElement(StudentsPage));
  t.after(() => cleanup());

  assert.equal((await screen.findByRole("alert")).textContent, "Permission denied.");
  assert.equal(screen.queryByText("No student records match this search."), null);
});

test("student management creates validated numeric fields and confirms soft deactivation", async (t) => {
  let createdInput;
  let deactivatedId;
  let latestList = [student];
  installDesktop({
    listStudents: async () => ({
      data: latestList,
      meta: { current_page: 1, last_page: 1, total: latestList.length },
    }),
    createStudent: async (input) => {
      createdInput = input;
      const created = { ...student, id: 18, student_number: input.student_number };
      latestList = [student, created];
      return created;
    },
    deactivateStudent: async (id) => {
      deactivatedId = id;
      latestList = latestList.filter((item) => item.id !== id);
      return { ...student, is_active: false };
    },
  });
  render(React.createElement(StudentsPage));
  t.after(() => cleanup());

  await screen.findByText("2026-001");
  fireEvent.click(screen.getByRole("button", { name: "Add student" }));
  fireEvent.change(screen.getByLabelText("Student number"), { target: { value: "2026-002" } });
  fireEvent.change(screen.getByLabelText("First name"), { target: { value: "Jamie" } });
  fireEvent.change(screen.getByLabelText("Last name"), { target: { value: "Santos" } });
  fireEvent.change(screen.getByLabelText("Course"), { target: { value: "BS Computer Science" } });
  fireEvent.change(screen.getByLabelText("Year level"), { target: { value: "3" } });
  fireEvent.click(screen.getByRole("button", { name: "Create student" }));

  await waitFor(() => assert.equal(createdInput.year_level, 3));
  assert.equal(createdInput.middle_name, null);
  assert.equal(createdInput.student_number, "2026-002");
  await screen.findByText("2026-002");

  const row = screen.getByText("2026-001").closest("tr");
  fireEvent.click(row.querySelector("button.danger-button"));
  await React.act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
  assert.equal(deactivatedId, 17);
  assert.match(screen.getByText(/Student deactivated/).textContent, /history were kept/);
});
