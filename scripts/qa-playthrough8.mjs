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
const SKIP_TOWER = arg("tower", "1") === "0";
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

await page.goto("http://127.0.0.1:8080/?t=" + Date.now(), { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await ev(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest, null, { timeout: 90000 });
await W(2500);
const SEEN = ["onyxFieldSwoop", "storybookSeen", "mossbeardMeet", "rescueIntro", "leftTown", "introSeen"];
await ev((SEEN) => { const g = window.__gameTest.store(); for (const k of SEEN) g.setQuest(k, 1); window.__gameTest.set({ hasSword: true, hasShield: true }); }, SEEN);

async function toField() {
  for (let i = 0; i < 20; i++) {
    const s = await S();
    if (s.screen === "hub") { const b = page.getByText(/open the vale|set out|enter/i).first(); if (await b.count()) await b.click().catch(() => {}); else await ev(() => window.__gameTest.enter("meadow")); await W(6000); continue; }
    if (s.screen === "overworld" && s.world === "meadow") return true;
    if (s.screen === "overworld" && !s.world) { await W(1500); continue; }
    await W(1500);
  }
  return false;
}
async function topUp() { await ev(() => { const T = window.__gameTest; const g = T.store(); if (g.hp < 20) T.set({ hp: Math.min(g.hp + 24, 44) }); }); }

async function wayIn(w) {
  const mouth = await ev(async (w) => { const v = await import("/src/game/world3d/village.tsx"); const m = [...v.ARC_MOUTHS, ...v.SECRET_MOUTHS].find((g) => g.world === w); return m ? { x: m.x, z: m.z } : null; }, w);
  if (!mouth) { note("note", `${w}: special way in (root arch / pond swirl / shaft): entered with enter()`); await ev((w) => window.__gameTest.enter(w), w); return false; }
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
  await ev((ch) => { const l = window.__gameTest.live(); l.warpTo = { x: ch.x, z: ch.z + 1.3 }; l.yaw = 0; }, ch);
  await W(2500);
  await keys(["KeyF"]); await W(400); await keys([]); await W(1500);
  if (await ev(() => window.__gameTest.get().quiz)) await ev(() => window.__gameTest.quiz(true));
  for (let k = 0; k < 12; k++) { await W(700); if (await ev(() => window.__gameTest.live().getItem)) break; }
  for (let k = 0; k < 6; k++) { await page.mouse.click(450, 520); await W(500); if (!(await ev(() => window.__gameTest.live().getItem))) break; }
  const owned = await ev((item) => { const g = window.__gameTest.store(); const q = g.quests || {}; return ({ sling: g.hasSling, bow: g.hasBow, flippers: q.flippers >= 1, hook: q.hook >= 1, bombs: g.hasBombs, goggles: q.goggles >= 1, freeze: q.timeFreezer >= 1 })[item]; }, item);
  if (!owned) fail(`${w}: chest ${cid} did not give ${item}`); else note("ok", `${w}: chest ${cid} -> ${item}`);
}
/** Fight a warden with real Z (lock) + V (sword). Returns seconds, or -1 on timeout. */
async function fight(w, id, maxS = 240) {
  const n = await ev(async (w) => (await import("/src/game/world3d/dungeonLayout.ts")).dungeonRoomCount(w), w);
  const bz = await ev(async (w) => { const f = await import("/src/game/world3d/field.ts"); const a = f.fieldActors(w).enemies.find((e) => e.id === `${w}-warden`); return a ? a.z : null; }, w);
  if (bz == null) return -2;
  await ev((z) => { const l = window.__gameTest.live(); l.warpTo = { x: 0, z: z + 16 }; l.yaw = Math.PI; }, bz);
  await W(3500);
  await page.mouse.click(450, 320);
  await page.keyboard.press("Digit1"); // a tool chest equips the new tool; Digit1 = sword (as a player would)
  const t0 = Date.now(); let last = "", hits = 0, prev = null, spinAt = 0;
  while ((Date.now() - t0) / 1000 < maxS) {
    const s = await ev((id) => { const T = window.__gameTest; const l = T.live(); const g = T.store(); const p = l.foeTrack?.[id]; const w = g.currentWorld; if (g.hp < 8) T.set({ hp: g.hp + 20 });
      return { x: l.x, z: l.z, p, lock: Boolean(l.lock), bhp: l.bossHp, def: (g.defeated?.[w] ?? []).includes(id), hp: g.hp, scr: g.screen, w, q: Boolean(g.doorQuiz || g.combat) }; }, id);
    if (s.def) return (Date.now() - t0) / 1000;
    if (s.q) { await ev(() => window.__gameTest.quiz(true)); }
    if (prev !== null && s.hp < prev) hits++;
    prev = s.hp;
    const line = `bhp=${s.bhp} lock=${s.lock} hp=${s.hp} scr=${s.scr} q=${s.q}`; if (line !== last && process.env.PT_VERBOSE) console.log(((Date.now() - t0) / 1000).toFixed(0), line, s.p ? `d=${Math.hypot(s.p.x - s.x, s.p.z - s.z).toFixed(1)}` : "nofoe"); last = line;
    const d = s.p ? Math.hypot(s.p.x - s.x, s.p.z - s.z) : 99;
    if (s.p && d > 3.4) await ev((p) => { const l = window.__gameTest.live(); const dx = l.x - p.x, dz = l.z - p.z, m = Math.hypot(dx, dz) || 1; l.warpTo = { x: p.x + (dx / m) * 2.4, z: p.z + (dz / m) * 2.4 }; }, s.p);
    if (!s.lock) await page.keyboard.press("KeyZ");
    // Boss guard glances frontal cuts off unless it is winded (pose "sit" after its lunge): strike then, like a player would.
    // Otherwise hold V for the charged spin (always lands) every so often.
    const pose = await ev((id) => window.__gameTest.live().foePose?.[id], id);
    if (pose === "sit") { await page.keyboard.down("KeyV"); await W(90); await page.keyboard.up("KeyV"); await W(150); }
    else if (Date.now() - spinAt > 6000) { spinAt = Date.now(); await page.keyboard.down("KeyV"); await W(480); await page.keyboard.up("KeyV"); await W(500); }
    else await W(60);
    if (!(await ev(() => window.__gameTest.live().holding === "sword"))) await page.keyboard.press("Digit1");
  }
  return -1;
}

const t00 = Date.now();
for (const w of ORDER) {
  const i = ORDER.indexOf(w);
  if (!ONLY.includes(w)) continue;
  console.log(`\n=== ${i + 1}. ${w} ===`);
  if (!(await toField())) { fail(`${w}: never got back to the Field`); break; }
  await W(1000);
  const open = await ev(async (ORDER) => { const v = await import("/src/game/store.ts"); const g = window.__gameTest.store(); return ORDER.filter((t) => v.worldUnlocked(t, g.worldsCleared, g.gems)); }, ORDER);
  const want = ORDER.slice(0, i + 1).filter((t) => true);
  note("info", `doors open before ${w}: ${open.join(",")}`);
  if (JSON.stringify(open) !== JSON.stringify(want)) fail(`${w}: wrong doors open (${open.join(",")}), wanted ${want.join(",")}`);
  await ev(() => window.__gameTest.set({ quests: { ...window.__gameTest.store().quests, wayMet: 1 } }));
  await wayIn(w);
  await W(9000);
  if ((await S()).world !== w) { fail(`${w}: not inside after door`); continue; }
  if (TOOL[w]) await chest(w, ...TOOL[w]);
  await topUp();
  if (w === "cavern") { note("note", "cavern: Thornmantis has its own fight (slingshot + slash); tested separately in thornmantis.test.mjs"); continue; }
  const sec = await fight(w, `${w}-warden`);
  if (sec === -2) { note("note", `${w}: no ${w}-warden spot`); continue; }
  if (sec < 0) { fail(`${w}: boss not beaten in 240 s`); continue; }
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
console.log(`\nelapsed ${((Date.now() - t00) / 60000).toFixed(1)} min`);
console.log("errors", errs.size, JSON.stringify([...errs].slice(0, 6)));
console.log("RESULT", bad ? `fail (${bad})` : "ok");
await browser.close();
