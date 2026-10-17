import { boot } from "../run55/_lib.mjs";
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 }, true);
await L((p) => { window.__gameTest.live().warpTo = p; }, { x: 0, z: -100 });
await page.waitForTimeout(16000);
const r = await page.evaluate(() => new Promise((res) => {
  const gl = window.__gl; const rbd = gl.renderBufferDirect.bind(gl); const seen = [];
  gl.renderBufferDirect = (c, s, g, m, o, gr) => { seen.push(o); return rbd(c, s, g, m, o, gr); };
  requestAnimationFrame(() => { seen.length = 0; requestAnimationFrame(() => {
    gl.renderBufferDirect = rbd;
    const npc = (o) => { for (let p = o; p; p = p.parent) if (/^npc-/.test(p.name)) return p.name; return null; };
    let npcCalls = 0; const npcSet = new Set(); const sig = {}; const anc = {};
    for (const o of seen) {
      const n = npc(o); if (n) { npcCalls++; npcSet.add(n); continue; }
      const g = o.geometry; const pr = g.parameters ? Object.values(g.parameters).map((v) => (typeof v === "number" ? +v.toFixed(2) : "")).join(",") : "";
      const col = o.material?.color ? o.material.color.getHexString() : "";
      const k = `${g.type}(${pr}) #${col}`; sig[k] = (sig[k] || 0) + 1;
      // nearest ancestor with >= 20 mesh descendants: its child count & world pos, as a cluster key
      let p = o.parent, depth = 0; while (p && depth < 8) { if (p.children.length >= 6) break; p = p.parent; depth++; }
      const V = o.position.constructor; const w = p ? p.getWorldPosition(new V()) : new V();
      const ak = `${p?.type}[${p?.children.length}]@${Math.round(w.x)},${Math.round(w.z)}`; anc[ak] = (anc[ak] || 0) + 1;
    }
    const top = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n);
    const geoShare = {}; for (const o of seen) { geoShare[o.geometry.uuid] = (geoShare[o.geometry.uuid] || 0) + 1; }
    const shared = Object.values(geoShare).filter((v) => v > 1).reduce((a, b) => a + b, 0);
    res({ total: seen.length, npcCalls, npcs: npcSet.size, sigTop: top(sig, 25), ancTop: top(anc, 15), sameGeoCalls: shared, uniqueGeos: Object.keys(geoShare).length });
  }); });
}));
console.log(JSON.stringify(r, null, 1));
await browser.close();
