import * as THREE from "three";
import type { HeroAge } from "../../timeSkip";
import { BIND_ARM_Z, HERO_SHIRT_B64 } from "./heroGarmentsData";

export { BIND_ARM_Z };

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
    // Cylindrical-style UV projection for weaveTex()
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

const cache: Partial<Record<HeroAge, { shirt: THREE.BufferGeometry }>> = {};

export function heroGarmentGeos(age: HeroAge): { shirt: THREE.BufferGeometry } {
  let entry = cache[age];
  if (!entry) {
    entry = {
      shirt: unpackGarmentGeometry(HERO_SHIRT_B64[age]),
    };
    cache[age] = entry;
  }
  return entry;
}

/**
 * Bind a hero shirt SkinnedMesh in the 40-degree A-pose so armpits stay separated and
 * shoulder rotation is split cleanly across hanging and raised poses.
 * Bone order (11):
 *   0: torso
 *   1,2,3: help[0][0..2], 4: arm[0], 5: fore[0]
 *   6,7,8: help[1][0..2], 9: arm[1], 10: fore[1]
 */
export function bindHeroShirt(
  mesh: THREE.SkinnedMesh,
  root: THREE.Object3D,
  torso: THREE.Object3D,
  arm: [THREE.Object3D, THREE.Object3D],
  fore: [THREE.Object3D, THREE.Object3D],
  help: [[THREE.Object3D, THREE.Object3D, THREE.Object3D], [THREE.Object3D, THREE.Object3D, THREE.Object3D]],
): void {
  const saved: { o: THREE.Object3D; q: THREE.Quaternion; p: THREE.Vector3; s: THREE.Vector3 }[] = [];
  root.traverse((o) => {
    saved.push({ o, q: o.quaternion.clone(), p: o.position.clone(), s: o.scale.clone() });
    o.quaternion.identity();
  });

  // Set bind-pose 40-deg A-pose on arms and their helper bones
  const qBind = new THREE.Quaternion();
  const zAxis = new THREE.Vector3(0, 0, 1);
  for (let i = 0; i < 2; i++) {
    const sd = i === 0 ? -1 : 1;
    qBind.setFromAxisAngle(zAxis, sd * BIND_ARM_Z);
    arm[i].quaternion.copy(qBind);
    for (let k = 0; k < 3; k++) {
      help[i][k].quaternion.setFromAxisAngle(zAxis, sd * BIND_ARM_Z * ((k + 1) / 4));
    }
    fore[i].quaternion.identity();
  }

  root.updateMatrixWorld(true);
  mesh.updateMatrixWorld(true);

  const rawBones: THREE.Object3D[] = [
    torso,
    help[0][0], help[0][1], help[0][2], arm[0], fore[0],
    help[1][0], help[1][1], help[1][2], arm[1], fore[1],
  ];
  const bones = rawBones.map((g) => {
    if (!(g as unknown as THREE.Bone).isBone) {
      (g as unknown as { isBone: boolean }).isBone = true;
    }
    return g as unknown as THREE.Bone;
  });
  const skel = new THREE.Skeleton(bones);
  mesh.bind(skel, mesh.matrixWorld.clone());
  mesh.frustumCulled = false;

  for (const { o, q, p, s } of saved) {
    o.quaternion.copy(q);
    o.position.copy(p);
    o.scale.copy(s);
  }
  root.updateMatrixWorld(true);
  mesh.skeleton.update();
}
