const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");

const css = fs.readFileSync(path.join(__dirname, "../src/renderer/src/styles.css"), "utf8");

test("rules use tokens, not one-off colours", () => {
  const rules = css.slice(css.indexOf("\n}", css.indexOf(":root {")) + 2);
  assert.deepEqual(rules.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [], []);
});

test("the signed-in area drops the sign-in screen's centring", () => {
  // Chromium honours justify-items in block layout, which shrank the whole workspace.
  const wide = css.match(/\n\.app-main--wide \{[^}]*\}/)?.[0] ?? "";
  assert.match(wide, /place-items:\s*stretch/);
});
