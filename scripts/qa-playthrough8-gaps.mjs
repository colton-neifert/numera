// Run 407 (blocker 8 gaps): the pieces the full chain skips - Cinder Pit shaft + Garrow, Far Tower hook climb, puzzle rooms, touch input.
// Built from qa-playthrough8.mjs (same helpers, same shortcuts list). Usage: node scripts/qa-playthrough8-gaps.mjs --seg=shaft|tower|probe|puzzle|touch
// (copied header follows) Run 260 (blocker 8): end-to-end REAL-INPUT playthrough of the 8-temple story, fresh save -> Far Tower -> Onyx -> ending.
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
const page = await browser.newPage({ viewport: { width: 900, height: 620 } });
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
await ev((SEEN) => { const g = window.__gameTest.store(); for (const k of SEEN) g.setQuest(k, 1); window.__gameTest.set({ hasSword: true, hasShield: true }); }, SEEN);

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

async function wayIn(w) {
  const mouth = await ev(async (w) => { const v = await import("/src/game/world3d/village.tsx"); const m = [...v.ARC_MOUTHS, ...v.SECRET_MOUTHS].find((g) => g.world === w); return m ? { x: m.x, z: m.z } : null; }, w);
  if (!mouth) {
    helped(`${w}: special way in (root arch / pond swirl / shaft): entered with enter()`);
    // Run 322: the shortcut skips Mossy Hollow's one-time roots cutscene, so mark it seen (a player always watches it
    // before Sun Hollow); otherwise it fires when the hero comes back out at the arch and its cine follows him into the next temple.
    if (w === "cavern") await ev(() => window.__gameTest.store().setQuest("rootsOpen", 1));
    await ev((w) => window.__gameTest.enter(w), w); return false;
  }
  const front = await ev(async (w) => { const v = await import("/src/game/world3d/village.tsx"); const m = [...v.ARC_MOUTHS, ...v.SECRET_MOUTHS].find((g) => g.world === w); const p = v.mouthFront(m, 3.2); return { x: p.x, z: p.z, yaw: v.mouthYaw(m) + Math.PI }; }, w);
  await warpNear(front, front.yaw); // Run 406: checked warp (a warp right after a temple exit could be dropped)
  for (let k = 0; k < 40; k++) {
    if ((await S()).world === w) return true;
    // Run 406: real W key into the mouth (it used to slide the hero in by setting x/z)
    if (k === 0) helped(`${w}: warped 3.2 m in front of its door (walk skipped)`);
    await ev(async (w) => { const l = window.__gameTest.live(); const v = await import("/src/game/world3d/village.tsx"); const m = [...v.ARC_MOUTHS, ...v.SECRET_MOUTHS].find((g) => g.world === w); if (!l.cine) l.yaw = Math.atan2(-(m.x - l.x), -(m.z - l.z)); }, w);
    await keys(["KeyW"]);
    await W(250);
  }
  await keys([]);
  fail(`${w}: door did not let me in ${await where()}`);
  await ev((w) => window.__gameTest.enter(w), w);
  return false;
}
async function chest(w, cid, item) {
  const ch = await ev(async ([w, cid]) => { const p = await import("/src/game/world3d/puzzles.ts"); const c = p.PUZZLES[w].chests.find((c) => c.id === cid); return c ? { x: c.x, z: c.z } : null; }, [w, cid]);
  if (!ch) return fail(`${w}: tool chest ${cid} missing`);
  const has = () => ev((item) => { const g = window.__gameTest.store(); const q = g.quests || {}; return ({ sling: g.hasSling, bow: g.hasBow, flippers: q.flippers >= 1, hook: q.hook >= 1, bombs: g.hasBombs, goggles: q.goggles >= 1, freeze: q.timeFreezer >= 1 })[item]; }, item);
  for (let attempt = 0; attempt < 3 && !(await has()); attempt++) {
    await ev((ch) => { const l = window.__gameTest.live(); l.warpTo = { x: ch.x, z: ch.z + 1.3 }; l.yaw = 0; }, ch);
    await W(2500 + attempt * 2000);
    await keys(["KeyF"]); await W(400); await keys([]); await W(1500);
    if (await ev(() => window.__gameTest.get().quiz)) await ev(() => window.__gameTest.quiz(true));
    for (let k = 0; k < 12; k++) { await W(700); if (await ev(() => window.__gameTest.live().getItem)) break; }
    for (let k = 0; k < 6; k++) { await page.mouse.click(450, 520); await W(500); if (!(await ev(() => window.__gameTest.live().getItem))) break; }
    if (process.env.PT_VERBOSE) console.log("chest", w, cid, "attempt", attempt, "owned", await has(), JSON.stringify(await S()));
    if (process.env.PT_VERBOSE && !(await has())) console.log("  live", await ev(() => { const L = window.__gameTest.live(); const g = window.__gameTest.store(); const o = {}; for (const k in L) { const v = L[k]; if (v && typeof v !== "function" && typeof v !== "object") o[k] = v; else if (v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length < 6) o[k] = v; } return JSON.stringify({ dq: g.doorQuiz, combat: g.combat, screen: g.screen, live: o }).slice(0, 3000); }));
  }
  if (!(await has())) await page.screenshot({ path: `/tmp/pt/chestfail-${w}.jpg` }).catch(() => {});
  if (!(await has())) fail(`${w}: chest ${cid} did not give ${item}`); else note("ok", `${w}: chest ${cid} -> ${item}`);
}
/** Fight a warden with real Z (lock) + V (sword). Returns seconds, or -1 on timeout. */
async function fight(w, id, maxS = 240, opt = {}) {
  const n = await ev(async (w) => (await import("/src/game/world3d/dungeonLayout.ts")).dungeonRoomCount(w), w);
  const bz = opt.bz ?? await ev(async ([w, all]) => { const f = await import("/src/game/world3d/field.ts"); const a = (all ? f.fieldActorsAll(w) : f.fieldActors(w)).enemies.find((e) => e.id === `${w}-warden`); return a ? a.z : null; }, [w, !ENEMIES]);
  if (bz == null) return -2;
  if (!ENEMIES) {
    // peaceful: walk (real W key) from the hall's doorway towards where the guardian would stand
    await ev(([z, off]) => { const l = window.__gameTest.live(); l.warpTo = { x: 0, z: z + off }; l.yaw = 0; }, [bz, (opt.off ?? 16) + 6]);
    await W(3500);
    const t0 = Date.now();
    for (let k = 0; k < 40; k++) {
      const def = await ev(([id]) => { const g = window.__gameTest.store(); return (g.defeated?.[g.currentWorld] ?? []).includes(id); }, [id]);
      if (def) { await keys([]); return (Date.now() - t0) / 1000; }
      await keys(["KeyW"]); await W(500);
      if (process.env.PT_VERBOSE) { const q = await S(); console.log("peace walk", k, q.x.toFixed(1), q.z.toFixed(1), "guardian z", bz.toFixed(1)); }
    }
    await keys([]);
    return -1;
  }
  await ev(([z, off]) => { const l = window.__gameTest.live(); l.warpTo = { x: 0, z: z + off }; l.yaw = Math.PI; }, [bz, opt.off ?? 16]);
  await W(3500);
  await page.mouse.click(450, 320);
  if (process.env.PT_VERBOSE) console.log("  fight-start live", await ev(() => { const L = window.__gameTest.live(); const o = {}; for (const k in L) { const v = L[k]; if (v && typeof v !== "function" && (typeof v !== "object" || (!Array.isArray(v) && Object.keys(v).length < 6))) o[k] = v; } return JSON.stringify(o).slice(0, 4000); }));
  await page.keyboard.press("Digit1"); // a tool chest equips the new tool; Digit1 = sword (as a player would)
  const t0 = Date.now(); let last = "", hits = 0, prev = null, spinAt = 0, lastChange = Date.now();
  while ((Date.now() - t0) / 1000 < maxS) {
    const s = await ev((id) => { const T = window.__gameTest; const l = T.live(); const g = T.store(); const p = l.foeTrack?.[id]; const w = g.currentWorld; if (g.hp < 20) T.set({ hp: Math.min(g.hp + 24, 44) });
      return { x: l.x, z: l.z, p, lock: Boolean(l.lock), lockId: l.lock?.id ?? null, bhp: l.bossHp, def: (g.defeated?.[w] ?? []).includes(id), hp: g.hp, scr: g.screen, w, q: Boolean(g.doorQuiz || g.combat) }; }, id);
    if (s.def) return (Date.now() - t0) / 1000;
    if (s.q) { await ev(() => window.__gameTest.quiz(true)); }
    if (prev !== null && s.hp < prev) hits++;
    prev = s.hp;
    const line = `bhp=${s.bhp} lock=${s.lock} hp=${s.hp} scr=${s.scr} q=${s.q} pose=${await ev((id) => window.__gameTest.live().foePose?.[id], id)}`; if (line !== last && process.env.PT_VERBOSE) console.log(((Date.now() - t0) / 1000).toFixed(0), line, s.p ? `d=${Math.hypot(s.p.x - s.x, s.p.z - s.z).toFixed(1)}` : "nofoe"); if (line !== last) lastChange = Date.now();
    else if (Date.now() - lastChange > 15000) {
      lastChange = Date.now();
      const st = await ev(() => { const L = window.__gameTest.live(); const g = window.__gameTest.store(); return { paused: L.paused, story: Boolean(L.story), talking: Boolean(L.talking), roomWarp: Boolean(L.roomWarp), chest: Boolean(L.chestOpen), getItem: Boolean(L.getItem), playT: L.playT, hint: L.hint, x: L.x, z: L.z, screen: g.screen, overlays: Object.keys(g).filter((k) => /cut|story|overlay|modal|dialog|pause|menu|quiz|combat/i.test(k) && g[k] && typeof g[k] !== "function") }; });
      note("stall", `${w}: fight state unchanged 15 s ${JSON.stringify(st).slice(0, 400)}`);
      await page.screenshot({ path: `/tmp/pt/stall-${w}-${Date.now()}.jpg` }).catch(() => {});
    }
    last = line;
    const d = s.p ? Math.hypot(s.p.x - s.x, s.p.z - s.z) : 99;
    const pose = await ev((id) => window.__gameTest.live().foePose?.[id], id);
    // stay close (2.4 m) and face it. Before Run 263 the Z press at the start often caught a "focus" lock (nothing in
    // view yet), which never turns the hero to the boss: every cut went the wrong way and only the spins landed.
    if (s.p && (d > 3.4 || d < 1.2) && pose !== "hiss") await ev((p) => { const l = window.__gameTest.live(); const dx = l.x - p.x, dz = l.z - p.z, m = Math.hypot(dx, dz) || 1; l.warpTo = { x: p.x + (dx / m) * 2.4, z: p.z + (dz / m) * 2.4 }; l.yaw = Math.atan2(dx, dz); }, s.p);
    else if (s.p) await ev((p) => { const l = window.__gameTest.live(); l.yaw = Math.atan2(l.x - p.x, l.z - p.z); }, s.p);
    if (!s.lock) await page.keyboard.press("KeyZ");
    else if (s.lockId !== id) { await page.keyboard.press("KeyZ"); await W(120); await page.keyboard.press("KeyZ"); } // re-target the boss, as a player would
    // Boss guard glances frontal cuts off unless it is winded (pose "sit" after its lunge): strike then, like a player would.
    // Otherwise hold V for the charged spin (always lands) every so often.
    if (pose === "sit" && s.p) {
      // winded: step in to sword range (walking help only) and cut 2-3 times while the window is open
      await ev((p) => { const l = window.__gameTest.live(); const dx = l.x - p.x, dz = l.z - p.z, m = Math.hypot(dx, dz) || 1; if (m > 2) l.warpTo = { x: p.x + (dx / m) * 1.7, z: p.z + (dz / m) * 1.7 }; l.yaw = Math.atan2(dx, dz); /* face it, as a player turns to it */ }, s.p);
      for (let c = 0; c < 3; c++) {
        await page.keyboard.down("KeyV"); await W(90); await page.keyboard.up("KeyV"); await W(200);
        if (process.env.PT_VERBOSE) console.log("  cut", await ev(([id, p]) => { const l = window.__gameTest.live(); const want = Math.atan2(-(p.x - l.x), -(p.z - l.z)); return JSON.stringify({ d: +Math.hypot(p.x - l.x, p.z - l.z).toFixed(2), yaw: +l.yaw.toFixed(2), want: +want.toFixed(2), hold: l.holding, sw: l.swinging, hitAgo: +(l.playT - (l.foeHitT[id] ?? -9)).toFixed(2), glanceAgo: +(l.playT - (l.foeHitT["g-" + id] ?? -9)).toFixed(2), flash: l.heroFlash, knock: Boolean(l.knock) }); }, [id, s.p]));
        if ((await ev((id) => window.__gameTest.live().foePose?.[id], id)) !== "sit") break;
      }
    } else if (pose === "hiss" && s.p && d < 5) {
      // the lunge tell: step back out of reach (a player would roll or back off)
      await ev((p) => { const l = window.__gameTest.live(); const dx = l.x - p.x, dz = l.z - p.z, m = Math.hypot(dx, dz) || 1; l.warpTo = { x: p.x + (dx / m) * 6.5, z: p.z + (dz / m) * 6.5 }; }, s.p);
      await W(150);
    }
    else if (Date.now() - spinAt > 6000) { spinAt = Date.now(); await page.keyboard.down("KeyV"); await W(480); await page.keyboard.up("KeyV"); await W(500); }
    else await W(60);
    if (!(await ev(() => window.__gameTest.live().holding === "sword"))) await page.keyboard.press("Digit1");
  }
  return -1;
}

