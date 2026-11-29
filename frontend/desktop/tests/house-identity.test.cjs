require("./register-typescript.cjs");

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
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
const { cleanup, render, screen, within } = require("@testing-library/react");

const rulesOnly = (file) => {
  const source = fs.readFileSync(path.join(__dirname, file), "utf8").replace(/\r\n/g, "\n");
  return source.slice(source.indexOf("/** Shortest"));
};

test("standings rules are the web's, unchanged", () => {
  assert.equal(
    rulesOnly("../src/shared/standings.ts"),
    rulesOnly("../../web/src/lib/standings.ts"),
  );
});

test("houseBrand matches API names and invents nothing", () => {
  const { houseBrand } = require("../src/renderer/src/components/branding.ts");
  assert.equal(houseBrand("Java").slug, "java");
  assert.equal(houseBrand("java house").slug, "java");
  assert.equal(houseBrand("Ruby"), null);
});

test("standards show every house, its points and place, and a crest only for known houses", (t) => {
  const { HouseStandards } = require("../src/renderer/src/components/HouseStandards.tsx");
  render(
    React.createElement(HouseStandards, {
      rows: [
        { rank: 1, house_id: 1, name: "Java", total_points: 195 },
        { rank: 1, house_id: 2, name: "Python", total_points: 195 },
        { rank: 3, house_id: 4, name: "Ruby", total_points: 10 },
      ],
    }),
  );
  t.after(() => cleanup());

  const [java, python, ruby] = within(screen.getByRole("list", { name: "House standings" })).getAllByRole("listitem");
  assert.match(java.textContent, /Java195Tied first/);
  assert.equal(java.style.getPropertyValue("--ratio"), python.style.getPropertyValue("--ratio"));
  assert.ok(within(java).getByRole("img", { name: "House Java crest" }));
  assert.equal(within(ruby).queryByRole("img"), null);
});

test("an unknown house badge keeps its name and API colour", (t) => {
  const { HouseBadge } = require("../src/renderer/src/components/HouseBadge.tsx");
  const { container } = render(React.createElement(HouseBadge, { name: "Ruby", colorHex: "#aa0000" }));
  t.after(() => cleanup());

  assert.equal(container.textContent, "Ruby");
  assert.equal(container.querySelector(".house-badge").style.getPropertyValue("--badge"), "#aa0000");
});
