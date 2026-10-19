// Run 143b: village offers at the spawn (village foes can't aggro, so they don't block math), stone bonus, a real
// fight test outside the village, the free-heart button with a 30 s wait. VN=ipad: 1024x768 touch, every tap through
// page.touchscreen.tap at the element's centre (locator.tap hung under swiftshader).
// PORT=8097 node screenshots/_r143b.mjs [desktop|ipad]
import { chromium } from "playwright";
const VN = process.argv[2] || "desktop"; const mob = VN === "ipad"; const OUT = "screenshots/run143";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
let fails = 0; const rec = (n, ok, i) => { if (!ok) fails++; console.log((ok ? "PASS " : "FAIL ") + `${VN}: ${n} ` + JSON.stringify(i ?? {})); };
const ctx = await browser.newContext(mob ? { viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
const ev = (f, a) => page.evaluate(f, a);
await page.goto(`http://127.0.0.1:${process.env.PORT || 8097}/?gfx=low`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await ev(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 90000 });
await page.waitForTimeout(4000);
const shot = (n) => page.screenshot({ path: `${OUT}/${VN}-b-${n}.png` });
const st = () => ev(() => { const s = window.__gameTest.state(); const l = window.__gameTest.live(); return { hp: s.hp, coins: s.coins, quiz: s.doorQuiz, nearNpc: l.nearNpc, talking: l.talking, talkNpc: l.talkNpc, block: window.__mathSpots.mathBlockReason() }; });
const clearAt = () => ev(() => { const s = window.__gameTest.state().mathSpots; window.__gameTest.set({ mathSpots: { ...s, at: {} } }); });
const waitSel = (sel, ms = 30000) => page.waitForFunction((s) => document.querySelector(s), sel, { timeout: ms, polling: 250 }).then(() => true).catch(() => false);
// Tap = a real touch at the element centre on iPad; a click on desktop. Returns the element's size.
const tap = async (loc) => { await loc.first().waitFor({ timeout: 30000 }); const b = await loc.first().boundingBox(); if (mob) await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2); else await loc.first().click(); return b; };
const answer = () => ev(() => { const el = document.querySelector(".scratch-veil"); if (!el) return null; const k = Object.keys(el).find((q) => q.startsWith("__reactFiber")); let f = el[k];
  while (f) { let hk = f.memoizedState; while (hk) { const v = hk.memoizedState; if (v && typeof v === "object" && "answer" in v && "prompt" in v) return { a: String(v.answer), p: v.prompt }; hk = hk.next; } f = f.return; } return null; });
const keySizes = [];
const solve = async () => { await waitSel(".scratch-veil", 40000); await page.waitForTimeout(700); const q = await answer();
  if (mob) { for (const ch of q.a) keySizes.push(await tap(page.locator(".quiz-key", { hasText: new RegExp(`^${ch.replace(".", "\\.").replace("-", "\\-")}$`) }))); }
  else await page.locator('input[aria-label="Your answer"]').fill(q.a);
  await tap(page.getByRole("button", { name: "Prove", exact: true }));
  await page.waitForFunction(() => !document.querySelector(".scratch-veil"), null, { timeout: 30000, polling: 250 }).catch(() => {}); await page.waitForTimeout(800); return q; };
const big = (b) => b && b.height >= 44 && b.width >= 44;
const maxHp = await ev(async () => { const C = await import("/src/game/content.ts"); const s = window.__gameTest.state(); return C.playerMaxHp(s.xp, s.outfit, s.heartsExtra ?? 0); });

// 1. village spawn: the timesprouts placed in Oakstead can't aggro there, so math is allowed.
await ev(() => { const l = window.__gameTest.live(); l.house = null; l.warpTo = { x: 14, z: -58 }; });
await page.waitForTimeout(2500);
const why = await ev(async () => { const V = await import("/src/game/world3d/village.tsx"); const l = window.__gameTest.live(); return { meTown: V.inVillage(l.x, l.z), near: Object.entries(l.foeTrack).map(([id, p]) => ({ id, d: Math.round(Math.hypot(p.x - l.x, p.z - l.z)), town: V.inVillage(p.x, p.z) })).filter((q) => q.d < 20) }; });
rec("spawn (14,-58): no block from the village timesprout", (await st()).block === "", { block: (await st()).block, why });
await ev((m) => window.__gameTest.set({ hp: m - 8 }), maxHp); await clearAt();
const hb = await waitSel('[data-math-offer="heart"]', 30000);
rec("spawn: hurt + calm shows the free-heart button (30 s wait)", hb, {});
await shot("1-spawn-heart-offer");
const h0 = (await st()).hp;
const hbBox = await tap(page.getByRole("button", { name: /Solve for a free heart/ }));
rec("free-heart button is >=44 px", big(hbBox), hbBox);
await solve();
const h1 = (await st()).hp;
rec("free heart: right answer refills 1 heart", h1 === Math.min(maxHp, h0 + 4), { h0, h1 });
await shot("2-spawn-heart-refilled");

// 2. backpack offer at the spawn (iPad: tap the offer buttons)
await clearAt(); await ev((m) => window.__gameTest.set({ hp: m - 8 }), maxHp);
await ev(() => { window.__rnd = Math.random; Math.random = () => 0; });
await tap(page.getByRole("button", { name: "Backpack", exact: true }));
await waitSel(".pack-panel"); await page.waitForTimeout(800);
await ev(() => { Math.random = window.__rnd; });
const offer = await ev(() => document.querySelector('[data-math-offer="pack"]')?.textContent || "");
rec("spawn: backpack shows the bonus + free-heart offer", /Bonus/.test(offer) && /free heart/i.test(offer), { offer });
await shot("3-spawn-backpack-offer");
const skipBox = await tap(page.getByRole("button", { name: "Skip", exact: true }));
rec("backpack Skip tappable (>=44 px) and hides the bonus", big(skipBox) && !/Bonus/.test(await ev(() => document.querySelector('[data-math-offer="pack"]')?.textContent || "")), skipBox);
const fhBox = await tap(page.getByRole("button", { name: /Free heart/ }));
await solve();
rec("backpack Free heart tappable and refills", big(fhBox) && (await st()).hp > maxHp - 8, { fhBox, hp: (await st()).hp });

// 3. sign (iPad: Solve to read / Walk away by touch)
await ev(() => { const s = window.__gameTest.state().mathSpots; window.__gameTest.set({ mathSpots: { ...s, signs: [] } }); });
await ev(() => { const l = window.__gameTest.live(); l.warpTo = { x: -12.96, z: -88.56 + 1.6 }; });
let t0 = Date.now(); while (Date.now() - t0 < 20000 && (await st()).nearNpc !== "oak-note") await page.waitForTimeout(200);
await page.keyboard.press("f");
await waitSel("[data-sign-blur]");
await page.waitForTimeout(500);
await shot("4-sign-blurred");
const walkBox = await tap(page.getByRole("button", { name: "Walk away" }));
await page.waitForTimeout(1200);
rec("sign Walk away tappable, closes the note", big(walkBox) && !(await ev(() => Boolean(document.querySelector("[data-sign-blur]")))), walkBox);
await page.keyboard.press("f"); await waitSel("[data-sign-blur]");
const solveBox = await tap(page.getByRole("button", { name: "Solve to read" }));
await solve(); await page.waitForTimeout(800);
rec("sign Solve to read tappable, number pad works, sign saved", big(solveBox) && (await ev(() => window.__gameTest.state().mathSpots.signs.includes("oak-note"))), solveBox);
await shot("5-sign-read");
for (let i = 0; i < 10 && (await st()).talking; i++) { await page.keyboard.press("Space"); await page.waitForTimeout(400); const no = page.getByRole("button", { name: /^\s*(▸ )?No$/ }); if (await no.count()) await no.first().click().catch(() => {}); }
if (mob) rec("iPad number-pad keys >=44 px", keySizes.length > 0 && keySizes.every(big), { n: keySizes.length, min: Math.min(...keySizes.map((b) => b.height)) });

// 4. stone: optional bonus
await clearAt();
const stone = await ev(async () => { const D = await import("/src/game/dialogue.ts"); const n = D.NPCS.find((q) => q.id === "gossip-oak"); return { x: n.x, z: n.z }; });
await ev((p) => { const l = window.__gameTest.live(); l.warpTo = { x: p.x, z: p.z + 1.6 }; }, stone);
t0 = Date.now(); while (Date.now() - t0 < 20000 && (await st()).nearNpc !== "gossip-oak") await page.waitForTimeout(200);
await page.keyboard.press("f");
const so = await waitSel('[data-math-offer="stone"]');
rec("stone: an optional bonus problem is offered", so, { near: (await st()).nearNpc });
await shot("6-stone-offer");
if (so) {
  const c0 = (await st()).coins;
  await tap(page.locator('[data-math-offer="stone"] button', { hasText: "Solve" }));
  await solve();
  const s1 = await st();
  rec("stone: right answer gives 5 rupees, the stone talk stays open", s1.coins === Math.min(c0 + 5, 999) && s1.talking, { c0, c1: s1.coins, talk: s1.talkNpc });
  await shot("7-stone-reward");
}
for (let i = 0; i < 10 && (await st()).talking; i++) { await page.keyboard.press("Space"); await page.waitForTimeout(400); const no = page.getByRole("button", { name: /^\s*(▸ )?No$/ }); if (await no.count()) await no.first().click().catch(() => {}); }

// 5. fight test outside the village: a real foe close by.
const foe = await ev(async () => { const F = await import("/src/game/world3d/field.ts"); const V = await import("/src/game/world3d/village.tsx");
  return F.fieldActors("meadow").enemies.filter((q) => !V.inVillage(q.x, q.z) && !V.inVillage(q.x + 8, q.z)).sort((a, b) => Math.hypot(a.x - 14, a.z + 58) - Math.hypot(b.x - 14, b.z + 58))[0]; });
await ev((f) => { window.__gameTest.live().warpTo = { x: f.x + 8, z: f.z }; }, foe);
let blk = ""; t0 = Date.now(); while (Date.now() - t0 < 20000) { blk = (await st()).block; if (blk === "foe near" || blk === "fight") break; await page.waitForTimeout(200); }
rec("fight test (outside the village): foe near blocks math", blk === "foe near" || blk === "fight", { blk, foe });
await ev((m) => window.__gameTest.set({ hp: m - 8 }), maxHp); await clearAt();
await page.waitForTimeout(5000);
const heartNear = await ev(() => Boolean(document.querySelector('[data-math-offer="heart"]')));
await ev(() => { Math.random = () => 0; });
await tap(page.getByRole("button", { name: "Backpack", exact: true }));
await waitSel(".pack-panel"); await page.waitForTimeout(800);
await ev(() => { Math.random = window.__rnd; });
const packNear = await ev(() => ({ pack: Boolean(document.querySelector(".pack-panel")), offer: Boolean(document.querySelector("[data-math-offer]")) }));
rec("fight test: no heart button, backpack has no offer", !heartNear && packNear.pack && !packNear.offer, { heartNear, packNear });
await shot("8-fight-no-prompt");
rec("no page errors", errs.length === 0, errs.slice(0, 3));
console.log(fails ? `FAILS ${fails}` : "ALL PASS");
await browser.close();
