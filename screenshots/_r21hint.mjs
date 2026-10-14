// node screenshots/_r21hint.mjs — run 21: hints in the whisper slot beyond the happy path.
// (1) a real game-written line (Ash's first-talk follow-up is quest-driven; we use the wade cue, written by WorldCanvas)
// (2) a one-shot hint written while a heart whisper is up waits and shows after, not lost
// (3) never over an open dialogue: written while live.talking, it shows only once the talk ends
// (4) stale: a waiting line older than 12 s is dropped
// (5) layout: inside the viewport and not over the B/A/C cluster, desktop 1280x800 and iPad 1180x820
import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
let fails = 0; const rec = (n, ok, i) => { if (!ok) fails++; console.log((ok ? "PASS " : "FAIL ") + n + " " + JSON.stringify(i ?? {})); };
for (const [vn, w, h, mob] of (process.env.ONLY === "desktop" ? [["desktop", 1280, 800, false]] : [["desktop", 1280, 800, false], ["ipad", 1180, 820, true]])) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: mob, isMobile: mob });
  const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => page.evaluate(f, a);
  await page.goto(`http://127.0.0.1:8080/?gfx=low`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
  await ev(() => window.__gameTest.boot());
  await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 90000 });
  await page.waitForTimeout(4000);
  await ev(() => { window.__seen = new Set(); const o = new MutationObserver(() => { for (const p of document.querySelectorAll("p")) window.__seen.add(p.textContent.trim()); }); o.observe(document.body, { subtree: true, childList: true, characterData: true }); });
  const seen = (re) => ev((s) => [...window.__seen].some((t) => new RegExp(s).test(t)), re.source);
  const waitSeen = async (re, ms) => { const t = Date.now(); while (Date.now() - t < ms) { if (await seen(re)) return true; await page.waitForTimeout(100); } return false; };
  const on = (re) => ev((s) => [...document.querySelectorAll("p")].some((p) => new RegExp(s).test(p.textContent)), re.source);
  // (2) heart whisper up, then a one-shot line
  await ev(() => { window.__gameTest.live().heartSay = "A warm thought."; });
  await page.waitForTimeout(400);
  await ev(() => { window.__gameTest.live().hint = "Probe line one: wait your turn."; });
  await page.waitForTimeout(1500);
  const duringHeart = await on(/Probe line one/);
  const after = await waitSeen(/Probe line one/, 9000);
  console.log("seen", JSON.stringify(await ev(() => [...window.__seen].filter((t) => t.length < 400))));
  rec(`${vn}: one-shot hint under a heart whisper waits, then shows`, !duringHeart && after, { duringHeart, after });
  await page.waitForTimeout(6500);
  // (3) dialogue open
  await ev(() => { const l = window.__gameTest.live(); l.talking = true; l.hint = "Probe line two: not over talk."; });
  await page.waitForTimeout(2000);
  const inTalk = await seen(/Probe line two/);
  await ev(() => { window.__gameTest.live().talking = false; });
  const afterTalk = await waitSeen(/Probe line two/, 3000);
  rec(`${vn}: hint never shows while talking, shows after`, !inTalk && afterTalk, { inTalk, afterTalk });
  // (5) layout of that hint
  const lay = await ev(() => { const p = [...document.querySelectorAll("p")].find((q) => q.textContent.includes("Probe line two")); if (!p) return null; const r = p.getBoundingClientRect();
    const bs = [...document.querySelectorAll("[data-cbtn]")].map((e) => e.getBoundingClientRect());
    const hit = bs.length ? bs.some((cl) => !(r.right < cl.left || r.left > cl.right || r.bottom < cl.top || r.top > cl.bottom)) : null;
    return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), in: r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, overCluster: hit }; });
  rec(`${vn}: hint inside the viewport, clear of the item cluster`, lay && lay.in && lay.overCluster !== true, lay);
  await page.screenshot({ path: `screenshots/hud/r21-hint-${vn}.png` });
  await page.waitForTimeout(6500);
  // (4) stale: written during a 14 s talk, must be dropped
  await ev(() => { const l = window.__gameTest.live(); l.talking = true; l.hint = "Probe line three: too old."; });
  await page.waitForTimeout(13500);
  await ev(() => { window.__gameTest.live().talking = false; });
  const stale = await waitSeen(/Probe line three/, 2500);
  rec(`${vn}: a line kept waiting past 12 s is dropped`, !stale, { stale });
  // (1) real writer: walk into the creek -> wade cue in the whisper slot, with this device's control
  const W = await ev(async () => { const m = await import("/src/game/world3d/field.ts"); const w = await import("/src/game/world3d/lush/waterRuns.ts"); for (let x = -28; x < -4; x += 0.5) for (let dz = 0; dz < 3; dz += 0.1) { const z = w.CREEK.z - dz; if (m.standingInWater(x, z) && w.creekU(x, z) < 0.66 && Math.abs(x + 16) > 5) return [x, z]; } return null; });
  await ev(([x, z]) => { window.__gameTest.live().warpTo = { x, z }; }, W);
  await page.waitForTimeout(2200);
  await page.keyboard.down("w"); await page.waitForTimeout(1800); await page.keyboard.up("w");
  const real = await waitSeen(/water drags/, 4000);
  const word = await ev((pad) => [...window.__seen].find((t) => /water drags/.test(t)) || "", mob);
  rec(`${vn}: the game's own wade cue reaches the whisper slot`, real && (mob ? /stick/.test(word) || /Shift/.test(word) : /Shift/.test(word)), { word });
  rec(`${vn}: no page errors`, errs.length === 0, errs.slice(0, 3));
  await ctx.close();
}
console.log(fails ? `FAILS ${fails}` : "ALL PASS");
await browser.close();
