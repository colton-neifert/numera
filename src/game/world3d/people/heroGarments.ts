import * as THREE from "three";
import type { HeroAge } from "../../timeSkip";
import { BIND_ARM_Z, BIND_LEG_Z, HERO_SHIRT_B64, HERO_TROUSERS_B64 } from "./heroGarmentsData";

export { BIND_ARM_Z, BIND_LEG_Z };

function decodeBase64(b64: string): Uint8Array {
  if (typeof atob === "function") {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  return new Uint8Array(Buffer.from(b64, "base64"));
}

export function unpackGarmentGeometry(b64: string): THREE.BufferGeometry {
  const bytes = decodeBase64(b64);
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const nVerts = dv.getUint32(0, true);
  const nIdx = dv.getUint32(4, true);
  const minX = dv.getFloat32(8, true);
  const minY = dv.getFloat32(12, true);
  const minZ = dv.getFloat32(16, true);
  const scale = dv.getFloat32(20, true);

  let off = 24;
  const pos = new Float32Array(nVerts * 3);
  const uv = new Float32Array(nVerts * 2);
  for (let i = 0; i < nVerts; i++) {
    const x = minX + dv.getUint16(off, true) * scale;
    const y = minY + dv.getUint16(off + 2, true) * scale;
    const z = minZ + dv.getUint16(off + 4, true) * scale;
    off += 6;
    pos[i * 3] = x;
    pos[i * 3 + 1] = y;
    pos[i * 3 + 2] = z;
    uv[i * 2] = Math.atan2(x, z) / (Math.PI * 2) + 0.5;
    uv[i * 2 + 1] = y * 1.4;
  }

  const nor = new Float32Array(nVerts * 3);
  for (let i = 0; i < nVerts * 3; i++) {
    nor[i] = dv.getInt8(off++) / 127;
  }

  const si = new Uint16Array(nVerts * 4);
  for (let i = 0; i < nVerts; i++) {
    const b0 = bytes[off++];
    const b1 = bytes[off++];
    si[i * 4] = b0 & 0x0f;
    si[i * 4 + 1] = (b0 >> 4) & 0x0f;
    si[i * 4 + 2] = b1 & 0x0f;
    si[i * 4 + 3] = (b1 >> 4) & 0x0f;
  }

  const sw = new Float32Array(nVerts * 4);
  for (let i = 0; i < nVerts * 4; i++) {
    sw[i] = bytes[off++] / 255;
  }

  const posBytes = nVerts * 6;
  const norBytes = nVerts * 3;
  const siBytes = nVerts * 2;
  const swBytes = nVerts * 4;
  off += (4 - ((posBytes + norBytes + siBytes + swBytes) % 4)) % 4;

  const idx = new Uint16Array(nIdx);
  for (let i = 0; i < nIdx; i++) {
    idx[i] = dv.getUint16(off, true);
    off += 2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute("skinWeight", new THREE.Float32BufferAttribute(sw, 4));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return geo;
}

const cache: Partial<Record<HeroAge, { shirt: THREE.BufferGeometry; trousers: THREE.BufferGeometry }>> = {};

export function heroGarmentGeos(age: HeroAge): { shirt: THREE.BufferGeometry; trousers: THREE.BufferGeometry } {
  let entry = cache[age];
  if (!entry) {
    entry = {
      shirt: unpackGarmentGeometry(HERO_SHIRT_B64[age]),
      trousers: unpackGarmentGeometry(HERO_TROUSERS_B64[age]),
    };
    cache[age] = entry;
  }
  return entry;
}

function asBones(raw: THREE.Object3D[]): THREE.Bone[] {
  return raw.map((g) => {
    if (!(g as unknown as THREE.Bone).isBone) {
      (g as unknown as { isBone: boolean }).isBone = true;
    }
    return g as unknown as THREE.Bone;
  });
}

type RestPosition = readonly [number, number, number];
type Pair<T> = [T, T];

/** The rig's declared rest positions, for the current age. Never derived from an animated pose. */
export type HeroGarmentRest = {
  waist: RestPosition;
  arm: Pair<RestPosition>;
  fore: Pair<RestPosition>;
  leg: Pair<RestPosition>;
  shin: Pair<RestPosition>;
};

export type HeroGarmentBinding = {
  shirtMesh: THREE.SkinnedMesh;
  trousersMesh: THREE.SkinnedMesh;
  root: THREE.Object3D;
  torso: THREE.Object3D;
  waistRestY: number;
  hipRestY: number;
  rest?: HeroGarmentRest;
  arm: Pair<THREE.Object3D>;
  fore: Pair<THREE.Object3D>;
  help: [[THREE.Object3D, THREE.Object3D, THREE.Object3D], [THREE.Object3D, THREE.Object3D, THREE.Object3D]];
  leg: Pair<THREE.Object3D>;
  shin: Pair<THREE.Object3D>;
  bindKey?: unknown;
};

/** Transform of an object in the hero root's own space, independent of where this body stands. */
function relativeToRoot(o: THREE.Object3D, root: THREE.Object3D): THREE.Matrix4 {
  const result = new THREE.Matrix4();
  const local = new THREE.Matrix4();
  let cur: THREE.Object3D | null = o;
  while (cur && cur !== root) {
    if (cur.matrixAutoUpdate) local.compose(cur.position, cur.quaternion, cur.scale);
    else local.copy(cur.matrix);
    result.premultiply(local);
    cur = cur.parent;
  }
  return result;
}

type BoundState = {
  root: THREE.Object3D;
  key: unknown;
  geometry: THREE.BufferGeometry;
  rest: HeroGarmentRest | undefined;
  bones: THREE.Object3D[];
};
const bound = new WeakMap<THREE.SkinnedMesh, BoundState>();

function shirtJoints(o: HeroGarmentBinding): THREE.Object3D[] {
  return [
    o.torso,
    o.help[0][0], o.help[0][1], o.help[0][2], o.arm[0], o.fore[0],
    o.help[1][0], o.help[1][1], o.help[1][2], o.arm[1], o.fore[1],
  ];
}
function trouserJoints(o: HeroGarmentBinding): THREE.Object3D[] {
  return [o.torso, o.leg[0], o.leg[1], o.shin[0], o.shin[1]];
}

/**
 * Bind both continuous hero garments (shirt in 40° A-pose, trousers in 12.6° leg splay)
 * against the rig's rest pose, restoring the active pose immediately after.
 * Bind matrices live in the hero root's space, so the body's world transform does not affect them.
 */
export function bindHeroGarments(opts: HeroGarmentBinding): void {
  const { shirtMesh, trousersMesh, root, torso, waistRestY, hipRestY, rest, arm, fore, help, leg, shin } = opts;
  const sb = shirtJoints(opts), tb = trouserJoints(opts);
  const affected = [...new Set<THREE.Object3D>([...sb, ...tb, shirtMesh, trousersMesh])];
  const saved = affected.map((o) => ({ o, q: o.quaternion.clone(), p: o.position.clone(), s: o.scale.clone() }));
  try {
    for (const o of affected) {
      o.quaternion.identity();
      o.scale.set(1, 1, 1);
    }
    for (const m of [shirtMesh, trousersMesh]) m.position.set(0, 0, 0);
    if (rest) torso.position.set(...rest.waist);
    else torso.position.set(0, waistRestY, 0);
    const zAxis = new THREE.Vector3(0, 0, 1);
    for (let i = 0; i < 2; i++) {
      const sd = i === 0 ? -1 : 1;
      if (rest) {
        arm[i]!.position.set(...rest.arm[i]!);
        fore[i]!.position.set(...rest.fore[i]!);
        leg[i]!.position.set(...rest.leg[i]!);
        shin[i]!.position.set(...rest.shin[i]!);
      }
      arm[i]!.quaternion.setFromAxisAngle(zAxis, sd * BIND_ARM_Z);
      for (let k = 0; k < 3; k++) {
        help[i]![k]!.position.copy(arm[i]!.position);
        help[i]![k]!.quaternion.setFromAxisAngle(zAxis, sd * BIND_ARM_Z * ((k + 1) / 4));
      }
      leg[i]!.position.y = rest ? rest.leg[i]![1] : hipRestY;
      leg[i]!.quaternion.setFromAxisAngle(zAxis, sd * BIND_LEG_Z);
    }

    for (const [mesh, joints] of [[shirtMesh, sb], [trousersMesh, tb]] as const) {
      const bones = asBones(joints);
      const inverses = bones.map((b) => relativeToRoot(b, root).invert());
      mesh.bindMode = THREE.AttachedBindMode;
      mesh.bind(new THREE.Skeleton(bones, inverses), relativeToRoot(mesh, root));
      mesh.frustumCulled = false;
      bound.set(mesh, { root, key: opts.bindKey, geometry: mesh.geometry, rest, bones: joints });
    }
  } finally {
    for (const { o, q, p, s } of saved) {
      o.quaternion.copy(q);
      o.position.copy(p);
      o.scale.copy(s);
    }
  }
  root.updateWorldMatrix(true, true);
  shirtMesh.skeleton.update();
  trousersMesh.skeleton.update();
}

/** Each hero body checks its own meshes. Retries late mounts and rebinds after an age or joint change. */
export function ensureHeroGarmentsBound(opts: HeroGarmentBinding): boolean {
  const current = (mesh: THREE.SkinnedMesh, joints: THREE.Object3D[]) => {
    const state = bound.get(mesh);
    return Boolean(
      mesh.skeleton && state && state.root === opts.root && state.key === opts.bindKey &&
      state.geometry === mesh.geometry && state.rest === opts.rest &&
      state.bones.length === joints.length && state.bones.every((b, i) => b === joints[i]) &&
      mesh.skeleton.bones.length === joints.length && mesh.skeleton.bones.every((b, i) => b === joints[i])
    );
  };
  const ready = [opts.root, opts.shirtMesh, opts.trousersMesh, ...shirtJoints(opts), ...trouserJoints(opts)]
    .every((o, i) => {
      if (i === 0) return true;
      let cur: THREE.Object3D | null = o;
      while (cur && cur !== opts.root) cur = cur.parent;
      return cur === opts.root;
    });
  if (!ready) return false;
  if (!current(opts.shirtMesh, shirtJoints(opts)) || !current(opts.trousersMesh, trouserJoints(opts))) {
    bindHeroGarments(opts);
  }
  return true;
}

/** Curved rounded-rectangle cloth patch geometry wrapping a cylinder of radius r, width arc angW, height h, thickness th. */
export function heroPatchGeo(r: number, angW: number, h: number, th = 0.0032): THREE.BufferGeometry {
  const segX = 8, segY = 6;
  const g = new THREE.BoxGeometry(1, h, th, segX, segY, 1);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i); // -0.5..0.5
    const y = p.getY(i);
    const z = p.getZ(i); // -th/2..th/2
    const a = u * angW;
    // Softly bevel corners so the patch looks sewn-on, not a sharp box
    const edge = Math.max(Math.abs(u) * 2, Math.abs(y) / (h * 0.5));
    const bevel = edge > 0.85 ? Math.max(0, (edge - 0.85) / 0.15) * th * 0.45 : 0;
    const rad = r + z - bevel;
    p.setXYZ(i, Math.sin(a) * rad, y, -Math.cos(a) * rad);
  }
  g.computeVertexNormals();
  return g;
}

let PATCHES: { sleeveUpper: THREE.BufferGeometry; sleeveFore: THREE.BufferGeometry; thigh: THREE.BufferGeometry; knee: THREE.BufferGeometry } | null = null;
export function heroPatchGeos() {
  return (PATCHES ??= {
    sleeveUpper: heroPatchGeo(0.050, 0.82, 0.050),
    sleeveFore: heroPatchGeo(0.061, 0.82, 0.046),
    thigh: heroPatchGeo(0.080, 0.80, 0.072),
    knee: heroPatchGeo(0.067, 0.82, 0.058),
  });
}