/** Thornmantis fight: real sword/spin and quiz; eye seed placed by the harness. Returns seconds or -1. */
/** Run 322 peaceful mode: walk (real W key, turned to face the centre) into a temple beast's arena until the game counts it. */
async function peaceArena(quest, c, start) {
  await ev((p) => { const l = window.__gameTest.live(); l.warpTo = { x: p.x, z: p.z }; }, start);
  await W(3500);
  const t0 = Date.now();
  for (let k = 0; k < 40; k++) {
    if (await ev((q) => (window.__gameTest.store().quests?.[q] ?? 0) >= 1, quest)) { await keys([]); return (Date.now() - t0) / 1000; }
    await ev((c) => { const l = window.__gameTest.live(); l.yaw = Math.atan2(l.x - c.x, l.z - c.z); }, c);
    await keys(["KeyW"]); await W(400);
  }
  await keys([]);
  return -1;
}
async function mantis(maxS = 600) {
  if (!ENEMIES) { const m = await ev(async () => { const m = await import("/src/game/world3d/thornmantisRules.ts"); return { x: m.ARENA.x, z: m.ARENA.z }; }); return peaceArena("thornmantis", m, { x: m.x, z: m.z + 16 }); }
  await ev(async () => { const m = await import("/src/game/world3d/thornmantisRules.ts"); const l = window.__gameTest.live(); l.warpTo = { x: m.ARENA.x, z: m.ARENA.z + 8 }; l.yaw = Math.PI; });
  await W(3500);
  await page.keyboard.press("Digit1");
  const t0 = Date.now(); let last = "";
  while ((Date.now() - t0) / 1000 < maxS) {
    const s = await ev(() => { const T = window.__gameTest; const g = T.store(); const b = window.__thornmantis?.brain; if (g.hp < 8) T.set({ hp: g.hp + 20 });
      const L = T.live(); return { hx: +L.x.toFixed(1), hz: +L.z.toFixed(1), fz: [L.paused, Boolean(L.story), Boolean(L.talking), Boolean(L.roomWarp), Boolean(L.chestOpen)].map(Number).join(""), st: b?.st, hp: b?.hp, x: b?.x, z: b?.z, yaw: b?.yaw, q: Boolean(g.doorQuiz || g.combat), scr: g.screen, php: g.hp, dq: JSON.stringify(g.doorQuiz ?? null).slice(0, 80), done: g.quests?.thornmantis >= 1 }; });
    if (process.env.PT_VERBOSE && Math.floor((Date.now() - t0) / 10000) !== (globalThis.__mt ?? -1)) { globalThis.__mt = Math.floor((Date.now() - t0) / 10000); console.log("  diag", JSON.stringify(s)); }
    if (s.done) return (Date.now() - t0) / 1000;
    // the hero was knocked out and respawned in the Field: go back in and face it again (a real player would too)
    if (Math.hypot(s.hx, s.hz + 666) > 40) {
      note("note", `mantis: hero left the arena (${s.hx},${s.hz}) hp ${s.php}; re-entering cavern`);
      await ev(() => { window.__gameTest.set({ hp: 44 }); window.__gameTest.enter("cavern"); }); await W(9000);
      await ev(async () => { const m = await import("/src/game/world3d/thornmantisRules.ts"); const l = window.__gameTest.live(); l.warpTo = { x: m.ARENA.x, z: m.ARENA.z + 8 }; l.yaw = Math.PI; }); await W(3500);
      await page.keyboard.press("Digit1");
      continue;
    }
    if (process.env.PT_VERBOSE && Math.floor((Date.now() - t0) / 1000) % 20 === 0) console.log("  mantis state", JSON.stringify(s).slice(0, 300));
    if (process.env.PT_VERBOSE && s.st !== last) console.log(((Date.now() - t0) / 1000).toFixed(0), "mantis", s.st, "hp", s.hp); last = s.st;
    if (s.q) { await ev(() => window.__gameTest.quiz(true)); await W(500); continue; }
    if (s.st === "stuck") {
      await ev((s) => { const l = window.__gameTest.live(); l.arrows.push({ x: s.x + Math.sin(s.yaw) * 1.1, y: 4.75, z: s.z + Math.cos(s.yaw) * 1.1, vx: 0, vy: 0, vz: 0, age: 0, kind: "seed" }); }, s);
    } else if (s.st === "reel") {
      await ev((s) => { const l = window.__gameTest.live(); l.x = s.x - Math.sin(s.yaw) * 2.3; l.z = s.z - Math.cos(s.yaw) * 2.3; l.y = Math.max(l.y, 0); }, s);
      if (process.env.PT_VERBOSE) console.log("  reel cut", await ev(() => { const l = window.__gameTest.live(); const b = window.__thornmantis.brain; return JSON.stringify({ hold: l.holding, away: l.itemsAway, drawn: l.swordDrawn, sw: l.swinging, sp: l.spinning, ch: l.charging, d: +Math.hypot(l.x - (b.x - Math.sin(b.yaw) * 0.7), l.z - (b.z - Math.cos(b.yaw) * 0.7)).toFixed(2), y: +l.y.toFixed(2) }); }));
      await page.keyboard.down("KeyV"); await W(600); await page.keyboard.up("KeyV"); await W(100);
      continue;
    } else if (s.st === "swipeTell" || s.st === "chopTell" || s.st === "shadow") {
      // stay out of reach: back away to the glade rim
      await ev((s) => { const l = window.__gameTest.live(); const dx = l.x - s.x, dz = l.z - s.z, m = Math.hypot(dx, dz) || 1; if (m < 9) l.warpTo = { x: s.x + (dx / m) * 9.5, z: s.z + (dz / m) * 9.5 }; }, s);
    }
    await W(80);
  }
  return -1;
}

