import ts from "typescript"; import { readFileSync, writeFileSync, mkdtempSync } from "node:fs"; import { join } from "node:path"; import { tmpdir } from "node:os"; import { pathToFileURL } from "node:url";
const dir = mkdtempSync(join(tmpdir(), "v-"));
writeFileSync(join(dir, "s.mjs"), ts.transpileModule(readFileSync("src/game/world3d/island/islandShape.ts","utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
const I = await import(pathToFileURL(join(dir, "s.mjs")).href);
const V = I.VOLCANO;
console.log("mid", I.volcanoW(-770,700), I.islandLush(-770,700,I.islandMacro(-770,700)));
// walkability: for each angle, march from r down to crater; max rise per 1.5m step
let best=[];
for (let a=0;a<Math.PI*2;a+=Math.PI/36){ let worst=0; for(let d=V.r; d>V.crater+2; d-=1.5){ const h0=I.islandMacro(V.x+Math.cos(a)*d,V.z+Math.sin(a)*d), h1=I.islandMacro(V.x+Math.cos(a)*(d-1.5),V.z+Math.sin(a)*(d-1.5)); worst=Math.max(worst,(h1-h0)/1.5);} best.push([a.toFixed(2),worst.toFixed(2)]); }
console.log(best.filter(b=>b[1]<1.6).length, "of", best.length, "radial lines walkable;", JSON.stringify(best.slice(0,72).map(b=>b[1])));
console.log("crags", I.volcanoCrags().length, "rim", Math.max(...[0,1,2,3,4,5].map(i=>I.islandMacro(V.x+Math.cos(i)*V.crater,V.z+Math.sin(i)*V.crater))), "lake", I.craterLakeY());
