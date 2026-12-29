import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const child = "\nimport { createRequire } from \"node:module\";\nimport { mkdtempSync, rmSync } from \"node:fs\";\nimport { tmpdir } from \"node:os\";\nimport { join } from \"node:path\";\n\nglobalThis.location ??= { search: \"\", href: \"http://localhost/\", pathname: \"/\" };\nglobalThis.window = globalThis;\nglobalThis.dispatchEvent ??= () => true;\nglobalThis.addEventListener ??= () => {};\nglobalThis.removeEventListener ??= () => {};\nglobalThis.document ??= { addEventListener() {}, removeEventListener() {}, createElement() { return { getContext() { return null; }, style: {}, setAttribute() {}, removeAttribute() {} }; }, body: { appendChild() {} } };\nconst mem={};globalThis.localStorage={getItem:k=>mem[k]??null,setItem:(k,v)=>mem[k]=String(v),removeItem:k=>delete mem[k],clear(){}};\n\nconst root=process.cwd();\nconst req=createRequire(root+\"/package.json\");\nconst cacheDir=mkdtempSync(join(tmpdir(),\"rest-contact-\"));\nconst {createServer}=await import(root+\"/node_modules/vite/dist/node/index.js\");\nconst s=await createServer({root,configFile:false,cacheDir,resolve:{tsconfigPaths:true},server:{middlewareMode:true,hmr:false,ws:false,watch:null},appType:\"custom\",logLevel:\"error\"});\nconsole.warn=()=>{};\ntry {\nconst f=await s.ssrLoadModule(\"/src/game/world3d/people/folkRig.tsx\");\nconst THREE=req(\"three\");\nconst J=f.FOLK_BONES, PARENT=f.FOLK_PARENT, FOLK_K=f.FOLK_SCALE;\nfunction makeRig(spec) {\n const built=f.buildFolk(spec);\n const bones=built.rest.map((p,j)=>{const b=new THREE.Bone(); b.position.copy(p); if(PARENT[j]>=0)b.position.sub(built.rest[PARENT[j]]); return b;});\n bones.forEach((b,j)=>{if(PARENT[j]>=0)bones[PARENT[j]].add(b);});\n const skel=new THREE.Skeleton(bones, built.rest.map(p=>new THREE.Matrix4().makeTranslation(-p.x,-p.y,-p.z)));\n const place=new THREE.Group(); place.add(bones[0]);\n const K=FOLK_K*spec.scale; place.scale.setScalar(K);\n const meshes=[];\n for(const [m,g] of Object.entries(built.geos)){const mesh=new THREE.SkinnedMesh(g,new THREE.MeshBasicMaterial());mesh.bind(skel,new THREE.Matrix4());place.add(mesh);meshes.push(mesh);}\n for(const j of [J.mouth,J.mSmile,J.mFrown,J.mO]) bones[j].scale.setScalar(j===J.mouth?1:1e-4);\n bones[J.openL].scale.setScalar(1e-4); bones[J.openR].scale.setScalar(1e-4);\n const reset=()=>{bones[0].quaternion.identity();place.position.set(0,-built.soleY*K+.005,0);place.quaternion.identity();};\n reset();\n return {built,bones,place,meshes,K,reset,skel};\n}\nfunction points(r) {\n let top=r.place; while(top.parent) top=top.parent; top.updateMatrixWorld(true); r.skel.update();\n const out=[];\n for(const m of r.meshes){\n   const p=m.geometry.attributes.position;\n   let root=m; while(root.parent) root=root.parent;\n   // skinned vertices use mesh.matrixWorld\n   for(let i=0;i<p.count;i++){\n     const v=new THREE.Vector3();\n     m.getVertexPosition(i,v);\n     v.applyMatrix4(m.matrixWorld);\n     out.push(v);\n   }\n }\n return out;\n}\n\nconst sp=await s.ssrLoadModule(\"/src/game/world3d/people/folkSpec.ts\");\nconst rules=await s.ssrLoadModule(\"/src/game/world3d/npcLifeRules.ts\");\nconst field=await s.ssrLoadModule(\"/src/game/world3d/field.ts\");\nconst rc=await s.ssrLoadModule(\"/src/game/world3d/people/restContact.ts\");\nconst cases=[];\nconst look={tunic:\"#8c5238\",hair:\"#5a3a22\",skin:\"#e2b28a\",pants:\"#4e4234\",boots:\"#333333\",kit:\"sweater\"};\nfor(const [size,extra,kid] of [[\"child\",{},true],[\"normal\",{},false],[\"large\",{size:1.3,build:\"heavy\",wide:1.15},false]]){\n const spec=sp.folkSpec({...look,...extra},\"rest-test-\"+size,kid,\"villager\");\n for(const kind of [\"fire\",\"nap\",\"bed\"]){\n   for(const [slope,ground] of [[\"flat\",()=>0],[\"sloped\",(x,z)=>.08*x-.06*z]]){\n     cases.push({name:size+\"-\"+kind+\"-\"+slope,size,kind,slope,spec,x:0,z:0,yaw:.6,ground});\n   }\n }\n for(const [name,fx,fz,x,z] of [[\"oak\",72,-292,74.1,-291.2],[\"pond\",-90,-169,-88,-168.3]]){\n   const st=rules.createLoungerState(fx,fz,x,z,0,0,true);\n   cases.push({name:size+\"-\"+name,size,kind:\"fire\",slope:name,spec,x,z,fx,fz,yaw:st.yaw+.55,ground:field.heightAt});\n }\n}\nconst results=[];\nfor(const c0 of cases){\n const r=makeRig(c0.spec);\n const outer=new THREE.Group(), lift=new THREE.Group();\n const middle=c0.kind===\"bed\"?new THREE.Group():outer;\n if(middle!==outer) outer.add(middle);\n middle.add(lift); lift.add(r.place);\n const c=rc.createRestContact(c0.kind,{current:outer});\n c.place=r.place;c.K=r.K;c.soleY=r.built.soleY;\n const t0=performance.now();\n c.table=rc.restTable(r.built,PARENT,r.K,c0.kind);\n const ms=performance.now()-t0;\n const row=[];let nearest=Infinity;\n for(const u of [0,.1,.2,.3,.4,.5,.6,.7,.8,.9,1]){\n  rc.beginRestFrame(c,r.place);\n  r.reset();\n  for(const j of [1,2,3,4,5,6,7,8,9,10,11,12,13,14]) r.bones[j].quaternion.identity();\n  const terrain=c0.kind!==\"bed\";\n  const y=terrain?c0.ground(c0.x,c0.z):rc.COTTAGE_MATTRESS_TOP;\n  outer.position.set(c0.x,y,c0.z);\n  outer.rotation.set(0,c0.yaw,0);\n  if(c0.kind===\"nap\") outer.rotation.set(0,0,rules.smoothStep(Math.max(0,(u-.4)/.6))*Math.PI/2);\n  if(c0.kind===\"bed\"){middle.rotation.set(-u*Math.PI*.48,0,0);middle.position.set(0,u*.14,u*.35);}\n  c.active=u>0;c.u=u;\n  if(terrain)rc.setRestGround(c,c0.x,c0.z,c0.yaw,c0.ground);else{c.surfaceY=y;c.yaw=c0.yaw;c.shiftZ=u*.35;}\n  if(c.active)rc.applyRestLimbs(c0.kind,u,r.bones,0,r.built.rest);\n  rc.resolveRestContact(c);\n  let lo=Infinity;\n  for(const v of points(r)){lo=Math.min(lo,v.y-(terrain?c0.ground(v.x,v.z):y));if(c0.fx!==undefined)nearest=Math.min(nearest,Math.hypot(v.x-c0.fx,v.z-c0.fz));}\n  row.push({u,gap:lo});\n }\n results.push({name:c0.name,kind:c0.kind,size:c0.size,slope:c0.slope,row,nearest:Number.isFinite(nearest)?nearest:null,cached:c.table===rc.restTable(r.built,PARENT,r.K,c0.kind)});\n  // Returning to standing restores the original visual transform.\n  rc.beginRestFrame(c,r.place); r.reset();\n  const before=r.place.position.clone();\n  c.active=false; rc.resolveRestContact(c);\n  if(r.place.position.distanceTo(before)>1e-8) throw new Error(\"standing pose not restored\");\n\n}\n\nconst fs=await import(\"node:fs\");\nconst sources={\n free:fs.readFileSync(root+\"/src/game/world3d/freeNpcLife.tsx\",\"utf8\"),\n curious:fs.readFileSync(root+\"/src/game/world3d/curious.tsx\",\"utf8\"),\n bed:fs.readFileSync(root+\"/src/game/world3d/BedRoutines.tsx\",\"utf8\"),\n rig:fs.readFileSync(root+\"/src/game/world3d/people/folkRig.tsx\",\"utf8\"),\n};\nfs.writeSync(3,JSON.stringify({results,mattress:rc.COTTAGE_MATTRESS_TOP,integration:{\n free:sources.free.includes('createRestContact(\"fire\", bodyG)'),\n curious:sources.curious.includes('createRestContact(\"nap\", body)'),\n bed:sources.bed.includes('createRestContact(\"bed\", rootRef)') && sources.bed.includes(\"floorY + COTTAGE_MATTRESS_TOP\"),\n rig:sources.rig.includes(\"resolveRestContact(resting)\"),\n}}));\n} finally { await s.close(); rmSync(cacheDir,{recursive:true,force:true}); }\nprocess.exit(0);\n";
let cached;
function result() {
  if (!cached) {
    const out = spawnSync(process.execPath, ["--input-type=module", "-e", child], {
      cwd: root, encoding: "utf8", maxBuffer: 16 << 20, stdio: ["ignore", "pipe", "pipe", "pipe"],
    });
    assert.equal(out.status, 0, (out.stderr || "") + (out.stdout || ""));
    cached = JSON.parse(out.output[3]);
  }
  return cached;
}

test("child, normal and large villagers rest on the ground, by fires and in beds at every stage", () => {
  const { results } = result();
  assert.equal(results.length, 24);
  const failures = [];
  for (const r of results) {
    for (const { u, gap } of r.row) {
      if (u === 0) continue; // ordinary standing animation before lying down
      if (!Number.isFinite(gap) || gap < -0.04 || gap > 0.05) {
        failures.push(r.name + " u=" + u + " gap=" + (gap * 100).toFixed(1) + " cm");
      }
    }
  }
  assert.deepEqual(failures, []);
});

test("resting heights are cached per body and campfire villagers stay clear of the fire", () => {
  for (const r of result().results) {
    assert.equal(r.cached, true, r.name);
    if (r.nearest !== null) assert.ok(r.nearest > 1.0, r.name + " distance to fire " + r.nearest);
  }
});

test("campfires, farmhand and cottage beds use the shared rule and the actual mattress height", () => {
  const r = result();
  assert.equal(r.mattress, 0.64);
  assert.deepEqual(r.integration, { free: true, curious: true, bed: true, rig: true });
});
