// Run 150: NPC clipping + camera blocking around Oakstead. Walks the hero (held W) from several spots, samples every
// 250 ms: villagers standing inside a solid (npcSolidAt: the hero's own outdoor collision), villagers on the camera-to-hero
// ray (within 0.45 m of the segment), villagers crowding the hero (< 1.2 m). PORT=8097 TAG=before node screenshots/_r150npc.mjs
import { boot } from "./_r26lib.mjs";
import fs from "fs";
const TAG = process.env.TAG || "now";
const { browser, page, L, errors } = await boot("low", { width: 1024, height: 768 });
await page.waitForTimeout(4000);
await L(async () => { const D = await import("/src/game/dialogue.ts"); window.__indoor = new Set(D.NPCS.filter((n) => n.indoor || n.kind && n.kind !== "person").map((n) => n.id)); window.__posted = new Set(D.NPCS.filter((n) => n.stay).map((n) => n.id)); });
const route = [[14, -58, 0], [0, -100, 0], [0, -122, 1.6], [12, -118, 3.1], [-13, -92, 4.7], [20, -138, 0], [-18, -128, 1.6], [36, -74, 3.1], [6, -70, 4.7], [-6, -140, 3.1]];
const tot = { samples: 0, clip: 0, block: 0, crowd: 0 }; const clipLog = {}; const blockLog = {}; let shotClip = 0, shotBlock = 0;
for (const [x, z, yaw] of route) {
  await L(([x, z, yaw]) => { const l = window.__gameTest.live(); l.house = null; l.warpTo = { x, z }; l.yaw = yaw; }, [x, z, yaw]);
  await page.waitForTimeout(1800);
  await page.keyboard.down("w");
  for (let i = 0; i < 14; i++) {
    await page.waitForTimeout(250);
    const s = await L(() => {
      const l = window.__gameTest.live(); const cam = window.__three.camera.position; const hx = l.x, hy = l.y + 1.3, hz = l.z;
      const out = { clip: [], block: [], crowd: 0 };
      for (const [id, p] of Object.entries(l.npcPos)) {
        if (!p || window.__indoor.has(id) || l.house) continue;
        const posted = window.__posted.has(id) || id.startsWith("keep-");
        const r = posted ? null : window.__npcSolid?.(p.x, p.z); if (r) out.clip.push({ id, x: +p.x.toFixed(1), z: +p.z.toFixed(1), push: +Math.hypot(r.x - p.x, r.z - p.z).toFixed(2) });
        const dh = Math.hypot(p.x - hx, p.z - hz); if (dh < 1.2) out.crowd++;
        // camera -> hero head segment (xz + y at ~1.1 m body height)
        const vx = hx - cam.x, vy = hy - cam.y, vz = hz - cam.z; const L2 = vx * vx + vy * vy + vz * vz;
        const py = (window.__gameTest.live().npcY?.[id] ?? hy - 0.2);
        const t = ((p.x - cam.x) * vx + (py - cam.y) * vy + (p.z - cam.z) * vz) / L2;
        if (t > 0.05 && t < 0.93) { const qx = cam.x + vx * t, qz = cam.z + vz * t; if (Math.hypot(p.x - qx, p.z - qz) < 0.45) out.block.push(id); }
      }
      return out;
    });
    tot.samples++; if (s.clip.length) tot.clip++; if (s.block.length) tot.block++; if (s.crowd) tot.crowd++;
    for (const c of s.clip) clipLog[c.id] = c; for (const b of s.block) blockLog[b] = (blockLog[b] || 0) + 1;
    if (s.clip.length && shotClip < 3) { shotClip++; await page.screenshot({ path: `screenshots/run150/${TAG}-clip-${shotClip}.png` }); fs.writeFileSync(`screenshots/run150/${TAG}-clip-${shotClip}.txt`, JSON.stringify(s.clip)); }
    if (s.block.length && shotBlock < 3) { shotBlock++; await page.screenshot({ path: `screenshots/run150/${TAG}-block-${shotBlock}.png` }); fs.writeFileSync(`screenshots/run150/${TAG}-block-${shotBlock}.txt`, JSON.stringify(s.block)); }
    if (i === 7) await page.keyboard.press("a");
  }
  await page.keyboard.up("w");
}
const res = `${TAG}: samples ${tot.samples}, frames with a villager inside a solid ${tot.clip} (${(100 * tot.clip / tot.samples).toFixed(1)}%), frames with a villager on the camera ray ${tot.block} (${(100 * tot.block / tot.samples).toFixed(1)}%), frames with a villager < 1.2 m ${tot.crowd}\nclipping: ${JSON.stringify(clipLog)}\nblocking: ${JSON.stringify(blockLog)}\nerrors: ${errors.length}`;
console.log(res); fs.writeFileSync(`screenshots/run150/${TAG}.txt`, res + "\n");
await browser.close();