/** The jewel temples' hand-built bosses (Reed Crypt Brinecoil, Cinder Pit Ashmaw). Real sword (V), real hook shots (V while
 *  holding the hook, C key to draw it), core/gill quiz answered. Shortcuts: walking (warps), the hook is aimed at the ring
 *  (yaw set; the game's own ring assist does the rest), and Ashmaw's mouth shot is a placed seed (like the mantis eye seed:
 *  aiming a throw through swiftshader is flaky). Returns seconds or -1. */
async function jewelBoss(w, maxS = 600) {
  const isBrine = w === "marsh";
  const glob = isBrine ? "__brinecoil" : "__ashmaw";
  const arena = await ev(async (isBrine) => isBrine ? (await import("/src/game/world3d/brinecoilRules.ts")).PLATFORMS : [(await import("/src/game/world3d/ashmawRules.ts")).ARENA], isBrine);
  // stand where a player would: the north platform of the lake / the island in front of the bridge
  const home = isBrine ? arena[0] : { x: arena[0].x, z: arena[0].z + 7 };
  if (!ENEMIES) {
    const c = await ev(async (isBrine) => { if (isBrine) { const r = await import("/src/game/world3d/brinecoilRules.ts"); return r.LAKE ? { x: r.LAKE.x, z: r.LAKE.z } : null; } const a = (await import("/src/game/world3d/ashmawRules.ts")).ARENA; return { x: a.x, z: a.z }; }, isBrine) ?? home;
    return peaceArena(isBrine ? "brinecoil" : "ashmaw", c, home);
  }
  await ev((p) => { const l = window.__gameTest.live(); l.warpTo = { x: p.x, z: p.z }; l.yaw = 0; }, home);
  await W(3500);
  await page.keyboard.press("Digit1");
  const t0 = Date.now(); let last = "";
  while ((Date.now() - t0) / 1000 < maxS) {
    const s = await ev((glob) => { const T = window.__gameTest; const g = T.store(); if (g.hp < 20) T.set({ hp: Math.min(g.hp + 24, 44) });
      const B = window[glob]; const b = B?.brain; const L = T.live();
      return { st: b?.st, hp: b?.hp, x: b?.x, z: b?.z, slump: b?.slumpAt, dbg: b?.dbg, rings: B?.rings ? B.rings().map((r) => ({ x: r.x, y: r.y, z: r.z })) : [], hx: L.x, hz: L.z, hold: L.holding, hook: Boolean(L.hook),
        q: Boolean(g.doorQuiz || g.combat), done: (g.quests?.[glob === "__brinecoil" ? "brinecoil" : "ashmaw"] ?? 0) >= 1, php: g.hp, w: g.currentWorld }; }, glob);
    if (s.done) return (Date.now() - t0) / 1000;
    if (s.w !== w) { note("note", `${w}: hero left the temple (${s.w}) hp ${s.php}; re-entering`); await ev((w) => { window.__gameTest.set({ hp: 44 }); window.__gameTest.enter(w); }, w); await W(9000); await ev((p) => { const l = window.__gameTest.live(); l.warpTo = { x: p.x, z: p.z }; }, home); await W(3500); continue; }
    if (s.st !== last) { if (process.env.PT_VERBOSE) console.log(((Date.now() - t0) / 1000).toFixed(0), w, s.st, "hp", s.hp, "player", s.php); last = s.st; }
    if (s.q) { await ev(() => window.__gameTest.quiz(true)); await W(500); continue; }
    if (isBrine && s.st === "roar" && s.rings.length && !s.hook) {
      // draw the hook with its C key (assign it to C-left first if no slot has it, as a player would from the picker)
      if (s.hold !== "hook") {
        const slot = await ev(async () => { const c = await import("/src/game/cButtons.ts"); const g = window.__gameTest.store(); let i = c.cSlots(g).indexOf("hook"); if (i < 0) { c.assignC(3, "hook"); i = 3; } return i; });
        await page.keyboard.press(`Digit${slot + 3}`); await W(350);
      }
      const r = s.rings[0];
      await ev((r) => { const l = window.__gameTest.live(); l.lock = null; l.yaw = Math.atan2(-(r.x - l.x), -(r.z - l.z)); }, r);
      await tap("KeyV", 90); await W(700);
      continue;
    }
    const down = isBrine ? s.st === "slump" : s.st === "stun";
    if (down) {
      if (s.hold !== "sword") { await page.keyboard.press("Digit1"); await W(150); }
      const c = isBrine ? s.slump : { x: s.x, z: s.z };
      await ev(([c, a, isBrine]) => { const l = window.__gameTest.live(); let dx = l.x - c.x, dz = l.z - c.z; const m = Math.hypot(dx, dz) || 1; let p = { x: c.x + (dx / m) * (isBrine ? 1.6 : 3.2), z: c.z + (dz / m) * (isBrine ? 1.6 : 3.2) };
        if (!isBrine) { const ox = p.x - a.x, oz = p.z - a.z, d = Math.hypot(ox, oz); if (d > 11.5) p = { x: a.x + (ox / d) * 11.5, z: a.z + (oz / d) * 11.5 }; }
        l.warpTo = p; l.yaw = Math.atan2(-(c.x - p.x), -(c.z - p.z)); }, [c, arena[0], isBrine]);
      await W(250);
      await tap("KeyV", 90); await W(260);
      continue;
    }
    if (!isBrine && s.st === "breath" && s.dbg) {
      // the open mouth: a seed placed in it (shortcut for the aimed throw)
      await ev((d) => { const l = window.__gameTest.live(); for (const y of [2, 3.4, 4.8]) l.arrows.push({ x: d.mx, y, z: d.mz, vx: 0, vy: 0, vz: 0, age: 0, kind: "seed" }); }, s.dbg);
      await W(200);
      continue;
    }
    // otherwise keep to the safe spot (back on the platform / island if knocked off)
    if (Math.hypot(s.hx - home.x, s.hz - home.z) > (isBrine ? 2.2 : 6)) await ev((p) => { const l = window.__gameTest.live(); l.warpTo = { x: p.x, z: p.z }; }, home);
    if (s.hold !== "sword" && !isBrine) await page.keyboard.press("Digit1");
    await W(120);
  }
  return -1;
}
/** Walk onto the jewel's pedestal (dungeonGemSpot) and wait for the game to clear the temple. */
async function takeJewel(w) {
  for (let k = 0; k < 40; k++) {
    const sp = await ev(async (w) => { const d = await import("/src/game/world3d/dungeon.tsx"); const g = window.__gameTest.store(); return d.dungeonGemSpot(w, g.gems, g.quests, g.worldsCleared.includes(w), g.defeated[w]); }, w);
    if (sp) await ev((p) => { const l = window.__gameTest.live(); if (Math.hypot(l.x - p.x, l.z - p.z) > 0.6) { l.warpTo = { x: p.x, z: p.z + 0.2 }; } }, sp);
    await W(1000); await page.mouse.click(450, 560).catch(() => {});
    if ((await S()).cleared.includes(w)) return true;
  }
  return false;
}


