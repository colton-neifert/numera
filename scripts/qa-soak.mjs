/**
 * Long-session soak: plays a loop of ordinary activity (walk, run, jump, day/night, mount/ride, enter/exit a
 * dungeon, open/close a shop) and samples JS heap, renderer memory (geometries/textures/programs), scene object
 * count, live window/document listeners and Web Audio node/source counts after every cycle. Growth that keeps
 * climbing cycle after cycle is a leak lead.
 *
 * Usage: [SETTLE=secs] node scripts/qa-soak.mjs [cycles=6]      Requires the dev server on 127.0.0.1:8080 (DEV hooks).
 */
import { chromium } from "playwright";

const BASE = process.env.NUMERA_URL || "http://127.0.0.1:8080/";
const CYCLES = Number(process.argv[2] || 6);
const browser = await chromium.launch({
  executablePath: process.env.CHROME || "/usr/bin/google-chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--enable-precise-memory-info", "--autoplay-policy=no-user-gesture-required", "--js-flags=--expose-gc"],
});
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.addInitScript(() => {
  // Listener ledger for window/document (where game input lives).
  const live = new Map();
  const key = (t, type) => (t === window ? "w:" : t === document ? "d:" : "o:") + type;
  const add = EventTarget.prototype.addEventListener;
  const rem = EventTarget.prototype.removeEventListener;
  EventTarget.prototype.addEventListener = function (type, fn, opts) {
    if (this === window || this === document) {
      const k = key(this, type);
      const set = live.get(k) || new Set();
      set.add(fn);
      live.set(k, set);
    }
    return add.call(this, type, fn, opts);
  };
  EventTarget.prototype.removeEventListener = function (type, fn, opts) {
    if (this === window || this === document) live.get(key(this, type))?.delete(fn);
    return rem.call(this, type, fn, opts);
  };
  window.__listeners = () => { const o = {}; let n = 0; for (const [k, s] of live) { if (s.size) o[k] = s.size; n += s.size; } return { n, o }; };
  // Web Audio ledger: nodes created, sources started and still playing, contexts.
  const A = { ctx: 0, nodes: 0, started: 0, ended: 0, media: 0 };
  window.__audioLedger = A;
  const AC = window.AudioContext;
  if (AC) {
    const proto = AC.prototype;
    for (const m of Object.getOwnPropertyNames(BaseAudioContext.prototype)) {
      if (!/^create/.test(m)) continue;
      const orig = BaseAudioContext.prototype[m];
      if (typeof orig !== "function") continue;
      BaseAudioContext.prototype[m] = function (...a) {
        const node = orig.apply(this, a);
        A.nodes++;
        if (node && typeof node.start === "function") {
          const st = node.start.bind(node);
          node.start = (...b) => { A.started++; node.addEventListener("ended", () => A.ended++, { once: true }); return st(...b); };
        }
        return node;
      };
    }
    window.AudioContext = class extends AC { constructor(...a) { super(...a); A.ctx++; } };
    void proto;
  }
  const Au = window.Audio;
  window.Audio = function (...a) { A.media++; return new Au(...a); };
});
await page.goto(`${BASE}?gfx=low`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.mouse.click(400, 250).catch(() => {});
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest && window.__gl, null, { timeout: 90000 });
await page.waitForTimeout(4000);

const sample = () =>
  page.evaluate(() => {
    if (window.gc) window.gc();
    let objs = 0;
    window.__scene?.traverse(() => objs++);
    const m = window.__gl.info.memory;
    const A = window.__audioLedger;
    return {
      heapMB: +(performance.memory.usedJSHeapSize / 1048576).toFixed(1),
      geos: m.geometries,
      tex: m.textures,
      progs: window.__gl.info.programs?.length ?? 0,
      objs,
      listeners: window.__listeners().n,
      audioCtx: A.ctx,
      audioNodes: A.nodes,
      musicTracks: window.__music?.debug().tracks ?? -1,
      musicSources: window.__music?.debug().sources ?? -1,
      playing: A.started - A.ended,
      media: A.media,
      world: window.__gameTest.get().world,
    };
  });
const walk = async (ms, yaw) => {
  await page.evaluate((y) => { window.__gameTest.live().yaw = y; }, yaw);
  await page.keyboard.down("w");
  await page.waitForTimeout(ms);
  await page.keyboard.up("w");
};
const enterWait = async (w) => {
  await page.waitForFunction((w) => window.__gameTest.get().world === w && !window.__gameTest.live().roomWarp, w, { timeout: 40000 });
  await page.waitForTimeout(1500);
};

