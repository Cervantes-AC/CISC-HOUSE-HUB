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
const {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} = require("@testing-library/react");
const { StudentsPage } = require("../src/renderer/src/pages/StudentsPage.tsx");

const student = {
  id: 17,
  student_number: "2026-001",
  first_name: "Alex",
  middle_name: null,
  last_name: "Rivera",
  full_name: "Alex Rivera",
  course: "BS Computer Science",
  year_level: 2,
  is_active: true,
  house: { house_id: 1, house_name: "Java" },
};

function installDesktop(overrides = {}) {
  window.desktop = {
    listStudents: async () => ({
      data: [student],
      meta: { current_page: 1, last_page: 1, total: 1 },
    }),
    createStudent: async () => student,
    updateStudent: async () => student,
    deactivateStudent: async () => ({ ...student, is_active: false }),
    ...overrides,
  };
}

const fullPermissions = {
  canCreate: true,
  canUpdate: true,
  canDeactivate: true,
};

test("student list surfaces API failures instead of showing an empty roster", async (t) => {
  installDesktop({
    listStudents: async () => {
      throw new Error("Permission denied.");
    },
  });
  render(React.createElement(StudentsPage, fullPermissions));
  t.after(() => cleanup());

  assert.equal((await screen.findByRole("alert")).textContent, "Permission denied.");
  assert.equal(screen.queryByText("No student records match these filters."), null);
});

test("student filters are sent to the paginated student API", async (t) => {
  const queries = [];
  installDesktop({
    listStudents: async (query) => {
      queries.push(query);
      return {
        data: [student],
        meta: { current_page: query.page, last_page: 1, total: 1 },
      };
    },
  });
  render(React.createElement(StudentsPage, fullPermissions));
  t.after(() => cleanup());
  await screen.findByText("2026-001");

  fireEvent.change(screen.getByRole("searchbox", { name: "Search students" }), {
    target: { value: "2026" },
  });
  fireEvent.change(screen.getByRole("searchbox", { name: "Filter by course" }), {
    target: { value: "Computer Science" },
  });
  fireEvent.change(screen.getByLabelText("Filter by year level"), {
    target: { value: "2" },
  });
  fireEvent.change(screen.getByLabelText("Filter by status"), {
    target: { value: "inactive" },
  });

  await waitFor(() => {
    const latestQuery = queries[queries.length - 1];
    assert.deepEqual(latestQuery, {
      page: 1,
      per_page: 25,
      search: "2026",
      course: "Computer Science",
      year_level: 2,
      is_active: false,
    });
  });
});

test("student management creates and deactivates records through fixed desktop methods", async (t) => {
  let createdInput;
  let deactivatedId;
  let latestStudents = [student];
  installDesktop({
    listStudents: async () => ({
      data: latestStudents,
      meta: { current_page: 1, last_page: 1, total: latestStudents.length },
    }),
    createStudent: async (input) => {
      createdInput = input;
      const created = {
        ...student,
        id: 18,
        student_number: input.student_number,
        full_name: `${input.first_name} ${input.last_name}`,
      };
      latestStudents = [...latestStudents, created];
      return created;
    },
    deactivateStudent: async (id) => {
      deactivatedId = id;
      latestStudents = latestStudents.map((item) =>
        item.id === id ? { ...item, is_active: false } : item,
      );
      return { ...student, is_active: false };
    },
  });
  render(React.createElement(StudentsPage, fullPermissions));
  t.after(() => cleanup());
  await screen.findByText("2026-001");

  fireEvent.click(screen.getByRole("button", { name: "Add student" }));
  fireEvent.change(screen.getByLabelText("Student number"), {
    target: { value: "2026-002" },
  });
  fireEvent.change(screen.getByLabelText("First name"), {
    target: { value: "Jamie" },
  });
  fireEvent.change(screen.getByLabelText("Last name"), {
    target: { value: "Santos" },
  });
  fireEvent.change(screen.getByLabelText("Course"), {
    target: { value: "BS Computer Science" },
  });
  fireEvent.change(screen.getByLabelText("Year level"), {
    target: { value: "3" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Create student" }));

  await waitFor(() => assert.equal(createdInput.year_level, 3));
  assert.equal(createdInput.middle_name, null);
  assert.equal(createdInput.student_number, "2026-002");

  await screen.findByText("2026-001");
  const originalStudentRow = screen.getByText("2026-001").closest("tr");
  fireEvent.click(originalStudentRow.querySelector(".danger-button"));
  await React.act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await waitFor(() => assert.equal(deactivatedId, 17));
  });
  assert.match(screen.getByText(/Student deactivated/).textContent, /history were kept/);
});

test("student actions are hidden when the matching permissions are absent", async (t) => {
  installDesktop();
  render(
    React.createElement(StudentsPage, {
      canCreate: false,
      canUpdate: false,
      canDeactivate: false,
    }),
  );
  t.after(() => cleanup());

  await screen.findByText("2026-001");
  assert.equal(screen.queryByRole("button", { name: "Add student" }), null);
  assert.equal(screen.queryByRole("button", { name: "Edit" }), null);
  assert.equal(screen.queryByRole("button", { name: "Deactivate" }), null);
});
