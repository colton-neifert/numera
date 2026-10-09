/**
 * Floating / buried prop probe. Walks the scene graph at several meadow spots and flags "props" (subtrees under
 * ~25 m wide whose parent is bigger) whose lowest point hangs well above the ground under them, or that sit fully
 * below it. Instanced meshes are checked per instance. Prints the worst offenders with their parent chain.
 *
 * Usage: node scripts/qa-float-probe.mjs [x,z ...]     Requires the dev server on 127.0.0.1:8080 (DEV hooks).
 * Heuristic: a flag is a lead to inspect, not proof of a bug (lamps, roofs, birds and canopies are skipped by name/size).
 */
import { chromium } from "playwright";

const BASE = process.env.NUMERA_URL || "http://127.0.0.1:8080/";
const spots = process.argv.slice(2).map((s) => s.split(",").map(Number));
const SPOTS = spots.length ? spots : [[2, -130], [0, -100], [28, -84], [0, 60], [0, 84], [60, -30], [-212, -18], [-250, -20], [120, -120], [-80, 40]];

const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
await page.goto(`${BASE}?gfx=low`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
const skip = page.getByRole("button", { name: /skip/i }).first();
if (await skip.count()) await skip.click({ force: true }).catch(() => {});
await page.waitForFunction(() => Boolean(window.__gameTest), null, { timeout: 60000 });
await page.evaluate(() => window.__gameTest.boot());
await page.waitForFunction(() => window.__gameTest?.get?.()?.screen === "overworld" && window.__controlsTest && window.__scene, null, { timeout: 90000 });
await page.waitForTimeout(3000);

const all = new Map();
for (const [x, z] of SPOTS) {
  await page.evaluate(([x, z]) => { const l = window.__gameTest.live(); l.warpTo = { x, z }; l.day = 0.42; }, [x, z]);
  await page.waitForTimeout(4500);
  const found = await page.evaluate(async () => {
    const T = await import("/node_modules/.vite/deps/three.js");
    const H = window.__controlsTest.getHeight;
    const scene = window.__scene;
    const hero = window.__hero?.current;
    const out = [];
    const box = new T.Box3();
    const tmp = new T.Box3();
    const m4 = new T.Matrix4();
    const SKIP = /bird|cloud|sky|sun|moon|star|leaf|canopy|crown|roof|lamp|lantern|banner|flag|smoke|particle|spark|firefl|butterf|fish|balloon|kite|rope|wire|chain|zip|sign|bell|cable|arrow|drop|coin|fx|ring|shadow|halo|glow|beam|water|mist|fog/i;
    const desc = (o) => {
      let m = null;
      o.traverse((c) => { if (!m && c.isMesh) m = c; });
      if (!m) return "";
      const mat = Array.isArray(m.material) ? m.material[0] : m.material;
      return `${m.geometry?.type?.replace("Geometry", "") ?? "?"}/${mat?.color ? "#" + mat.color.getHexString() : "-"}/${m.geometry?.attributes?.position?.count ?? 0}v`;
    };
    const chain = (o) => { const n = []; let p = o; for (let i = 0; i < 6 && p && p !== scene; i++) { n.push(p.name || p.type); p = p.parent; } return n.join("<"); };
    const isUnder = (o, root) => { let p = o; while (p) { if (p === root) return true; p = p.parent; } return false; };
    const ground = (b) => {
      const xs = [b.min.x, (b.min.x + b.max.x) / 2, b.max.x];
      const zs = [b.min.z, (b.min.z + b.max.z) / 2, b.max.z];
      let lo = Infinity, hi = -Infinity;
      for (const x of xs) for (const z of zs) { const h = H(x, z); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      return [lo, hi];
    };
    const visit = (o, parentW) => {
      if (!o.visible) return;
      if (hero && o === hero) return;
      box.setFromObject(o, true);
      if (box.isEmpty()) return;
      const w = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
      if (o.isInstancedMesh && o.count > 0 && o.count < 4000) {
        o.geometry.computeBoundingBox();
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, m4);
          m4.premultiply(o.matrixWorld);
          tmp.copy(o.geometry.boundingBox).applyMatrix4(m4);
          const iw = Math.max(tmp.max.x - tmp.min.x, tmp.max.z - tmp.min.z);
          if (iw > 25 || iw < 0.05) continue;
          const [lo, hi] = ground(tmp);
          const gap = tmp.min.y - hi;
          if ((gap > 0.35 && tmp.min.y - hi < 6) || tmp.max.y < lo - 0.05) out.push({ kind: "inst", name: chain(o) + "#" + i, d: desc(o), h: +(tmp.max.y - tmp.min.y).toFixed(2), x: +((tmp.min.x + tmp.max.x) / 2).toFixed(1), z: +((tmp.min.z + tmp.max.z) / 2).toFixed(1), minY: +tmp.min.y.toFixed(2), ground: +hi.toFixed(2), gap: +gap.toFixed(2), w: +iw.toFixed(1) });
        }
        return;
      }
      if (w < 25 && parentW >= 25 && !SKIP.test(chain(o))) {
        const [lo, hi] = ground(box);
        const gap = box.min.y - hi;
        // Floating: lowest point clearly above the highest ground under it (but not sky-high décor).
        if (gap > 0.35 && gap < 6) out.push({ kind: "float", name: chain(o), d: desc(o), h: +(box.max.y - box.min.y).toFixed(2), uuid: o.uuid, x: +((box.min.x + box.max.x) / 2).toFixed(1), z: +((box.min.z + box.max.z) / 2).toFixed(1), minY: +box.min.y.toFixed(2), ground: +hi.toFixed(2), gap: +gap.toFixed(2), w: +w.toFixed(1) });
        else if (box.max.y < lo - 0.05) out.push({ kind: "buried", name: chain(o), d: desc(o), x: +((box.min.x + box.max.x) / 2).toFixed(1), z: +((box.min.z + box.max.z) / 2).toFixed(1), maxY: +box.max.y.toFixed(2), ground: +lo.toFixed(2), w: +w.toFixed(1) });
        return;
      }
      for (const c of o.children) visit(c, w);
    };
    for (const c of scene.children) visit(c, 1e9);
    return out;
  });
  // Drop anything that moves between two samples (birds, butterflies, NPCs, swinging props).
  await page.waitForTimeout(1500);
  const again = await page.evaluate(async (ids) => {
    const T = await import("/node_modules/.vite/deps/three.js");
    const r = {};
    const b = new T.Box3();
    window.__scene.traverse((o) => { if (ids.includes(o.uuid)) { b.setFromObject(o, true); r[o.uuid] = [b.min.x, b.min.y, b.min.z]; } });
    return r;
  }, found.filter((f) => f.uuid).map((f) => f.uuid));
  for (let i = found.length - 1; i >= 0; i--) {
    const f = found[i];
    if (!f.uuid) continue;
    const a = again[f.uuid];
    if (!a || Math.abs(a[1] - f.minY) > 0.02) found.splice(i, 1);
  }
  for (const f of found) {
    const key = `${f.kind}:${f.x},${f.z}`;
    if (!all.has(key)) all.set(key, { ...f, at: [x, z] });
  }
  console.log(`spot ${x},${z}: ${found.length} flags`);
}
const list = [...all.values()].sort((a, b) => (b.gap ?? 1) - (a.gap ?? 1));
for (const f of list) console.log(JSON.stringify(f));
console.log(`TOTAL ${list.length} flags, pageErrors ${errors.length}`);
await browser.close();