const rows = [];
rows.push({ cycle: 0, ...(await sample()) });
console.log(JSON.stringify(rows[0]));
for (let c = 1; c <= CYCLES; c++) {
  // Village walk + jumps.
  await page.evaluate(() => { window.__gameTest.live().warpTo = { x: 2, z: -120 }; });
  await page.waitForTimeout(1500);
  for (let i = 0; i < 4; i++) { await walk(900, i * 1.6); await page.keyboard.press("Space"); }
  // Day/night flip.
  await page.evaluate(() => { const l = window.__gameTest.live(); l.night = true; l.day = 0.95; });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const l = window.__gameTest.live(); l.night = false; l.day = 0.42; });
  // Mount, ride, dismount.
  await page.evaluate(() => { window.__gameTest.set({ hasHorse: true }); const l = window.__gameTest.live(); l.warpTo = { x: (l.horseX ?? 28) + 1.3, z: (l.horseZ ?? -84) + 1.3 }; });
  await page.waitForTimeout(1500);
  await page.keyboard.press("e");
  await page.waitForFunction(() => window.__gameTest.live().mounted, null, { timeout: 60000 }).catch(() => {});
  await walk(2500, 2.4);
  await page.keyboard.press("f");
  await page.evaluate(() => { const l = window.__gameTest.live(); l.mounted = false; l.mountT = 0; l.mountCool = 1.4; });
  // Shop open/close.
  await page.evaluate(() => { const l = window.__gameTest.live(); l.warpTo = { x: -8.6, z: 85.1 }; });
  await page.waitForTimeout(2000);
  await page.keyboard.press("f");
  await page.waitForTimeout(800);
  await page.evaluate(() => { const l = window.__gameTest.live(); l.bazaar = null; l.shotCam = null; });
  // Dungeon in and out.
  await page.evaluate(() => { const l = window.__gameTest.live(); l.warpTo = { x: 0, z: 16.2 }; window.__gameTest.enter(["lake", "crater", "grave"][Math.floor(Math.random() * 3)]); });
  await page.waitForTimeout(5000);
  await walk(1500, 0);
  await page.evaluate(() => { const l = window.__gameTest.live(); l.warpTo = { x: 2, z: -120 }; window.__gameTest.enter("meadow"); });
  await enterWait("meadow").catch(() => {});
  const r = { cycle: c, ...(await sample()) };
  rows.push(r);
  console.log(JSON.stringify(r));
}
// R3F disposes unmounted geometry at idle priority, which a loaded headless page rarely reaches between cycles.
// SETTLE=<seconds> idles that long on the last world and samples again, so deferred disposal is not read as a leak.
const settle = Number(process.env.SETTLE || 0);
if (settle > 0) {
  for (let t = 0; t < settle; t += 15) {
    await page.waitForTimeout(15000);
    const r = { cycle: `settle+${t + 15}s`, ...(await sample()) };
    console.log(JSON.stringify(r));
    rows.push(r);
  }
}
const first = rows[1];
const last = rows[rows.length - 1];
const grew = (k, tol) => last[k] - first[k] > tol;
const leads = [];
if (grew("heapMB", 25)) leads.push(`heap +${(last.heapMB - first.heapMB).toFixed(1)} MB from cycle 1 to ${last.cycle}`);
if (grew("geos", 60)) leads.push(`geometries +${last.geos - first.geos}`);
if (grew("tex", 10)) leads.push(`textures +${last.tex - first.tex}`);
if (grew("listeners", 3)) leads.push(`listeners +${last.listeners - first.listeners}`);
if (grew("musicSources", 40)) leads.push(`score sources alive +${last.musicSources - first.musicSources}`);
if (last.musicTracks > 2) leads.push(`${last.musicTracks} score tracks alive`);
if (grew("playing", 20)) leads.push(`audio sources still playing +${last.playing - first.playing}`);
if (grew("objs", 400)) leads.push(`scene objects +${last.objs - first.objs}`);
// Two contexts are by design (sfx + music); more means one is created per world/cycle.
if (last.audioCtx > 2) leads.push(`${last.audioCtx} AudioContexts`);
console.log("LEADS", leads.length ? leads.join("; ") : "none");
console.log("pageErrors", errors.length, errors.slice(0, 3).join(" | "));
await browser.close();
