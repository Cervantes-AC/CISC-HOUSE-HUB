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
const { ReportsPage } = require("../src/renderer/src/pages/ReportsPage.tsx");

function installDesktop(overrides = {}) {
  window.desktop = {
    listHouses: async () => ({
      data: [{ id: 8, name: "Java", color_hex: "#E76F51", motto: null, description: null }],
      meta: { current_page: 1, last_page: 1, total: 1 },
    }),
    listEvents: async () => ({
      data: [{ id: 3, title: "Opening Day", description: null, venue_name: "Hall", starts_at: "2026-11-20T08:00:00Z", ends_at: "2026-11-20T10:00:00Z", status: "completed" }],
      meta: { current_page: 1, last_page: 1, total: 1 },
    }),
    getMembershipReport: async () => ({
      data: [{
        id: 1, student_number: "S001", first_name: "Ana", middle_name: null,
        last_name: "Santos", full_name: "Ana Santos", course: "BSIT",
        year_level: 2, is_active: true, house: { house_id: 8, house_name: "Java" },
      }],
      meta: {
        current_page: 1, last_page: 1, total: 1,
        generated_at: "2026-11-28T10:00:00Z",
        houses: [{ house_id: 8, name: "Java", members: 1 }],
        by_course_year: [{ course: "BSIT", year_level: 2, members: 1 }],
      },
    }),
    getAttendanceReport: async () => ({
      generated_at: "2026-11-28T10:00:00Z",
      range: { from: "2026-11-01T00:00:00Z", to: "2026-11-28T23:59:59Z" },
      filters: { house_id: null, event_id: null, method: "manual" },
      summary: { events: 1, records: 1 },
      per_house: [{ house_id: 8, name: "Java", records: 1 }],
      events: [{
        event_id: 3, title: "Opening Day", starts_at: "2026-11-20T08:00:00Z",
        status: "completed", records: 1, distinct_students: 1,
        houses: [{ house_id: 8, name: "Java", present: 1, expected_members: 2, attendance_rate_pct: 50 }],
      }],
    }),
    ...overrides,
  };
}

test("membership reports apply filters and paginate the roster", async (t) => {
  const queries = [];
  installDesktop({
    getMembershipReport: async (query) => {
      queries.push(query);
      return {
        data: [],
        meta: {
          current_page: query.page, last_page: 2, total: 26,
          generated_at: "2026-11-28T10:00:00Z",
          houses: [{ house_id: 8, name: "Java", members: 26 }],
          by_course_year: [],
        },
      };
    },
  });
  render(React.createElement(ReportsPage));
  t.after(() => cleanup());

  await screen.findByText("Set optional filters and run the membership report.");
  fireEvent.change(screen.getByLabelText("House"), { target: { value: "8" } });
  fireEvent.change(screen.getByLabelText("Course"), { target: { value: "BSIT" } });
  fireEvent.change(screen.getByLabelText("Year level"), { target: { value: "2" } });
  fireEvent.click(screen.getByRole("button", { name: "Run report" }));

  await screen.findByText("26");
  assert.deepEqual(queries[0], { page: 1, per_page: 25, house_id: 8, course: "BSIT", year_level: 2 });
  fireEvent.click(screen.getByRole("button", { name: "Next" }));
  await waitFor(() => assert.equal(queries[1]?.page, 2));
});

test("attendance report applies date, method, and event filters and renders rates", async (t) => {
  let query;
  installDesktop({
    getAttendanceReport: async (filters) => {
      query = filters;
      return {
        generated_at: "2026-11-28T10:00:00Z",
        range: { from: "2026-11-01T00:00:00Z", to: "2026-11-28T23:59:59Z" },
        filters: { house_id: 8, event_id: 3, method: "manual" },
        summary: { events: 1, records: 1 },
        per_house: [{ house_id: 8, name: "Java", records: 1 }],
        events: [{
          event_id: 3, title: "Opening Day", starts_at: "2026-11-20T08:00:00Z",
          status: "completed", records: 1, distinct_students: 1,
          houses: [{ house_id: 8, name: "Java", present: 1, expected_members: 2, attendance_rate_pct: 50 }],
        }],
      };
    },
  });
  render(React.createElement(ReportsPage));
  t.after(() => cleanup());

  await screen.findByRole("option", { name: "Java" });
  fireEvent.click(screen.getByRole("button", { name: "Attendance" }));
  fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-11-01" } });
  fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-11-28" } });
  fireEvent.change(screen.getByLabelText("House"), { target: { value: "8" } });
  fireEvent.change(screen.getByLabelText("Event"), { target: { value: "3" } });
  fireEvent.change(screen.getByLabelText("Check-in method"), { target: { value: "manual" } });
  fireEvent.click(screen.getByRole("button", { name: "Run report" }));

  assert.ok(await screen.findByText("50%"));
  assert.deepEqual(query, {
    from: "2026-11-01",
    to: "2026-11-28",
    house_id: 8,
    event_id: 3,
    method: "manual",
  });
});
