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

test("labels are written in sentence case, not all capitals", () => {
  const dirs = ["../src/renderer/src/pages", "../src/renderer/src/layouts", "../src/renderer/src/components"];
  const shouting = dirs.flatMap((dir) =>
    fs.readdirSync(path.join(__dirname, dir))
      .filter((name) => name.endsWith(".tsx"))
      .flatMap((name) =>
        fs.readFileSync(path.join(__dirname, dir, name), "utf8")
          .split(/\r?\n/)
          .filter((line) => /(^\s*|>\s*)[A-Z]{3,}( [A-Z]{2,})+|>\s*[A-Z]{4,}\s*</.test(line))
          .map((line) => `${name}: ${line.trim()}`),
      ),
  );
  assert.deepEqual(shouting, []);
});
