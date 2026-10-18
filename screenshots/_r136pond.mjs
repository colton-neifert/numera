import { boot } from "./_r26lib.mjs";
const { browser, L } = await boot("low", { width: 320, height: 240 });
const r = await L(async () => {
  const ent = performance.getEntriesByType("resource").map((e) => e.name);
  const f = await import(ent.filter((n) => n.includes("/src/game/world3d/field.ts")).pop());
  const S = f.wildPondY(); const o = ["water " + S.toFixed(2)];
  for (let d = -24; d <= 24; d += 2) { const x = 268 + d, z = -448; const g = f.fieldHeight(x, z);
    o.push(`d ${d} gnd ${g.toFixed(2)} depth ${(S - g).toFixed(2)} ${f.pondU(x, z) > 0.62 ? "SWIM" : f.standingInWater(x, z) ? "wade" : "dry"}`); }
  return o.join("\n");
});
console.log(r); await browser.close();