const SEG = arg("seg", "probe");
const t00 = Date.now();
globalThis.__SEG_DONE = false;
const L = (what) => console.log(`[${((Date.now() - t00) / 1000).toFixed(0)}s] ${what}`);
const world = () => ev(() => { const l = window.__gameTest.live(); const g = window.__gameTest.store(); return { w: g.currentWorld, realm: l.realm, cine: l.cine ? `${l.cine.kind}/${l.cine.phase}` : "", talking: Boolean(l.talking), pending: l.pendingTalk, y: l.y }; });

/** Cinder Pit shaft: walk into the Waystone Hollow gap, Garrow's talk (Space), the rumble and the fall into the pit. Nothing preset (no wayMet). */
async function segShaft() {
  if (!(await toField())) return fail("shaft: never got to the Field");
  const G = await ev(async () => { const w = await import("/src/game/world3d/waystone.tsx"); return { x: w.GAP.x, z: w.GAP.z, nx: w.GAP.nx, nz: w.GAP.nz }; });
  const q0 = await ev(() => { const q = window.__gameTest.store().quests; return { wayMet: q.wayMet ?? 0, heard: q.heard_crater ?? 0 }; });
  note("info", `shaft: quests at start ${JSON.stringify(q0)} (must be untouched)`);
  helped("shaft: warped 5 m in front of the Waystone Hollow gap (walk across the Field skipped)");
  await warpNear({ x: G.x + G.nx * 5, z: G.z + G.nz * 5 });
  let seen = new Set(), t0 = Date.now(), inCrater = false, spaces = 0;
  while (Date.now() - t0 < 240000) {
    const w = await world();
    const tag = `${w.realm}|${w.cine}|talk:${w.talking}|pend:${w.pending}`;
    if (!seen.has(tag)) { seen.add(tag); L(`shaft state ${tag} world=${w.w} y=${w.y.toFixed(1)}`); }
    if (w.w === "crater" && w.realm !== "waystone") { inCrater = true; break; }
    if (w.talking) { spaces++; await tap("Space"); await W(400); continue; }
    if (!w.cine && w.realm !== "waystone") {
      // on the Field, walk into the gap (real W, facing the cliff)
      await ev((G) => { const l = window.__gameTest.live(); const tx = G.x - G.nx * 1.5, tz = G.z - G.nz * 1.5; l.yaw = Math.atan2(-(tx - l.x), -(tz - l.z)); }, G);
      await keys(["KeyW"]); await W(250); continue;
    }
    await keys([]); await W(400);
  }
  await keys([]);
  if (!inCrater) return fail(`shaft: never reached the Cinder Pit (${JSON.stringify(await world())}) states ${[...seen].join(" ; ")}`);
  const q = await ev(() => { const g = window.__gameTest.store(); return { wayMet: g.quests.wayMet, heard: g.quests.heard_crater, garrow: g.metNpcs.includes("garrow") }; });
  if (!spaces) fail("shaft: Garrow never talked (no Space presses)"); else note("ok", `shaft: Garrow's talk read with ${spaces} Space presses`);
  if (q.wayMet !== 2 || !q.garrow) fail(`shaft: after the fall wayMet=${q.wayMet} garrow=${q.garrow}`); else note("ok", "shaft: rumble, fall, landed in the Cinder Pit (wayMet 2, Garrow met)");
  // on with the Cinder Pit as the main script does, then back out and read Garrow's next talk
  await ev(() => { const h = window.__gameTest.store(); h.setHeroOutfit?.(""); });
  await chest("crater", "fc", "bombs");
  const sec = await jewelBoss("crater");
  if (sec < 0) return fail("shaft: Ashmaw not beaten");
  if (!(await takeJewel("crater"))) return fail("shaft: jewel not taken / not cleared");
  note("ok", "shaft: Ashmaw down, Fire Jewel taken, Cinder Pit cleared");
  if (!(await toField())) return fail("shaft: never back on the Field after the jewel");
  const fq = await ev(() => { const g = window.__gameTest.store(); return { wayMet: g.quests.wayMet, heard_cavern: g.quests.heard_cavern, cleared: g.worldsCleared }; });
  note("info", `shaft: back on the Field ${JSON.stringify(fq)}`);
  return true;
}

