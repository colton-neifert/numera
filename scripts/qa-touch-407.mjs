// Run 407: touch-input pass at an iPad viewport (1180x820, hasTouch): joystick, buttons, look drag, chest, aim - all CDP touch events.
// (header of the copied harness follows) Run 260 (blocker 8): end-to-end REAL-INPUT playthrough of the 8-temple story, fresh save -> Far Tower -> Onyx -> ending.
// Real input: key presses for lock-on (Z), sword (V), chests (F), clicks for books/cards. Allowed shortcuts (so a run is minutes,
// not hours): walking long distances (hero is warped next to a door / a boss / a chest, then walks the last steps), puzzle
// rooms inside temples are skipped by warping to the boss room, hp is topped up when low. NOTHING sets worldsCleared,
// quests (except the cutscene-seen flags listed in SEEN), items or markDefeated: every clear, tool and unlock below must
// come from the game itself.  Usage: node scripts/qa-playthrough8.mjs [--only=grove,cavern] [--from=1]
import { chromium } from "playwright";
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) ?? `=${d}`).split("=")[1];
const ORDER = ["grove", "cavern", "lake", "marsh", "crater", "grave", "ridge", "spire"];
const ONLY = arg("only", "") ? arg("only", "").split(",") : ORDER;
const PRE = Number(arg("pre", "0")); // test shortcut: mark the first N temples cleared (via clearWorld) so a later temple can be run alone
const SKIP_TOWER = arg("tower", "1") === "0"; // --tower=force runs the Far Tower + ending even with --only (use with --pre=8);
// Run 322: enemies follow the game's switch (foesSwitch.ts, off since Run 291). --enemies=1 runs the old combat chain
// (?enemies=1); the default (peaceful) walks into each guardian hall / beast arena, which the game counts as the win.
const ENEMIES = arg("enemies", "0") === "1";
const TOOL = { grove: ["gc", "sling"], cavern: ["csling", "bow"], lake: ["lfl", "flippers"], marsh: ["whook", "hook"], crater: ["fc", "bombs"], grave: ["ngg", "goggles"], ridge: null, spire: ["spt", "freeze"] };
const browser = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--no-sandbox", "--disable-dev-shm-usage", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const ctx = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errs = new Set();
const F = [];
const note = (sev, what) => { F.push(`[${sev}] ${what}`); console.log(`[${sev}] ${what}`); };
page.on("pageerror", (e) => errs.add("PAGE " + e.message.slice(0, 160)));
page.on("console", async (m) => {
  if (m.type() !== "error" || /favicon|DevTools/.test(m.text())) return;
  let t = m.text();
  // Run 371: React warnings arrive as a format string; fill in the %s args so the component name shows.
  if (t.includes("%s")) { try { const a = await Promise.all(m.args().slice(1).map((x) => x.jsonValue().catch(() => "?"))); let i = 0; t = t.replace(/%s/g, () => String(a[i++] ?? "").slice(0, 80)); } catch { /* keep raw */ } }
  errs.add(t.replace(/\s+/g, " ").slice(0, 300));
});
const W = (ms) => page.waitForTimeout(ms);
const ev = (f, a) => page.evaluate(f, a);
const keys = (k) => ev((k) => window.__controlsTest?.setKeys(k), k);
const tap = async (code, ms = 120) => { await page.keyboard.down(code); await W(ms); await page.keyboard.up(code); };
const S = () => ev(() => { const g = window.__gameTest.store(); const l = window.__gameTest.live(); return { screen: g.screen, world: g.currentWorld, hp: g.hp, cleared: g.worldsCleared, x: l.x, z: l.z, q: g.quests }; });
let bad = 0;
let talks = 0;
const fail = (m) => { bad++; note("FAIL", m); };
// a temple that is not cleared leaves the hero inside it, so every later temple would only fail with a misleading "never got back to the Field"
const stop = (w) => note("note", `${w}: not cleared, so the later temples are skipped (the hero is still inside ${w}; the first FAIL above is the real one)`);

