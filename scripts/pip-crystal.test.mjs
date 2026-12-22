import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CRYSTAL_AT, CRYSTAL_REALM, CRYSTAL_QUEST, SAPP_CINE_QUEST, SAPP_CHEST, SAPP_DRAW,
  CHEST_COINS, HATCH_HINT, EXIT_HINT, SAPP_HINT, SAPP_LINE, SAPP_SLEEP_NOTE,
  DRAW_FROM, DRAW_LINES, CHEST_BANNER, SAPP_TIMING,
  TUNNEL_Z0, TUNNEL_Z1, TUNNEL_HALF, CHAMBER,
  crystalLocal, worldToCrystal, tunnelStart, hatchReturn, hatchWorld,
  inTunnel, inChamber, inCrystalSpace, collideCrystal,
  sappAt, chestAt, drawAt, fallsAt, sappCam, sappPark, canSkipSapp,
} from "../src/game/world3d/pipCrystal.ts";
import { TREE_AT, treeLocal, HATCH_HINT as HIDE_HATCH } from "../src/game/world3d/pipHideout.ts";

const ART = [
  "src/game/world3d/pipCrystalArt.tsx",
  "src/game/world3d/pipCrystalCine.tsx",
  "src/game/world3d/pipCrystalEnter.ts",
  "src/game/world3d/pipCrystal.ts",
  "src/game/world3d/pipHideoutArt.tsx",
  "src/game/world3d/sapphire.tsx",
];

test("crystal flags are new keys and do not collide", () => {
  assert.equal(CRYSTAL_QUEST, "pipCrystalOpen");
  assert.equal(SAPP_CINE_QUEST, "pipSapphireCine");
  assert.equal(SAPP_CHEST, "pip-crystal");
  assert.equal(SAPP_DRAW, "pip-sapphire-draw");
  assert.equal(CHEST_COINS, 50);
  const keys = [CRYSTAL_QUEST, SAPP_CINE_QUEST, SAPP_CHEST, SAPP_DRAW];
  assert.equal(new Set(keys).size, keys.length);
  const reserved = new Set([
    "pipHideoutOpen", "pip-hideout", "pip-journal", "pip-lookout", "pipHideoutCine",
    "onyxFieldSwoop", "mossbeardMeet", "storybookSeen", "mossFireflies", "woods-ruins",
  ]);
  for (const k of keys) assert.equal(reserved.has(k), false, k);
});

test("hatch hint still names the crystal cave and invites a climb", () => {
  assert.match(HATCH_HINT, /crystal cave/i);
  assert.match(HATCH_HINT, /hatch/i);
  assert.match(HATCH_HINT, /tap to climb down/i);
  assert.equal(HATCH_HINT, HIDE_HATCH);
});

test("sapphire copy and chest prize", () => {
  assert.equal(SAPP_LINE, "A baby dragon... sleeping!");
  assert.match(SAPP_HINT, /fast asleep/i);
  assert.match(SAPP_SLEEP_NOTE, /fast asleep/i);
  assert.match(SAPP_SLEEP_NOTE, /wake when the time is right/i);
  assert.match(CHEST_BANNER, /50 glimmers/i);
  assert.doesNotMatch(CHEST_BANNER, /rupees|\bPip\b/i);
  assert.doesNotMatch(DRAW_FROM, /\bPip\b/i);
  assert.equal(DRAW_LINES.length >= 2, true);
  assert.doesNotMatch(DRAW_LINES.join(" "), /\bPip\b|big dragon/i);
  assert.match(EXIT_HINT, /hideout/i);
});

test("pocket sits far from the hideout tree", () => {
  assert.equal(CRYSTAL_AT.x, 3900);
  assert.equal(CRYSTAL_AT.z, 3800);
  assert.ok(Math.hypot(CRYSTAL_AT.x - TREE_AT.x, CRYSTAL_AT.z - TREE_AT.z) > 1000);
  const hatch = hatchWorld();
  const expect = treeLocal(0.15, -1.2);
  assert.ok(Math.hypot(hatch.x - expect.x, hatch.z - expect.z) < 0.01);
  const back = hatchReturn();
  assert.ok(Math.hypot(back.x - TREE_AT.x, back.z - TREE_AT.z) < 4);
});

test("collide keeps you in the tunnel or chamber; WorldCanvas gates it on the realm", () => {
  const midTunnel = crystalLocal(0, (TUNNEL_Z0 + TUNNEL_Z1) / 2);
  assert.equal(collideCrystal(midTunnel.x, midTunnel.z), null);
  assert.equal(inTunnel(0, (TUNNEL_Z0 + TUNNEL_Z1) / 2), true);
  const midChamber = crystalLocal(CHAMBER.x, CHAMBER.z);
  assert.equal(collideCrystal(midChamber.x, midChamber.z), null);
  assert.equal(inChamber(0, CHAMBER.z), true);
  const out = collideCrystal(CRYSTAL_AT.x + 20, CRYSTAL_AT.z);
  assert.ok(out);
  const p = worldToCrystal(out.x, out.z);
  assert.equal(inCrystalSpace(p.x, p.z) || Math.hypot((p.x - CHAMBER.x) / CHAMBER.rx, (p.z - CHAMBER.z) / CHAMBER.rz) <= 1.01, true);
  const tunWall = collideCrystal(CRYSTAL_AT.x + TUNNEL_HALF + 2, CRYSTAL_AT.z + TUNNEL_Z0 + 2);
  assert.ok(tunWall);
  assert.ok(Math.abs(worldToCrystal(tunWall.x, tunWall.z).x) <= TUNNEL_HALF);
  const wc = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(wc, /if \(live\.realm === "crystal"\) return collideCrystal/);
});

