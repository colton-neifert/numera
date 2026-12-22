import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { heightAt } from "./field";
import { live } from "./live";
import { useGame } from "../store";
import { sfx } from "../audio";
import { revealItem } from "../items";
import { consumeTalk } from "../input";
import { GRAB_T } from "./grabPose";
import { chipAt, puffAt } from "./fx";
import { sparkleListers } from "./sparkSpotsRegistry";
import { setTreeInstanceMatrix } from "./lush/trees";
import { BUNDLE_LEN, BUNDLE_R, TIMES, bundles, chopEvents, chopFx, chops, dropBundle, type Bundle, type ChopTree } from "./treeChop";
import { TeepeeFx } from "./teepee";

/**
 * Run 451 TREE_CHOP + WOOD_BUNDLE: draws what treeChop.ts decides. A notch (pale lips round a dark cut, drawn just
 * outside the bark, bigger every hit), the shudder of a hit, the creak, the slow tip-over (the instance's own matrix
 * is rotated about the trunk's foot, so no extra draw and the leaves keep swaying in the tree shader), the landing,
 * the sink-away, a stump, and the wood bundles it leaves. Everything is one small mesh per notch, one stump per
 * felled tree and one InstancedMesh (<= 40) for bundles.
 */
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const _a = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _t1 = new THREE.Matrix4();
const _t2 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const THETA_MAX = 1.22; // rad: lands resting on its crown, trunk ~20 degrees off the ground
export const fallAngle = (u: number) => THETA_MAX * Math.pow(Math.min(1, Math.max(0, u)), 2.3);

/** M = T(P) R(axis,θ) T(-P) M0 : tip the whole tree about its foot. */
function tipped(out: THREE.Matrix4, m0: THREE.Matrix4, dirX: number, dirZ: number, theta: number, side = 0, sideTh = 0) {
  m0.decompose(_p, _q, _s);
  _a.set(dirZ, 0, -dirX).normalize();
  _t1.makeTranslation(_p.x, _p.y, _p.z);
  _m.makeRotationAxis(_a, theta);
  out.copy(_t1).multiply(_m);
  if (side) {
    _a.set(dirX, 0, dirZ).normalize();
    _m.makeRotationAxis(_a, sideTh);
    out.multiply(_m);
  }
  _t2.makeTranslation(-_p.x, -_p.y, -_p.z);
  out.multiply(_t2).multiply(m0);
  return out;
}

const NOTCH_MAT = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
const PALE = new THREE.Color("#ecd3a0");
const PALE2 = new THREE.Color("#d2b27a");
const DARK = new THREE.Color("#2f1c0e");

