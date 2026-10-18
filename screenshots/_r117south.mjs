// Run 117: ground heights and colliders around the south trail / canyon north wall (x -206..-170, z -250..-300).
import { boot } from "./_r26lib.mjs";
const { browser, page, L } = await boot("low", { width: 480, height: 360 });
const out = await L(async () => { const ent = performance.getEntriesByType("resource").map((r) => r.name);
  const imp = (f) => import(ent.filter((n) => n.includes("/src/game/world3d/" + f)).pop() || "/src/game/world3d/" + f);
  const F = await imp("field.ts"), C = await imp("canyonData.ts"), R = await imp("ridgeData.ts");
  const rows = [];
  for (let z = -250; z >= -300; z -= 2) { const r = [z]; for (const x of [-206, -200, -196, -190, -184, -180, -176]) { const b = C.collideCanyon(x, z, false) ? "#" : R.collideRidge ? (R.collideRidge(x, z) ? "r" : "") : ""; r.push(F.heightAt(x, z).toFixed(1) + b); } rows.push(r.join("\t")); }
  return rows.join("\n"); });
console.log("z\t-206\t-200\t-196\t-190\t-184\t-180\t-176\n" + out);
await browser.close();
