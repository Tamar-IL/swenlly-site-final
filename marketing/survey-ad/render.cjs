// Renders ad.html to PNG for each palette: node marketing/survey-ad/render.cjs
// Files are served over a fake http origin: Chromium refuses CSS masks from file://.
const { chromium } = require("playwright");
const path = require("node:path");
const fs = require("node:fs");
const root = path.resolve(__dirname, "../..");
const types = { ".html": "text/html", ".png": "image/png", ".woff2": "font/woff2" };
(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 600, height: 1200 }, deviceScaleFactor: 2 });
  await page.route("http://ad.local/**", (route) => {
    const rel = decodeURIComponent(new URL(route.request().url()).pathname);
    const file = path.join(root, rel);
    if (!file.startsWith(root) || !fs.existsSync(file)) return route.fulfill({ status: 404 });
    route.fulfill({ body: fs.readFileSync(file), contentType: types[path.extname(file)] || "application/octet-stream" });
  });
  for (const p of ["warm", "green", "light"]) {
    await page.goto(`http://ad.local/marketing/survey-ad/ad.html?p=${p}`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(150);
    await page.locator("#ad").screenshot({ path: path.join(__dirname, `survey-ad-${p}.png`) });
    console.log("wrote", `survey-ad-${p}.png`);
    if (p !== "light") {
      // the two leaves on their own, for the landing page hero
      await page.addStyleTag({ content: "html,body,.ad{background:transparent!important}.ad::before{display:none}.scene{background:transparent!important;border:0!important;padding:0 0 4px!important;margin:0!important}" });
      await page.locator(".scene").screenshot({ path: path.join(root, "public/marketing", `survey-leaves-${p}.png`), omitBackground: true });
    }
  }
  await browser.close();
})();
