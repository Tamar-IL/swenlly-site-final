// Renders ads/*.html to PNG at 2x: node ads/render.mjs [name ...]
// Size is 720x1012 unless the page sets <html data-size="WxH">.
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { readdirSync } from "node:fs";
import path from "node:path";

const dir = path.dirname(fileURLToPath(import.meta.url));
const only = process.argv.slice(2);
const b = await chromium.launch();
for (const f of readdirSync(dir).filter((f) => f.endsWith(".html") && (!only.length || only.includes(f.slice(0, -5))))) {
  const p = await b.newPage({ viewport: { width: 720, height: 1012 }, deviceScaleFactor: 2 });
  await p.goto("file://" + path.join(dir, f));
  const size = await p.evaluate(() => document.documentElement.dataset.size);
  if (size) {
    const [width, height] = size.split("x").map(Number);
    await p.setViewportSize({ width, height });
  }
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(dir, f.replace(/\.html$/, ".png")) });
  await p.close();
}
await b.close();
