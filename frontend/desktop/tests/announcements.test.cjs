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
const { AnnouncementsPage } = require("../src/renderer/src/pages/AnnouncementsPage.tsx");

const draft = {
  id: 12, title: "Orientation", body: "Welcome new members.", house_id: 3,
  is_pinned: false, author_id: 1, house: { name: "Java" }, author: { full_name: "Admin" },
  published_at: null, expires_at: null, is_draft: true, is_active: false,
  is_archived: false, created_at: "2026-11-28T10:00:00Z", updated_at: "2026-11-28T10:00:00Z",
};

function installDesktop(overrides = {}) {
  window.desktop = {
    listHouses: async () => ({
      data: [{ id: 3, name: "Java", color_hex: "#E76F51", motto: null, description: null }],
      meta: { current_page: 1, last_page: 1, total: 1 },
    }),
    listAnnouncements: async () => ({ data: [draft], meta: { current_page: 1, last_page: 1, total: 1 } }),
    createAnnouncement: async () => draft,
    updateAnnouncement: async () => draft,
    publishAnnouncement: async () => ({ ...draft, is_draft: false, is_active: true, published_at: "2026-11-28T11:00:00Z" }),
    archiveAnnouncement: async () => ({ ...draft, is_draft: false, is_archived: true, expires_at: "2026-11-28T11:00:00Z" }),
    ...overrides,
  };
}

test("announcement creation saves a draft with explicit audience and pin state", async (t) => {
  let created;
  installDesktop({
    createAnnouncement: async (input) => {
      created = input;
      return draft;
    },
  });
  render(React.createElement(AnnouncementsPage, { canManage: true }));
  t.after(() => cleanup());

  await screen.findByText("Orientation");
  fireEvent.click(screen.getByRole("button", { name: "Create announcement" }));
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Semester kickoff" } });
  fireEvent.change(screen.getByLabelText("Message"), { target: { value: "Welcome to the new semester." } });
  fireEvent.click(screen.getByLabelText("Pin announcement to the top of the feed"));
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));

  await waitFor(() => assert.deepEqual(created, {
    title: "Semester kickoff",
    body: "Welcome to the new semester.",
    house_id: null,
    is_pinned: true,
    expires_at: null,
  }));
  assert.ok(await screen.findByText("Announcement saved as a draft."));
});

test("announcement publishing is confirmed and archive retains the item", async (t) => {
  let published;
  let archived;
  installDesktop({
    listAnnouncements: async () => ({ data: [draft], meta: { current_page: 1, last_page: 1, total: 1 } }),
    publishAnnouncement: async (id) => {
      published = id;
      return { ...draft, is_draft: false, is_active: true, published_at: "2026-11-28T11:00:00Z" };
    },
    archiveAnnouncement: async (id) => {
      archived = id;
      return { ...draft, is_draft: false, is_archived: true, expires_at: "2026-11-28T11:00:00Z" };
    },
  });
  render(React.createElement(AnnouncementsPage, { canManage: true }));
  t.after(() => cleanup());

  await screen.findByText("Orientation");
  fireEvent.click(screen.getByRole("button", { name: "Publish" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
  await waitFor(() => assert.equal(published, 12));
  assert.ok(await screen.findByText("Announcement published and notifications delivered."));

  cleanup();
  const active = { ...draft, is_draft: false, is_active: true, published_at: "2026-11-28T11:00:00Z" };
  installDesktop({
    listAnnouncements: async () => ({ data: [active], meta: { current_page: 1, last_page: 1, total: 1 } }),
    archiveAnnouncement: async (id) => {
      archived = id;
      return { ...active, is_active: false, is_archived: true, expires_at: "2026-11-28T12:00:00Z" };
    },
  });
  render(React.createElement(AnnouncementsPage, { canManage: true }));
  await screen.findByRole("button", { name: "Archive" });
  fireEvent.click(screen.getByRole("button", { name: "Archive" }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
  await waitFor(() => assert.equal(archived, 12));
});

test("announcement management controls are hidden without manage permission", async (t) => {
  installDesktop();
  render(React.createElement(AnnouncementsPage, { canManage: false }));
  t.after(() => cleanup());

  await screen.findByText("Orientation");
  assert.equal(screen.queryByRole("button", { name: "Create announcement" }), null);
  assert.equal(screen.queryByRole("button", { name: "Publish" }), null);
  assert.equal(screen.queryByRole("button", { name: "Edit" }), null);
});
