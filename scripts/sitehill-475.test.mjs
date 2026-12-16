import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { describe, it } from "node:test";

const regions = readFileSync(new URL("../src/game/world3d/greatRegions.tsx", import.meta.url), "utf8");

function probe(code) {
  const pre = 'globalThis.window={location:{search:"?island=1"},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;';
  const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsregister.mjs", "--input-type=module", "-e", pre + code], { cwd: new URL("..", import.meta.url).pathname, encoding: "utf8", maxBuffer: 1 << 24 });
  return JSON.parse(raw.trim().split("\n").pop());
}

describe("SITE_HILLS_475", () => {
  it("hill origins match the far sites", () => {
    const r = probe(`
      const G = await import("./src/game/world3d/greatSites.ts");
      const H = await import("./src/game/world3d/siteHill.ts");
      console.log(JSON.stringify(H.HILL_KINDS.map((k) => { const s = G.SITES.find((q) => q.kind === k); return Math.hypot(s.x - H.HILL_ORIGINS[k].x, s.z - H.HILL_ORIGINS[k].z); })));
    `);
    for (const d of r) assert.ok(d < 1e-6, "origin off by " + d);
  });
  it("draws the hill art, solid walls and folk on the path", () => {
    assert.match(regions, /<SiteHillArt kind=\{k\} \/>/);
    assert.match(regions, /collideSiteHill\(nx, nz\)/);
    assert.match(regions, /hillFolkSpots\(k\)/);
  });
  it("every built town: doors reachable by their stairs, houses on level terraces, folk on the path", () => {
    const r = probe(`
      const G = await import("./src/game/world3d/greatSites.ts");
      const H = await import("./src/game/world3d/siteHill.ts");
      const L = await import("./src/game/world3d/townHouseList.ts");
      const F = await import("./src/game/world3d/field.ts");
      const bad = [];
      let houses = 0;
      for (const k of H.HILL_KINDS) {
        if (!H.HILL_ON[k]) continue;
        const s = G.SITES.find((q) => q.kind === k);
        const list = L.siteCottageLayout(s);
        const sizes = new Set(list.map((c) => c.w + "x" + c.d + "x" + c.h));
        if (sizes.size !== list.length) bad.push(k + " houses not all different");
        list.forEach((c, i) => {
          houses++;
          const ti = H.HILL_TERRACES.findIndex((t) => t.kind === k && t.i === i);
          const t = H.HILL_TERRACES[ti];
          const st = H.HILL_STAIRS[ti];
          const T = F.fieldHeight(t.x, t.z);
          for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            const y = F.fieldHeight(c.x + dx * (c.w / 2 + 0.3), c.z + dz * (c.d / 2 + 0.3));
            if (Math.abs(y - T) > 0.05) bad.push(c.id + " floor not level " + (y - T).toFixed(2));
          }
          const out = L.doorOutSpot(c);
          if (Math.abs(F.fieldHeight(out.x, out.z) - T) > 0.05) bad.push(c.id + " door step off terrace");
          if (H.collideSiteHill(out.x, out.z)) bad.push(c.id + " door spot inside a wall");
          if (!L.atFrontDoor(c, out.x, out.z)) bad.push(c.id + " door spot does not reach the door");
          // Walk from the path up the stairs to the door: no wall in the way, no sudden step.
          let prev = F.fieldHeight(st.x, st.zPath + 1.2);
          if (H.siteHillPathD(st.x, st.zPath + 1.2) > H.HILL_PATH_HALF) bad.push(c.id + " stair foot not on the path");
          for (let z = st.zPath + 1.2; z >= out.z; z -= 0.25) {
            const x = st.x + (out.x - st.x) * Math.max(0, Math.min(1, (st.zTop - z) / Math.max(0.01, st.zTop - out.z)));
            if (H.collideSiteHill(x, z)) { bad.push(c.id + " stair blocked at z " + z.toFixed(1)); break; }
            const y = F.fieldHeight(x, z);
            if (Math.abs(y - prev) > 0.5) { bad.push(c.id + " stair jump " + (y - prev).toFixed(2)); break; }
            prev = y;
          }
          if (T - F.fieldHeight(st.x, st.zPath + 1.2) < 1.5) bad.push(c.id + " terrace too low");
        });
        for (const f of H.hillFolkSpots(k)) {
          const x = s.x + f.lx, z = s.z + f.lz;
          if (H.collideSiteHill(x, z)) bad.push(k + " folk in a wall");
          if (H.siteHillPathD(x, z) > H.HILL_PATH_HALF) bad.push(k + " folk off the path");
        }
      }
      console.log(JSON.stringify({ bad, houses }));
    `);
    assert.deepEqual(r.bad, []);
    assert.ok(r.houses >= 3);
  });
});
