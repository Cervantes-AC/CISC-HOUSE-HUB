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
const { EventsPage } = require("../src/renderer/src/pages/EventsPage.tsx");

const house = {
  id: 1,
  name: "Java",
  color_hex: "#E76F51",
  motto: null,
  description: null,
};
let eventRecord = {
  id: 4,
  title: "Spring Gathering",
  description: null,
  venue_name: "Main Hall",
  starts_at: "2026-12-01T10:00:00+08:00",
  ends_at: "2026-12-01T12:00:00+08:00",
  status: "draft",
  houses: [house],
};

function installDesktop(overrides = {}) {
  window.desktop = {
    listEvents: async () => ({
      data: [eventRecord],
      meta: { current_page: 1, last_page: 1, total: 1 },
    }),
    listHouses: async () => ({
      data: [house],
      meta: { current_page: 1, last_page: 1, total: 1 },
    }),
    createEvent: async () => eventRecord,
    updateEvent: async () => eventRecord,
    changeEventStatus: async (_id, status) => {
      eventRecord = { ...eventRecord, status };
      return eventRecord;
    },
    deleteEvent: async () => undefined,
    getEventQrToken: async () => ({
      event_id: eventRecord.id,
      token: "0123456789abcdef",
      short_code: "123456",
      expires_at: "2026-12-01T10:01:00+08:00",
      rotation_secs: 30,
    }),
    ...overrides,
  };
}

test("event lifecycle uses the protected status operation and refreshes the list", async (t) => {
  eventRecord = {
    id: 4,
    title: "Spring Gathering",
    description: null,
    venue_name: "Main Hall",
    starts_at: "2026-12-01T10:00:00+08:00",
    ends_at: "2026-12-01T12:00:00+08:00",
    status: "draft",
    houses: [house],
  };
  let transition;
  installDesktop({
    changeEventStatus: async (_id, status) => {
      transition = status;
      eventRecord = { ...eventRecord, status };
      return eventRecord;
    },
  });
  render(React.createElement(EventsPage, { canManage: true }));
  t.after(() => cleanup());

  await screen.findByText("Spring Gathering");
  fireEvent.click(screen.getByRole("button", { name: "Publish" }));
  await waitFor(() => assert.equal(transition, "scheduled"));
  assert.ok(await screen.findByText("Event status changed to scheduled."));
});

test("event management actions are hidden without manage permission", async (t) => {
  installDesktop();
  render(React.createElement(EventsPage, { canManage: false }));
  t.after(() => cleanup());

  await screen.findByText("Spring Gathering");
  assert.equal(screen.queryByRole("button", { name: "Create event" }), null);
  assert.equal(screen.queryByRole("button", { name: "Publish" }), null);
  assert.equal(screen.queryByRole("button", { name: "Edit" }), null);
});
