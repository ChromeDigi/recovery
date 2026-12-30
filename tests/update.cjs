/* Acts like a phone: do new versions arrive by themselves, and is anything ever lost?
   Needs Playwright and Chrome. NODE_PATH and CHROME can point to them. */
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), os = require("os"), { execSync } = require("child_process");
const ROOT = path.join(__dirname, ".."), TMP = fs.mkdtempSync(path.join(os.tmpdir(), "rec-")), FIRST = "7d0c088"; // the version that was live before updates were automatic
const TYPE = { html: "text/html", js: "text/javascript", css: "text/css", json: "application/json", webmanifest: "application/manifest+json", svg: "image/svg+xml", png: "image/png", woff2: "font/woff2" };
let dir, bad = 0; const ok = (c, m) => { console.log((c ? "ok    " : "FAIL  ") + m); if (!c) bad++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const srv = http.createServer((q, s) => { let p = decodeURIComponent(q.url.split("?")[0]).replace(/^\/recovery\//, ""); if (!p) p = "index.html"; const f = path.join(dir, p); if (!f.startsWith(dir) || !fs.existsSync(f)) { s.writeHead(404); return s.end(); } s.writeHead(200, { "content-type": TYPE[p.split(".").pop()] || "text/plain", "cache-control": "max-age=600" }); s.end(fs.readFileSync(f)); });
function make(n) { // a fresh publish of the app, with a visible word changed
  const src = path.join(TMP, "src"), out = path.join(TMP, "out" + n); fs.rmSync(src, { recursive: true, force: true }); fs.cpSync(path.join(ROOT, "app"), src, { recursive: true });
  const f = path.join(src, "index.html"); fs.writeFileSync(f, fs.readFileSync(f, "utf8").replace("<body>", `<body data-n="${n}">`));
  execSync(`node ${path.join(ROOT, "tools/make-site.mjs")} ${src} ${out}`, { cwd: TMP }); return out;
}
(async () => {
  await new Promise((r) => srv.listen(0, r)); const U = `http://localhost:${srv.address().port}/recovery/`;
  const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ["--no-sandbox"] }), errs = [];
  const phone = async () => { const c = await b.newContext({ viewport: { width: 393, height: 852 }, hasTouch: true, isMobile: true }); c.on("page", (g) => { g.on("pageerror", (e) => errs.push(e.message)); }); return c; };
  const open = async (c) => { const g = await c.newPage(); await g.goto(U); await g.waitForTimeout(350); return g; };
  const n = (g) => g.evaluate(() => document.body.dataset.n), LOG = "localStorage.getItem('recovery.log.v1')";
  const settled = async (g, want) => { for (let i = 0; i < 60; i++) { const r = await g.evaluate(async () => { const k = await caches.keys(); return k.filter((x) => !x.endsWith("state")).length + ":" + !!navigator.serviceWorker.controller; }); if (r === want) return true; await wait(100); } return false; };

  /* 1. From the version already on the phone, with a dose logged in it */
  dir = path.join(TMP, "first"); fs.mkdirSync(dir); execSync(`git -C ${ROOT} archive ${FIRST} | tar -x -C ${dir}`);
  let c = await phone(), g = await open(c); await g.click('[data-a="hideTip"]'); await g.click('[data-a="dose"][data-mg="650"]'); await g.waitForTimeout(500); const log = JSON.parse(await g.evaluate(LOG)).entries; await g.close();
  dir = make(1); g = await open(c); await g.waitForTimeout(1500); await g.close(); g = await open(c); if ((await n(g)) !== "1") { await g.close(); g = await open(c); }
  ok((await n(g)) === "1", "the phone's current version moves to the new one by itself");
  ok(JSON.stringify(JSON.parse(await g.evaluate(LOG)).entries) === JSON.stringify(log) && log.length === 1, "the log is untouched");
  ok(!(await g.evaluate(() => caches.keys())).includes("recovery-v1"), "the first version's saved files are cleaned up");
  await c.setOffline(true); await g.close(); g = await open(c); ok((await n(g)) === "1", "opens offline after that"); await c.setOffline(false); await c.close();

  /* 2. New phone, offline */
  c = await phone(); g = await open(c); ok(await settled(g, "1:true"), "first visit saves the app on the phone");
  await c.setOffline(true); await g.reload(); await g.waitForTimeout(300); ok((await n(g)) === "1", "opens offline"); await c.setOffline(false);
  await g.evaluate(async () => { for (const k of await caches.keys()) await caches.delete(k); }); await g.close(); g = await open(c); await settled(g, "1:true"); await g.waitForTimeout(800); await c.setOffline(true); await g.close(); g = await open(c);
  ok((await n(g)) === "1" && await g.evaluate(() => typeof Core === "object"), "still opens offline after another app on the address wiped the saved files"); await c.setOffline(false);

  /* 3. Ten updates in a row */
  let good = 0;
  for (let i = 2; i <= 11; i++) { dir = make(i); await g.close(); g = await open(c); for (let j = 0; j < 80; j++) { if (await g.evaluate(async () => (await caches.keys()).filter((x) => !x.endsWith("state")).length) === 2 || (await n(g)) === String(i)) break; await wait(50); } await wait(150); await g.close(); g = await open(c); if ((await n(g)) === String(i)) good++; }
  ok(good === 10, `${good} of 10 updates showed on the next launch`);

  /* 4. Half-typed text */
  await g.evaluate(() => { const t = document.createElement("textarea"); t.id = "half"; document.body.append(t); }); await g.fill("#half", "not finished"); dir = make(12);
  await g.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update()); await g.waitForSelector('button:text("Update")', { timeout: 8000 }).catch(() => {});
  ok(await g.locator('button:text("Update")').count() === 1 && await g.inputValue("#half") === "not finished" && (await n(g)) === "11", "half-typed text stays, and a bar offers the update");
  await g.click('button:text("Update")'); await g.waitForTimeout(1200); ok((await n(g)) === "12", "tapping Update switches");

  /* 5. An open form in the app */
  await g.evaluate(() => { const b = document.querySelector('[data-a="note"]'); b && b.click(); }); const busy = await g.evaluate(() => window.appBusy()); await g.keyboard.press("Escape"); await g.waitForTimeout(200);
  ok(busy === true && (await g.evaluate(() => window.appBusy())) === false, "an open form counts as busy, a closed one doesn't");
  ok(!errs.length, "no script errors" + (errs.length ? ": " + errs.join("; ") : ""));
  await b.close(); srv.close(); fs.rmSync(TMP, { recursive: true, force: true }); console.log(bad ? bad + " failed" : "all passed"); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