/** Far Tower: earn the hook from the Reed Crypt chest (no hook flag set by hand), aim it at the gold ring with real keys, ride up, door opens. */
async function segTower() {
  if (!(await toField())) return fail("tower: never got to the Field");
  const hq = await ev(() => window.__gameTest.store().quests.hook ?? 0);
  note("info", `tower: hook quest at start = ${hq} (must be 0)`);
  helped("tower: entered the Reed Crypt with enter() to open its hook chest with F (the crypt itself was run in the chain)");
  await ev(() => window.__gameTest.enter("marsh")); await W(9000);
  await ev(async () => { const h = await import("/src/game/heroOutfits.ts"); window.__gameTest.store().setHeroOutfit(h.PLACE_OUTFIT.marsh ?? ""); });
  await topUp(); await chest("marsh", "whook", "hook");
  if (!(await q("hook"))) return fail("tower: hook chest did not give the hook");
  // back to the Field (the temple is already cleared by --pre; leaving by enter())
  await ev(() => window.__gameTest.enter("meadow")); await W(6000);
  if (!(await toField())) return fail("tower: never back on the Field");
  const R = await ev(async () => { const fd = await import("/src/game/world3d/farDoor.ts"); const t = fd.doorWorld(fd.FD_RING_TARGET_R); const a = fd.FD_BALCONY.a; return { ring: t, stand: { x: t.x + Math.cos(a) * 6, z: t.z + Math.sin(a) * 6 } }; });
  helped("tower: warped to 6 m from the ring on the door side (walk skipped)");
  await warpNear(R.stand, undefined);
  await waitFree(20);
  // draw the hook with its C key
  const slot = await ev(async () => { const c = await import("/src/game/cButtons.ts"); const g = window.__gameTest.store(); let i = c.cSlots(g).indexOf("hook"); if (i < 0) { c.assignC(3, "hook"); i = 3; } return i; });
  await page.keyboard.press(`Digit${slot + 3}`); await W(500);
  // face roughly at the ring (stick stand-in, 0.12 rad off on purpose), then tilt the aim up with real W until it stops
  await ev((r) => { const l = window.__gameTest.live(); l.lock = null; l.yaw = Math.atan2(-(r.x - l.x), -(r.z - l.z)) + 0.12; }, R.ring);
  await keys(["KeyW"]);
  // a real player holds W (aim up) until the reticle line turns green on the ring; give it up to ~40 s of wall time
  for (let k = 0; k < 90; k++) {
    await W(450);
    const t = await ev(() => { const l = window.__gameTest.live(); const h = window.__hookshot.hookAim(); return { pitch: +l.aimPitch.toFixed(2), kind: h.kind, mover: h.mover, hold: l.holding, itemsAway: l.itemsAway, hero: [+l.x.toFixed(1), +l.y.toFixed(1), +l.z.toFixed(1)], yaw: +l.yaw.toFixed(2), tg: window.__hookshot.hookTargets(l.x, l.z).filter((t) => t.mover).map((t) => [t.mover, +t.x.toFixed(1), +t.y.toFixed(1), +t.z.toFixed(1), t.r]) }; });
    if (k % 4 === 0) console.log("  aim tick", JSON.stringify(t));
    if (String(t.mover || "").startsWith("ring:") || t.kind === "ring") break;
  }
  await keys([]);
  const aim = await ev(() => { const l = window.__gameTest.live(); const h = window.__hookshot.hookAim(); return { pitch: +l.aimPitch.toFixed(2), kind: h.kind, mover: h.mover, d: +h.d.toFixed(1), hold: l.holding }; });
  note("info", `tower: aim before firing ${JSON.stringify(aim)}`);
  await tap("KeyV", 90);
  let up = false;
  for (let k = 0; k < 60 && !up; k++) { await W(500); const w = await world(); if (w.cine.startsWith("fardoor") || w.w === "tower") up = true; }
  if (!up) return fail(`tower: the ring was not hooked (aim ${JSON.stringify(aim)})`);
  note("ok", "tower: hook hit the gold ring from the ground, door cutscene started");
  for (let k = 0; k < 90; k++) { const w = await world(); if (w.w === "tower") break; if (w.cine.startsWith("fardoor") && k > 6) await page.mouse.click(450, 300).catch(() => {}); await W(700); }
  const w = await world();
  if (w.w !== "tower") return fail(`tower: door did not take the hero inside ${JSON.stringify(w)}`);
  note("ok", "tower: pulled up, 8 marks lit, door opened, inside the Far Tower");
  return true;
}


/** Push a stone with the real keys (hold F to brace on it + W to walk, as the game's hint says): stand behind it (north side, facing -z) and walk until the hero reaches `endZ`. */
const DIAG = process.argv.includes("--diag");
async function pushStone(x, startZ, endZ, label) {
  await warpNear({ x, z: startZ + 2.2 }, 0);
  const t0 = Date.now(); let last = null, stuck = 0, held = false;
  while (Date.now() - t0 < 120000) {
    const p = await ev(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, hp: window.__gameTest.store().hp }; });
    if (DIAG) console.log('  push tick', JSON.stringify(await ev(() => { const l = window.__gameTest.live(); return { x: +l.x.toFixed(2), z: +l.z.toFixed(2), brace: l.pushBrace, steps: l.pushSteps, pushing: l.pushing, hint: l.hint, hp: window.__gameTest.store().hp, yaw: +l.yaw.toFixed(2), blocks: (window.__puzzleRt?.blocks || []).map((b) => [b.id, +b.x.toFixed(2), +b.z.toFixed(2)]), pulling: l.pulling, speed: +(l.speed || 0).toFixed(2), grip: l.gripStow }; })));
    if (p.z <= endZ) { await keys([]); L(`${label}: hero at z ${p.z.toFixed(1)} x ${p.x.toFixed(1)} after ${((Date.now() - t0) / 1000).toFixed(0)} s`); return p; }
    if (Math.abs(p.x - x) > 0.45) await ev((x) => { const l = window.__gameTest.live(); l.yaw = Math.atan2(-(x - l.x), 6); }, x); else await ev(() => { window.__gameTest.live().yaw = 0; });
    if (last !== null && Math.abs(p.z - last) < 0.02) stuck++; else stuck = 0;
    if (stuck > 80) { await keys([]); L(`${label}: stuck at ${p.x.toFixed(1)},${p.z.toFixed(1)}`); return null; }
    last = p.z;
    if (!held) { await keys(["KeyF", "KeyW"]); held = true; } await W(250);
  }
  await keys([]); return null;
}
async function walkZ(x, fromZ, toZ, maxS = 60) {
  await warpNear({ x, z: fromZ }, 0);
  const t0 = Date.now(); let p;
  while (Date.now() - t0 < maxS * 1000) {
    p = await ev(() => { const l = window.__gameTest.live(); return { x: l.x, z: l.z, hp: window.__gameTest.store().hp }; });
    if (DIAG) console.log("  walkZ", JSON.stringify({ x: +p.x.toFixed(2), z: +p.z.toFixed(2), hp: p.hp, t: Date.now() - t0, rt: await ev(() => { const r = window.__puzzleRt; return r ? { plates: r.platesOn, b: r.blocks.slice(0, 2).map((b) => [b.id, +b.x.toFixed(1), +b.z.toFixed(1)]) } : null; }) }));
    if (p.z <= toZ) break;
    await ev((x) => { const l = window.__gameTest.live(); l.yaw = Math.atan2(-(x - l.x), 6); }, x);
    await keys(["KeyW"]); await W(250);
  }
  await keys([]); return p;
}
/** Temple puzzle rooms most likely to break: Green Forest room 0 (two stones on plates opens the first door), Cinder Pit Stone Crossing (stones fill two lava gaps). */
async function segPuzzle() {
  if (!(await toField())) return fail("puzzle: never got to the Field");
  const CROSS_ONLY = process.argv.includes("--cross");
  if (!CROSS_ONLY) {
  // ---- Green Forest room 0
  helped("puzzle: entered Green Forest with enter() (the gate walk-in is covered by the chain)");
  await ev(() => window.__gameTest.enter("grove")); await W(9000);
  await ev(async () => { const h = await import("/src/game/heroOutfits.ts"); window.__gameTest.store().setHeroOutfit(h.PLACE_OUTFIT.grove ?? ""); });
  const GZ = await ev(async () => { const d = await import("/src/game/world3d/dungeonLayout.ts"); return { r0: d.roomZ(0), s0: d.splitZ(0) }; });
  const before = await walkZ(0, GZ.r0 - 1, GZ.s0 - 6, 25);
  if (before.z < GZ.s0 - 1) fail(`puzzle: grove door 1 let the hero through with no stones on the plates (z ${before.z.toFixed(1)}, door at ${GZ.s0.toFixed(1)})`); else note("ok", `puzzle: grove door 1 stays shut with the plates empty (hero held at z ${before.z.toFixed(1)})`);
  helped("puzzle: warped behind each stone (the walk to it skipped); the push itself is the W key");
  const a = await pushStone(10.2, GZ.r0 + 4, GZ.r0 + 4 - 8 + 2.3, "grove stone 1");
  const b = await pushStone(15.4, GZ.r0 + 4, GZ.r0 + 4 - 8 + 2.3, "grove stone 2");
  if (!a || !b) fail(`puzzle: grove stones not pushed onto the plates (${JSON.stringify({ a, b })})`); else note("ok", "puzzle: grove stones pushed onto both plates with W");
  await W(1500);
  const after = await walkZ(0, GZ.r0 - 1, GZ.s0 - 8, 40);
  if (after.z > GZ.s0 - 2) fail(`puzzle: grove door 1 stayed shut with both stones on the plates (hero z ${after.z.toFixed(1)})`); else note("ok", `puzzle: grove door 1 opened, hero walked through to z ${after.z.toFixed(1)}`);
  }
  // ---- Cinder Pit Stone Crossing
  await ev(() => window.__gameTest.enter("crater")); await W(9000);
  await ev(async () => { const h = await import("/src/game/heroOutfits.ts"); window.__gameTest.store().setHeroOutfit(h.PLACE_OUTFIT.crater ?? ""); });
  await topUp();
  const C = await ev(async () => { const j = await import("/src/game/world3d/jewelGraph.ts"); return { z: j.CROSS_Z, gaps: j.CROSS_GAPS.map((g) => ({ x: g.x, z: g.z })) }; });
  // Run 408: the tutorial lava stream (moved to roomZ(1)+26) is crossed on its bridge from the room's door, unhurt.
  const hpB = await ev(() => window.__gameTest.store().hp);
  const br = await walkZ(0, C.z + 52, C.z + 20, 40);
  const SZ = await ev(() => window.__lavaBridge?.STREAM?.z);
  if (br.z <= C.z + 21 && br.hp >= hpB) note("ok", `puzzle: walked over the lava-stream bridge (stream z ${SZ}) to z ${br.z.toFixed(1)}, hp ${hpB}->${br.hp}`); else fail(`puzzle: lava-stream bridge walk stopped at z ${br.z.toFixed(1)} hp ${hpB}->${br.hp}`);
  await topUp();
  const hp0 = await ev(() => window.__gameTest.store().hp);
  const lava = await walkZ(-5.2, C.z + 12, C.z + 2, 30);
  if (lava.hp < hp0 || lava.z > C.z + 4) note("ok", `puzzle: Stone Crossing south gap is lava before the stone (hero held/hurt at z ${lava.z.toFixed(1)}, hp ${hp0}->${lava.hp})`); else fail(`puzzle: hero crossed the open lava gap unhurt (z ${lava.z.toFixed(1)} hp ${lava.hp})`);
  await ev(() => window.__gameTest.set({ hp: 44 }));
  const s1 = await pushStone(-5.2, C.z + 18, C.z + 6 + 2.3, "crossing orange stone");
  const s2 = await pushStone(5.2, C.z + 18, C.z - 4 + 2.3, "crossing red stone");
  if (!s1 || !s2) fail(`puzzle: Stone Crossing stones not pushed onto their plates ${JSON.stringify({ s1, s2 })}`); else note("ok", "puzzle: both Stone Crossing stones pushed onto their plates with W");
  await W(1500);
  const hp1 = await ev(() => window.__gameTest.store().hp);
  const cross = await walkZ(0, C.z + 12, C.z - 12, 60);
  if (cross.z > C.z - 8) fail(`puzzle: could not walk across the filled Stone Crossing (stuck at ${cross.x.toFixed(1)},${cross.z.toFixed(1)})`); else note("ok", `puzzle: walked across the filled Stone Crossing to z ${cross.z.toFixed(1)}, hp ${hp1}->${cross.hp}`);
  return true;
}
if (SEG === "puzzle") await segPuzzle();

