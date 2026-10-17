import { boot } from "../run55/_lib.mjs";
const { browser, page, errors, L } = await boot("high", { width: 1024, height: 768 }, true);
await L((p) => { window.__gameTest.live().warpTo = p; }, { x: 0, z: -100 });
await page.waitForTimeout(12000);
const r = await L(() => {
  const npcs = []; window.__scene.traverse((o) => { if (/^npc-/.test(o.name)) npcs.push(o); });
  const sig = (m) => { const a = m.material; return [a.type, a.color?.getHexString(), a.flatShading ? "F" : "", a.map ? "map" : "", a.transparent ? "T" : "", a.side, m.castShadow ? "C" : ""].join("/"); };
  const out = [];
  for (const n of npcs.slice(0, 3)) {
    const head = n.getObjectByName("heroHead"); if (!head) continue;
    const lines = [];
    const walk = (g, d) => { let meshes = 0; g.traverse((o) => { if (o.isMesh) meshes++; }); const sigs = {}; g.children.forEach((c) => { if (c.isMesh) { const k = sig(c); sigs[k] = (sigs[k] || 0) + 1; } });
      lines.push(`${"  ".repeat(d)}${g.type}${g.name ? " " + g.name : ""} meshes=${meshes} directMeshSigs=${JSON.stringify(sigs)} rot=${g.rotation.toArray().slice(0,3).map(v=>(+v).toFixed(2))}`);
      if (d < 4) g.children.forEach((c) => { if (!c.isMesh) walk(c, d + 1); }); };
    walk(head, 0); out.push(n.name + "\n" + lines.join("\n"));
  }
  return out.join("\n\n");
});
console.log(r);
await browser.close();
