import ts from "typescript"; import { readFileSync, writeFileSync, mkdtempSync } from "node:fs"; import { join } from "node:path"; import { tmpdir } from "node:os"; import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "v-"));
writeFileSync(join(dir, "s.mjs"), ts.transpileModule(readFileSync("src/game/world3d/island/islandShape.ts","utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const I = await import(pathToFileURL(join(dir, "s.mjs")).href);
for (const [x,z] of [[-700,700],[-760,610],[-140,925],[-20,900],[-60,990],[-790,-840],[-920,-720],[925,-440],[1040,-480],[1010,-560],[-975,-120],[-1120,-20]]) {
  const e=3, h=I.islandMacro(x,z); const sl=Math.hypot(I.islandMacro(x+e,z)-I.islandMacro(x-e,z), I.islandMacro(x,z+e)-I.islandMacro(x,z-e))/6;
  console.log(x,z,"h",h.toFixed(1),"slope",sl.toFixed(2),"coast",I.coastQ(x,z).toFixed(2),"core",I.coreKeep(x,z).toFixed(2), "lava", !!I.lavaAt(x,z));
}
