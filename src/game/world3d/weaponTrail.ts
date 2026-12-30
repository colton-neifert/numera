/** NUM-233: one fixed-size, reusable ribbon mesh per weapon. */
import * as THREE from "three";
import { heldGearInfo } from "./spearPose";

export const TRAIL_LIFE = 0.16;
export const TRAIL_MAX = 12;
const SUB = 2;
const VERTS = (TRAIL_MAX - 1) * SUB + 1;

type Sample = { a: THREE.Vector3; b: THREE.Vector3; age: number; crossA: THREE.Vector3; crossB: THREE.Vector3 };

export type WeaponTrail = ReturnType<typeof createWeaponTrail>;

export function createWeaponTrail() {
  const geometry = new THREE.BufferGeometry();
  // Two strips share one mesh: the second makes a straight spear trail visible from above and from the side.
  const STRIDE = TRAIL_MAX * SUB;
  const capacity = Math.max(VERTS, STRIDE) * 2;
  const positions = new THREE.BufferAttribute(new Float32Array(capacity * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  const colors = new THREE.BufferAttribute(new Float32Array(capacity * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("position", positions);
  geometry.setAttribute("color", colors);
  const index: number[] = [];
  for (let i = 0; i < capacity - 1; i++) {
    const a = i * 2;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  geometry.setIndex(index);
  geometry.setDrawRange(0, 0);
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "weaponTrail";
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 996;

  const pool: Sample[] = Array.from({ length: TRAIL_MAX }, () => ({
    a: new THREE.Vector3(), b: new THREE.Vector3(), age: 0, crossA: new THREE.Vector3(), crossB: new THREE.Vector3(),
  }));
  const samples: Sample[] = [];
  const free: Sample[] = [...pool];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), ca = new THREE.Vector3(), cb = new THREE.Vector3();
  const pa = new THREE.Vector3(), pb = new THREE.Vector3(), back = new THREE.Vector3(), color = new THREE.Color();
  const head = new THREE.Color(), middle = new THREE.Color(), tail = new THREE.Color();
  let palette = "";
  let weapon = "";
  let spear = false;
  let attack = -1;
  let emitting = false;

  function clear() {
    while (samples.length) free.push(samples.pop()!);
    mesh.visible = false;
    geometry.setDrawRange(0, 0);
  }

  function add(age = 0): Sample {
    if (samples.length >= TRAIL_MAX) free.push(samples.shift()!);
    const s = free.pop()!;
    s.a.copy(a); s.b.copy(b); s.crossA.copy(ca); s.crossB.copy(cb); s.age = age;
    samples.push(s);
    return s;
  }

  function put(v: number, x: THREE.Vector3, y: THREE.Vector3, age: number, isSpear: boolean) {
    const f = Math.max(0, 1 - age / TRAIL_LIFE);
    if (f > 0.5) color.copy(middle).lerp(head, (f - 0.5) * 2);
    else color.copy(tail).lerp(middle, f * 2);
    const bright = Math.pow(f, 0.8) * 0.95;
    const inner = isSpear ? 0.08 : 0.25;
    const outer = 1;
    positions.setXYZ(v * 2, x.x, x.y, x.z);
    colors.setXYZ(v * 2, color.r * bright * inner, color.g * bright * inner, color.b * bright * inner);
    positions.setXYZ(v * 2 + 1, y.x, y.y, y.z);
    colors.setXYZ(v * 2 + 1, color.r * bright * outer, color.g * bright * outer, color.b * bright * outer);
  }

  return {
    mesh,
    samples,
    clear,
    update(blade: THREE.Object3D | null, dt: number, active: boolean, seq: number, kind = "steel", tintLevel = 0, tint = "") {
      for (let i = samples.length - 1; i >= 0; i--) {
        const s = samples[i]!;
        s.age += dt;
        if (s.age > TRAIL_LIFE) {
          samples.splice(i, 1);
          free.push(s);
        }
      }
      const info = heldGearInfo(blade);
      const isWand = Boolean(info && /wand|staff/i.test(info.type));
      const key = info ? info.id : kind;
      if (key !== weapon || isWand) {
        clear();
        weapon = key;
        emitting = false;
      }
      const pal = kind + tintLevel + tint;
      if (pal !== palette) {
        palette = pal;
        head.set(kind === "ice" || kind === "knife" ? "#ffffff" : "#fff6c8");
        middle.set(tint || (kind === "fire" ? "#ff8a2a" : kind === "ice" ? "#46b8ff" : kind === "knife" ? "#b8c8e0" : "#ffb43a"));
        tail.set(kind === "fire" ? "#d81e3a" : kind === "ice" ? "#5a62ff" : kind === "knife" ? "#6a7ab0" : "#38b8ff");
      }

      const cutting = Boolean(active && blade && blade.visible && !isWand);
      if (cutting && blade) {
        const nextSpear = info?.type === "spear";
        // Swings may run straight into the next swing; keep that arc until it fades.
        if ((seq !== attack && (spear || nextSpear)) || nextSpear !== spear) {
          clear();
          spear = nextSpear;
          attack = seq;
        }
        blade.updateWorldMatrix(true, false);
        const tip = info ? Math.max(0.3, info.tip) : kind === "nightfall" ? 0.87 : 0.74;
        if (spear) {
          const w = 0.13;
          a.set(-w, -tip + 0.03, 0).applyMatrix4(blade.matrixWorld);
          b.set(w, -tip + 0.03, 0).applyMatrix4(blade.matrixWorld);
          ca.set(0, -tip + 0.03, -w).applyMatrix4(blade.matrixWorld);
          cb.set(0, -tip + 0.03, w).applyMatrix4(blade.matrixWorld);
        } else {
          a.set(0, -tip * 0.32, 0).applyMatrix4(blade.matrixWorld);
          b.set(0, -tip, 0).applyMatrix4(blade.matrixWorld);
          ca.copy(a); cb.copy(b);
        }
        const last = samples[samples.length - 1];
        if (last && last.b.distanceToSquared(b) > 6) clear(); // teleported
        if (spear && samples.length === 0) {
          // Give even a very quick stab a short streak behind its tip.
          pb.set(0, -tip + 0.03, 0).applyMatrix4(blade.matrixWorld);
          back.set(0, -tip + 0.4, 0).applyMatrix4(blade.matrixWorld).sub(pb);
          a.add(back); b.add(back); ca.add(back); cb.add(back);
          add(TRAIL_LIFE * 0.55);
          a.sub(back); b.sub(back); ca.sub(back); cb.sub(back);
        }
        const prev = samples[samples.length - 1];
        if (!prev || prev.b.distanceToSquared(b) > 0.0001) add();
        else {
          prev.a.copy(a); prev.b.copy(b); prev.crossA.copy(ca); prev.crossB.copy(cb); prev.age = Math.min(prev.age, dt);
        }
        emitting = true;
      } else emitting = false;

      const n = samples.length;
      if (n < 2) {
        mesh.visible = false;
        geometry.setDrawRange(0, 0);
        return;
      }
      let v = 0;
      const strips = spear ? 2 : 1;
      for (let strip = 0; strip < strips; strip++) {
        // Separate the crossed strips with a degenerate duplicate strip start.
        for (let i = 0; i < n - 1; i++) {
          const p1 = samples[i]!, p2 = samples[i + 1]!;
          const steps = i === n - 2 ? SUB + 1 : SUB;
          for (let s = 0; s < steps; s++) {
            const u = s / SUB;
            pa.lerpVectors(strip ? p1.crossA : p1.a, strip ? p2.crossA : p2.a, u);
            pb.lerpVectors(strip ? p1.crossB : p1.b, strip ? p2.crossB : p2.b, u);
            put(v++, pa, pb, p1.age + (p2.age - p1.age) * u, spear);
          }
        }
        if (strip + 1 < strips) {
          // Black (invisible under additive blending) vertices bridge to the other strip.
          const lastSample = samples[n - 1]!, first = samples[0]!;
          put(v++, lastSample.crossB, lastSample.crossB, TRAIL_LIFE, true);
          put(v++, first.crossB, first.crossB, TRAIL_LIFE, true);
        }
      }
      positions.needsUpdate = true;
      colors.needsUpdate = true;
      geometry.setDrawRange(0, Math.max(0, (v - 1) * 6));
      mesh.visible = true;
    },
    dispose() {
      geometry.dispose();
      material.dispose();
    },
  };
}
