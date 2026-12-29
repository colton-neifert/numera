// NUM-165: hill villagers' normal errands stay out of water.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
const root = new URL("..", import.meta.url).pathname;

let cached;
function result() {
if (cached) return cached;
  const raw = execFileSync(process.execPath, ["--input-type=module", "-e", "\nglobalThis.location ??= { search: \"\", href: \"http://localhost/\", pathname: \"/\" };\nglobalThis.window = globalThis;\nglobalThis.dispatchEvent ??= () => true;\nglobalThis.addEventListener ??= () => {};\nglobalThis.removeEventListener ??= () => {};\nglobalThis.document ??= { addEventListener() {}, removeEventListener() {}, createElement() { return { getContext() { return null; }, style: {}, setAttribute() {}, removeAttribute() {} }; }, body: { appendChild() {} } };\nconst mem={};globalThis.localStorage={getItem:k=>mem[k]??null,setItem:(k,v)=>mem[k]=String(v),removeItem:k=>delete mem[k],clear(){}};\nconst {createServer}=await import(process.cwd()+\"/node_modules/vite/dist/node/index.js\");\nconst server=await createServer({configFile:false,root:process.cwd(),resolve:{alias:{\"@\":process.cwd()+\"/src\"}},server:{middlewareMode:true,hmr:false,ws:false,watch:null},appType:\"custom\",logLevel:\"error\"});\nconsole.warn=()=>{};\nconst D=await server.ssrLoadModule(\"/src/game/dialogue.ts\");\nconst F=await server.ssrLoadModule(\"/src/game/world3d/field.ts\");\nconst O=await server.ssrLoadModule(\"/src/game/world3d/oakHill.ts\");\nconst E=await server.ssrLoadModule(\"/src/game/world3d/npcLife.ts\");\nconst L=await server.ssrLoadModule(\"/src/game/world3d/live.ts\");\nconst S=await server.ssrLoadModule(\"/src/game/store.ts\");\n\nconst wet=(x,z)=>F.standingInWater(x,z)&&!F.onStreamBridge(x,z)&&!F.onDrawbridge(x,z)&&!F.onKeepBridge(x,z);\nfunction crossing(a,b){\n const n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/0.2));\n for(let k=0;k<=n;k++){\n  const x=a.x+(b.x-a.x)*k/n,z=a.z+(b.z-a.z)*k/n;\n  if(wet(x,z))return {x,z};\n }\n return null;\n}\nconst bad=[],people=new Set(),rookSpots=[];\nlet rookChecks=0;\nfor(const defeated of [false,true]){\n S.useGame.setState({defeated:{meadow:defeated?[\"rook\"]:[]}});\n for(const bell of [0,1]){\n  L.live.bellT=bell;\n  for(const n of D.NPCS){\n   if(n.world!==\"meadow\"||n.indoor||(n.kind&&n.kind!==\"person\"))continue;\n   if(Math.hypot(n.x-O.OAK_HILL.x,n.z-O.OAK_HILL.z)>O.OAK_HILL.r)continue;\n   people.add(n.id);\n   const home={x:n.x,z:n.z};\n   let prev=home;\n   const first=prev;\n   for(let q=0;q<96;q++){\n    L.live.day=L.dayFromHour(q/4);\n    const e=E.npcErrand(n.id,n.x,n.z);\n    if(n.id===\"rook\"){rookChecks++;if(e)rookSpots.push(e);}\n    if(!e)continue;\n    const c=crossing(home,e)||crossing(prev,e);\n    if(c)bad.push({id:n.id,defeated,bell,time:q/4,from:prev,to:e,water:c});\n    prev=e;\n   }\n   const c=crossing(prev,first);\n   if(c)bad.push({id:n.id,water:c});\n  }\n }\n}\nconst hester=D.NPCS.find(n=>n.id===\"hester\");\nconsole.log(\"RESULT \"+JSON.stringify({hester:{x:hester.x,z:hester.z,wet:F.standingInWater(hester.x,hester.z)},bad:bad.slice(0,12),badCount:bad.length,people:people.size,rookChecks,\n rookWest:rookSpots.every(p=>p.x<57),rookVariety:new Set(rookSpots.map(p=>p.x.toFixed(1))).size}));\nprocess.exit(0);\n"], { cwd: root, encoding: "utf8", maxBuffer: 1 << 24 });
  const out = JSON.parse(raw.split("\n").find((l) => l.startsWith("RESULT ")).slice(7));
  cached = out;
  return out;
}
test("NUM-165: Rook and every other hill villager stay out of water on normal errands at every hour", () => {
  const out = result();
  assert.equal(out.rookChecks, 96 * 4);
  assert.ok(out.people > 10);
  assert.deepEqual(out.bad, [], JSON.stringify(out.bad));
  assert.equal(out.rookWest, true);
  assert.ok(out.rookVariety > 1, "Rook still walks during the day");
});

test("NUM-165: Hester stands on dry ground a short step from her old spot on the Veil island", () => {
  const h = result().hester;
  assert.equal(h.wet, false);
  assert.ok(Math.hypot(h.x + 328, h.z + 150) < 2);
});
