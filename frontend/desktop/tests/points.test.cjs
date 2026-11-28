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
const { PointsPage } = require("../src/renderer/src/pages/PointsPage.tsx");

const award = {
  id: 11,
  house_id: 1,
  event_id: null,
  rule_id: 2,
  points: 5,
  remarks: "Participation",
  awarded_at: "2026-11-20T10:00:00+08:00",
  voided_at: null,
  void_reason: null,
  house: { name: "Java" },
  rule: { name: "Participation" },
};

function installDesktop(overrides = {}) {
  window.desktop = {
    listRankings: async () => [{ rank: 1, house_id: 1, name: "Java", total_points: 45 }],
    listPointRules: async () => [{
      id: 2,
      name: "Participation",
      description: null,
      points: 5,
      is_active: true,
    }],
    listHouses: async () => ({
      data: [{ id: 1, name: "Java", color_hex: "#E76F51", motto: null, description: null }],
      meta: { current_page: 1, last_page: 1, total: 1 },
    }),
    listEvents: async () => ({ data: [], meta: { current_page: 1, last_page: 1, total: 0 } }),
    listPointAwards: async () => ({ data: [award], meta: { current_page: 1, last_page: 1, total: 1 } }),
    createPointRule: async () => ({ id: 3, name: "Service", description: null, points: 10, is_active: true }),
    updatePointRule: async () => ({ id: 2, name: "Participation", description: null, points: 5, is_active: true }),
    createPointAward: async () => award,
    voidPointAward: async () => ({ ...award, voided_at: "2026-11-28T10:00:00+08:00", void_reason: "Duplicate" }),
    ...overrides,
  };
}

test("points page displays rankings and voids awards with a reason", async (t) => {
  let voidRequest;
  installDesktop({
    voidPointAward: async (id, reason) => {
      voidRequest = { id, reason };
      return { ...award, voided_at: "2026-11-28T10:00:00+08:00", void_reason: reason };
    },
  });
  render(React.createElement(PointsPage, { canManage: true }));
  t.after(() => cleanup());

  assert.ok(await screen.findByText("45 points"));
  fireEvent.click(screen.getByRole("button", { name: "Award ledger" }));
  await screen.findByText("Participation · Participation");
  fireEvent.click(screen.getByRole("button", { name: "Void" }));
  fireEvent.change(screen.getByLabelText("Void reason"), { target: { value: "Duplicate" } });
  fireEvent.click(screen.getByRole("button", { name: "Confirm void" }));

  await waitFor(() => assert.deepEqual(voidRequest, { id: 11, reason: "Duplicate" }));
  assert.ok(await screen.findByText("Award voided; the original ledger record was retained."));
});

test("point writes remain hidden without manage permission", async (t) => {
  installDesktop();
  render(React.createElement(PointsPage, { canManage: false }));
  t.after(() => cleanup());

  assert.ok(await screen.findByText("45 points"));
  fireEvent.click(screen.getByRole("button", { name: "Point rules" }));
  assert.equal(screen.queryByRole("button", { name: "Add rule" }), null);
});