/** Where does the Stone Crossing stone stop? Probe the solids ahead of fb1 with the dev __collide hook. */
async function segCollide() {
  if (!(await toField())) return fail("collide: never got to the Field");
  await ev(() => window.__gameTest.enter("crater")); await W(9000);
  const out = await ev(() => { const r = []; for (let z = -30; z >= -44; z -= 0.5) { const q = window.__collide(-5.2, z, -5.2, z - 1.02); r.push([z, +q.x.toFixed(2), +q.z.toFixed(2), (q.tags || []).join("|")]); } return r; });
  for (const r of out) console.log("  probe", JSON.stringify(r));
  const more = await ev(async () => { const P = await import("/src/game/world3d/puzzles.ts"); const D = await import("/src/game/world3d/dungeon.tsx"); const rt = window.__puzzleRt; const r = []; for (let z = -29.5; z >= -34; z -= 0.25) { const c = D.clampDungeon(-5.2, z, "crater"); r.push([z, P.collideDoors(rt, P.PUZZLES.crater, -5.2, z), +c.x.toFixed(2), +c.z.toFixed(2)]); } return { r, doors: P.PUZZLES.crater.doors.map((d) => [d.id, d.x, d.z, d.w, d.need]) }; });
  console.log("  doors", JSON.stringify(more.doors)); for (const r of more.r) console.log("  stone-probe", JSON.stringify(r));
  return true;
}

