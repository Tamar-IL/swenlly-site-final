// Renders ads/*.html to PNG at 2x: node ads/render.mjs
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import { readdirSync } from "node:fs";
import path from "node:path";

const dir = path.dirname(fileURLToPath(import.meta.url));
const b = await chromium.launch();
for (const f of readdirSync(dir).filter((f) => f.endsWith(".html"))) {
  const p = await b.newPage({ viewport: { width: 720, height: 1012 }, deviceScaleFactor: 2 });
  await p.goto("file://" + path.join(dir, f));
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: path.join(dir, f.replace(/\.html$/, ".png")) });
  await p.close();
}
await b.close();
