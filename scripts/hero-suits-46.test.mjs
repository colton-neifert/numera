// NUM-46 (Kal: "redo all the suits and make them be better and cooler"; Dec 10 Skull Mask direction): every hero suit
// (ten backpack outfits + the Water / Heat temple suits) and the secret Skull Mask build cleanly on the current hero
// rig: valid geometry and lit materials, a draw-call / triangle budget for iPad, every new upgrade piece hugging the
// body (no floating or sunken parts), and an open-face mask whose horns start at the bottom of the mask, run close
// to the chin and curl upward. The .ts/.tsx game modules are compiled in a child process (scripts/_tsxregister.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";

const ROOT = new URL("..", import.meta.url).pathname.replace(/\/$/, "");
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

function probe(code) {
  const pre = 'globalThis.window={location:{search:""},localStorage:{getItem:()=>null,setItem(){}},addEventListener(){}};globalThis.localStorage=window.localStorage;console.warn=()=>{};';
  const raw = execFileSync(process.execPath, ["--import", "./scripts/_tsxregister.mjs", "--input-type=module", "-e", pre + "const ROOT=" + JSON.stringify(ROOT) + ";" + code], { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 26 });
  return JSON.parse(raw.trim().split("\n").pop());
}

const R = probe(`
  const THREE = await import("three");
  const K = await import(ROOT + "/src/game/world3d/people/heroOutfitKit.tsx");
  const H = await import(ROOT + "/src/game/world3d/people/heroProposal.tsx");
  const B = H.heroGeos().bodyRig;
  const NONE = { arms: [], legs: [] };
  const geoOk = (g) => {
    const p = g.getAttribute("position"), n = g.getAttribute("normal"), ix = g.getIndex();
    if (!p || !n || p.count === 0) return "empty";
    if (ix ? ix.count === 0 || ix.count % 3 : p.count % 3) return "tris";
    for (const v of p.array) if (!Number.isFinite(v)) return "nan-pos";
    for (let i = 0; i < n.count; i++) { const l = Math.hypot(n.getX(i), n.getY(i), n.getZ(i)); if (!Number.isFinite(l)) return "nan-normal"; }
    if (ix) for (const v of ix.array) if (v >= p.count) return "index";
    return "";
  };
  const segDist = (p, a, b) => { const ab = b.clone().sub(a), t = Math.max(0, Math.min(1, p.clone().sub(a).dot(ab) / ab.lengthSq())); return p.distanceTo(a.clone().addScaledVector(ab, t)); };
  const out = {};
  for (const id of K.KIT_IDS) {
    const o = { meshes: 0, tris: 0, bad: [], mats: [], slots: {}, extras: {}, torsoSunk: 0, torsoFloat: [], limbFloat: [] };
    for (const slot of K.KIT_SLOTS) for (const i of slot === "head" || slot === "torso" ? [0] : [0, 1]) {
      const body = slot === "head" ? NONE : B;
      const baked = K.bakeKitParts(K.kitParts(slot, id, i, body));
      o.meshes += baked.length;
      o.slots[slot] = (o.slots[slot] ?? 0) + baked.length;
      for (const b of baked) {
        const e = geoOk(b.g); if (e) o.bad.push(slot + ":" + e);
        o.tris += (b.g.getIndex()?.count ?? b.g.getAttribute("position").count) / 3;
        o.mats.push(b.m.type);
      }
      const ex = K.kitExtraParts(slot, id, i, body);
      o.extras[slot] = (o.extras[slot] ?? 0) + ex.length;
      for (const [k, part] of ex.entries()) {
        const e = geoOk(part.g.getAttribute("normal") ? part.g : (part.g.computeVertexNormals(), part.g)); if (e) o.bad.push(slot + "+" + k + ":" + e);
        const p = part.g.getAttribute("position");
        const v = new THREE.Vector3();
        if (slot === "torso") {
          let near = 9;
          for (let j = 0; j < p.count; j++) {
            v.fromBufferAttribute(p, j);
            if (v.y < 0.8 || v.y > 1.3) continue;
            const d = K.torsoDepth(v.x, v.y, v.z);
            if (d > 0.006) o.torsoSunk++;
            near = Math.min(near, Math.abs(d));
          }
          // pieces hanging below the waist (cape hems, skirts) are checked through their top edge only
          if (near < 9 && near > 0.05) o.torsoFloat.push(k + ":" + near.toFixed(3));
        } else {
          const A = slot === "shin" ? [B.legs[i].knee, B.legs[i].ank] : slot === "fore" ? [B.arms[i].el, B.arms[i].wr] : [B.arms[i].sh, B.arms[i].el];
          let near = 9;
          for (let j = 0; j < p.count; j++) near = Math.min(near, segDist(v.fromBufferAttribute(p, j), A[0], A[1]));
          const lim = slot === "arm" ? 0.075 : 0.07;
          if (near > lim) o.limbFloat.push(slot + i + "+" + k + ":" + near.toFixed(3));
        }
      }
    }
    o.mats = [...new Set(o.mats)];
    out[id] = o;
  }
  const M = await import(ROOT + "/src/game/world3d/secretSkullMask.tsx");
  const g = M.skullMaskGeo();
  const C = H.HEAD_C, RX = 0.08, RY = 0.099, RZ = 0.094;
  const ae = (x, y, z) => { const dx = (x - C.x) / RX, dy = (y - C.y) / RY, dz = (z - C.z) / RZ; const r = Math.hypot(dx, dy, dz); return [Math.atan2(dx, -dz) * 180 / Math.PI, Math.asin(dy / r) * 180 / Math.PI]; };
  const p = g.getAttribute("position"), col = g.getAttribute("color");
  const fo = M.faceOpen();
  let faceHits = 0, lum = [], minY = 9, maxY = -9;
  for (let i = 0; i < p.count; i++) {
    const [a, e] = ae(p.getX(i), p.getY(i), p.getZ(i));
    if (Math.abs(a) < 30 && e < fo.topLat && e > -75 && p.getZ(i) < C.z) faceHits++;
    lum.push(0.3 * col.getX(i) + 0.59 * col.getY(i) + 0.11 * col.getZ(i));
    minY = Math.min(minY, p.getY(i)); maxY = Math.max(maxY, p.getY(i));
  }
  const mean = lum.reduce((s, x) => s + x, 0) / lum.length;
  const sd = Math.sqrt(lum.reduce((s, x) => s + (x - mean) ** 2, 0) / lum.length);
  const horns = [-1, 1].map((s) => {
    const pts = M.hornPath(s);
    const root = pts[0], tip = pts[pts.length - 1];
    let low = pts[0]; for (const q of pts) if (q.y < low.y) low = q;
    const iLow = pts.indexOf(low);
    const chin = M.surf(0, -62, 0);
    const near = Math.min(...pts.map((q) => q.distanceTo(chin)));
    const [ra, re] = ae(root.x, root.y, root.z);
    const minAz = Math.min(...pts.map((q) => Math.abs(ae(q.x, q.y, q.z)[0])));
    return { rootLat: re, rootAz: ra, edgeLat: M.botEdge(Math.abs(ra)), lowLat: ae(low.x, low.y, low.z)[1], iLow, n: pts.length, rise: tip.y - low.y, near, minAz };
  });
  const ok = geoOk(g);
  console.log(JSON.stringify({ suits: out, mask: { ok, verts: p.count, tris: g.getIndex().count / 3, hasColor: !!col && col.count === p.count, faceHits, lumSd: sd, mean, minY, maxY, horns, fo } }));
`);