function notchGeo(c: ChopTree) {
  const tr = c.trunk!;
  const hits = Math.min(c.hits, c.need);
  const H = 0.13 + 0.07 * hits;
  const A = Math.min(2.7, 0.7 + 0.3 * hits);
  const n = Math.max(4, Math.ceil(A / 0.18));
  const bands: [number, number, THREE.Color, number][] = [
    [0.5, 0.2, PALE, 0.02],
    [0.2, -0.2, DARK, 0.008],
    [-0.2, -0.5, PALE2, 0.02],
  ];
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  let vi = 0;
  for (const [y1, y0, color, push] of bands) {
    const R = tr.r + push;
    for (let i = 0; i <= n; i++) {
      const a = c.face - A / 2 + (A * i) / n;
      // lips taper in toward the ends of the arc so the notch is a leaf shape, not a belt
      const e = Math.sin((Math.PI * i) / n);
      const k = 0.35 + 0.65 * e;
      const x = tr.cx + Math.sin(a) * R;
      const z = tr.cz + Math.cos(a) * R;
      pos.push(x, tr.y + y1 * H * k, z, x, tr.y + y0 * H * k, z);
      col.push(color.r, color.g, color.b, color.r, color.g, color.b);
      if (i > 0) {
        const b = vi - 2;
        idx.push(b, b + 1, vi, b + 1, vi + 1, vi);
      }
      vi += 2;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

const STUMP_BARK = new THREE.MeshLambertMaterial({ color: "#5b3d22" });
const STUMP_TOP = new THREE.MeshLambertMaterial({ color: "#d9bd86" });
const STUMP_RING = new THREE.MeshLambertMaterial({ color: "#a98450" });
function makeStump(c: ChopTree) {
  const tr = c.trunk!;
  const gy = heightAt(c.x0, c.z0);
  const r = tr.r * 1.05;
  const h = 0.34;
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r * 1.18, h, 9, 1), STUMP_BARK);
  body.position.y = h / 2 - 0.05;
  const top = new THREE.Mesh(new THREE.CircleGeometry(r * 0.92, 9), STUMP_TOP);
  top.rotation.x = -Math.PI / 2;
  top.position.y = h - 0.05 + 0.004;
  const ring = new THREE.Mesh(new THREE.RingGeometry(r * 0.3, r * 0.4, 9), STUMP_RING);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = h - 0.05 + 0.008;
  g.add(body, top, ring);
  g.position.set(tr.cx, gy, tr.cz);
  g.rotation.y = c.face;
  g.traverse((o) => ((o as THREE.Mesh).castShadow = false));
  return g;
}

/** The bundle: three short bark logs (pale cut ends) tied round the middle with a leather strap. Original, ~330 tris. */
function bundleGeo() {
  const parts: THREE.BufferGeometry[] = [];
  const bark = new THREE.Color("#6a4526");
  const bark2 = new THREE.Color("#58391f");
  const cut = new THREE.Color("#e1c690");
  const strap = new THREE.Color("#2e1d10");
  const paint = (g: THREE.BufferGeometry, side: THREE.Color, ends: THREE.Color | null) => {
    const n = g.getAttribute("normal");
    const arr: number[] = [];
    for (let i = 0; i < n.count; i++) {
      const cc = ends && Math.abs(n.getX(i)) > 0.9 ? ends : side;
      arr.push(cc.r, cc.g, cc.b);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(arr, 3));
    g.deleteAttribute("uv");
    return g.index ? g.toNonIndexed() : g;
  };
  const log = (y: number, z: number, len: number, r: number, tilt: number, c: THREE.Color) => {
    const g = new THREE.CylinderGeometry(r, r * 1.04, len, 7, 1);
    g.rotateZ(Math.PI / 2);
    g.rotateY(tilt);
    g.translate(0, y, z);
    parts.push(paint(g, c, cut));
  };
  const r = BUNDLE_R / 2;
  log(r, -r * 1.02, BUNDLE_LEN, r, 0.02, bark);
  log(r, r * 1.02, BUNDLE_LEN * 0.96, r * 0.97, -0.03, bark2);
  log(r + r * 1.78, 0, BUNDLE_LEN * 1.02, r * 0.99, 0.015, bark);
  // the strap: a ring hugging the three, a little knot on top
  const ring = new THREE.TorusGeometry(r * 2.18, 0.016, 4, 12);
  ring.rotateY(Math.PI / 2);
  ring.translate(0, r * 1.62, 0);
  parts.push(paint(ring, strap, null));
  const knot = new THREE.BoxGeometry(0.05, 0.04, 0.05);
  knot.translate(0.02, r * 1.62 + r * 2.2, 0);
  parts.push(paint(knot, strap, null));
  const g = mergeGeometries(parts)!;
  g.computeBoundingSphere();
  return g;
}
export const BUNDLE_GEO = bundleGeo;

const MAX_B = 40;
export function TreeChopFx() {
  const group = useRef<THREE.Group>(null);
  // NUM-89: tells the apple grove its felled trees can drop bundles here (the pickup below).
  useEffect(() => {
    chopFx.mounted++;
    return () => void chopFx.mounted--;
  }, []);
  const bundleMesh = useRef<THREE.InstancedMesh>(null);
  const vis = useRef(new Map<string, { notch: THREE.Mesh | null; stump: THREE.Group | null; shaking: boolean }>());
  const geo = useMemo(() => bundleGeo(), []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const mTmp = useMemo(() => new THREE.Matrix4(), []);
  const scaleM = useMemo(() => new THREE.Matrix4(), []);

  useEffect(() => {
    const v = vis.current;
    const g = group.current;
    return () => {
      for (const o of v.values()) {
        if (o.notch) {
          g?.remove(o.notch);
          o.notch.geometry.dispose();
        }
        if (o.stump) g?.remove(o.stump);
      }
      v.clear();
      // the instances were rebuilt (world change): put every felled tree back as it was
      for (const c of chops.values()) {
        setTreeInstanceMatrix(c.inst, c.inst.m0);
        c.solid.x = c.x0;
        c.solid.z = c.z0;
        c.solid.r = c.r0;
      }
      chops.clear();
    };
  }, []);

  useFrame((_, dtRaw) => {
    if (live.paused) return;
    const dt = Math.min(dtRaw, 0.05);
    const g = group.current;
    if (!g) return;
    for (const c of chops.values()) {
      let o = vis.current.get(c.key);
      if (!o) {
        o = { notch: null, stump: null, shaking: false };
        vis.current.set(c.key, o);
      }
      if (c.notchDirty && c.phase !== "stump" && c.phase !== "sink") {
        c.notchDirty = false;
        if (o.notch) {
          g.remove(o.notch);
          o.notch.geometry.dispose();
        }
        o.notch = new THREE.Mesh(notchGeo(c), NOTCH_MAT);
        o.notch.frustumCulled = false;
        g.add(o.notch);
      }
      c.shake += dt;
      const tr = c.trunk!;
      if (c.phase === "idle") {
        if (c.shake < 0.9) {
          const amp = 0.045 * Math.exp(-c.shake * 5.5) * Math.sin(c.shake * 36);
          tipped(mTmp, c.inst.m0, c.shakeX, c.shakeZ, amp);
          setTreeInstanceMatrix(c.inst, mTmp);
          o.shaking = true;
        } else if (o.shaking) {
          setTreeInstanceMatrix(c.inst, c.inst.m0);
          o.shaking = false;
        }
        continue;
      }
      // NUM-136: the creak starts the moment the chopped tree begins to groan (creak 0.8 s + fall 3.2 s, clip ~2.5 s)
      if (c.phase === "creak" && c.t === 0) sfx.treeCreak();
      c.t += dt;
      if (c.phase === "creak") {
        const u = Math.min(1, c.t / TIMES.creak);
        tipped(mTmp, c.inst.m0, c.dirX, c.dirZ, 0.012 * u + 0.014 * u * Math.sin(c.t * 30), 1, 0.02 * u * Math.sin(c.t * 21));
        setTreeInstanceMatrix(c.inst, mTmp);
        if (c.t >= TIMES.creak) {
          c.phase = "fall";
          c.t = 0;
          c.fellAt = live.playT;
          chopEvents.felled++;
          // the trunk stops being a wall; a stump grows under it
          c.solid.x = 1e6;
          c.solid.z = 1e6;
          o.stump = makeStump(c);
          g.add(o.stump);
          if (o.notch) {
            g.remove(o.notch);
            o.notch.geometry.dispose();
            o.notch = null;
          }
        }
      } else if (c.phase === "fall") {
        const u = c.t / TIMES.fall;
        const wob = Math.sin(c.t * 8.2) * 0.035 * Math.min(1, u * 2) * (1 - Math.pow(Math.min(1, u), 6));
        tipped(mTmp, c.inst.m0, c.dirX, c.dirZ, fallAngle(u) + 0.012 * Math.sin(c.t * 26) * (1 - u), 1, wob);
        setTreeInstanceMatrix(c.inst, mTmp);
        if (u >= 1) {
          c.phase = "lie";
          c.t = 0;
          chopEvents.landed++;
          sfx.treeLand(); // NUM-136: the trunk hits the ground
          // thump: dust and leaves where the crown lands, a shake of the screen scaled by distance
          const lx = tr.cx + c.dirX * 3.2;
          const lz = tr.cz + c.dirZ * 3.2;
          puffAt(lx, lz, heightAt(lx, lz) + 0.2, true);
          puffAt(tr.cx + c.dirX * 1.6, tr.cz + c.dirZ * 1.6, heightAt(tr.cx, tr.cz) + 0.2, true);
          chipAt(lx, heightAt(lx, lz) + 0.6, lz, 8, c.dirX, c.dirZ);
          const dh = Math.hypot(live.x - lx, live.z - lz);
          live.trauma = Math.min(1, live.trauma + Math.max(0, 0.4 - dh * 0.03));
        }
      } else if (c.phase === "lie") {
        const e = c.t;
        const th = THETA_MAX - 0.075 * Math.exp(-e * 4.5) * Math.abs(Math.sin(e * 13));
        tipped(mTmp, c.inst.m0, c.dirX, c.dirZ, th, 1, 0.01 * Math.exp(-e * 3) * Math.sin(e * 17));
        setTreeInstanceMatrix(c.inst, mTmp);
        if (!c.bundled && e > 0.45) {
          c.bundled = true;
          const n = Math.random() < 0.55 ? 2 : 1;
          for (let i = 0; i < n; i++) {
            const lat = (i - (n - 1) / 2) * 1.5 + (Math.random() - 0.5) * 0.6;
            const dist = 1.7 + Math.random() * 1.0;
            const px = tr.cx + c.dirX * 0.9;
            const pz = tr.cz + c.dirZ * 0.9;
            const tx = tr.cx + c.dirX * dist - c.dirZ * lat;
            const tz = tr.cz + c.dirZ * dist + c.dirX * lat;
            const fl = 0.75;
            dropBundle(px, pz, heightAt(px, pz) + 1.1, (tx - px) / fl, (tz - pz) / fl, 3.2);
          }
        }
        if (e >= TIMES.lie) {
          c.phase = "sink";
          c.t = 0;
        }
      } else if (c.phase === "sink") {
        const u = Math.min(1, c.t / TIMES.sink);
        tipped(mTmp, c.inst.m0, c.dirX, c.dirZ, THETA_MAX);
        const k = Math.max(0.001, 1 - u * u);
        _t1.makeTranslation(tr.cx, heightAt(tr.cx, tr.cz), tr.cz);
        scaleM.makeScale(k, k, k);
        _t2.makeTranslation(-tr.cx, -heightAt(tr.cx, tr.cz), -tr.cz);
        mTmp.premultiply(_t2).premultiply(scaleM).premultiply(_t1);
        setTreeInstanceMatrix(c.inst, mTmp);
        if (u >= 1) {
          c.phase = "stump";
          c.t = 0;
          setTreeInstanceMatrix(c.inst, ZERO);
        }
      } else if (c.phase === "stump") {
        if (live.playT - c.fellAt > TIMES.respawn && Math.hypot(live.x - tr.cx, live.z - tr.cz) > TIMES.far) {
          c.phase = "grow";
          c.t = 0;
          c.solid.x = c.x0;
          c.solid.z = c.z0;
          c.solid.r = c.r0;
          if (o.stump) {
            g.remove(o.stump);
            o.stump = null;
          }
        }
      } else if (c.phase === "grow") {
        const u = Math.min(1, c.t / TIMES.grow);
        const k = Math.max(0.04, u * u * (3 - 2 * u));
        const gy = heightAt(tr.cx, tr.cz);
        _t1.makeTranslation(tr.cx, gy, tr.cz);
        scaleM.makeScale(k, k, k);
        _t2.makeTranslation(-tr.cx, -gy, -tr.cz);
        mTmp.copy(c.inst.m0).premultiply(_t2).premultiply(scaleM).premultiply(_t1);
        setTreeInstanceMatrix(c.inst, mTmp);
        if (u >= 1) {
          setTreeInstanceMatrix(c.inst, c.inst.m0);
          vis.current.delete(c.key);
          chops.delete(c.key);
        }
      }
    }

    // ---- bundles: toss, rest, name when near, pick up on F / A
    const im = bundleMesh.current;
    let near: Bundle | null = null;
    let nearD = 1.55;
    for (let i = bundles.length - 1; i >= 0; i--) {
      const b = bundles[i]!;
      if (b.taken) {
        bundles.splice(i, 1);
        continue;
      }
      b.age += dt;
      if (!b.grounded) {
        b.vy -= 20 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        const gy = heightAt(b.x, b.z) + 0.01;
        if (b.y <= gy) {
          b.y = gy;
          if (b.vy < -2.6) {
            b.vy = -b.vy * 0.28;
            b.vx *= 0.5;
            b.vz *= 0.5;
            b.yaw += 0.4;
          } else {
            b.grounded = true;
            b.vx = b.vz = b.vy = 0;
          }
        }
      } else b.y = heightAt(b.x, b.z) + 0.01;
      if (b.grounded && !live.house) {
        const d = Math.hypot(live.x - b.x, live.z - b.z);
        if (d < nearD && Math.abs(live.y - b.y) < 1.6) {
          nearD = d;
          near = b;
        }
      }
    }
    if (near && !live.talking && !live.nearNpc && !live.mounted && !live.climbing && !live.swim && !live.sit) {
      live.hint = "Wood Bundle · F";
      if (consumeTalk()) {
        near.taken = true;
        const st = useGame.getState();
        const had = st.wood ?? 0;
        st.addWood(1);
        if (had === 0) revealItem("wood", true);
        sfx.pick();
        live.grabT = GRAB_T;
      }
    }
    if (im) {
      const n = Math.min(MAX_B, bundles.length);
      for (let i = 0; i < n; i++) {
        const b = bundles[i]!;
        dummy.position.set(b.x, b.y, b.z);
        dummy.rotation.set(0, b.yaw, b.grounded ? 0 : b.age * 6);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
      }
      im.count = n;
      im.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      <group ref={group} />
      <instancedMesh ref={bundleMesh} args={[geo, mat, MAX_B]} frustumCulled={false} castShadow={false} />
      <TeepeeFx />
    </group>
  );
}

// NUM-123 (Kal 2026-12-22): wood bundles from chopped trees twinkle a little now and then until picked up, like other pickables.
sparkleListers.push((out) => {
  if (live.house) return;
  for (const b of bundles) if (b.grounded && !b.taken) out.push({ x: b.x, z: b.z, y0: b.y + 0.45 });
});
