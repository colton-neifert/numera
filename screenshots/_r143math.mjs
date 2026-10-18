// Run 143: calm-spot math. Real F presses / taps at a sign, a villager, a house door, the backpack, the free-heart
// button; and a fight test (a real foe close by: no prompt). PORT=8097 node screenshots/_r143math.mjs [desktop|ipad]
import { chromium } from "playwright";
const VN = process.argv[2] || "desktop";
const mob = VN === "ipad";
const OUT = "screenshots/run143";
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
let fails = 0; const rec = (n, ok, i) => { if (!ok) fails++; console.log((ok ? "PASS " : "FAIL ") + `${VN}: ${n} ` + JSON.stringify(i ?? {})); };
const ctx = await browser.newContext(mob ? { viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true } : { viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage(); const errs = []; page.on("pageerror", (e) => errs.push(e.message));
const ev = (f, a) => page.evaluate(f, a);
await page.goto(`http://127.0.0.1:${process.env.PORT || 8097}/?gfx=low`, { waitUntil: "domcontentloaded" });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await ev(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld", null, { timeout: 90000 });
await page.waitForTimeout(4000);
await ev(() => { window.__seen = new Set(); new MutationObserver(() => { for (const p of document.querySelectorAll("p")) window.__seen.add(p.textContent.trim()); }).observe(document.body, { subtree: true, childList: true, characterData: true }); });
const shot = (n) => page.screenshot({ path: `${OUT}/${VN}-${n}.png` });
const st = () => ev(() => { const s = window.__gameTest.state(); const l = window.__gameTest.live(); return { hp: s.hp, coins: s.coins, quiz: s.doorQuiz, ms: s.mathSpots, house: l.house, nearNpc: l.nearNpc, nearHouse: l.nearHouse, talking: l.talking, talkNpc: l.talkNpc, x: l.x, z: l.z, block: window.__mathSpots?.mathBlockReason?.() }; });
const resetMath = (keep) => ev((k) => { const s = window.__gameTest.state().mathSpots; window.__gameTest.set({ mathSpots: { signs: k ? s.signs : [], doors: k ? s.doors : [], at: {} } }); }, keep);
const answer = () => ev(() => { const el = document.querySelector(".scratch-veil"); if (!el) return null; const k = Object.keys(el).find((q) => q.startsWith("__reactFiber")); let f = el[k];
  while (f) { let hk = f.memoizedState; while (hk) { const v = hk.memoizedState; if (v && typeof v === "object" && "answer" in v && "prompt" in v) return { a: String(v.answer), p: v.prompt }; hk = hk.next; } f = f.return; } return null; });
const typeIn = async (s) => {
  if (mob) { for (const ch of s) await page.locator(".quiz-key", { hasText: new RegExp(`^${ch.replace(".", "\\.")}$`) }).first().tap(); }
  else await page.locator('input[aria-label="Your answer"]').fill(s);
  await page.getByRole("button", { name: "Prove", exact: true }).click();
};
const solve = async (right = true) => { await page.waitForFunction(() => document.querySelector(".scratch-veil"), null, { timeout: 40000, polling: 300 }); await page.waitForTimeout(700); const q = await answer(); await typeIn(right ? q.a : q.a === "7" ? "8" : "7"); await page.waitForTimeout(right ? 900 : 2600); return q; };
const tap = (loc) => (mob ? loc.tap() : loc.click());
const veil = () => ev(() => Boolean(document.querySelector(".scratch-veil")));
const walkTo = async (x, z, until, ms = 20000) => {
  await ev(([x, z]) => { const l = window.__gameTest.live(); l.house = null; l.doorUse = null; l.warpTo = { x, z }; }, [x, z]);
  await page.waitForTimeout(1600);
  const t = Date.now(); while (Date.now() - t < ms) { if (await ev(until)) return true; await page.waitForTimeout(100); } return false;
};
const fPress = async () => { await page.keyboard.press("f"); };
const sizes = (sel) => ev((sel) => [...document.querySelectorAll(sel)].map((e) => { const r = e.getBoundingClientRect(); return { t: e.textContent.trim().slice(0, 24), h: Math.round(r.height), fs: parseFloat(getComputedStyle(e).fontSize) }; }), sel);

await ev(() => { const s = window.__gameTest.state(); window.__gameTest.set({ metNpcs: [...new Set([...(s.metNpcs || []), "oak0", "oak1", "oak2", "oak3", "oak4", "oak5", "cobb", "holt", "bram", "sela"])] }); });
await resetMath(false);

// 1. SIGN
const signs = await ev(async () => { const D = await import("/src/game/dialogue.ts"); return D.NPCS.filter((n) => (n.kind === "sign" || n.kind === "note") && n.world === "meadow" && !n.indoor).map((n) => ({ id: n.id, x: n.x, z: n.z })); });
let sign = null;
for (const s of signs) {
  if (await walkTo(s.x, s.z + 1.6, () => Boolean(window.__gameTest.live().nearNpc), 4000)) { const n = (await st()).nearNpc; if (n === s.id) { sign = s; break; } }
}
rec("found a meadow sign to read", Boolean(sign), { sign, n: signs.length });
if (sign) {
  await fPress();
  await page.waitForFunction(() => document.querySelector("[data-sign-blur]"), null, { timeout: 30000, polling: 250 }).catch(() => {});
  await page.waitForTimeout(400);
  const blur = await ev(() => [...document.querySelectorAll("[data-sign-blur] p")].map((p) => p.getAttribute("style") || "").join("|"));
  rec("sign text shows blurred until solved", blur && blur.includes("blur"), { blur });
  { const b = await sizes("[data-sign-blur] button"); rec("sign buttons are big enough to tap (>=44px, >=16px text)", b.length === 2 && b.every((q) => q.h >= 44 && q.fs >= 16), b); }
  await shot("1-sign-blurred");
  await tap(page.getByRole("button", { name: "Solve to read" }));
  await page.waitForTimeout(600); await shot("1b-sign-problem");
  await solve(true);
  await page.waitForTimeout(1500);
  const after = await st();
  const sharp = await ev(() => !document.querySelector("[data-sign-blur]") && Boolean(document.querySelector(".dialog-box")));
  rec("after one right answer the sign is sharp and saved", sharp && after.ms.signs.includes(sign.id), { signs: after.ms.signs });
  await shot("2-sign-readable");
  // close the talk and read it again: no problem
  for (let i = 0; i < 8 && (await st()).talking; i++) { await page.keyboard.press("Space"); await page.waitForTimeout(400); const no = page.getByRole("button", { name: /^\s*(▸ )?No$/ }); if (await no.count()) { await no.first().click().catch(() => {}); } }
  await page.waitForTimeout(800);
  await walkTo(sign.x, sign.z + 1.6, () => Boolean(window.__gameTest.live().nearNpc), 4000);
  await fPress(); await page.waitForTimeout(1200);
  rec("second read: no blur, no problem", !(await veil()) && !(await ev(() => Boolean(document.querySelector("[data-sign-blur]")))), {});
  for (let i = 0; i < 8 && (await st()).talking; i++) { await page.keyboard.press("Space"); await page.waitForTimeout(400); const no = page.getByRole("button", { name: /^\s*(▸ )?No$/ }); if (await no.count()) await no.first().click().catch(() => {}); }
}

// 2. TALK (the dice forced to "ask": Math.random -> 0 while F is pressed)
await ev(() => { const l = window.__gameTest.live(); l.talking = false; l.talkNpc = null; });
await resetMath(true);
let talkWho = null;
for (const id of ["oak0", "oak1", "oak2", "oak4", "cobb", "holt", "oak5", "bram"]) {
  const p = await ev((id) => window.__gameTest.live().npcPos[id], id);
  if (!p) continue;
  if (await walkTo(p.x, p.z + 1.4, () => Boolean(window.__gameTest.live().nearNpc), 4000)) { const n = (await st()).nearNpc; if (n === id) { talkWho = id; break; } }
}
rec("found a villager to talk to", Boolean(talkWho), { talkWho });
if (talkWho) {
  await ev(() => { window.__rnd = Math.random; Math.random = () => 0; });
  await fPress(); await page.waitForTimeout(900);
  await ev(() => { Math.random = window.__rnd; });
  const q = await st();
  rec("talk: a short problem comes first (when the dice say so)", q.quiz?.kind === "talk", { quiz: q.quiz });
  await shot("3-talk-question");
  await solve(false); await solve(false);
  await page.waitForTimeout(1500);
  const t2 = await st();
  const box = await ev(() => Boolean(document.querySelector(".dialog-box")));
  rec("talk: two wrong answers still let the talk go on (no damage)", !t2.quiz && box && t2.hp === q.hp, { talkNpc: t2.talkNpc, hp: [q.hp, t2.hp] });
  await shot("3b-talk-goes-on");
  for (let i = 0; i < 10 && (await st()).talking; i++) { await page.keyboard.press("Space"); await page.waitForTimeout(400); const no = page.getByRole("button", { name: /^\s*(▸ )?No$/ }); if (await no.count()) await no.first().click().catch(() => {}); }
  await page.waitForTimeout(600);
  await ev(() => { Math.random = () => 0; });
  const p = await ev((id) => window.__gameTest.live().npcPos[id], talkWho);
  await walkTo(p.x, p.z + 1.4, () => Boolean(window.__gameTest.live().nearNpc), 4000);
  await fPress(); await page.waitForTimeout(900);
  await ev(() => { Math.random = window.__rnd; });
  rec("talk: right after, the same person does not ask again (cooldown)", !(await st()).quiz, {});
  for (let i = 0; i < 10 && (await st()).talking; i++) { await page.keyboard.press("Space"); await page.waitForTimeout(400); const no = page.getByRole("button", { name: /^\s*(▸ )?No$/ }); if (await no.count()) await no.first().click().catch(() => {}); }
}

// 3. DOOR
await ev(() => { const l = window.__gameTest.live(); l.talking = false; l.talkNpc = null; });
// oak4 has a timesprout 7 m from its door (a real foe): its door must NOT ask. Pick a calm house.
const HOUSE = await ev(async () => { const H = await import("/src/game/world3d/house.tsx"); const F = await import("/src/game/world3d/field.ts");
  const foes = F.fieldActors("meadow").enemies; const free = new Set(["home", "yours", "shop"]);
  const ok = H.HOUSES.filter((h) => !h.locked && !free.has(h.id) && foes.every((f) => Math.hypot(f.x - h.x, f.z - h.z) > 32));
  return ok[0]?.id; });
console.log("door house", HOUSE);
const door = await ev(async (id) => { const H = await import("/src/game/world3d/house.tsx"); const h = H.HOUSES.find((q) => q.id === id); const s = H.houseSize(h); return { x: h.x, z: h.z + s.d / 2 + 0.2 }; }, HOUSE);
const approach = async () => {
  await ev((d) => { const l = window.__gameTest.live(); l.house = null; l.doorUse = null; l.warpTo = { x: d.x, z: d.z + 6.5 }; }, door);
  await page.waitForTimeout(1500); await ev(() => { window.__gameTest.live().yaw = 0; });
  await page.keyboard.down("w"); const t = Date.now(); let near = null;
  while (Date.now() - t < 30000) { near = (await st()).nearHouse; if (near) break; await page.waitForTimeout(60); }
  await page.keyboard.up("w"); await page.waitForTimeout(300); return near;
};
rec("door: walked up to a house door", (await approach()) === HOUSE, {});
const hpD = (await st()).hp;
await page.keyboard.press("f"); await page.waitForTimeout(900);
rec("door: first time, a problem opens", (await st()).quiz?.kind === "door", { quiz: (await st()).quiz });
await shot("4-door-problem");
await solve(false);
rec("door: a wrong answer costs no hearts", (await st()).hp === hpD, { hp: [hpD, (await st()).hp] });
await solve(true);
let t0 = Date.now(); while (Date.now() - t0 < 90000 && (await st()).house !== HOUSE) await page.waitForTimeout(200);
const sd = await st();
rec("door: right answer opens it and it is saved", sd.house === HOUSE && sd.ms.doors.includes(HOUSE), { house: sd.house, doors: sd.ms.doors });
await shot("4b-door-inside");
await ev(() => { window.__gameTest.live().house = null; });
await approach();
await page.keyboard.press("f"); await page.waitForTimeout(700);
const nq = await st();
t0 = Date.now(); while (Date.now() - t0 < 90000 && (await st()).house !== HOUSE) await page.waitForTimeout(200);
rec("door: second time it just opens (no problem)", !nq.quiz && (await st()).house === HOUSE, { quiz: nq.quiz });
await ev(() => { window.__gameTest.live().house = null; });
await page.waitForTimeout(1200);

// door with a foe close (oak4: timesprout 7 m away): no problem, it just opens.
{
  const d4 = await ev(async () => { const H = await import("/src/game/world3d/house.tsx"); const h = H.HOUSES.find((q) => q.id === "oak4"); const s = H.houseSize(h); return { x: h.x, z: h.z + s.d / 2 + 0.2 }; });
  await ev((d) => { const l = window.__gameTest.live(); l.house = null; l.doorUse = null; l.warpTo = { x: d.x, z: d.z + 6.5 }; }, d4);
  await page.waitForTimeout(1500); await ev(() => { window.__gameTest.live().yaw = 0; });
  await page.keyboard.down("w"); let t = Date.now(); while (Date.now() - t < 30000 && (await st()).nearHouse !== "oak4") await page.waitForTimeout(60); await page.keyboard.up("w");
  const blk4 = (await st()).block;
  await page.keyboard.press("f"); await page.waitForTimeout(600);
  const q4 = (await st()).quiz;
  await shot("7b-fight-door-no-problem");
  t = Date.now(); while (Date.now() - t < 90000 && (await st()).house !== "oak4") await page.waitForTimeout(200);
  rec("fight test: door with a foe 7 m away opens with no problem", !q4 && blk4 === "foe near" && (await st()).house === "oak4", { q4, blk4 });
  await ev(() => { window.__gameTest.live().house = null; }); await page.waitForTimeout(1000);
}

// 4+5. BACKPACK bonus + free heart (hurt, calm)
// (14,-58) spawn has a foe within 20 m, so use the calm lane in front of Nana's cabin.
await ev(() => { const l = window.__gameTest.live(); l.house = null; l.warpTo = { x: 38.9, z: -71 }; });
await page.waitForTimeout(2500);
await resetMath(true);
const maxHp = await ev(async () => { const C = await import("/src/game/content.ts"); const s = window.__gameTest.state(); return C.playerMaxHp(s.xp, s.outfit, s.heartsExtra ?? 0); });
await ev((m) => window.__gameTest.set({ hp: m - 8 }), maxHp);
await ev(() => { window.__rnd = Math.random; Math.random = () => 0; });
await tap(page.getByRole("button", { name: "Backpack", exact: true }).first());
await page.waitForFunction(() => document.querySelector(".pack-panel"), null, { timeout: 30000, polling: 250 }).catch(() => {});
await page.waitForTimeout(800);
await ev(() => { Math.random = window.__rnd; });
const offer = await ev(() => document.querySelector('[data-math-offer="pack"]')?.textContent || "");
rec("backpack: opens straight away with a skippable bonus + free-heart offer", /Bonus/.test(offer) && /free heart/i.test(offer) && /Skip/.test(offer), { offer, block: (await st()).block });
{ const b = await sizes('[data-math-offer="pack"] button'); rec("backpack offer buttons >=44px, text >=16px", b.length >= 3 && b.every((q) => q.h >= 44 && q.fs >= 16), b); }
await shot("5-backpack-bonus");
const c0 = (await st()).coins;
await tap(page.getByRole("button", { name: "Solve", exact: true }));
await page.waitForTimeout(500); await shot("5b-bonus-problem");
await solve(true); await page.waitForTimeout(800);
const c1 = (await st()).coins;
rec("backpack bonus: right answer gives rupees and the pack opens again", c1 === Math.min(c0 + 5, (await ev(() => window.__gameTest.state().coinsMax)) ?? 100) && (await ev(() => Boolean(document.querySelector(".pack-panel")))), { c0, c1 });
const again = await ev(() => document.querySelector('[data-math-offer="pack"]')?.textContent || "");
rec("backpack bonus: not offered again right away (cooldown)", !/Bonus/.test(again), { again });
await page.keyboard.press("Escape"); await page.waitForTimeout(300);
if (await ev(() => Boolean(document.querySelector(".pack-panel")))) await tap(page.getByRole("button", { name: "Backpack", exact: true }).first());
await page.waitForTimeout(600);
await ev(() => { const s = window.__gameTest.state().mathSpots; window.__gameTest.set({ mathSpots: { ...s, at: {} } }); });
let hb = false; t0 = Date.now(); while (Date.now() - t0 < 30000) { if (await ev(() => Boolean(document.querySelector('[data-math-offer="heart"]')))) { hb = true; break; } await page.waitForTimeout(200); }
rec("free heart: hurt + calm shows 'Solve for a free heart'", hb, {});
await shot("6-free-heart-offer");
const h0 = (await st()).hp;
await tap(page.getByRole("button", { name: /Solve for a free heart/ }));
await page.waitForTimeout(500);
await solve(true); await page.waitForTimeout(800);
const h1 = (await st()).hp;
rec("free heart: right answer refills 1 heart (4 hp)", h1 === Math.min(maxHp, h0 + 4), { h0, h1 });
await shot("6b-heart-refilled");
await page.waitForTimeout(4500);
rec("free heart: not offered again right away (cooldown)", !(await ev(() => Boolean(document.querySelector('[data-math-offer="heart"]')))), {});

// 6. FIGHT TEST: a real foe close by.
const foe = await ev(async () => { const F = await import("/src/game/world3d/field.ts"); const e = F.fieldActors("meadow").enemies; const l = window.__gameTest.live(); const d = window.__gameTest.state().defeated.meadow || []; return e.filter((q) => !d.includes(q.id)).map((q) => ({ id: q.id, x: q.x, z: q.z })).sort((a, b) => Math.hypot(a.x - 14, a.z + 58) - Math.hypot(b.x - 14, b.z + 58))[0]; });
await ev((f) => { window.__gameTest.live().warpTo = { x: f.x + 8, z: f.z }; }, foe);
let blk = ""; t0 = Date.now(); while (Date.now() - t0 < 12000) { blk = (await st()).block; if (blk === "foe near" || blk === "fight") break; await page.waitForTimeout(200); }
rec("fight test: a foe near blocks math (canAskMath false)", blk === "foe near" || blk === "fight", { blk, foe });
await ev((m) => { window.__gameTest.set({ hp: m - 8 }); const s = window.__gameTest.state().mathSpots; window.__gameTest.set({ mathSpots: { ...s, at: {} } }); }, maxHp);
await page.waitForTimeout(4500);
const heartNear = await ev(() => Boolean(document.querySelector('[data-math-offer="heart"]')));
await ev(() => { Math.random = () => 0; });
await tap(page.getByRole("button", { name: "Backpack", exact: true }).first());
await page.waitForFunction(() => document.querySelector(".pack-panel"), null, { timeout: 30000, polling: 250 }).catch(() => {}); await page.waitForTimeout(800);
await ev(() => { Math.random = window.__rnd; });
const packNear = await ev(() => ({ pack: Boolean(document.querySelector(".pack-panel")), offer: Boolean(document.querySelector("[data-math-offer]")), veil: Boolean(document.querySelector(".scratch-veil")) }));
rec("fight test: no free-heart offer, backpack opens with no math offer", !heartNear && packNear.pack && !packNear.offer && !packNear.veil, { heartNear, packNear, blk: (await st()).block });
await shot("7-fight-no-prompt");
await page.keyboard.press("Escape");
rec("no page errors", errs.length === 0, errs.slice(0, 3));
console.log(fails ? `FAILS ${fails}` : "ALL PASS");
await browser.close();