/** Run 408: the other temple puzzle rooms with real keys. --room=cavern0,weave,vine,marsh0,reed,spire0,clock (default all). */
const L8 = (m) => console.log(m);
async function enterTemple(w) {
  helped(`rooms: entered ${w} with enter() (walk-in covered by the chain)`);
  await ev((w) => window.__gameTest.enter(w), w); await W(9000);
  await ev(async (w) => { const h = await import("/src/game/heroOutfits.ts"); window.__gameTest.store().setHeroOutfit(h.PLACE_OUTFIT[w] ?? ""); }, w);
  await until(() => ev((w) => window.__gameTest.store().currentWorld === w && !window.__gameTest.live().roomWarp, w), 60);
  await topUp();
}
const rtState = () => ev(() => { const r = window.__puzzleRt; return r ? { platesOn: r.platesOn, switchOn: r.switchOn, switch2On: r.switch2On, padOn: r.padOn, padSeq: r.padSeq, blocks: r.blocks.map((b) => [b.id, +b.x.toFixed(2), +b.z.toFixed(2)]) } : null; });
const DZ = () => ev(async () => { const d = await import("/src/game/world3d/dungeonLayout.ts"); return { r: [0, 1, 2, 3, 4, 5].map(d.roomZ), s: [0, 1, 2, 3, 4, 5].map(d.splitZ) }; });
/** Walk a list of waypoints with W; returns the last position or null where it got stuck. */
async function walkPath(pts, maxS = 60, r = 0.8) {
  let p = null;
  for (const t of pts) { p = await walkTo(t, maxS, r); if (!p) return null; }
  return p;
}
/** Grab-pull: hold F + W walking away from the stone (hero faces away). */
async function pullStone(id, dir, dist, label) {
  const t0 = Date.now(); let held = false; let b0 = null; let tick = 0;
  while (Date.now() - t0 < 540000) { // 25 m at ~3 s a step on the software renderer
    const st = await rtState(); const b = st.blocks.find((q) => q[0] === id);
    if (!b0) b0 = b;
    const moved = dir.x ? (b[1] - b0[1]) * dir.x : (b[2] - b0[2]) * dir.z;
    if (moved >= dist - 0.3) { await keys([]); L8(`${label}: pulled ${moved.toFixed(1)} m`); return b; }
    await ev(([d]) => { const l = window.__gameTest.live(); l.yaw = Math.atan2(-d.x, -d.z); }, [dir]);
    if (!held) { await keys(["KeyF", "KeyW"]); held = true; }
    await W(250);
    if (DIAG && ++tick % 8 === 0) L8(`    pull ${id}: stone ${b[1]},${b[2]} ${await where()} ${JSON.stringify(await ev(() => { const l = window.__gameTest.live(); return { grip: l.grip, brace: l.pushBrace, steps: l.pushSteps, pulling: l.pulling, hint: l.hint }; }))}`);
  }
  await keys([]); return null;
}
async function segRooms() {
  if (!(await toField())) return fail("rooms: never got to the Field");
  const ROOMS = arg("room", "cavern0,weave,vine,marsh0,reed,spire0,clock").split(",");
  const Z = await DZ();
  if (ROOMS.includes("cavern0") || ROOMS.includes("weave") || ROOMS.includes("vine")) {
    await enterTemple("cavern");
    if (ROOMS.includes("cavern0")) {
      const shut = await walkZ(0, Z.r[0] - 1, Z.s[0] - 6, 25);
      if (shut.z < Z.s[0] - 1) fail(`cavern0: door let the hero through with empty plates (z ${shut.z.toFixed(1)})`); else note("ok", `cavern0: door shut with plates empty (z ${shut.z.toFixed(1)})`);
      const a = await pushStone(10.2, 20, 12 + 2.3, "cavern stone 1 (gold)");
      const b = await pushStone(4.8, 20, 12 + 2.3, "cavern stone 2 (orange)");
      L8("  rt " + JSON.stringify(await rtState()));
      if (!a || !b) fail(`cavern0: stones not pushed ${JSON.stringify({ a, b })}`); else note("ok", "cavern0: both stones pushed onto their plates with F+W");
      await W(1500);
      const thru = await walkZ(0, Z.r[0] - 1, Z.s[0] - 8, 40);
      if (thru.z > Z.s[0] - 2) fail(`cavern0: door stayed shut with stones on plates (z ${thru.z.toFixed(1)})`); else note("ok", `cavern0: door opened, walked through to z ${thru.z.toFixed(1)}`);
    }
    const J = await ev(async () => { const j = await import("/src/game/world3d/jewelGraph.ts"); return { wz: j.WEAVE_Z, marks: j.WEAVE_MARKS, lad: j.VINE_LAD, chest: j.VINE_CHEST, hi: j.VINE_HI }; });
    if (ROOMS.includes("weave")) {
      helped("weave: warped to the south end of the Root Weave room");
      await warpNear({ x: 0, z: J.wz + 18 }, 0);
      const hp0 = (await S()).hp;
      const p = await walkPath([{ x: J.marks[0].x, z: J.marks[0].z }, { x: 5.2, z: J.wz + 5.8 }, { x: -5.2, z: J.wz + 5.8 }, { x: J.marks[1].x, z: J.marks[1].z }, { x: -2.4, z: J.wz - 4 }, { x: -2.4, z: J.wz - 10.5 }, { x: J.marks[2].x, z: J.marks[2].z }, { x: 0, z: J.wz - 16 }], 60, 0.9); // run 412: the room-3 split wall (z wz-7.6) is open only |x|<4.4, so go through west of centre
      if (!p) fail(`weave: stuck on the moss zigzag ${await where()}`); else note("ok", `weave: walked the root zigzag to z ${p.z.toFixed(1)} (hp ${hp0}->${(await S()).hp})`);
    }
    if (ROOMS.includes("vine")) {
      helped("vine: warped next to the Vine Climb ledge");
      await warpNear({ x: J.lad.x - 4, z: J.wz + J.lad.zOff }, 0);
      const top = await walkTo({ x: J.chest.x - 1.4, z: J.wz + J.chest.zOff }, 120, 0.8);
      const y = await ev(() => window.__gameTest.live().y);
      if (!top || y < 2.5) fail(`vine: could not climb onto the heart ledge ${await where()}`); else {
        note("ok", `vine: climbed onto the heart ledge with W (y ${y.toFixed(2)})`);
        const has0 = await ev(() => window.__puzzleRt?.opened?.has?.("cheart"));
        await ev(() => { window.__gameTest.live().yaw = -Math.PI / 2; });
        await walkTo({ x: J.chest.x - 0.9, z: J.wz + J.chest.zOff }, 40, 0.25, async () => Boolean(await ev(() => window.__gameTest.live().nearChest))); // run 412: walk until the game offers the chest (1.35 m)
        await ev(() => { window.__gameTest.live().yaw = -Math.PI / 2; });
        // Run 412: F starts the chest's math quiz (as for every chest); answered with the quiz hook like qa-playthrough8 chest()
        L8(`  vine chest: nearChest=${await ev(() => window.__gameTest.live().nearChest)} ${await where()}`);
        for (let k = 0; k < 3 && !(await ev(() => window.__gameTest.get().quiz)); k++) { await keys(["KeyF"]); await W(400); await keys([]); await W(1500); }
        if (await ev(() => window.__gameTest.get().quiz)) { helped("vine: chest quiz answered with the quiz hook"); await ev(() => window.__gameTest.quiz(true)); }
        for (let k = 0; k < 12; k++) { await W(700); if (await ev(() => window.__gameTest.live().getItem)) break; }
        for (let k = 0; k < 6; k++) { await page.mouse.click(450, 520); await W(500); if (!(await ev(() => window.__gameTest.live().getItem))) break; }
        const has1 = await ev(() => window.__puzzleRt?.opened?.has?.("cheart"));
        if (!has0 && has1) note("ok", "vine: heart chest on the ledge opened with F"); else note("note", `vine: ledge chest not confirmed open (before ${has0} after ${has1}) ${await where()}`);
      }
    }
  }
  if (ROOMS.includes("marsh0") || ROOMS.includes("reed")) {
    await ev(() => window.__gameTest.store().setQuest("flippers", 1));
    helped("rooms: Swim Flippers granted (Blue Lake chest is earlier in the chain)");
    await toField(); await enterTemple("marsh");
    if (ROOMS.includes("marsh0")) {
      const shut = await walkZ(0, Z.r[0] - 1, Z.s[0] - 6, 25);
      if (shut.z < Z.s[0] - 1) fail(`marsh0: door let the hero through with empty plates (z ${shut.z.toFixed(1)})`); else note("ok", `marsh0: door shut with plates empty (z ${shut.z.toFixed(1)})`);
      const a = await pushStone(10.2, Z.r[0] + 4, Z.r[0] - 4 + 2.3, "marsh stone 1");
      const b = await pushStone(15.4, Z.r[0] + 4, Z.r[0] - 4 + 2.3, "marsh stone 2");
      L8("  rt " + JSON.stringify(await rtState()));
      if (!a || !b) fail(`marsh0: stones not pushed ${JSON.stringify({ a, b })}`); else note("ok", "marsh0: both stones pushed onto their plates with F+W");
      await W(1500);
      const thru = await walkZ(0, Z.r[0] - 1, Z.s[0] - 8, 40);
      if (thru.z > Z.s[0] - 2) fail(`marsh0: door stayed shut with stones on plates (z ${thru.z.toFixed(1)})`); else note("ok", `marsh0: door opened, walked through to z ${thru.z.toFixed(1)}`);
    }
    if (ROOMS.includes("reed")) {
      const R = await ev(async () => { const j = await import("/src/game/world3d/jewelGraph.ts"); return { z: j.REED_Z, deck: j.REED_DECK, lanes: j.REED_LANES }; });
      helped("reed: warped to the south end of the Reed Channel");
      // Run 412: the lanes have lips across their deck-side ends (x -13.5..-3.5 / 3.5..13.5) and the deck has solid side
      // faces, so the way through is the midline over the deck; the lanes are entered/left from their open outer sides.
      await warpNear({ x: 0, z: R.z + 14 }, 0);
      const hp0 = (await S()).hp;
      const mid = await walkPath([{ x: 0, z: R.z + 4 }, { x: 0, z: R.z - 14 }], 60, 1.0);
      const yDeck = await ev(() => window.__gameTest.live().y);
      if (!mid) fail(`reed: could not walk the midline over the deck ${await where()}`); else note("ok", `reed: walked the midline over the deck to z ${mid.z.toFixed(1)} (deck y ${yDeck.toFixed(2)})`);
      helped("reed: warped west of the west lane");
      await warpNear({ x: -24, z: R.z + 2 }, -Math.PI / 2);
      const inL = await walkTo({ x: -14, z: R.z + 2 }, 60, 0.8, async () => Boolean(await ev(() => window.__gameTest.live().swim)));
      const sw = await ev(() => { const l = window.__gameTest.live(); return { swim: Boolean(l.swim), z: l.z }; });
      if (!inL || !sw.swim) { fail(`reed: did not get into the west lane from its open side ${await where()}`); }
      else {
        await keys([]);
        let z1 = sw.z; const tw = Date.now();
        while (Date.now() - tw < 60000 && z1 > sw.z - 2) { await W(500); z1 = await ev(() => window.__gameTest.live().z); }
        if (z1 <= sw.z - 2) note("ok", `reed: swimming in the west lane, the current carried the hero north ${(sw.z - z1).toFixed(1)} m`); else fail(`reed: no current in the west lane (z ${sw.z.toFixed(1)} -> ${z1.toFixed(1)})`);
        const out = await walkTo({ x: -24, z: z1 }, 90, 1.0);
        const o = await ev(() => { const l = window.__gameTest.live(); return { swim: Boolean(l.swim), y: l.y }; });
        if (!out || o.swim) fail(`reed: could not swim out of the west lane's open side ${await where()}`); else note("ok", `reed: swam out of the west lane onto the floor (y ${o.y.toFixed(2)}), hp ${hp0}->${(await S()).hp}`);
      }
    }
  }
  if (ROOMS.includes("spire0") || ROOMS.includes("clock")) {
    await toField(); await enterTemple("spire");
    if (ROOMS.includes("spire0")) {
      // switch first (east), then the grey stones go 24.8 m east and 10 m south onto the plates
      const sw = await ev(async () => { const p = await import("/src/game/world3d/puzzles.ts"); return p.PUZZLES.spire.switches[0]; });
      helped("spire0: switch hit by warping next to it and swinging V");
      await warpNear({ x: sw.x, z: sw.z + 1.6 }, 0);
      for (let k = 0; k < 6 && !(await rtState()).switchOn; k++) { if ((await ev(() => window.__gameTest.live().holding)) !== "sword") { await page.keyboard.press("Digit1"); await W(300); } await tap("KeyV"); await W(1500); }
      if ((await rtState()).switchOn) note("ok", "spire0: switch hit with the sword"); else note("note", "spire0: switch not on after 6 swings");
      const st0 = await rtState(); L8("  rt " + JSON.stringify(st0));
      for (const [id, px] of [["spb2", 17.6], ["spb1", 12.4]]) {
        const b = st0.blocks.find((q) => q[0] === id);
        // push east: stand west of it, facing +x (yaw -pi/2)
        helped(`spire0: warped west of ${id}`);
        await warpNear({ x: b[1] - 2.2, z: b[2] }, -Math.PI / 2);
        const t0 = Date.now(); let held = false;
        while (Date.now() - t0 < 540000) { // 25 m at ~3 s a step on the software renderer
          const c = (await rtState()).blocks.find((q) => q[0] === id);
          if (c[1] >= px - 0.05) break;
          await ev(([z]) => { const l = window.__gameTest.live(); l.yaw = -Math.PI / 2 + Math.max(-0.3, Math.min(0.3, (l.z - z) * 0.5)); }, [c[2]]);
          if (!held) { await keys(["KeyF", "KeyW"]); held = true; }
          await W(250);
        }
        await keys([]);
        const e = (await rtState()).blocks.find((q) => q[0] === id);
        L8(`  ${id} after east push: ${JSON.stringify(e)}`);
        if (e[1] < px - 0.05) { fail(`spire0: ${id} would not go east to x ${px} (at ${e[1]}) ${await where()}`); continue; }
        // pull south: stand south of it (z+1.7), F + W walking south
        helped(`spire0: warped south of ${id} to pull it`);
        await warpNear({ x: e[1], z: e[2] + 1.65 }, Math.PI); // run 410: 1.9 was outside the 1.85 m grab range
        const pl = await pullStone(id, { x: 0, z: 1 }, 10, `spire ${id}`);
        L8(`  ${id} after pull: ${JSON.stringify(pl)} ${await where()}`);
      }
      const st1 = await rtState(); L8("  rt " + JSON.stringify(st1));
      if (st1.platesOn) note("ok", "spire0: both stones on their plates (pushed east, pulled south with F)"); else fail(`spire0: plates not on ${JSON.stringify(st1.blocks)}`);
    }
    if (ROOMS.includes("clock")) {
      const pads = await ev(async () => (await import("/src/game/world3d/puzzles.ts")).PUZZLES.spire.pads.map((p) => ({ n: p.n, x: p.x, z: p.z })));
      helped("clock: warped to the south end of the clock room");
      const rz = Z.r[3];
      await warpNear({ x: 0, z: rz + 16 }, 0);
      const shut = await walkZ(0, rz + 2, Z.s[3] - 4, 20);
      if (shut.z < Z.s[3] - 1) fail(`clock: north door let the hero through before the clock walk (z ${shut.z.toFixed(1)})`); else note("ok", `clock: north door shut before the clock walk (z ${shut.z.toFixed(1)})`);
      await warpNear({ x: 0, z: rz + 14 }, 0);
      for (const n of [1, 2, 3, 4]) {
        const p = pads.find((q) => q.n === n);
        await walkTo({ x: p.x, z: p.z }, 40, 0.5, DIAG ? async (q) => { L8(`    pos ${q.x.toFixed(2)},${q.z.toFixed(2)} seq ${JSON.stringify((await rtState()).padSeq)}`); return false; } : null);
        await W(800);
        L8(`  pad ${n}: ${JSON.stringify((await rtState()).padSeq)} hint="${await ev(() => window.__gameTest.live().hint || "")}"`);
      }
      const st = await rtState();
      if (!st.padOn) fail(`clock: clock walk 1-2-3-4 not accepted (seq ${JSON.stringify(st.padSeq)})`);
      else {
        note("ok", "clock: walked the clock 1-2-3-4, door chime");
        await W(1500);
        const thru = await walkZ(0, rz - 3, Z.s[3] - 6, 30);
        if (thru.z > Z.s[3] - 2) fail(`clock: north door stayed shut after the clock walk (z ${thru.z.toFixed(1)})`); else note("ok", `clock: walked through the north door to z ${thru.z.toFixed(1)}`);
      }
    }
  }
  return true;
}
if (SEG === "rooms") await segRooms();

