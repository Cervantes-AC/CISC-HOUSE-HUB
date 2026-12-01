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

test("editing keeps an event's geofence and can set one, so QR check-in works", async (t) => {
  eventRecord = {
    ...eventRecord,
    status: "draft",
    venue_latitude: "7.080000",
    venue_longitude: "125.600000",
    geofence_radius_m: 100,
  };
  let saved;
  installDesktop({
    updateEvent: async (_id, input) => {
      saved = input;
      return eventRecord;
    },
  });
  render(React.createElement(EventsPage, { canManage: true }));
  t.after(() => cleanup());

  await screen.findByText("Spring Gathering");
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  assert.equal(screen.getByLabelText("Venue latitude").value, "7.080000");
  fireEvent.change(screen.getByLabelText("Geofence radius (m)"), { target: { value: "150" } });
  fireEvent.click(screen.getByRole("button", { name: "Save event" }));

  await waitFor(() => assert.ok(saved));
  assert.equal(saved.venue_latitude, 7.08);
  assert.equal(saved.venue_longitude, 125.6);
  assert.equal(saved.geofence_radius_m, 150);
});

test("a partly filled geofence is refused before it reaches the API", async (t) => {
  eventRecord = { ...eventRecord, venue_latitude: null, venue_longitude: null, geofence_radius_m: null };
  let calls = 0;
  installDesktop({ updateEvent: async () => { calls += 1; return eventRecord; } });
  render(React.createElement(EventsPage, { canManage: true }));
  t.after(() => cleanup());

  await screen.findByText("Spring Gathering");
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  fireEvent.change(screen.getByLabelText("Venue latitude"), { target: { value: "7.08" } });
  fireEvent.click(screen.getByRole("button", { name: "Save event" }));

  assert.match((await screen.findByRole("alert")).textContent, /latitude, longitude and radius/i);
  assert.equal(calls, 0);
});

test("the check-in code is shown as a QR image that the mobile app can read, with the typed code beside it", async (t) => {
  eventRecord = {
    id: 4, title: "Spring Gathering", description: null, venue_name: "Main Hall",
    starts_at: "2026-12-01T10:00:00+08:00", ends_at: "2026-12-01T12:00:00+08:00", status: "ongoing", houses: [house],
  };
  installDesktop();
  const { container } = render(React.createElement(EventsPage, { canManage: true }));
  t.after(() => cleanup());

  await screen.findByText("Spring Gathering");
  fireEvent.click(screen.getByRole("button", { name: /check-in code|QR/i }));

  const image = await waitFor(() => {
    const found = container.querySelector("svg[role='img']");
    assert.ok(found, "a QR image is drawn");
    return found;
  });
  assert.match(image.getAttribute("aria-label"), /check-in/i);
  assert.ok(screen.getByText("123456"), "the numeric code stays available");
});