test("cine camera eases toward Sapphire and can skip after 0.4s", () => {
  assert.equal(SAPP_TIMING.skipAfter, 0.4);
  assert.equal(canSkipSapp(0.39), false);
  assert.equal(canSkipSapp(0.41), true);
  const s = sappAt();
  const a = sappCam(10, 0);
  const b = sappCam(10, 2.2);
  const dA = Math.hypot(a.x - s.x, a.z - s.z);
  const dB = Math.hypot(b.x - s.x, b.z - s.z);
  assert.ok(dB < dA, `should ease closer (${dB} vs ${dA})`);
  assert.ok(Math.abs(a.lx - s.x) < 0.01);
  const park = sappPark();
  assert.ok(Math.hypot(park.x - s.x, park.z - s.z) > 2);
});

test("props sit in the chamber, tunnel starts at the mouth", () => {
  for (const w of [sappAt(), chestAt(), drawAt(), fallsAt()]) {
    const p = worldToCrystal(w.x, w.z);
    assert.equal(inChamber(p.x, p.z), true, `${p.x},${p.z}`);
  }
  const t = worldToCrystal(tunnelStart().x, tunnelStart().z);
  assert.equal(inTunnel(t.x, t.z), true);
});

test("new cave art has no box or sphere primitives and no Nintendo names", () => {
  const banned = /boxGeometry|sphereGeometry|Zelda|Navi|Link|Ganon|Korok|Hyrule|Master Sword/i;
  for (const f of ART) {
    const text = readFileSync(f, "utf8");
    assert.equal(banned.test(text), false, f);
  }
});

test("Sapphire is a dedicated baby dragon, not a scaled Onyx, and stays on the ground while asleep", () => {
  const art = readFileSync("src/game/world3d/pipCrystalArt.tsx", "utf8");
  const sap = readFileSync("src/game/world3d/sapphire.tsx", "utf8");
  assert.equal(/<Onyx /.test(art), false);
  // NUM-5: the cave Sapphire is now drawn by sapphireBellArt (bell wake + ride).
  assert.match(readFileSync("src/game/world3d/sapphireBellArt.tsx", "utf8"), /<Sapphire pose="sleep"/);
  assert.match(sap, /export function Sapphire/);
  assert.match(sap, /SapphirePose = "sleep" \| "stand" \| "float"/);
  assert.match(sap, /chubbyBody|LatheGeometry/);
  assert.match(sap, /noCamHit/);
  assert.match(sap, /noCamFade/);
  assert.match(sap, /SleepZs/);
  assert.match(sap, /bob\.current\.position\.y = sleep \|\| p === "stand" \? 0/);
  assert.match(sap, /lidTex/);
  assert.match(sap, /wingShape/);
  assert.match(sap, /tailSweep/);
  assert.match(sap, /neckGeo/);
  assert.match(sap, /earFrill/);
  assert.match(sap, /hornSweep/);
  assert.match(sap, /nostril/);
  assert.match(sap, /teardrop|bean/);
  assert.match(sap, /back ridge|nubGeo/);
  assert.equal(/boxGeometry|sphereGeometry/.test(sap), false);
  assert.equal(/spike|finger bone/i.test(sap) && /no spikes/.test(sap), true);
});

test("the tall crystal no longer sits in front of the waterfall", () => {
  const art = readFileSync("src/game/world3d/pipCrystalArt.tsx", "utf8");
  assert.equal(art.includes("[0.4, 0.1, 6.0, 0.5, 1.7"), false);
  assert.equal(art.includes("[1.6, 0.1, 7.4, 0.48, 1.5"), false);
  assert.match(art, /\[3\.6, 0\.1, 5\.2, 0\.5, 1\.7/);
});

test("waterfall is a scrolling curved sheet with foam, and tunnel moss is flat patches", () => {
  const art = readFileSync("src/game/world3d/pipCrystalArt.tsx", "utf8");
  assert.match(art, /function waterSheetGeo/);
  assert.match(art, /offset\.y/);
  assert.match(art, /foamTex/);
  assert.match(art, /mossTex/);
  assert.match(art, /flat soft patches/);
  // moss in the tunnel is no longer icosahedron "pills"
  const mossBlock = art.slice(art.indexOf("Glowing moss"), art.indexOf("One warm lantern"));
  assert.equal(/icosahedronGeometry/.test(mossBlock), false);
  assert.match(mossBlock, /circleGeometry/);
});

test("WorldCanvas, waystone, grass, and hatch hooks are in place", () => {
  const wc = readFileSync("src/game/world3d/WorldCanvas.tsx", "utf8");
  assert.match(wc, /collideCrystal/);
  assert.match(wc, /CrystalCave/);
  assert.match(wc, /SapphireCine/);
  assert.match(wc, /CRYSTAL_AT/);
  const way = readFileSync("src/game/world3d/waystone.tsx", "utf8");
  assert.match(way, /kind === "sapp"\) return c\.t > 0\.4/);
  assert.match(way, /kind === "sapp"\) return;/);
  const grass = readFileSync("src/game/world3d/lush/grass.tsx", "utf8");
  assert.match(grass, /live\.realm !== "crystal"/);
  const hatch = readFileSync("src/game/world3d/pipHideoutArt.tsx", "utf8");
  assert.match(hatch, /enterCrystal/);
  assert.match(hatch, /planeGeometry args=\{\[0\.16, 0\.88\]\}/);
  assert.match(hatch, /torusGeometry/);
  assert.match(hatch, /open \? -1\.2/);
  assert.match(hatch, /Math\.cos\(a\) < 0\.05/);
  const liveSrc = readFileSync("src/game/world3d/live.ts", "utf8");
  assert.match(liveSrc, /"sapp"/);
  assert.match(liveSrc, /sappHold/);
  assert.match(liveSrc, /crystalGate/);
});
