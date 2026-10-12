// node screenshots/_clawtrail.mjs — creature tracks: lead to a grotto rock, sit on dry ground, can be crossed and jumped on without snagging
import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
const errs = []; page.on("pageerror", (e) => errs.push(e.message));
const ev = (f, a) => page.evaluate(f, a);
let fails = 0;
const rec = (n, ok, i) => { if (!ok) fails++; console.log((ok ? "PASS " : "FAIL ") + n + " " + JSON.stringify(i)); };
await page.goto(`http://127.0.0.1:8080/?gfx=low`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await ev(() => window.__gameTest.boot());
// node screenshots/_swimprobe.mjs — crawl stroke moves the hero forward; strokes throw entry spray, kicks, bubbles and a V wake that fades on stop
const place = (x, z, yaw) => ev(([x, z, yaw]) => { const l = window.__gameTest.live(); l.x = x; l.z = z; l.y = 6; l.speed = 0; l.yaw = yaw; }, [x, z, yaw]);
const G = () => ev(() => window.__gameTest.live().playT);
const waitG = async (sec) => { const a = await G(); const t0 = Date.now(); while ((await G()) - a < sec && Date.now() - t0 < 90000) await page.waitForTimeout(50); };
const S = () => ev(() => { const l = window.__gameTest.live(); return { ...(l.wfx || {}), strokes: l.swimStrokeN, swim: l.swim, sp: +l.speed.toFixed(2), x: +l.x.toFixed(2), z: +l.z.toFixed(2), ph: +(l.swimPhase||0).toFixed(2), stir: +(l.waterStir||0).toFixed(2), br: +(l.swimBreath||0).toFixed(2), enter: l.swimEnterN }; });
const X = +(process.argv[2] ?? 274), Z = +(process.argv[3] ?? -448);
while ((await G()) < 1) await page.waitForTimeout(300);
for (let k = 0; k < 6; k++) { await place(X, Z, Math.PI / 2); await page.waitForTimeout(1500); const p = await ev(() => window.__gameTest.live().x); if (Math.abs(p - X) < 1.5) break; }
await waitG(0.6);
const a = await S(); console.log("a", JSON.stringify(a));
await page.screenshot({ path: "screenshots/water/r19-swim-tread.png" });
let br = null, firstMove = null, allSwim = true, yaw = Math.PI / 2;
for (let lap = 0; lap < 6; lap++) {
  const p0 = await S();
  await page.keyboard.down("w");
  for (let i = 0; i < 3; i++) { await waitG(0.07); const s = await S(); allSwim = allSwim && s.swim; if (!s.swim) console.log("left water", lap, i, s.x, s.sp); if (s.br > 0.4 && !br) { br = s.br; await page.screenshot({ path: "screenshots/water/r19-swim-breath.png" }); } if (lap === 0 && i === 1) await page.screenshot({ path: "screenshots/water/r19-swim-crawl1.png" }); if (lap === 1 && i === 1) await page.screenshot({ path: "screenshots/water/r19-swim-crawl2.png" }); }
  await page.keyboard.up("w");
  const p1 = await S();
  if (lap === 0) firstMove = { d: Math.hypot(p1.x - p0.x, p1.z - p0.z), dx: p0.x - p1.x };
  yaw += Math.PI; await ev((y) => { window.__gameTest.live().yaw = y; }, yaw); await waitG(0.1);
}
const b = await S(); console.log("b", JSON.stringify(b), JSON.stringify(firstMove));
const w0 = b.wake; await waitG(1.0); const c = await S(); await page.screenshot({ path: "screenshots/water/r19-swim-stop.png" }); await waitG(1.0); const d = await S();
console.log("c", JSON.stringify(c), "d", JSON.stringify(d));
rec("swimming the whole time", a.swim && allSwim, {});
rec("hero moves forward while swimming (facing -x)", firstMove.d > 0.5 && firstMove.dx > 0.4, firstMove);
rec("hand entries alternate and throw spray", b.strokes - a.strokes >= 2 && b.drops > a.drops, { strokes: b.strokes - a.strokes, drops: b.drops - a.drops });
rec("bubbles rise", b.bubbles > a.bubbles, { n: b.bubbles - a.bubbles });
rec("V wake while moving", b.wake - a.wake >= 4, { n: b.wake - a.wake });
rec("wake stops when you stop", d.wake - c.wake <= 1, { n: d.wake - c.wake });
rec("head turned to breathe at least once", br != null, { br });
rec("water settles after stopping", d.stir < c.stir, { c: c.stir, d: d.stir });
rec("no page errors", errs.length === 0, errs);
console.log(fails ? "SOME FAIL" : "ALL PASS");
await browser.close();