const IDS = ["iron", "fire", "jungle", "skull", "heavy", "cliff", "snow", "royal", "sky", "desert", "suit-water", "suit-heat"];

test("every suit builds valid geometry with lit materials on head / torso / arms / forearms / legs", () => {
  assert.deepEqual(Object.keys(R.suits).sort(), [...IDS].sort());
  for (const id of IDS) {
    const s = R.suits[id];
    assert.deepEqual(s.bad, [], id + " geometry");
    for (const slot of ["torso", "arm", "fore", "shin"]) assert.ok((s.slots[slot] ?? 0) > 0, id + " has " + slot + " gear");
    for (const m of s.mats) assert.ok(["MeshLambertMaterial", "MeshPhongMaterial", "MeshBasicMaterial"].includes(m), id + " material " + m);
    assert.ok(s.mats.some((m) => m !== "MeshBasicMaterial"), id + " is mostly lit, shaded material");
  }
});

test("every suit got the NUM-46 upgrade layer (new torso detail, and shoulder or forearm pieces)", () => {
  for (const id of IDS) {
    const e = R.suits[id].extras;
    assert.ok(e.torso >= 2, id + " torso upgrade pieces: " + e.torso);
    assert.ok((e.arm ?? 0) + (e.fore ?? 0) >= 2, id + " arm upgrade pieces");
  }
  // capes / cloaks where they fit, armour plates / tassets, trims and buckles
  const kit = read("src/game/world3d/people/heroOutfitKit.tsx");
  const body = kit.slice(kit.indexOf("function torsoExtras("), kit.indexOf("function armExtras("));
  for (const id of ["fire", "desert", "suit-water", "suit-heat"]) assert.match(body.slice(body.indexOf('case "' + id.replace("suit-", "") + '"')).split("break;")[0], /capeGeo\(/, id + " gets a cape");
  for (const id of ["iron", "fire", "heat"]) assert.match(body.slice(body.indexOf('case "' + id + '"')).split("break;")[0], /tassets\(/, id + " gets tassets");
  assert.match(body.slice(body.indexOf('case "royal"')).split("break;")[0], /capeTrim\(/);
  assert.doesNotMatch(kit, /zelda|hylia|triforce|sheikah|botw|zonai/i, "original designs only");
});

test("iPad budget: few draw calls and triangles per suit", () => {
  for (const id of IDS) {
    const s = R.suits[id];
    assert.ok(s.meshes <= 45, id + " draw calls " + s.meshes);
    assert.ok(s.tris <= 30000, id + " triangles " + s.tris);
  }
});

test("upgrade pieces hug the body: nothing sunk into the torso, nothing floating off the torso or limbs", () => {
  for (const id of IDS) {
    const s = R.suits[id];
    assert.equal(s.torsoSunk, 0, id + " torso vertices sunk >6 mm into his body");
    assert.deepEqual(s.torsoFloat, [], id + " torso pieces floating >5 cm off his body");
    assert.deepEqual(s.limbFloat, [], id + " limb pieces floating off the arm / leg");
  }
});

test("Skull Mask: one valid, fully shaded vertex-coloured mesh (no flat white blocks)", () => {
  const m = R.mask;
  assert.equal(m.ok, "");
  assert.ok(m.hasColor, "every vertex has a colour");
  assert.ok(m.lumSd > 0.06, "shading varies across the mask: " + m.lumSd);
  assert.ok(m.tris < 16000, "triangles " + m.tris);
  const src = read("src/game/world3d/secretSkullMask.tsx");
  assert.match(src, /MeshLambertMaterial\(\{ vertexColors: true/);
  assert.doesNotMatch(src, /boxGeometry|sphereGeometry|MeshBasicMaterial/);
});

test("Skull Mask does not cover his face", () => {
  assert.equal(R.mask.faceHits, 0, "no mask vertex in front of brows / eyes / nose / mouth / chin");
  assert.ok(R.mask.fo.topLat > R.mask.fo.eyeLat);
  for (const h of R.mask.horns) assert.ok(h.minAz >= 28, "horn stays beside the face: " + h.minAz);
});

test("Skull Mask horns start at the bottom of the mask, run close to the chin and curl upward", () => {
  for (const h of R.mask.horns) {
    assert.ok(Math.abs(h.rootLat - h.edgeLat) < 4, "root at the mask's bottom edge " + h.rootLat + " vs " + h.edgeLat);
    assert.ok(h.lowLat < -45, "runs down to the jaw " + h.lowLat);
    assert.ok(h.near < 0.075, "passes close to the chin " + h.near);
    assert.ok(h.iLow > 0 && h.iLow < h.n - 2, "lowest point mid-horn (then curls)");
    assert.ok(h.rise > 0.03, "tip curls back upward " + h.rise);
  }
});

test("mask is mounted in his own head space and head gear steps aside while it is worn", () => {
  const hp = read("src/game/world3d/people/heroProposal.tsx");
  const head = hp.slice(hp.indexOf("function HeadPart("), hp.indexOf("function HeadPart(") + 4000);
  assert.match(head, /<SecretSkullMask \/>/);
  assert.doesNotMatch(read("src/game/world3d/AuthoredHero.tsx"), /SecretSkullMask/);
  const kit = read("src/game/world3d/people/heroOutfitKit.tsx");
  assert.match(kit, /slot === "head" && maskOn/);
  assert.match(read("src/game/world3d/secretSkullMask.tsx"), /secretSkullOn \?\? 0\) === 1/);
});
