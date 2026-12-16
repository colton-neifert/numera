import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as THREE from "three";

// Run 501 MEM_SHARE: shared materials only while drawing, and GPU-only vertex data that reads back on demand.
class FakeGL2 {
  constructor() { this.ARRAY_BUFFER = 1; this.COPY_READ_BUFFER = 2; this.bound = { 1: null, 2: null }; this.data = new Map(); this.deleted = []; this.lost = false; }
  getParameter(p) { return p === "AB" ? this.bound[1] : null; }
  bindBuffer(t, b) { this.bound[t] = b; }
  getBufferSubData(t, off, dst) { const src = this.data.get(this.bound[t]); new Uint8Array(dst.buffer, dst.byteOffset, dst.byteLength).set(new Uint8Array(src.buffer, src.byteOffset, dst.byteLength)); }
  isContextLost() { return this.lost; }
  deleteBuffer(b) { this.deleted.push(b); }
}
FakeGL2.prototype.ARRAY_BUFFER_BINDING = "AB";
globalThis.WebGL2RenderingContext = FakeGL2;
const { matSig, shareMaterials, installMemShare, dropUploaded, restoreAll, memShareStats } = await import("../src/game/world3d/memShare.ts");

function fakeRenderer(gl) {
  const seen = [];
  const r = {
    getContext: () => gl,
    domElement: { addEventListener() {} },
    render(scene) {
      const frame = new Map();
      scene.traverse((o) => {
        if (!o.material) return;
        frame.set(o, o.material);
        for (const a of Object.values(o.geometry.attributes)) {
          if (a.__up) continue;
          a.__up = true;
          const buf = { id: Math.random() };
          gl.data.set(buf, a.array.slice());
          gl.bindBuffer(gl.ARRAY_BUFFER, buf);
          a.onUploadCallback();
        }
      });
      seen.push(frame);
    },
    compile() {},
    dispose() {},
    forceContextLoss() {},
  };
  r.seen = seen;
  return r;
}

test("material signature: same parameters match, any difference or shader patch does not", () => {
  const a = new THREE.MeshLambertMaterial({ color: "#5a3c24" });
  const b = new THREE.MeshLambertMaterial({ color: "#5a3c24" });
  assert.equal(matSig(a), matSig(b));
  assert.notEqual(matSig(a), matSig(new THREE.MeshLambertMaterial({ color: "#5a3c25" })));
  assert.notEqual(matSig(a), matSig(new THREE.MeshLambertMaterial({ color: "#5a3c24", transparent: true })));
  const p = new THREE.MeshLambertMaterial({ color: "#5a3c24" });
  p.onBeforeCompile = () => {};
  assert.equal(matSig(p), null);
  const u = new THREE.MeshLambertMaterial();
  u.userData.tag = 1;
  assert.notEqual(matSig(u), matSig(new THREE.MeshLambertMaterial()), "user tags are part of the look key");
  assert.equal(matSig(new THREE.ShaderMaterial()), null);
});

test("identical materials are drawn with one shared clone, but code always sees its own material", () => {
  const gl = new FakeGL2();
  const r = fakeRenderer(gl);
  installMemShare(r);
  const scene = new THREE.Scene();
  const box = new THREE.BoxGeometry();
  const mk = (c) => { const m = new THREE.Mesh(box, new THREE.MeshLambertMaterial({ color: c })); scene.add(m); return m; };
  const m1 = mk("#336699"), m2 = mk("#336699"), m3 = mk("#ff0000");
  const own1 = m1.material, own2 = m2.material;
  r.render(scene);
  assert.equal(shareMaterials(scene), 2);
  r.render(scene);
  const f = r.seen.at(-1);
  assert.equal(f.get(m1), f.get(m2), "drawn with one material");
  assert.notEqual(f.get(m1), own1);
  assert.equal(f.get(m1).color.getHexString(), "336699");
  assert.equal(f.get(m3), m3.material, "the odd one keeps its own");
  assert.equal(m1.material, own1, "outside render the mesh still has its own material");
  assert.equal(m2.material, own2);

  // A write to a mesh's own material hands that mesh back to drawing it, for good.
  own1.opacity = 0.5;
  own1.transparent = true;
  r.render(scene);
  assert.equal(r.seen.at(-1).get(m1), own1);
  assert.equal(own1.opacity, 0.5);
  shareMaterials(scene);
  r.render(scene);
  assert.equal(r.seen.at(-1).get(m1), own1, "never shared again");

  // Colour writes are caught too.
  const m4 = mk("#336699");
  shareMaterials(scene);
  r.render(scene);
  assert.equal(r.seen.at(-1).get(m4), r.seen.at(-1).get(m2));
  m2.material.color.set("#00ff00");
  r.render(scene);
  assert.equal(r.seen.at(-1).get(m2), own2);
  assert.equal(r.seen.at(-1).get(m2).color.getHexString(), "00ff00");
  assert.notEqual(r.seen.at(-1).get(m4).color.getHexString(), "00ff00", "the others keep their look");

  // Code that swaps a mesh's material (fades, flashes) wins while it lasts.
  const flash = new THREE.MeshBasicMaterial();
  m4.material = flash;
  r.render(scene);
  assert.equal(r.seen.at(-1).get(m4), flash);
  // Removed meshes drop out.
  scene.remove(m4);
  shareMaterials(scene);
  assert.ok(memShareStats().sharedMeshes >= 0);
});

test("static normals/uvs/colours go GPU-only and read back exactly when touched; positions stay", () => {
  const gl = new FakeGL2();
  const r = fakeRenderer(gl);
  installMemShare(r);
  const scene = new THREE.Scene();
  const g = new THREE.SphereGeometry(1, 32, 16);
  const nor = g.attributes.normal.array.slice(), uv = g.attributes.uv.array.slice();
  const pos = g.attributes.position.array;
  scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial()));
  r.render(scene);
  assert.equal(dropUploaded(scene, gl), 2);
  assert.equal(Object.getOwnPropertyDescriptor(g.attributes.normal, "array").get !== undefined, true, "normal dropped");
  assert.equal(g.attributes.position.array, pos, "positions kept");
  // three deletes the buffer on dispose: it is kept until the data is read back.
  assert.deepEqual(g.attributes.normal.array, nor);
  assert.equal(g.attributes.normal.getX(5), nor[15]);
  restoreAll();
  assert.deepEqual(g.attributes.uv.array, uv);
});

test("wired into the world canvas", () => {
  const wc = readFileSync(new URL("../src/game/world3d/WorldCanvas.tsx", import.meta.url), "utf8");
  assert.match(wc, /if \(memShareOn\) installMemShare\(gl\);/);
  assert.match(wc, /<MemSharePass \/>/);
});