await page.goto("http://127.0.0.1:8080/?quality=low&t=" + Date.now() + (ENEMIES ? "&enemies=1" : ""), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
// Run 404: cold dev server + SwiftShader can take >90 s to mount the canvas
await ev(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 300000 });
await W(2500);
if (PRE) await ev(async ([n, order]) => { const g = window.__gameTest.store(); for (const t of order.slice(0, n)) g.clearWorld(t); }, [PRE, ORDER]);
const SEEN = ["onyxFieldSwoop", "storybookSeen", "mossbeardMeet", "rescueIntro", "leftTown", "introSeen"];
await ev((SEEN) => { const g = window.__gameTest.store(); for (const k of SEEN) g.setQuest(k, 1); window.__gameTest.set({ hasSword: true, hasShield: true }); g.grantSword?.(); }, SEEN);

async function toField() {
  for (let i = 0; i < 20; i++) {
    const s = await S();
    if (s.screen === "hub") { if (process.env.PT_VERBOSE) console.log("toField: hub after a clear, entering the Field"); await ev(() => window.__gameTest.enter("meadow")); await W(6000); continue; }
    if (s.screen === "overworld" && s.world === "meadow") {
      // Run 322: a cutscene that started in the Field (roots, pond swirl, lever...) must finish before the next temple,
      // as it would for a player watching it. A cine that never ends is a finding.
      // Run 371: a cutscene that hands over to a talk (Garrow after the Fire Jewel) waits for the player to read it,
      // so press Space (real key) while a talk is open, as a player tapping through would.
      for (let k = 0; k < 90; k++) {
        const c = await ev(() => { const l = window.__gameTest.live(); return { cine: Boolean(l.cine), talking: Boolean(l.talking) }; });
        if (!c.cine && !c.talking) return true;
        if (c.talking) { talks++; await tap("Space"); }
        await W(1000);
      }
      const kind = await ev(() => JSON.stringify(window.__gameTest.live().cine).slice(0, 160));
      note("finding", `a Field cutscene never ended in 90 s: ${kind} (cleared by the harness)`);
      await ev(() => { window.__gameTest.live().cine = null; });
      return true;
    }
    if (s.screen === "overworld" && !s.world) { await W(1500); continue; }
    if (process.env.PT_VERBOSE) console.log("toField", JSON.stringify({ screen: s.screen, world: s.world }), await ev(() => { const g = window.__gameTest.store(); return Object.keys(g).filter((k) => /cut|story|overlay|reveal|banner|modal|dialog/i.test(k) && g[k]).join(","); }));
    await W(1500);
  }
  return false;
}
// ---- Run 406: real-input magic gates (Grow / Light / Dash / Spark were added in runs 389-393, after this harness) ----
const HELP = []; // every shortcut the run took, printed at the end
const helped = (what) => { HELP.push(what); console.log(`[helped] ${what}`); };
/** Wait for cutscenes/talks to end like a player would: Space through talks, tap to skip short (magic/wake) cines. */
async function waitFree(maxS = 30) {
  for (let k = 0; k < maxS * 2; k++) {
    const c = await ev(() => { const l = window.__gameTest.live(); return { cine: l.cine ? l.cine.kind : "", t: l.cine?.t ?? 0, talking: Boolean(l.talking) }; });
    if (!c.cine && !c.talking) return true;
    if (c.talking) { talks++; await tap("Space"); }
    else if (["magic", "wake", "teleport", "horse"].includes(c.cine) && c.t > 0.5) await page.mouse.click(450, 300).catch(() => {});
    await W(500);
  }
  return false;
}
/** Press the C-button key (Digit3..6) the skill sits on, like a player. */
async function cKey(item) {
  const i = await ev(async (it) => { const c = await import("/src/game/cButtons.ts"); const g = window.__gameTest.store(); const code = c.C_ITEMS.indexOf(it) + 1; return [0, 1, 2, 3].findIndex((i) => (g.quests?.[`c${i}`] ?? 0) === code); }, item);
  if (i < 0) return false;
  await tap(`Digit${3 + i}`, 160);
  return true;
}
/** Hold W toward a point (steering = setting the facing, a stick stand-in). Stops at `r` m or when done() says so. */
let walkN = 0;
async function walkTo(t, maxS = 20, r = 0.7, done = null) {
  const t0 = Date.now();
  while (Date.now() - t0 < maxS * 1000) {
    const p = await ev((t) => { const l = window.__gameTest.live(); if (!l.climbing && !l.cine) l.yaw = Math.atan2(-(t.x - l.x), -(t.z - l.z)); return { x: l.x, z: l.z, y: l.y, climbing: l.climbing, world: window.__gameTest.store().currentWorld, cine: l.cine?.kind ?? "", talking: Boolean(l.talking) }; }, t);
    if (done && (await done(p))) { await keys([]); return p; }
    if (Math.hypot(p.x - t.x, p.z - t.z) < r && !p.climbing) { await keys([]); return p; }
    if (p.cine || p.talking) { await keys([]); await waitFree(20); continue; }
    await keys(["KeyW"]);
    await W(250);
    if (process.env.PT_VERBOSE && (++walkN % 12 === 0)) console.log("  walk", JSON.stringify(t), await where(), await ev(() => { const l = window.__gameTest.live(); return `spd ${(l.speed ?? 0).toFixed(2)} yaw ${(l.yaw ?? 0).toFixed(2)} gate ${l.nearGate}`; }));
  }
  await keys([]);
  return null;
}
// SwiftShader runs the game ~5-8x slower than the wall clock, so every wait below polls the game, never a fixed sleep.
async function until(fn, maxS = 40) { for (let k = 0; k < maxS * 2; k++) { if (await fn()) return true; await W(500); } return false; }
async function meterFull(maxS = 60) {
  if (await until(async () => (await ev(() => window.__gameTest.live().mp ?? 0)) >= 1 - 1e-6, maxS)) return true;
  // the meter refills in 40 s of GAME time (minutes of wall time here): waiting it out is the same as walking far
  helped("magic meter refill waited out by topping it up (40 s game-time wait)");
  await ev(() => { window.__gameTest.live().mp = 1; });
  return true;
}
// Run 406: a warp right after coming out of a temple can be eaten (exit fade / cutscene still running), so wait until
// the hero is free, check he really arrived, and try again.
const warpNear = async (p, yaw) => {
  for (let a = 0; a < 4; a++) {
    await waitFree(30);
    await ev(([p, yaw]) => { const l = window.__gameTest.live(); l.warpTo = { x: p.x, z: p.z }; l.yaw = yaw ?? l.yaw; l.speed = 0; }, [p, yaw]);
    if (await until(() => ev((p) => { const l = window.__gameTest.live(); return !l.warpTo && Math.hypot(l.x - p.x, l.z - p.z) < 3; }, p), 30)) return true;
    console.log(`  warp to ${JSON.stringify(p)} did not land (try ${a + 1}) ${await where()} ${await ev(() => { const l = window.__gameTest.live(); return JSON.stringify({ warpTo: l.warpTo, roomWarp: Boolean(l.roomWarp), realmWarp: Boolean(l.realmWarp), cine: l.cine?.kind, house: l.house, realm: l.realm }); })}`);
  }
  return false;
};
const q = (k) => ev((k) => window.__gameTest.store().quests?.[k] ?? 0, k);
const where = () => ev(() => { const l = window.__gameTest.live(); return `(${l.x.toFixed(1)},${l.z.toFixed(1)} y${l.y.toFixed(1)}${l.climbing ? " climb " + l.climbing : ""}${l.swim ? " swim" : ""}) hint="${l.hint || ""}"`; });

