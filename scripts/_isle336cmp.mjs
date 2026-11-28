// Run 336: compare island heights old (HEAD) vs new at many old-island points.
import ts from "typescript"; import { readFileSync, writeFileSync, mkdtempSync } from "node:fs"; import { join } from "node:path"; import { tmpdir } from "node:os"; import { pathToFileURL } from "node:url";
const load = async (f, n) => { const dir = mkdtempSync(join(tmpdir(), n)); writeFileSync(join(dir, "s.mjs"), ts.transpileModule(readFileSync(f,"utf8"), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText); return import(pathToFileURL(join(dir, "s.mjs")).href); };
const A = await load(process.env.OLD || "/tmp/islandShape_old.ts", "a"); const B = await load("src/game/world3d/island/islandShape.ts", "b");
let n=0, diff=0, worst=0, wp=null; const big=[];
for (let x=-1700;x<=1750;x+=25) for (let z=-1750;z<=1500;z+=25) { const qa=A.coastQ(x,z); if (qa>1.0) continue; n++; const d=Math.abs(A.islandMacro(x,z)-B.islandMacro(x,z)); if (d>0.05){diff++; if (d>2) big.push([x,z,d.toFixed(1),qa.toFixed(2)]);} if(d>worst){worst=d;wp=[x,z,qa];} }
console.log("old land pts", n, "changed>5cm", diff, "worst", worst.toFixed(2), wp, "big(>2m)", big.length);
const byQ = {}; for (const b of big) { const k = b[3] < 0.86 ? "inland" : "coast"; byQ[k]=(byQ[k]||0)+1; } console.log(byQ, big.filter(b=>b[3]<0.86).slice(0,10));
