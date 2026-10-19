// node screenshots/_r21math.mjs — run 21 (Brief 5 §23): the math gate on a real Oakstead door, real input.
// Walk at the door until the Enter prompt, press F: the proof sheet opens with a readable problem nothing covers.
// Wrong answer: the right answer is shown, NO heart cost (Run 143 rule), "Not quite. Try once more." reaches the whisper slot,
// a new problem comes up, mathStreak resets. Right answer: the sheet closes, the door opens and you are inside,
// "The door opens. It stays open now." shows, mathStreak counts. Two wrongs: the door stays shut and you stay outside.
// Also: answering through the real input (desktop typing; iPad on-screen keypad) and that the answer read from React
// state matches what the miss path displays.
import { chromium } from "playwright";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
let fails = 0; const rec = (n, ok, i) => { if (!ok) fails++; console.log((ok ? "PASS " : "FAIL ") + n + " " + JSON.stringify(i ?? {})); };
const HOUSE = process.argv[2] || "oak4";
const PORT = process.env.PORT || 8080;
for (const [vn, w, h, mob] of (process.env.ONLY === "desktop" ? [["desktop", 1280, 800, false]] : [["desktop", 1280, 800, false], ["ipad", 1180, 820, true]])) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: mob, isMobile: mob });
  const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
  const ev = (f, a) => page.evaluate(f, a);
  await page.goto(`http://127.0.0.1:${PORT}/?gfx=low`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
  await ev(() => window.__gameTest.boot());
  await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 90000 });
  await page.waitForTimeout(3500);
  await ev(() => window.__gameTest.set({ mathSpots: { signs: [], doors: [], at: {} } }));
  // HURT=1: log every hurtField call (args, caller, hint, position) to find unexplained damage.
  if (process.env.HURT) await ev(() => { window.__hurts = []; const orig = window.__gameTest.state().hurtField; window.__gameTest.set({ hurtField: (...a) => { const l = window.__gameTest.live(); window.__hurts.push({ a, at: new Error().stack.split("\n").slice(2, 5).map((q) => q.trim().replace(/https?:\/\/[^/]+/, "")).join(" | "), hint: l.hint, x: +l.x.toFixed(1), z: +l.z.toFixed(1), t: +l.playT.toFixed(1) }); return orig(...a); } }); });
  await ev(() => { window.__seen = new Set(); new MutationObserver(() => { for (const p of document.querySelectorAll("p")) window.__seen.add(p.textContent.trim()); }).observe(document.body, { subtree: true, childList: true, characterData: true }); });
  const st = () => ev(() => { const s = window.__gameTest.get(); const l = window.__gameTest.live(); return { hp: s.hp, scr: s.screen, streak: s.mathStreak, rung: s.mathRung, quiz: s.quiz ? { kind: s.doorKind, tries: s.quizTries } : null, house: l.house, near: l.nearHouse, doorUse: Boolean(l.doorUse), ...({ dt: l.doorUse ? +l.doorUse.t.toFixed(2) : null, pt: +l.playT.toFixed(1), paused: l.paused, dm: l.doorMath, warp: Boolean(l.roomWarp || l.warp || l.gateCross), fade: +(l.sleepFade||0).toFixed(2), sp: l.sleepPhase || null }) }; });
  const door = await ev(async (id) => { const H = await import("/src/game/world3d/house.tsx"); const h = H.HOUSES.find((q) => q.id === id); const s = H.houseSize(h); return { x: h.x, z: h.z + s.d / 2 + 0.2 }; }, HOUSE);
  const approach = async () => {
    await ev((d) => { const l = window.__gameTest.live(); l.house = null; l.doorUse = null; l.warpTo = { x: d.x, z: d.z + 6.5 }; }, door);
    await page.waitForTimeout(1500);
    await ev(() => { window.__gameTest.live().yaw = 0; });
    await page.keyboard.down("w"); const t = Date.now(); let near = null;
    while (Date.now() - t < 60000) { near = (await st()).near; if (near) break; await page.waitForTimeout(60); }
    await page.keyboard.up("w"); await page.waitForTimeout(300);
    return near;
  };
  const answer = () => ev(() => { const el = document.querySelector(".scratch-veil"); if (!el) return null; const k = Object.keys(el).find((q) => q.startsWith("__reactFiber")); let f = el[k];
    while (f) { let hk = f.memoizedState; while (hk) { const v = hk.memoizedState; if (v && typeof v === "object" && "answer" in v && "prompt" in v) return { a: String(v.answer), p: v.prompt }; hk = hk.next; } f = f.return; } return null; });
  const typeIn = async (s) => {
    if (mob) { for (const ch of s) { if (ch === "-") await page.locator(".quiz-key", { hasText: /^-$/ }).first().click(); else await page.locator(".quiz-key", { hasText: new RegExp(`^${ch.replace('.', '\\.')}$`) }).first().click(); } }
    else { await page.locator('input[aria-label="Your answer"]').fill(s); }
    await page.getByRole("button", { name: "Prove", exact: true }).click({ noWaitAfter: true, timeout: 60000 });
  };
  const near = await approach();
  rec(`${vn}: walking at ${HOUSE}'s door brings up its prompt`, near === HOUSE, { near });
  const s0 = await st();
  await page.keyboard.press("f");
  await page.waitForSelector(".scratch-veil", { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1500);
  const q1 = await answer();
  await page.waitForFunction(() => document.querySelector('.scratch-veil p.font-display, .scratch-veil .font-display'), null, { timeout: 15000 }).catch(() => {});
  const read = await ev(() => {
    const veil = document.querySelector(".scratch-veil"); const p = veil && [...veil.querySelectorAll("div.pointer-events-none.absolute.inset-0")].find((e) => e.textContent.trim());
    if (!p) return null; const r = p.getBoundingClientRect(); const z = (e) => { for (let q = e; q && q !== document.body; q = q.parentElement) { const v = parseInt(getComputedStyle(q).zIndex); if (!isNaN(v)) return v; } return 0; }; const zTop = (e) => { let best = 0; for (let q = e; q && q !== document.body; q = q.parentElement) { const v = parseInt(getComputedStyle(q).zIndex); if (!isNaN(v)) best = v; } return best; };
    const vz = zTop(veil); const over = [];
    for (const e of document.body.querySelectorAll("*")) { if (veil.contains(e) || e.contains(veil)) continue; const cs = getComputedStyle(e); if (cs.visibility === "hidden" || cs.display === "none" || +cs.opacity < 0.05) continue; const q = e.getBoundingClientRect(); if (q.width < 2 || q.height < 2) continue; if (q.right < r.left || q.left > r.right || q.bottom < r.top || q.top > r.bottom) continue; if (zTop(e) > vz) over.push(e.tagName + "." + String(e.className).slice(0, 40)); }
    const sp = veil.querySelector(".scratch-pad"); const pz = z(p), cz = sp ? z(sp) : -1;
    return { text: p.textContent, fs: Math.max(...[p, ...p.querySelectorAll('*')].filter((e) => e.textContent.trim()).map((e) => parseFloat(getComputedStyle(e).fontSize))), inView: r.x >= 0 && r.right <= innerWidth && r.y >= 0 && r.bottom <= innerHeight, uncovered: over.length === 0 && pz > cz, over, pz, cz };
  });
  { const sq = await st(); rec(`${vn}: F at the door opens the proof sheet with a problem`, Boolean(q1) && sq.quiz?.kind === "door", { q1, quiz: sq.quiz }); }
  rec(`${vn}: problem is big, on screen and nothing covers it`, read && read.fs >= 28 && read.inView && read.uncovered, read);
  await page.screenshot({ path: `screenshots/math/r21-door-${vn}.png` });
  // wrong
  await ev(() => { window.__ans = new Set(); new MutationObserver(() => { const t = document.querySelector('.scratch-veil')?.textContent || ''; if (t.includes('The answer was')) window.__ans.add(t); }).observe(document.body, { subtree: true, childList: true, characterData: true }); });
  const wrong = q1.a === "7" ? "8" : "7";
  await typeIn(wrong);
  await page.waitForTimeout(2600);
  const shown = await ev((a) => [...window.__ans].some((t) => t.includes("The answer was") && t.includes(a)), q1.a);
  if (process.env.TRACE) console.log("veil", JSON.stringify(await ev(() => document.querySelector(".scratch-veil")?.textContent.slice(0, 200))));
  await page.screenshot({ path: `screenshots/math/r21-wrong-${vn}.png` });
  const s1 = await st(); await page.waitForTimeout(1200); const q2 = await answer();
  const bite = await ev(() => [...window.__seen].some((t) => /Not quite/.test(t)));
  rec(`${vn}: wrong answer shows the right one`, shown, { a: q1.a });
  rec(`${vn}: wrong answer costs no hearts (hp ${s0.hp} -> ${s1.hp}), tries 2 -> 1, streak reset`, s1.hp === s0.hp && s1.quiz?.tries === 1 && s1.streak <= 0, { s1 });
  rec(`${vn}: wrong-answer feedback line reaches the screen`, bite, {});
  rec(`${vn}: a new problem comes up`, q2 && q2.p !== q1.p, { q2: q2?.p });
  // right
  await typeIn(q2.a);
  const t = Date.now(); let s2 = await st();
  const trace = []; while (Date.now() - t < 120000 && !(s2.house === HOUSE)) { await page.waitForTimeout(150); s2 = await st(); const k = JSON.stringify(s2); if (trace.at(-1) !== k) trace.push(k); }
  if (process.env.TRACE) console.log('trace', JSON.stringify(trace));
  const yields = await ev(() => [...window.__seen].some((t) => /door stays open/.test(t)));
  rec(`${vn}: right answer closes the sheet and you walk in`, !s2.quiz && s2.house === HOUSE, { house: s2.house });
  rec(`${vn}: streak counts the right answer`, s2.streak >= 1, { streak: s2.streak, rung: s2.rung });
  rec(`${vn}: success feedback line reaches the screen`, yields, {});
  await page.screenshot({ path: `screenshots/math/r21-inside-${vn}.png` });
  // two wrongs -> shut, outside (Run 143: forget the solved door first, else it just opens)
  await ev(() => { const l = window.__gameTest.live(); l.house = null; const s = window.__gameTest.state().mathSpots; window.__gameTest.set({ mathSpots: { ...s, doors: [], at: {} } }); });
  await approach();
  await page.keyboard.press("f"); await page.waitForSelector(".scratch-veil", { timeout: 15000 }).catch(() => {});
  for (let i = 0; i < 2; i++) { await page.waitForFunction(() => document.querySelector(".scratch-veil"), null, { timeout: 30000, polling: 250 }).catch(() => {}); await page.waitForTimeout(600); const q = await answer(); if (!q) break; await typeIn(q.a === "7" ? "8" : "7"); await page.waitForFunction((p) => { const v = document.querySelector('.scratch-veil'); return !v || (!v.textContent.includes('The answer was') && !v.textContent.includes(p)); }, q.p, { timeout: 30000, polling: 250 }).catch(() => {}); await page.waitForTimeout(800); }
  const s3 = await st();
  rec(`${vn}: two wrongs keep the door shut and you outside`, !s3.quiz && !s3.house && !s3.doorUse, { s3 });
  if (process.env.HURT) console.log("HURTS", JSON.stringify(await ev(() => window.__hurts), null, 1));
  rec(`${vn}: no page errors`, errs.length === 0, errs.slice(0, 3));
  await ctx.close();
}
console.log(fails ? `FAILS ${fails}` : "ALL PASS");
await browser.close();