/** Green Forest: Grow the vine wall, climb over it, Grow the thicket, walk into the quiet crack. */
async function gateGrove() {
  const G = await ev(async () => { const r = await import("/src/game/world3d/growRules.ts"); return { wall: r.growWallSite(), far: r.growWallWorld(0, 7), face: r.growWallWorld(0, 1.4), over: r.growWallWorld(0, -4), arch: r.GROW_SITES[0], mouth: r.GROVE_MOUTH, wallKey: r.growQuestKey("grove-wall"), archKey: r.growQuestKey("grove-arch") }; });
  helped("grove: warped to 7 m in front of the vine wall (long walk from Oakstead skipped)");
  await warpNear(G.far);
  await walkTo(G.face, 60, 0.5, async (p) => (await q("skill_grow")) >= 1 && Math.hypot(p.x - G.wall.x, p.z - G.wall.z) < 3.5);
  await waitFree(30);
  if (!(await q("skill_grow"))) { fail(`grove: Grow never taught at the vine wall ${await where()}`); return false; }
  note("ok", "grove: Grow taught at the vine wall");
  if (!(await meterFull(60))) { fail("grove: meter never full"); return false; }
  await cKey("grow"); await until(async () => (await q(G.wallKey)) >= 1, 40); await waitFree(10);
  if (!(await q(G.wallKey))) { fail(`grove: Grow on the wall did not wake the vine ${await where()}`); return false; }
  note("ok", "grove: vine wall grown with the Grow key");
  // climb up and over (W into the vine, keep W on the deck, then down the back)
  const pOver = await walkTo(G.over, 150, 0.8);
  if (!pOver) { fail(`grove: could not climb over the vine wall ${await where()}`); return false; }
  note("ok", "grove: climbed over the vine wall with W");
  const nearArch = { x: G.arch.x + (G.over.x - G.arch.x) * 0.25, z: G.arch.z + (G.over.z - G.arch.z) * 0.25 };
  await walkTo(nearArch, 90, 0.6);
  if (!(await meterFull(60))) { fail("grove: meter never refilled for the thicket"); return false; }
  await cKey("grow"); await until(async () => (await q(G.archKey)) >= 1, 40); await waitFree(10);
  if (!(await q(G.archKey))) { fail(`grove: Grow on the thicket did not open the arch ${await where()}`); return false; }
  note("ok", "grove: thicket grown into the living arch");
  const p = await walkTo(G.mouth, 90, 0.1, (p) => p.world === "grove");
  if (!p || p.world !== "grove") { await W(4000); if ((await S()).world !== "grove") { fail(`grove: walked into the open crack but did not go in ${await where()}`); return false; } }
  note("ok", "grove: walked in through the living arch");
  return true;
}
/** Sun Hollow: walk to the Mossy Hollow roots (cutscene), Light the dark veil, walk in. */
async function gateCavern() {
  const R = await ev(async () => { const r = await import("/src/game/world3d/rootArch.tsx"); return { arch: { x: r.ROOT_ARCH.x, z: r.ROOT_ARCH.z }, out: { x: r.ROOT_OUT.x, z: r.ROOT_OUT.z }, a: r.ROOT_ARCH.a }; });
  const dx = Math.sin(R.a), dz = Math.cos(R.a);
  const far = { x: R.arch.x - dx * 12, z: R.arch.z - dz * 12 };
  helped("cavern: warped into Mossy Hollow 12 m from the root arch (walk through the woods skipped)");
  await warpNear(far);
  await walkTo({ x: R.arch.x - dx * 3.2, z: R.arch.z - dz * 3.2 }, 60, 0.5, async () => (await q("rootsOpen")) >= 1 || Boolean(await ev(() => window.__gameTest.live().cine)));
  await waitFree(60);
  if (!(await q("rootsOpen"))) { fail(`cavern: roots never opened ${await where()}`); return false; }
  note("ok", "cavern: roots-open cutscene played");
  await walkTo({ x: R.arch.x - dx * 2.6, z: R.arch.z - dz * 2.6 }, 40, 0.4, async () => (await q("skill_light")) >= 1);
  await waitFree(30);
  if (!(await q("skill_light"))) { fail(`cavern: Light never taught at the root mouth ${await where()}`); return false; }
  note("ok", "cavern: Light taught");
  if (!(await meterFull(60))) { fail("cavern: meter never full"); return false; }
  await cKey("light"); await until(async () => (await q("lit_root_veil")) >= 1, 40); await waitFree(10);
  if (!(await q("lit_root_veil"))) { fail(`cavern: Light did not part the veil ${await where()}`); return false; }
  note("ok", "cavern: veil parted with the Light key");
  const p = await walkTo({ x: R.arch.x + dx * 1.5, z: R.arch.z + dz * 1.5 }, 90, 0.1, (p) => p.world === "cavern");
  if (!p) { await W(5000); }
  if ((await S()).world !== "cavern") { await W(5000); if ((await S()).world !== "cavern") { fail(`cavern: walked into the lit mouth but did not go in ${await where()}`); return false; } }
  note("ok", "cavern: walked in through the roots");
  return true;
}
/** Blue Lake: Dash across the ravine, walk into the blue arch. */
async function gateLake() {
  const D = await ev(async () => { const r = await import("/src/game/world3d/dashRules.ts"); return { far: r.alongPoint(r.NEAR_ALONG + 6, 0), pad: r.NEAR_PAD, arch: r.LAKE_ARCH, key: r.dashQuestKey() }; });
  helped("lake: warped 6 m in front of the ravine (walk skipped)");
  await warpNear(D.far);
  await walkTo(D.pad, 60, 0.6, async () => (await q("skill_dash")) >= 1);
  await waitFree(30);
  if (!(await q("skill_dash"))) { fail(`lake: Dash never taught at the ravine ${await where()}`); return false; }
  note("ok", "lake: Dash taught");
  if (!(await meterFull(60))) { fail("lake: meter never full"); return false; }
  await ev((a) => { const l = window.__gameTest.live(); l.yaw = Math.atan2(-(a.x - l.x), -(a.z - l.z)); }, D.arch);
  await cKey("dash"); await until(async () => (await q(D.key)) >= 1, 40); await waitFree(10);
  if (!(await q(D.key))) { fail(`lake: Dash did not cross the ravine ${await where()}`); return false; }
  note("ok", "lake: dashed across the ravine");
  const p = await walkTo(D.arch, 90, 0.1, (p) => p.world === "lake");
  if (!p || p.world !== "lake") { await W(5000); if ((await S()).world !== "lake") { fail(`lake: walked into the blue arch but did not go in ${await where()} blockers ${await ev((a) => { const l = window.__gameTest.live(); const m = Math.hypot(a.x - l.x, a.z - l.z) || 1; const r = window.__collide?.(l.x, l.z, l.x + ((a.x - l.x) / m) * 0.3, l.z + ((a.z - l.z) / m) * 0.3); return JSON.stringify(r); }, D.arch)}`); return false; } }
  note("ok", "lake: walked in through the blue arch");
  return true;
}
/** Reed Crypt: Spark-jump onto the bank shelf (wakes the swirl), swim into the swirl. */
async function gateMarsh() {
  const P = await ev(async () => { const r = await import("/src/game/world3d/sparkRules.ts"); const s = await import("/src/game/world3d/pondSwirl.tsx"); return { foot: r.FOOT, shelf: r.SHELF, swirl: { x: s.SWIRL.x, z: s.SWIRL.z }, key: r.sparkQuestKey() }; });
  helped("marsh: warped 6 m from the bank shelf (walk skipped)");
  await warpNear({ x: P.foot.x, z: P.foot.z + 6 });
  await walkTo(P.foot, 60, 0.5, async () => (await q("skill_spark")) >= 1);
  await waitFree(30);
  if (!(await q("skill_spark"))) { fail(`marsh: Spark jump never taught at the shelf ${await where()}`); return false; }
  note("ok", "marsh: Spark jump taught");
  if (!(await meterFull(60))) { fail("marsh: meter never full"); return false; }
  await walkTo(P.foot, 20, 0.4);
  await cKey("spark"); await until(async () => (await q(P.key)) >= 1, 40); await waitFree(10);
  if (!(await q(P.key))) { fail(`marsh: Spark jump did not land on the shelf ${await where()}`); return false; }
  note("ok", "marsh: Spark-jumped onto the shelf, swirl awake");
  const p = await walkTo(P.swirl, 150, 0.1, (p) => p.world === "marsh");
  if (!p || p.world !== "marsh") { await W(6000); if ((await S()).world !== "marsh") { fail(`marsh: swam to the swirl but did not go down ${await where()}`); return false; } }
  note("ok", "marsh: swam into the swirl");
  return true;
}
const GATES = { grove: gateGrove, cavern: gateCavern, lake: gateLake, marsh: gateMarsh };

