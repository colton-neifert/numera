// Run 336 ISLAND_SIZE probe: pine counts, coast extents.
import ts from "typescript"; import { readFileSync, writeFileSync, mkdtempSync } from "node:fs"; import { join } from "node:path"; import { tmpdir } from "node:os"; import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "v-"));
writeFileSync(join(dir, "s.mjs"), ts.transpileModule(readFileSync("src/game/world3d/island/islandShape.ts","utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const I = await import(pathToFileURL(join(dir, "s.mjs")).href);
console.log("pines hi", I.islandPines(I.islandMacro, false).length, "lite", I.islandPines(I.islandMacro, true).length);
let minx=1e9,maxx=-1e9,minz=1e9,maxz=-1e9, land=0;
for (let x=-6000;x<=6000;x+=50) for (let z=-6000;z<=6000;z+=50) { if (I.coastQ(x,z) < 1) { land++; minx=Math.min(minx,x);maxx=Math.max(maxx,x);minz=Math.min(minz,z);maxz=Math.max(maxz,z);} }
console.log("land extents x", minx, maxx, "z", minz, maxz, "area km2", (land*2500/1e6).toFixed(1));
