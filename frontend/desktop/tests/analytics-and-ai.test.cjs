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
const { cleanup, fireEvent, render, screen, waitFor } = require("@testing-library/react");
const { AnalyticsPage } = require("../src/renderer/src/pages/AnalyticsPage.tsx");
const { AiSummaryPanel } = require("../src/renderer/src/components/AiSummaryPanel.tsx");

const analytics = {
  totals: { members: 12, events: 3, check_ins: 20, points: 150, check_in_attempts: 10, rejected_attempts: 2 },
  houses: [
    { house_id: 1, name: "Java", members: 6, check_ins: 12, active_members: 5, participation_pct: 83.3, points: 90 },
    { house_id: 2, name: "Perl", members: 6, check_ins: 8, active_members: 3, participation_pct: 50, points: 60 },
  ],
  weekly_check_ins: [{ week: "2026-11-23", check_ins: 20 }],
  top_events: [{ event_id: 1, title: "House Quiz", check_ins: 15 }],
  methods: { qr_geofence: 18, manual: 2 },
  rejections: [{ reason: "outside_geofence", count: 2 }],
};

const summary = (extra = {}) => ({
  kind: "analytics", generated_at: "2026-12-02T01:00:00+00:00", machine_generated: true, ai_available: true,
  model: "llama3.2:1b", summary: "- Java led turnout.", notice: "Written by an AI model. Check it against the data.",
  insights: ["20 check-ins and 150 points were recorded across 3 events."], ...extra,
});

test("analytics compares the houses and asks again when the period changes", async (t) => {
  const asked = [];
  window.desktop = {
    getAnalytics: async (request) => { asked.push(request.days); return analytics; },
    summarizeReport: async () => summary(),
  };
  render(React.createElement(AnalyticsPage));
  t.after(() => cleanup());

  assert.ok(await screen.findByText("House comparison"));
  assert.ok(screen.getByText("83.3%"));
  assert.ok(screen.getByText("20.0%"));
  assert.ok(screen.getByText("outside geofence"));

  fireEvent.change(screen.getByLabelText("Period"), { target: { value: "90" } });
  await waitFor(() => assert.deepEqual(asked, [30, 90]));
});

test("analytics shows the server's message and can try again", async (t) => {
  let fail = true;
  window.desktop = {
    getAnalytics: async () => { if (fail) throw new Error("Only administrators can view analytics."); return analytics; },
  };
  render(React.createElement(AnalyticsPage));
  t.after(() => cleanup());

  assert.ok(await screen.findByText("Only administrators can view analytics."));
  fail = false;
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  assert.ok(await screen.findByText("House comparison"));
});

test("the AI summary labels the model's text and keeps the calculated findings", async (t) => {
  const asked = [];
  window.desktop = { summarizeReport: async (request) => { asked.push(request); return summary(); } };
  render(React.createElement(AiSummaryPanel, { kind: "attendance" }));
  t.after(() => cleanup());

  fireEvent.click(screen.getByRole("button", { name: "Write summary" }));

  assert.ok(await screen.findByText(/Written by AI \(llama3.2:1b\)/));
  assert.ok(screen.getByText("- Java led turnout."));
  assert.ok(screen.getByText(/20 check-ins and 150 points/));
  assert.deepEqual(asked, [{ kind: "attendance", days: 30 }]);
});

test("when the model is off the panel says so and still shows the calculated findings", async (t) => {
  window.desktop = {
    summarizeReport: async () => summary({ ai_available: false, model: null, summary: null, notice: "The AI summary is not available right now." }),
  };
  render(React.createElement(AiSummaryPanel, { kind: "membership" }));
  t.after(() => cleanup());

  fireEvent.click(screen.getByRole("button", { name: "Write summary" }));

  assert.ok(await screen.findByText(/not available right now/));
  assert.equal(screen.queryByText(/Written by AI/), null);
  assert.ok(screen.getByText(/20 check-ins and 150 points/));
});

test("a failed summary shows the message and the button works again", async (t) => {
  window.desktop = { summarizeReport: async () => { throw new Error("Too many requests."); } };
  render(React.createElement(AiSummaryPanel, { kind: "analytics", days: 30 }));
  t.after(() => cleanup());

  fireEvent.click(screen.getByRole("button", { name: "Write summary" }));

  assert.ok(await screen.findByText("Too many requests."));
  assert.equal(screen.getByRole("button", { name: "Write summary" }).disabled, false);
});