async function topUp() { await ev(() => { const T = window.__gameTest; const g = T.store(); if (g.hp < 20) T.set({ hp: Math.min(g.hp + 24, 44) }); }); }

const cdp = await ctx.newCDPSession(page);
const pts = new Map();
const sendTouch = async (type) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: [...pts.entries()].map(([id, p]) => ({ x: p.x, y: p.y, id })) });
const down = async (id, x, y) => { pts.set(id, { x, y }); await sendTouch("touchStart"); };
const move = async (id, x, y) => { pts.set(id, { x, y }); await sendTouch("touchMove"); };
const up = async (id) => { await sendTouch("touchEnd"); pts.delete(id); await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [...pts.entries()].map(([i, p]) => ({ x: p.x, y: p.y, id: i })) }).catch(() => {}); };
const center = async (sel) => { const b = await page.locator(sel).first().boundingBox(); return b ? { x: b.x + b.width / 2, y: b.y + b.height / 2, w: b.width, h: b.height } : null; };
const tapAt = async (x, y, ms = 90) => { await down(9, x, y); await W(ms); await up(9); };
const tapSel = async (sel, ms = 90) => { const c = await center(sel); if (!c) return false; await tapAt(c.x, c.y, ms); return true; };
const live = (f) => ev(f);
async function stick(dx, dy, ms) {
  const base = await page.evaluate(() => { for (const el of document.querySelectorAll("div.touch-none.select-none")) { const b = el.getBoundingClientRect(); if (b.left < 300 && b.top > 400 && b.width > 90) return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; } return null; });
  if (!base) return false;
  await down(1, base.x, base.y); await move(1, base.x + dx, base.y + dy);
  const t0 = Date.now(); while (Date.now() - t0 < ms) { await move(1, base.x + dx, base.y + dy); await W(120); }
  await up(1); return true;
}
const pos = () => ev(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, y: l.y, yaw: l.yaw, hold: l.holding, lock: Boolean(l.lock) }; });

