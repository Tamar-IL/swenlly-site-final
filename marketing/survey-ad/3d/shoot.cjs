const { chromium } = require("playwright");
const path = require("path"), fs = require("fs");
const dir = __dirname;
(async () => {
  const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
  const p = await b.newPage({ viewport: { width: 786, height: 1314 } });
  p.on("console", m => console.log("console:", m.text()));
  p.on("pageerror", e => console.log("err:", e.message));
  await p.route("http://s.local/**", r => {
    const f = path.join(dir, decodeURIComponent(new URL(r.request().url()).pathname));
    if (!fs.existsSync(f)) return r.fulfill({ status: 404 });
    r.fulfill({ body: fs.readFileSync(f), contentType: f.endsWith(".html") ? "text/html" : "text/javascript" });
  });
  for (const arg of process.argv.slice(2)) {
    const [name, q] = arg.split("|");
    await p.goto(`http://s.local/scene.html?${q}`);
    await p.waitForFunction(() => window.__done, null, { timeout: 60000 });
    await p.locator("canvas").screenshot({ path: path.join(dir, name + ".png"), omitBackground: true });
    console.log("ok", name);
  }
  await b.close();
})();
