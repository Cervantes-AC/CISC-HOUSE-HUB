/**
 * Generates the transparent house-crest cut-outs used by the UI.
 *
 * The source files (`assets/images/house_of_*.svg`) are JPEG artwork inside an
 * `<svg>` shell, so they paint an opaque background. This script decodes that
 * JPEG in a headless browser, flood-fills the background in from the edges
 * (so light details *inside* the crest survive), shaves the one-pixel pale
 * fringe, and writes a WebP with alpha.
 *
 * Run: node scripts/make-crest-cutouts.mjs
 * Requires the Playwright Chromium build (`npx playwright install chromium`).
 */
import { chromium } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

const SOURCES = {
  java: "assets/images/house_of_java.svg",
  python: "assets/images/house_of_python.svg",
  perl: "assets/images/house_of_perl.svg",
};

const OUTPUT_DIR = path.resolve("public/branding");
const OUTPUT_SIZE = 640;

/** Pull the embedded base64 JPEG out of the `<svg><image>` wrapper. */
async function readEmbeddedJpeg(svgPath) {
  const svg = await readFile(path.resolve("../../", svgPath), "utf8");
  const match = svg.match(/data:image\/jpeg;base64,([^"']+)/);

  if (!match) {
    throw new Error(`No embedded JPEG found in ${svgPath}`);
  }

  return `data:image/jpeg;base64,${match[1]}`;
}

const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto("about:blank");

for (const [slug, source] of Object.entries(SOURCES)) {
  const jpeg = await readEmbeddedJpeg(source);

  const dataUrl = await page.evaluate(
    async ({ jpeg, size }) => {
      const image = new Image();
      image.src = jpeg;
      await image.decode();

      // Work at the artwork's own resolution (capped so the fill stays quick).
      const edge = Math.min(1400, Math.max(image.naturalWidth, image.naturalHeight));
      const source = document.createElement("canvas");
      source.width = edge;
      source.height = edge;
      const context = source.getContext("2d", { willReadFrequently: true });
      context.drawImage(image, 0, 0, edge, edge);

      const pixels = context.getImageData(0, 0, edge, edge);
      const data = pixels.data;
      const isBackground = (index) =>
        data[index] > 232 && data[index + 1] > 232 && data[index + 2] > 232;

      // Flood fill from the border: only background connected to the edge is
      // cleared, so cream and white details enclosed by the crest outline stay.
      const cleared = new Uint8Array(edge * edge);
      const stack = new Int32Array(edge * edge);
      let top = 0;

      const visit = (x, y) => {
        const point = y * edge + x;
        if (cleared[point] || !isBackground(point * 4)) return;
        cleared[point] = 1;
        stack[top++] = point;
      };

      for (let i = 0; i < edge; i += 1) {
        visit(i, 0);
        visit(i, edge - 1);
        visit(0, i);
        visit(edge - 1, i);
      }

      while (top > 0) {
        const point = stack[--top];
        const x = point % edge;
        const y = (point - x) / edge;
        if (x > 0) visit(x - 1, y);
        if (x < edge - 1) visit(x + 1, y);
        if (y > 0) visit(x, y - 1);
        if (y < edge - 1) visit(x, y + 1);
      }

      for (let y = 0; y < edge; y += 1) {
        for (let x = 0; x < edge; x += 1) {
          const point = y * edge + x;
          const alpha = point * 4 + 3;

          if (cleared[point]) {
            data[alpha] = 0;
            continue;
          }

          // Shave one ring of near-white fringe so the downscaled edge does not
          // keep a pale halo against a dark banner.
          const pale = data[point * 4] > 210 && data[point * 4 + 1] > 210 && data[point * 4 + 2] > 210;
          if (!pale) continue;

          const touches =
            (x > 0 && cleared[point - 1]) ||
            (x < edge - 1 && cleared[point + 1]) ||
            (y > 0 && cleared[point - edge]) ||
            (y < edge - 1 && cleared[point + edge]);

          if (touches) data[alpha] = 0;
        }
      }

      context.putImageData(pixels, 0, 0);

      const output = document.createElement("canvas");
      output.width = size;
      output.height = size;
      const outputContext = output.getContext("2d");
      outputContext.imageSmoothingEnabled = true;
      outputContext.imageSmoothingQuality = "high";
      outputContext.drawImage(source, 0, 0, size, size);

      return output.toDataURL("image/webp", 0.95);
    },
    { jpeg, size: OUTPUT_SIZE },
  );

  const base64 = dataUrl.replace(/^data:image\/webp;base64,/, "");
  const target = path.join(OUTPUT_DIR, `house-${slug}-crest.webp`);
  await writeFile(target, Buffer.from(base64, "base64"));

  console.log(`${slug}: ${source} → public/branding/house-${slug}-crest.webp`);
}

await browser.close();