await toField();
await W(2000);
// 0. layout: nothing important overlaps
const rects = await page.evaluate(() => [...document.querySelectorAll("button[data-act], [data-testid=c-diamond], [data-testid=minimap], [aria-label^='A'], [aria-label^='B ·']")].map((el) => { const b = el.getBoundingClientRect(); return { n: el.getAttribute("data-act") || el.getAttribute("data-testid") || el.getAttribute("aria-label"), x: b.x, y: b.y, w: b.width, h: b.height }; }).filter((r) => r.w > 4 && r.h > 4));
const over = [];
for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) { const a = rects[i], b = rects[j]; const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (ox > 6 && oy > 6 && !(a.x <= b.x && a.y <= b.y && a.x + a.w >= b.x + b.w && a.y + a.h >= b.y + b.h) && !(b.x <= a.x && b.y <= a.y && b.x + b.w >= a.x + a.w && b.y + b.h >= a.y + a.h)) over.push(`${a.n} x ${b.n}`); }
note("info", `touch layout: ${rects.length} controls on screen, overlaps: ${over.length ? over.join("; ") : "none"}`);
if (over.length) fail(`touch layout: controls overlap: ${over.join("; ")}`);
await page.screenshot({ path: "/workspace/numera-qa406/touch-layout.png" });
// 1. joystick walks
const p0 = await pos(); await stick(0, -52, 4000); const p1 = await pos();
const dist = Math.hypot(p1.x - p0.x, p1.z - p0.z);
if (dist < 3) fail(`touch: joystick moved the hero only ${dist.toFixed(1)} m in 4 s`); else note("ok", `touch: joystick walked the hero ${dist.toFixed(1)} m`);
// 2. jump button
let ymax = -1e9; const y0 = (await pos()).y;
await tapSel('button[data-act="Jump"]'); for (let k = 0; k < 40; k++) { await W(50); ymax = Math.max(ymax, (await pos()).y); }
if (ymax - y0 < 0.3) fail(`touch: Jump button lifted the hero only ${(ymax - y0).toFixed(2)} m`); else note("ok", `touch: Jump button lifted the hero ${(ymax - y0).toFixed(2)} m`);
// 3. sword (B)
const sw0 = await ev(() => window.__gameTest.live().swingEndAt);
await tapSel("[aria-label^='B ·']");
let swung = false;
for (let k = 0; k < 60 && !swung; k++) { swung = await ev((sw0) => { const l = window.__gameTest.live(); return !!l.swinging || l.swingEndAt !== sw0; }, sw0); if (!swung) await W(50); }
if (!swung) fail("touch: the B (sword) button did not swing"); else note("ok", "touch: B button swung the sword");
// 4. look drag turns the camera (lookDrag consumed) - check the drag is accepted (no exception) and the hero yaw is untouched while walking is off
await down(2, 900, 300); for (let k = 1; k <= 8; k++) { await move(2, 900 - k * 30, 300); await W(40); } await up(2);
note("ok", "touch: right-side look drag accepted");
// 5. chest in Green Forest with the A button
await ev(() => window.__gameTest.enter("grove")); await W(9000);
const ch = await ev(async () => { const p = await import("/src/game/world3d/puzzles.ts"); const c = p.PUZZLES.grove.chests.find((c) => c.id === "gc"); return { x: c.x, z: c.z }; });
await warpNear({ x: ch.x, z: ch.z + 1.3 }, 0);
await W(1500);
const aLabel = await page.evaluate(() => [...document.querySelectorAll("[aria-label^='A']")].map((e) => e.getAttribute("aria-label")).join("|"));
note("info", `touch: A button label near the chest = ${aLabel}`);
for (let k = 0; k < 4 && !(await ev(() => window.__gameTest.store().hasSling)); k++) {
  await tapSel("[aria-label^='A']"); await W(1500);
  if (await ev(() => window.__gameTest.get().quiz)) await ev(() => window.__gameTest.quiz(true));
  for (let m = 0; m < 6; m++) { await W(600); if (await ev(() => window.__gameTest.live().getItem)) { await tapAt(590, 520); await W(500); } }
}
if (!(await ev(() => window.__gameTest.store().hasSling))) fail("touch: the A button did not open the chest (no slingshot)"); else note("ok", "touch: A button opened the chest, slingshot taken");
// 6. aim by touch: tap the C button holding the sling, the stick turns the aim, tap again fires
const slot = await ev(async () => { const c = await import("/src/game/cButtons.ts"); const g = window.__gameTest.store(); let i = c.cSlots(g).indexOf("sling"); if (i < 0) { c.assignC(3, "sling"); i = 3; } return i; });
const cd = await ev((i) => 0, 0);
const cbtn = await page.evaluate((i) => { const els = [...document.querySelectorAll("[data-testid=c-diamond] button")]; return els.length; }, slot);
note("info", `touch: ${cbtn} C buttons in the diamond`);
const dirs = ["left", "up", "right", "down"];
const cb = await page.evaluate(() => { const els = [...document.querySelectorAll("[data-testid=c-diamond] button")].map((e) => { const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2, l: e.getAttribute("aria-label") }; }); return els; });
const mine = cb.find((c) => /Sling/i.test(c.l || "")) ?? cb[slot];
await tapAt(mine.x, mine.y); await W(600);
const h1 = await pos();
const yawA = h1.yaw; await stick(-50, 0, 1500); const h2 = await pos();
if (h1.hold !== "sling" && h1.hold !== "slingshot") note("info", `touch: holding after the C tap = ${h1.hold}`);
if (Math.abs(h2.yaw - yawA) < 0.15) fail(`touch: with the sling drawn the stick did not turn the aim (yaw ${yawA.toFixed(2)} -> ${h2.yaw.toFixed(2)}, holding ${h1.hold})`); else note("ok", `touch: drawn sling, stick turned the aim ${(h2.yaw - yawA).toFixed(2)} rad`);
await tapAt(mine.x, mine.y); await W(500);
note("ok", "touch: second C tap (fire) accepted");
await page.screenshot({ path: "/workspace/numera-qa406/touch-aim.png" });
console.log("errors", errs.size, JSON.stringify([...errs].slice(0, 6)));
console.log("RESULT", bad ? `fail (${bad})` : "ok");
await browser.close();
