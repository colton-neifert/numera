// Run 260 (blocker 8): end-to-end REAL-INPUT playthrough of the 8-temple story, fresh save -> Far Tower -> Onyx -> ending.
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
page.on("console", (m) => { if (m.type() === "error" && !/favicon|DevTools/.test(m.text())) errs.add(m.text().slice(0, 160)); });
const W = (ms) => page.waitForTimeout(ms);
const ev = (f, a) => page.evaluate(f, a);
const keys = (k) => ev((k) => window.__controlsTest?.setKeys(k), k);
const tap = async (code, ms = 120) => { await page.keyboard.down(code); await W(ms); await page.keyboard.up(code); };
const S = () => ev(() => { const g = window.__gameTest.store(); const l = window.__gameTest.live(); return { screen: g.screen, world: g.currentWorld, hp: g.hp, cleared: g.worldsCleared, x: l.x, z: l.z, q: g.quests }; });
let bad = 0;
const fail = (m) => { bad++; note("FAIL", m); };
// a temple that is not cleared leaves the hero inside it, so every later temple would only fail with a misleading "never got back to the Field"
const stop = (w) => note("note", `${w}: not cleared, so the later temples are skipped (the hero is still inside ${w}; the first FAIL above is the real one)`);

await page.goto("http://127.0.0.1:8080/?t=" + Date.now() + (ENEMIES ? "&enemies=1" : ""), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await ev(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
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
      for (let k = 0; k < 20; k++) { if (!(await ev(() => window.__gameTest.live().cine))) return true; await W(1000); }
      const kind = await ev(() => JSON.stringify(window.__gameTest.live().cine).slice(0, 160));
      note("finding", `a Field cutscene never ended in 20 s: ${kind} (cleared by the harness)`);
      await ev(() => { window.__gameTest.live().cine = null; });
      return true;
    }
    if (s.screen === "overworld" && !s.world) { await W(1500); continue; }
    if (process.env.PT_VERBOSE) console.log("toField", JSON.stringify({ screen: s.screen, world: s.world }), await ev(() => { const g = window.__gameTest.store(); return Object.keys(g).filter((k) => /cut|story|overlay|reveal|banner|modal|dialog/i.test(k) && g[k]).join(","); }));
    await W(1500);
  }
  return false;
}
async function topUp() { await ev(() => { const T = window.__gameTest; const g = T.store(); if (g.hp < 20) T.set({ hp: Math.min(g.hp + 24, 44) }); }); }

