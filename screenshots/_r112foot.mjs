// Run 112: footstep surface audit. What footKind() returns on places whose floor is known by eye:
// drawbridge planks, the arched stone stream bridge, the castle hall (keep world, sampled as the game calls it),
// a cottage floor, a temple, the dirt road, the green.
import { boot } from "./_r26lib.mjs";
import { appModule } from "./_r94lib.mjs";
import fs from "fs";
const TAG = process.env.TAG || "before";
const { browser, page, L } = await boot("low", { width: 640, height: 480 });
const u = await appModule(L, "/src/game/world3d/field.ts");
const r = await L(async (u) => {
  const F = await import(u);
  F.moatGate.down = 1;
  const kz = F.KEEP_Z, mid = kz - (F.MOAT_IN + F.MOAT_OUT) / 2;
  const call = F.footCall || ((x, z, world, house) => F.footKind(x, z, house, F.isDungeon(world)));
  const spots = [
    ["drawbridge", 0, mid, "meadow", false, "wood"], ["drawbridge-edge", 3, kz - F.MOAT_IN - 1, "meadow", false, "wood"],
    ["stream-bridge", 84, -44, "meadow", false, "stone"], ["stream-bridge-west", 75, -44, "meadow", false, "stone"],
    ["keep-hall", 0, 0, "keep", false, "stone"], ["keep-hall-2", 6, -8, "keep", false, "stone"], ["arena", 0, 4, "arena", false, "dirt"], ["arena-edge", 20, -10, "arena", false, "dirt"],
    ["cottage", 2, -126, "meadow", true, "wood"], ["temple", 0, 0, "marsh", false, "stone"],
    ["road", 0, -46, "meadow", false, "dirt"], ["green", 60, -30, "meadow", false, "grass"],
  ];
  return spots.map(([n, x, z, w, h, want]) => ({ n, want, got: call(x, z, w, h) }));
}, u);
let bad = 0; for (const s of r) { if (s.got !== s.want) bad++; console.log(s.got === s.want ? "ok  " : "BAD ", s.n, "want", s.want, "got", s.got); }
console.log("wrong", bad, "of", r.length);
fs.writeFileSync(`screenshots/${process.env.DIR || "run112"}/foot-${TAG}.json`, JSON.stringify(r, null, 1));
await browser.close();
