import { boot } from "../run55/_lib.mjs";
import fs from "node:fs";
const tag = process.argv[2] || "before";
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 }, true);
await L(() => {
  const gl = window.__gl; const rbd = gl.renderBufferDirect.bind(gl); window.__tally = null;
  const keyOf = (o) => { let p = o; const parts = []; while (p && parts.length < 2) { if (p.name) parts.push(p.name); p = p.parent; } return parts.join("<") || "(unnamed " + o.geometry.type + ")"; };
  gl.renderBufferDirect = (camera, scene, geometry, material, object, group) => {
    const t = window.__tally; if (t) {
      const shadow = camera !== window.__cam; const tri = ((geometry.index ? geometry.index.count : geometry.attributes.position?.count || 0) / 3) * (object.isInstancedMesh ? object.count : 1);
      t.calls++; if (shadow) t.shadowCalls++; t.tris += tri; if (object.userData.parts) { t.mergedDraws++; t.saved += object.userData.parts - 1; }
      const k = (shadow ? "[sh] " : "") + keyOf(object); const e = t.by[k] || (t.by[k] = { calls: 0, tris: 0 }); e.calls++; e.tris += tri;
      if (!shadow) t.objs.push({ tri: Math.round(tri), k: keyOf(object), type: geometry.type, n: object.isInstancedMesh ? object.count : 1 });
      t.mats.add(material.uuid); t.geos.add(geometry.uuid);
    }
    return rbd(camera, scene, geometry, material, object, group);
  };
});
const one = () => page.evaluate(() => new Promise((res) => {
  const gl = window.__gl; gl.info.autoReset = false;
  requestAnimationFrame(() => { gl.info.reset(); window.__tally = { mergedDraws: 0, saved: 0, calls: 0, shadowCalls: 0, tris: 0, by: {}, objs: [], mats: new Set(), geos: new Set() };
    requestAnimationFrame(() => { const t = window.__tally; window.__tally = null; const r = gl.info.render, m = gl.info.memory;
      const by = Object.entries(t.by).sort((a, b) => b[1].calls - a[1].calls).slice(0, 8).map(([k, v]) => `${k}: ${v.calls} calls ${Math.round(v.tris)} tris`);
      const byTri = Object.entries(t.by).sort((a, b) => b[1].tris - a[1].tris).slice(0, 5).map(([k, v]) => `${k}: ${Math.round(v.tris)} tris ${v.calls} calls`);
      t.objs.sort((a, b) => b.tri - a.tri);
      gl.info.autoReset = true;
      res({ mergedDraws: t.mergedDraws, saved: t.saved, calls: r.calls, tris: r.triangles, shadowCalls: t.shadowCalls, uniqMats: t.mats.size, uniqGeos: t.geos.size, geosMem: m.geometries, tex: m.textures, progs: gl.info.programs?.length, byCalls: by, byTris: byTri, top5: t.objs.slice(0, 5) });
    }); });
}));
const spots = [["spawn", null], ["oakstead", { x: 0, z: -100 }], ["oakstead-gate", { x: 0, z: -40 }], ["castle", { x: 0, z: -14 }], ["temple", "cavern"]];
const out = {};
const pick = (process.env.SPOTS || "").split(",").filter(Boolean);
for (const [name, where] of spots) {
  if (pick.length && !pick.includes(name)) continue;
  if (typeof where === "string") { await L((w) => window.__gameTest.enter(w), where); await page.waitForTimeout(20000); }
  else if (where) { await L((p) => { window.__gameTest.live().warpTo = p; }, where); await page.waitForTimeout(+process.env.SETTLE || 16000); }
  else await page.waitForTimeout(8000);
  const s = []; const NS = +process.env.NS || 5; for (let i = 0; i < NS; i++) { s.push(await one()); await page.waitForTimeout(400); }
  const mid = Math.floor(s.length / 2); const med = (f) => s.map(f).sort((a, b) => a - b)[mid];
  const last = s[mid];
  out[name] = { calls: med((x) => x.calls), tris: med((x) => x.tris), shadowCalls: med((x) => x.shadowCalls), all: s.map((x) => x.calls), ...last, byCalls: last.byCalls, byTris: last.byTris, top5: last.top5 };
  console.log(name, "saved", med((x) => x.saved), "mergedDraws", med((x) => x.mergedDraws), "calls", out[name].calls, "tris", out[name].tris, "shadow", out[name].shadowCalls, "samples", s.map((x) => x.calls).join(","), "mats", last.uniqMats, "tex", last.tex, "progs", last.progs);
  await page.screenshot({ path: `screenshots/run66/${tag}-${name}.png` });
}
fs.writeFileSync(`screenshots/run66/${tag}${pick.length ? "-" + pick.join("-") : ""}.json`, JSON.stringify(out, null, 1));
console.log("ERR", errors.slice(0, 3));
await browser.close();
