/// <reference types="node" />
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/** The House Standards spec: docs/superpowers/specs/2026-11-30-house-standards-design.md */
const css = readFileSync(path.resolve(process.cwd(), "src/index.css"), "utf8");
const root = css
  .slice(css.indexOf(":root {"), css.indexOf("\n}", css.indexOf(":root {")))
  .replace(/\/\*[\s\S]*?\*\//g, "");
const tokens = Object.fromEntries(
  [...root.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].replace(/\s+/g, " ").trim()]),
);

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

describe("House Standards tokens", () => {
  it.each([
    ["--background", "#eef1ed"],
    ["--foreground", "#111a14"],
    ["--primary", "#1b6b3a"],
    ["--cisc-yellow", "#f5b800"],
    ["--destructive", "#b3261e"],
    ["--field", "#0e2a1c"],
    ["--field-2", "#163c29"],
    ["--field-ink", "#e9f1ea"],
    ["--field-dim", "#9fb7a7"],
    ["--border", "#d5ddd4"],
    ["--house-java", "#4c2a72"],
    ["--house-python", "#2e2a17"],
    ["--house-perl", "#6b1220"],
  ])("%s is %s", (name, value) => {
    expect(tokens[name]).toBe(value);
  });

  it("uses the two bundled families", () => {
    expect(tokens["--font-sans"]).toMatch(/^"Source Sans 3 Variable"/);
    expect(tokens["--font-display"]).toMatch(/^"Bricolage Grotesque Variable"/);
  });

  it.each([
    ["--foreground", "--background"],
    ["--muted-foreground", "--background"],
    ["--ink-subtle", "--surface-2"],
    ["--ink-subtle", "--background"],
    ["--primary-foreground", "--primary"],
    ["--field-ink", "--field"],
    ["--field-dim", "--field"],
    ["--field-dim", "--field-2"],
    ["--warning", "--warning-wash"],
    ["--destructive", "--card"],
  ])("%s on %s meets WCAG AA", (text, ground) => {
    expect(tokens[text], text).toMatch(/^#[0-9a-f]{6}$/);
    expect(tokens[ground], ground).toMatch(/^#[0-9a-f]{6}$/);
    const [light, dark] = [luminance(tokens[text]), luminance(tokens[ground])].sort((a, b) => b - a);
    expect((light + 0.05) / (dark + 0.05)).toBeGreaterThanOrEqual(4.5);
  });
});