/** Run 408 probe: what hurts the hero walking up the middle of Cinder Pit room 1? */
async function segProbe8() {
  if (!(await toField())) return fail("probe8: no field");
  await ev(() => window.__gameTest.enter("crater")); await W(9000);
  await ev(async () => { const h = await import("/src/game/heroOutfits.ts"); window.__gameTest.store().setHeroOutfit(h.PLACE_OUTFIT.crater ?? ""); });
  const X = Number(arg("px", "0"));
  await ev(async () => { const m = await import("/src/game/store.ts"); const u = m.useGame; const o = u.setState; window.__hpStacks = []; u.setState = (a, ...r) => { const before = u.getState().hp; o(a, ...r); const after = u.getState().hp; if (after < before && window.__hpStacks.length < 4) window.__hpStacks.push(before + "->" + after + " " + (new Error().stack || "").split("\n").slice(1, 7).join(" | ")); }; });
  await warpNear({ x: X, z: Number(arg("pz", "-8")) }, 0);
  let shot = 0;
  for (let k = 0; k < 60; k++) {
    const d = await ev(() => { const l = window.__gameTest.live(); const g = window.__gameTest.store(); return { x: +l.x.toFixed(2), z: +l.z.toFixed(2), y: +l.y.toFixed(2), hp: g.hp, hint: l.hint, screen: g.screen, combat: g.combat, flash: l.heroFlash, swim: l.swim, grounded: l.grounded }; });
    console.log("  p8", JSON.stringify(d));
    if (d.hp < 44 && shot < 2) { shot++; await page.screenshot({ path: `qa-logs-408/probe8-${shot}.png` }); }
    if (d.z < Number(arg("tz", "-26")) || d.hp < 30) break;
    await ev((x) => { const l = window.__gameTest.live(); l.yaw = Math.atan2(-(x - l.x), 6); }, X);
    await keys(["KeyW"]); await W(300);
  }
  await keys([]);
  console.log("  stacks", JSON.stringify(await ev(() => window.__hpStacks), null, 1));
}
/** Run 412: what stops the hero walking north from (--px,--pz) in --w? Probes __collide in 0.5 m steps. */
async function segCollideAt() {
  if (!(await toField())) return fail("collideAt: no field");
  const w = arg("w", "cavern"); const X = Number(arg("px", "0")); const Z0 = Number(arg("pz", "0")); const Z1 = Number(arg("tz", String(Z0 - 8)));
  await enterTemple(w);
  const out = await ev(([X, Z0, Z1]) => { const r = []; for (let z = Z0; z >= Z1; z -= 0.5) { const q = window.__collide(X, z, X, z - 0.5); r.push([z, +q.x.toFixed(2), +q.z.toFixed(2), (q.tags || []).join("|")]); } return r; }, [X, Z0, Z1]);
  for (const r of out) console.log("  probe", JSON.stringify(r));
  const blk = await ev(() => (window.__puzzleRt?.blocks ?? []).map((b) => [b.id, +b.x.toFixed(2), +b.z.toFixed(2)]));
  console.log("  blocks", JSON.stringify(blk));
}
if (SEG === "collideAt") await segCollideAt();
if (SEG === "probe8") await segProbe8();
if (SEG === "collide") await segCollide();
if (SEG === "shaft") await segShaft();
if (SEG === "tower") await segTower();
console.log("shortcuts used:\n  " + HELP.join("\n  "));
console.log("errors", errs.size, JSON.stringify([...errs].slice(0, 6)));
console.log("RESULT", bad ? `fail (${bad})` : "ok");
await browser.close();
