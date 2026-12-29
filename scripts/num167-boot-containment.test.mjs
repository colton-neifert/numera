// NUM-167: below the boot cuff, the lower trouser leg must stay inside the boot shaft and cuff all the way round,
// so the outward-facing boot is what shows on the front, sides and back. Also checks the bib pocket outline and
// the lower buckle sit in front of the bib surface instead of being buried behind it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";

const server = await createServer({ root: process.cwd(), server: { middlewareMode: true, hmr: false }, appType: "custom", logLevel: "error" });
const hp = await server.ssrLoadModule("/src/game/world3d/people/heroProposal.tsx");
await server.close();

function triangles(g) {
  const p = g.getAttribute("position");
  const ix = g.index;
  const n = ix ? ix.count : p.count;
  const out = [];
  const V = (a) => [p.getX(a), p.getY(a), p.getZ(a)];
  for (let t = 0; t < n; t += 3) {
    const [a, b, c] = [0, 1, 2].map((o) => (ix ? ix.getX(t + o) : t + o));
    out.push([V(a), V(b), V(c)]);
  }
  return out;
}

// Points where triangle edges cross the horizontal plane y.
function slice(tris, y) {
  const pts = [];
  for (const tri of tris) {
    for (let e = 0; e < 3; e++) {
      const A = tri[e], B = tri[(e + 1) % 3];
      const da = A[1] - y, db = B[1] - y;
      if ((da > 0 && db > 0) || (da < 0 && db < 0) || da === db) continue;
      const t = da / (da - db);
      pts.push([A[0] + (B[0] - A[0]) * t, A[2] + (B[2] - A[2]) * t]);
    }
  }
  return pts;
}

function radii(pts, cx, cz) {
  return pts.map(([x, z]) => ({ r: Math.hypot(x - cx, z - cz), a: Math.atan2(z - cz, x - cx) }));
}

function angDiff(a, b) {
  let d = Math.abs(a - b) % (Math.PI * 2);
  if (d > Math.PI) d = Math.PI * 2 - d;
  return d;
}

test("lower trousers stay inside the boot shaft and cuff at every ring", () => {
  const G = hp.heroGeos();
  const fails = [];
  let checked = 0;
  for (const B of [G.body, G.bodyRig]) {
    const tag = B === G.body ? "body" : "bodyRig";
    for (let i = 0; i < 2; i++) {
      const l = B.legs[i];
      const cx = l.ank.x, cz = l.ank.z;
      const lo = triangles(l.trousersLo);
      const boot = triangles(l.shaft).concat(triangles(l.cuff));
      // shaft 0.040-0.360, cuff 0.312-0.375. Stay just under the cuff top, where the trouser enters.
      for (let y = 0.116; y <= 0.368; y += 0.008) {
        const tp = radii(slice(lo, y), cx, cz);
        const bp = radii(slice(boot, y), cx, cz);
        if (!tp.length || !bp.length) { fails.push(`${tag}.leg${i} y=${y.toFixed(3)} missing slice trouser=${tp.length} boot=${bp.length}`); continue; }
        for (let k = 0; k < 24; k++) {
          const ang = (k / 24) * Math.PI * 2;
          const near = (arr) => arr.filter((p) => angDiff(p.a, ang) < Math.PI / 12);
          const t = near(tp), b = near(bp);
          if (!t.length || !b.length) continue;
          const trouser = Math.max(...t.map((p) => p.r));
          const bootOuter = Math.max(...b.map((p) => p.r));
          checked++;
          if (!(trouser < bootOuter - 0.002)) {
            fails.push(`${tag}.leg${i} y=${y.toFixed(3)} ang=${k} trouser ${trouser.toFixed(4)} boot ${bootOuter.toFixed(4)}`);
          }
        }
      }
    }
  }
  assert.ok(checked > 200, `too few ring samples: ${checked}`);
  assert.deepEqual(fails.slice(0, 12), [], `${fails.length} places where the trouser is not inside the boot`);
});

function frontZ(g, y, xHalf = 0.05) {
  const pts = [];
  for (const tri of triangles(g)) {
    for (let e = 0; e < 3; e++) {
      const A = tri[e], B = tri[(e + 1) % 3];
      const da = A[1] - y, db = B[1] - y;
      if ((da > 0 && db > 0) || (da < 0 && db < 0) || da === db) continue;
      const t = da / (da - db);
      const x = A[0] + (B[0] - A[0]) * t;
      if (Math.abs(x) <= xHalf) pts.push(A[2] + (B[2] - A[2]) * t);
    }
  }
  return pts.length ? Math.min(...pts) : null;
}

test("bib pocket outline and lower buckle sit on the front of the bib", () => {
  const G = hp.heroGeos();
  const B = G.bodyRig;
  const fails = [];
  for (const y of [1.0, 1.04, 1.08, 1.11]) {
    const bib = frontZ(B.bib, y);
    const pocket = frontZ(B.bibPocket, y, 0.07);
    if (bib == null || pocket == null || !(pocket < bib - 0.002)) fails.push(`pocket y=${y} pocket=${pocket} bib=${bib}`);
  }
  for (const y of [0.89, 0.905]) {
    const bib = frontZ(B.bib, y, 0.03);
    const buckle = frontZ(B.buckle, y, 0.03);
    if (bib == null || buckle == null || !(buckle < bib - 0.002)) fails.push(`buckle y=${y} buckle=${buckle} bib=${bib}`);
  }
  assert.deepEqual(fails, []);
});
