// NUM-231: inside a house every wall is solid. The cottage room shell is always the same size, but the inside
// walk bounds used to grow with the outside house size, so in the bigger new houses (New Town, enlarged Oakstead
// houses) the hero could walk straight through the inside walls and stand out on the floor edge.
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

const loaderURL = new URL("./_tsxload.mjs", import.meta.url).href;
register("data:text/javascript," + encodeURIComponent(
  'import { resolve, load as loadBase } from ' + JSON.stringify(loaderURL) + '; export { resolve };' +
  'export async function load(url, ctx, next) { const r = await loadBase(url, ctx, next);' +
  ' if (url.startsWith("data:text/javascript,") && decodeURIComponent(url).includes("export const useGame =")) {' +
  '   return { format: "module", source: decodeURIComponent(url.slice(url.indexOf(",") + 1)) + " export const worldUnlocked = () => true;", shortCircuit: true };' +
  ' }' +
  ' if (typeof r.source === "string" || r.source instanceof Uint8Array) { const src = typeof r.source === "string" ? r.source : new TextDecoder().decode(r.source);' +
  '   if (src.includes("import.meta.env")) return { ...r, source: src.replaceAll("import.meta.env", "({DEV:false,PROD:true})") }; } return r; }'
));
const L = (p) => import(new URL("../src/game/" + p, import.meta.url).href);
const H = await L("world3d/house.tsx");
const P = await L("world3d/townPlans.ts");
const { live } = await L("world3d/live.ts");

// RoomShell cottage walls: side walls at x ±5.8 and front/back walls at z ±5.3, each 0.4 thick.
const INNER_X = 5.8 - 0.2;
const INNER_Z = 5.3 - 0.2;
const BODY = 0; // bounds are checked for the hero position itself

const cottageRooms = H.HOUSES.filter((h) => {
  if (!H.houseLive(h)) return false;
  const kind = h.kind ?? "home";
  if (h.id === "yours" || h.id === "jail") return false;
  return !["keep", "shrine", "eatery", "mill", "inn", "shop", "dojo"].includes(kind);
});

test("every cottage room keeps its inside walk bounds within the drawn walls", () => {
  assert.ok(cottageRooms.some((h) => h.id.startsWith("nt-")), "new town houses listed");
  assert.ok(cottageRooms.some((h) => h.id.startsWith("os-")), "Oakstead scattered houses listed");
  for (const h of cottageRooms) {
    const { hx, hz } = H.interiorHalf(h);
    assert.ok(hx + 0.2 <= INNER_X + 1e-9, `${h.id}: inside bound x ${hx} lets the hero through the side wall`);
    assert.ok(hz + 0.2 <= INNER_Z + 1e-9, `${h.id}: inside bound z ${hz} lets the hero through the front/back wall`);
  }
});

test("walking into each inside wall of the big new houses is stopped before the wall", () => {
  const saved = live.house;
  try {
    for (const h of cottageRooms.filter((h) => h.id.startsWith("nt-") || h.id.startsWith("os-") || ["cabin", "farm", "home", "oak1"].includes(h.id))) {
      live.house = h.id;
      live.doorUse = null;
      for (const [dx, dz] of [[20, 0], [-20, 0], [0, 20], [0, -20]]) {
        const r = H.collideInterior(h.x + dx, h.z + dz) ?? { x: h.x + dx, z: h.z + dz };
        assert.ok(Math.abs(r.x - h.x) + 0.2 <= INNER_X + 1e-9, `${h.id}: walked through a side wall`);
        assert.ok(Math.abs(r.z - h.z) + 0.2 <= INNER_Z + 1e-9, `${h.id}: walked through a front/back wall`);
      }
    }
  } finally {
    live.house = saved;
  }
});

test("the E-to-exit spot of town-kit rooms stays inside the door wall and reachable", () => {
  for (const h of cottageRooms.filter((h) => h.kit === "town")) {
    const e = P.townExitSpot(h);
    const { hz } = H.interiorHalf(h);
    assert.ok(e.z <= h.z + hz + 1e-9, `${h.id}: exit spot is past the walk bounds`);
    assert.ok(e.z > h.z + hz - 0.6, `${h.id}: exit spot is not by the door wall`);
  }
});
