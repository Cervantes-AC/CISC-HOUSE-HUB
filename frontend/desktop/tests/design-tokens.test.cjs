const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");

const WEB = path.join(__dirname, "../../web");
const css = fs.readFileSync(path.join(__dirname, "../src/renderer/src/styles.css"), "utf8");
const webCss = fs.readFileSync(path.join(WEB, "src/index.css"), "utf8");

/** The first :root block as { "--name": "value" }. */
function rootVariables(source) {
  const start = source.indexOf(":root {");
  const block = source.slice(start, source.indexOf("\n}", start)).replace(/\/\*[\s\S]*?\*\//g, "");
  return Object.fromEntries(
    [...block.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].replace(/\s+/g, " ").trim()]),
  );
}

const web = rootVariables(webCss);
const desktop = rootVariables(css);

function luminance(hex) {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

test("desktop tokens match the web tokens", () => {
  const colours = Object.entries(web).filter(([, value]) => /^#[0-9a-fA-F]{6}$/.test(value));
  assert.ok(colours.length > 30, "web tokens were not parsed");
  for (const [name, value] of colours) {
    assert.equal(desktop[name]?.toLowerCase(), value.toLowerCase(), name);
  }
});

test("font stacks match", () => {
  assert.equal(desktop["--font-sans"], web["--font-sans"]);
  assert.equal(desktop["--font-mono"], web["--font-mono"]);
  assert.equal(desktop["--font-display"], web["--font-display"]);
  assert.match(desktop["--font-sans"], /^"Source Sans 3 Variable"/);
  assert.doesNotMatch(css, /DM Sans|Manrope/);
});

test("text colour pairs meet WCAG AA", () => {
  for (const [text, ground] of [
    ["--foreground", "--background"],
    ["--muted-foreground", "--background"],
    ["--muted-foreground", "--card"],
    ["--primary-foreground", "--primary"],
    ["--accent-foreground", "--accent"],
    ["--warning", "--warning-wash"],
    ["--destructive", "--card"],
    ["--field-ink", "--field"],
    ["--field-dim", "--field-2"],
    ["--ink-subtle", "--surface-2"],
  ]) {
    assert.ok(desktop[text] && desktop[ground], `${text} or ${ground} is missing`);
    const ratio = contrast(desktop[text], desktop[ground]);
    assert.ok(ratio >= 4.5, `${text} on ${ground} is ${ratio.toFixed(2)}:1`);
  }
});

test("brand files are unchanged copies", () => {
  for (const name of ["cisc-logo.svg", "house-java-crest.webp", "house-python-crest.webp", "house-perl-crest.webp"]) {
    const copy = path.join(__dirname, "../src/renderer/src/assets/branding", name);
    assert.ok(fs.existsSync(copy), `${name} is missing`);
    assert.ok(fs.readFileSync(copy).equals(fs.readFileSync(path.join(WEB, "public/branding", name))), name);
  }
});