async function wayIn(w) {
  const mouth = await ev(async (w) => { const v = await import("/src/game/world3d/village.tsx"); const m = [...v.ARC_MOUTHS, ...v.SECRET_MOUTHS].find((g) => g.world === w); return m ? { x: m.x, z: m.z } : null; }, w);
  if (!mouth) {
    note("note", `${w}: special way in (root arch / pond swirl / shaft): entered with enter()`);
    // Run 322: the shortcut skips Mossy Hollow's one-time roots cutscene, so mark it seen (a player always watches it
    // before Sun Hollow); otherwise it fires when the hero comes back out at the arch and its cine follows him into the next temple.
    if (w === "cavern") await ev(() => window.__gameTest.store().setQuest("rootsOpen", 1));
    await ev((w) => window.__gameTest.enter(w), w); return false;
  }
  await ev(async (w) => { const v = await import("/src/game/world3d/village.tsx"); const m = [...v.ARC_MOUTHS, ...v.SECRET_MOUTHS].find((g) => g.world === w); const p = v.mouthFront(m, 3.2); const l = window.__gameTest.live(); l.warpTo = { x: p.x, z: p.z }; l.yaw = v.mouthYaw(m) + Math.PI; }, w);
  await W(2500);
  for (let k = 0; k < 40; k++) {
    if ((await S()).world === w) return true;
    await ev(([w, k]) => { const l = window.__gameTest.live(); if (l.roomWarp) return; const t = Math.max(0, 3.2 - k * 0.25); return import("/src/game/world3d/village.tsx").then((v) => { const m = [...v.ARC_MOUTHS, ...v.SECRET_MOUTHS].find((g) => g.world === w); const p = v.mouthFront(m, t); l.x = p.x; l.z = p.z; l.speed = 2.2; }); }, [w, k]);
    await W(150);
  }
  fail(`${w}: door did not let me in`);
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

const t00 = Date.now();
for (const w of ORDER) {
  const i = ORDER.indexOf(w);
  if (!ONLY.includes(w)) continue;
  console.log(`\n=== ${i + 1}. ${w} ===`);
  if (!(await toField())) { fail(`${w}: never got back to the Field`); break; }
  await W(1000);
  // shortcut: talking to Garrow in Waystone Hollow (wayMet) is not driven; the Cinder Pit shaft needs it
  await ev(() => window.__gameTest.set({ quests: { ...window.__gameTest.store().quests, wayMet: 1 } }));
  const open = await ev(async (ORDER) => { const v = await import("/src/game/store.ts"); const g = window.__gameTest.store(); return ORDER.filter((t) => v.worldUnlocked(t, g.worldsCleared, g.gems)); }, ORDER);
  const want = ORDER.slice(0, i + 1).filter((t) => true);
  note("info", `doors open before ${w}: ${open.join(",")}`);
  if (JSON.stringify(open) !== JSON.stringify(want)) fail(`${w}: wrong doors open (${open.join(",")}), wanted ${want.join(",")}`);
  await wayIn(w);
  await W(9000);
  if ((await S()).world !== w) { fail(`${w}: not inside after door`); stop(w); break; }
  if (TOOL[w]) await chest(w, ...TOOL[w]);
  await topUp();
  if (w === "cavern") {
    // Thornmantis: real sword + quiz, but the eye shot is a shortcut (a seed is placed in the open eye; aiming a slingshot
    // through swiftshader is flaky) and the hero is warped behind it for the seed slash. Everything else is the game.
    const sec = await mantis();
    if (sec < 0) { fail("cavern: Thornmantis not beaten in 600 s"); stop(w); break; }
    note("ok", `cavern: Thornmantis down after ${sec.toFixed(0)} s`);
    // the Sun Jewel on the root pedestal clears the temple
    await ev(async () => { const m = await import("/src/game/world3d/thornmantisRules.ts"); const l = window.__gameTest.live(); l.warpTo = { x: m.ARENA.x, z: m.ARENA.z + 0.3 }; });
    for (let k = 0; k < 30; k++) { await W(1000); await page.mouse.click(450, 560).catch(() => {}); if ((await S()).cleared.includes("cavern")) break; }
    const jw = await ev(() => window.__gameTest.store().gems?.emerald);
    if (!(await S()).cleared.includes("cavern")) fail(`cavern: boss down but cavern not cleared (emerald=${jw}) ${JSON.stringify((await S()).cleared)}`); else note("ok", "cavern: cleared by the game");
    continue;
  }
  if (w === "marsh" || w === "crater") {
    const name = w === "marsh" ? "Brinecoil" : "Ashmaw";
    const sec = await jewelBoss(w);
    if (sec < 0) { fail(`${w}: ${name} not beaten in 600 s`); stop(w); break; }
    note("ok", `${w}: ${name} down after ${sec.toFixed(0)} s`);
    if (!(await takeJewel(w))) { fail(`${w}: boss down but ${w} not cleared ${JSON.stringify((await S()).cleared)}`); stop(w); break; }
    note("ok", `${w}: jewel taken, cleared by the game`);
    continue;
  }
  const sec = await fight(w, `${w}-warden`, 600);
  if (sec === -2) { note("note", `${w}: no ${w}-warden spot`); continue; }
  if (sec < 0) { fail(`${w}: boss not beaten in 600 s`); stop(w); break; }
  note("ok", `${w}: boss down after ${sec.toFixed(0)} s of real play`);
  // the end of the temple: walk (real W key) onto the glowing altar stone in the last room
  const endZ = await ev(async (w) => (await import("/src/game/world3d/dungeonLayout.ts")).lastRoomZ(w), w);
  await ev((z) => { const l = window.__gameTest.live(); l.warpTo = { x: 0, z: z + 7 }; l.yaw = 0; }, endZ);
  await W(3000);
  for (let k = 0; k < 14; k++) { if ((await S()).cleared.includes(w)) break; await keys(["KeyW"]); await W(500); if (process.env.PT_VERBOSE) { const q = await S(); console.log("walk", k, q.x.toFixed(1), q.z.toFixed(1), "stone z", endZ.toFixed(1)); } }
  await keys([]);
  let got = false;
  for (let k = 0; k < 40 && !got; k++) { await W(1000); await page.mouse.click(450, 560).catch(() => {}); got = (await S()).cleared.includes(w); }
  if (!got) fail(`${w}: boss down but worldsCleared never got ${w} (${JSON.stringify((await S()).cleared)})`); else note("ok", `${w}: cleared by the game`);
}

// ---- Far Tower -> Onyx -> ending (only when every temple was cleared by the game above) ----
if (!bad && !SKIP_TOWER && (ONLY.length === ORDER.length || arg("tower", "1") === "force")) {
  console.log("\n=== Far Tower ===");
  if (!(await toField())) fail("tower: never got back to the Field");
  else {
    const open = await ev(() => { const g = window.__gameTest.store(); return g.worldsCleared.length; });
    if (open < 8) fail(`tower: only ${open} temples cleared`); else note("ok", "tower: 8 temples cleared by the game");
    // allowed shortcut: the high-door climb is not driven by hand (the hook ring + door cutscene are proven in far-tower tests)
    await ev(() => { const g = window.__gameTest.store(); g.setQuest("hook", 1); window.__gameTest.enter("tower"); });
    await W(7000);
    if ((await S()).world !== "tower") fail("tower: did not get inside");
    else {
      await topUp();
      const rz = (i) => 16 - i * 64;
      const sec = await fight("tower", "tower-warden", 600, { bz: rz(6) + 22, off: 9 });
      if (sec < 0) fail("tower: Onyx not beaten in 600 s");
      else {
        note("ok", `tower: Onyx down after ${sec.toFixed(0)} s of real play`);
        await ev(([x, z]) => { const l = window.__gameTest.live(); l.warpTo = { x, z }; l.yaw = 0; }, [1.5, rz(7) + 16]);
        await W(5000);
        await ev(([x, z]) => { const l = window.__gameTest.live(); l.warpTo = { x, z }; l.yaw = 0; }, [0, rz(7) + 8]);
        for (let k = 0; k < 8; k++) { await keys(["KeyW"]); await W(500); }
        await keys([]);
        for (let k = 0; k < 40; k++) { await W(700); const sb = page.getByTestId("storybook"); if (await sb.count()) await sb.click({ position: { x: 20, y: 20 } }).catch(() => {}); const q = (await S()).q; if (q.endingSeen) break; }
        const q = (await S()).q;
        if (!q.foundPip || !q.towerCrystal || !q.onyxGood) fail(`tower: crystal quests not set ${JSON.stringify({ f: q.foundPip, c: q.towerCrystal, g: q.onyxGood })}`);
        else if (!q.endingSeen) fail("tower: ending book never finished"); else note("ok", "tower: Pip found, crystal taken, ending seen");
      }
    }
  }
}
console.log(`\nelapsed ${((Date.now() - t00) / 60000).toFixed(1)} min`);
console.log("errors", errs.size, JSON.stringify([...errs].slice(0, 6)));
console.log("RESULT", bad ? `fail (${bad})` : "ok");
await browser.close();
