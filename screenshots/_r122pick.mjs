// Run 122: raycast pick from a _r122eye view. VIEW=[tx,tz,dist,bearing,height] PIX=[[px,py]] on the 960x640 still.
import { boot } from "./_r26lib.mjs";
const [tx, tz, d, bd, h] = JSON.parse(process.env.VIEW);
const PIX = JSON.parse(process.env.PIX);
const { browser, page, L } = await boot("high", { width: 640, height: 480 });
await L(async () => { const f = await import("/src/game/world3d/field.ts"); window.__H = f.heightAt; });
const b = (bd * Math.PI) / 180, ex = tx - Math.sin(b) * d, ez = tz - Math.cos(b) * d;
await L(([x, z]) => { const l = window.__gameTest.live(); l.god = true; window.__hold = [x, z];
  const f = () => { const l = window.__gameTest.live(); l.x = window.__hold[0]; l.z = window.__hold[1]; requestAnimationFrame(f); }; f(); }, [ex + Math.cos(b) * 4, ez - Math.sin(b) * 4]);
await page.waitForTimeout(15000);
const r = await L(async ([ex, ez, tx, tz, h, PIX]) => {
  const THREE = await import("/node_modules/.vite/deps/three.js");
  const { scene } = window.__three; const Hf = window.__H;
  const cam = new THREE.PerspectiveCamera(55, 960 / 640, 0.1, 1500);
  cam.position.set(ex, Hf(ex, ez) + h, ez); cam.lookAt(tx, Hf(tx, tz) + 1, tz); cam.updateMatrixWorld();
  scene.updateMatrixWorld(true);
  const rc = new THREE.Raycaster(); const out = [];
  for (const [px, py] of PIX) {
    rc.setFromCamera(new THREE.Vector2((px / 960) * 2 - 1, -(py / 640) * 2 + 1), cam);
    const hits = rc.intersectObjects(scene.children, true).filter((x) => x.object.visible && x.object.isMesh).slice(0, 2);
    out.push([px, py, hits.map((x) => { const o = x.object; const ch = []; for (let p = o.parent; p && ch.length < 5; p = p.parent) ch.push(p.name || p.type);
      return { p: [x.point.x, x.point.y, x.point.z].map((v) => +v.toFixed(1)), geo: o.geometry.type, params: o.geometry.parameters, col: o.material?.color?.getHexString?.(), inst: !!o.isInstancedMesh, chain: ch.join("<") }; })]);
  }
  return out;
}, [ex, ez, tx, tz, h, PIX]);
for (const x of r) console.log(JSON.stringify(x));
await browser.close();
