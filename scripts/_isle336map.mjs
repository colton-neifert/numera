// Run 336: ASCII map of the island (# land, . beach, ~ sea, o lake, * waystone).
import ts from "typescript"; import { readFileSync, writeFileSync, mkdtempSync } from "node:fs"; import { join } from "node:path"; import { tmpdir } from "node:os"; import { pathToFileURL } from "node:url";
const load = async (f, n) => { const dir = mkdtempSync(join(tmpdir(), n)); writeFileSync(join(dir, "s.mjs"), ts.transpileModule(readFileSync(f,"utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText); return import(pathToFileURL(join(dir, "s.mjs")).href); };
const I = await load("src/game/world3d/island/islandShape.ts", "a"); const W = await load("src/game/world3d/island/waystoneRules.ts", "b");
const S = 120;
for (let z = 4000; z >= -3200; z -= S * 1.6) { let row = ""; for (let x = -5000; x <= 4600; x += S) {
  const w = W.WAYSTONES.find((w) => Math.abs(w.x - x) < S / 2 && Math.abs(w.z - z) < S * 0.8);
  if (w) { row += "*"; continue; }
  const h = I.islandMacro(x, z); const q = I.coastQ(x, z);
  row += h < I.SEA_Y ? (q < 0.9 ? "o" : "~") : q > 0.86 ? "." : h > 90 ? "^" : "#"; }
  console.log(row); }
