import { useEffect, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { applyShadowClone, ShadowClone, shadowEyeMaterial } from "./shadowCloneLook";

type V = [number, number, number];
type G = THREE.BufferGeometry;
type Joint = "body" | "head" | "jaw" | "armL" | "armR" | "legL" | "legR";

const BONE = "#ffffff";
const JOINT = "#d8d0e0";
const DARK = "#080408";
const SOCKET = "#130a1c";
const CLOTH = "#705880";
const TRIM = "#a998b8";

export const BONEFOLK_PIVOTS: Record<Joint, V> = {
  body: [0, 0, 0],
  head: [0, 1.32, 0],
  jaw: [0, 1.405, -0.025],
  armL: [-0.285, 1.19, 0],
  armR: [0.285, 1.19, 0],
  legL: [-0.115, 0.69, 0],
  legR: [0.115, 0.69, 0],
};
const PARENT: Partial<Record<Joint, Joint>> = {
  head: "body", jaw: "head", armL: "body", armR: "body", legL: "body", legR: "body",
};

function combine(parts: { geo: G; bone: number; color: string }[], pivots?: V[]): G {
  let vertices = 0;
  let indices = 0;
  for (const p of parts) {
    const n = p.geo.getAttribute("position").count;
    vertices += n;
    indices += p.geo.index ? p.geo.index.count : n;
  }
  const pos = new Float32Array(vertices * 3);
  const nor = new Float32Array(vertices * 3);
  const col = new Float32Array(vertices * 3);
  const skin = new Uint16Array(vertices * 4);
  const weights = new Float32Array(vertices * 4);
  const index = new Uint16Array(indices);
  if (vertices > 65535) throw new Error("BoneFolk geometry is too large");
  let vo = 0;
  let io = 0;
  const c = new THREE.Color();
  for (const p of parts) {
    const a = p.geo.getAttribute("position");
    const n = p.geo.getAttribute("normal");
    const pivot = pivots?.[p.bone] ?? [0, 0, 0];
    c.set(p.color);
    for (let i = 0; i < a.count; i++) {
      const k = (vo + i) * 3;
      pos[k] = a.getX(i) - pivot[0]!;
      pos[k + 1] = a.getY(i) - pivot[1]!;
      pos[k + 2] = a.getZ(i) - pivot[2]!;
      nor[k] = n.getX(i);
      nor[k + 1] = n.getY(i);
      nor[k + 2] = n.getZ(i);
      col[k] = c.r;
      col[k + 1] = c.g;
      col[k + 2] = c.b;
      skin[(vo + i) * 4] = p.bone;
      weights[(vo + i) * 4] = 1;
    }
    const ix = p.geo.index;
    const count = ix ? ix.count : a.count;
    for (let i = 0; i < count; i++) index[io + i] = vo + (ix ? ix.getX(i) : i);
    vo += a.count;
    io += count;
    p.geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  out.setAttribute("color", new THREE.BufferAttribute(col, 3));
  if (!pivots) {
    out.setAttribute("skinIndex", new THREE.BufferAttribute(skin, 4));
    out.setAttribute("skinWeight", new THREE.BufferAttribute(weights, 4));
  }
  out.setIndex(new THREE.BufferAttribute(index, 1));
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return out;
}

/** Tapered, rounded-ended sweep. All coordinates are in the skeleton's standing space. */
function sweep(points: V[], radii: number[], segments?: number, radial = 7): G {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const seg = segments ?? Math.max(3, (points.length - 1) * 3);
  const frames = curve.computeFrenetFrames(seg, false);
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const p = curve.getPointAt(t);
    const f = t * (radii.length - 1);
    const j = Math.min(radii.length - 2, Math.floor(f));
    const r = THREE.MathUtils.lerp(radii[j]!, radii[j + 1]!, f - j);
    const n = frames.normals[i]!;
    const b = frames.binormals[i]!;
    for (let k = 0; k <= radial; k++) {
      const a = (k / radial) * Math.PI * 2;
      const x = -Math.cos(a) * r;
      const y = Math.sin(a) * r;
      positions.push(p.x + n.x * x + b.x * y, p.y + n.y * x + b.y * y, p.z + n.z * x + b.z * y);
    }
  }
  for (let i = 0; i < seg; i++) {
    for (let k = 0; k < radial; k++) {
      const a = i * (radial + 1) + k;
      const b = (i + 1) * (radial + 1) + k;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  // Cap both ends so curved horns and cloth tips are closed.
  for (const end of [0, seg]) {
    const p = curve.getPointAt(end / seg);
    const center = positions.length / 3;
    positions.push(p.x, p.y, p.z);
    for (let k = 0; k < radial; k++) {
      const a = end * (radial + 1) + k;
      if (end === 0) indices.push(center, a + 1, a);
      else indices.push(center, a, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  // Smooth the seam where the first and last radial vertices meet.
  const normal = g.getAttribute("normal") as THREE.BufferAttribute;
  for (let i = 0; i <= seg; i++) {
    const a = i * (radial + 1);
    const b = a + radial;
    const v = new THREE.Vector3(
      normal.getX(a) + normal.getX(b),
      normal.getY(a) + normal.getY(b),
      normal.getZ(a) + normal.getZ(b),
    ).normalize();
    normal.setXYZ(a, v.x, v.y, v.z);
    normal.setXYZ(b, v.x, v.y, v.z);
  }
  return g;
}

export type BoneFolkLook = { horns?: boolean; hat?: boolean; cloth?: boolean; sword?: boolean };
const joints = Object.keys(BONEFOLK_PIVOTS) as Joint[];
const cache = new Map<string, { body: G; eyes: G }>();

/** One rigid-skinned body mesh and one pair of eyes, cached for each look. */
export function boneFolkGeometry({ horns = false, hat = false, cloth = false, sword = false }: BoneFolkLook) {
  const key = [horns, hat, cloth, sword].map(Number).join("");
  const found = cache.get(key);
  if (found) return found;
  const parts: { geo: G; bone: number; color: string }[] = [];
  const eyes: { geo: G; bone: number; color: string }[] = [];
  let current: Joint = "body";
  let transform: THREE.Matrix4 | null = null;
  const add = (geo: G, color = BONE) => {
    if (transform) geo.applyMatrix4(transform);
    parts.push({ geo, bone: joints.indexOf(current), color });
  };
  const ell = (p: V, r: V, color = BONE, detail = 0, rot?: V): G => {
    const g = new THREE.SphereGeometry(1, detail === 2 ? 16 : detail === 1 ? 10 : 7, detail === 2 ? 12 : detail === 1 ? 7 : 5);
    g.scale(...r);
    if (rot) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
    g.translate(...p);
    add(g, color);
    return g;
  };
  const tube = (pts: V[], radii: number | number[], color = BONE, segments?: number, radial = 7) => {
    const g = sweep(pts, typeof radii === "number" ? pts.map(() => radii) : radii, segments, radial);
    add(g, color);
    return g;
  };
  const bone = (a: V, b: V, r: number, color = BONE) => {
    const m: V = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    tube([a, m, b], [r * 1.15, r * 0.78, r * 1.15], color, 4, 7);
  };

  // Continuous spine and neck; the neck's rounded top sits inside the skull.
  tube([[0, 0.70, -0.025], [0, 0.91, -0.065], [0, 1.12, -0.055], [0, 1.27, -0.025], [0, 1.43, -0.015]], [0.047, 0.043, 0.047, 0.052, 0.052], JOINT, 12, 8);
  for (let i = 0; i < 5; i++) {
    const y = 0.77 + i * 0.057;
    ell([0, y, -0.05], [0.058, 0.032, 0.052], BONE);
  }
  ell([0, 1.355, -0.018], [0.058, 0.058, 0.058], BONE, 1);

  // Open rib cage, with each pair of curved ribs joined to the spine and breastbone.
  tube([[0, 1.235, 0.085], [0, 1.12, 0.137], [0, 0.99, 0.12]], [0.034, 0.037, 0.024], BONE, 5);
  for (let i = 0; i < 4; i++) {
    const y = 1.19 - i * 0.091;
    const w = [0.205, 0.235, 0.222, 0.177][i]!;
    for (const s of [-1, 1]) {
      const frontY = i === 3 ? y - 0.025 : Math.max(1.005, y - 0.045);
      const front: V = i === 3 ? [s * 0.075, frontY - 0.035, 0.10] : [s * 0.012, frontY, 0.13];
      tube([
        [0, y, -0.055],
        [s * w * 0.72, y + 0.012, -0.105],
        [s * w, y - 0.008, -0.005],
        [s * w * 0.76, y - 0.035, 0.102],
        front,
      ], [0.025, 0.029, 0.030, 0.027, 0.023], BONE, 12, 6);
      if (i === 3) ell(front, [0.024, 0.024, 0.024], BONE);
    }
  }
  for (const s of [-1, 1]) {
    tube([[0, 1.245, 0.035], [s * 0.14, 1.25, 0.035], [s * 0.285, 1.19, 0]], [0.036, 0.034, 0.041], BONE, 6);
  }
  // Rounded pelvis.
  for (const s of [-1, 1]) {
    ell([s * 0.085, 0.735, -0.015], [0.105, 0.076, 0.069], BONE, 1, [0, 0, s * 0.25]);
    tube([[s * 0.115, 0.70, -0.01], [s * 0.115, 0.655, 0.025], [s * 0.045, 0.63, 0.045], [0, 0.655, 0.035]], 0.032, JOINT, 6);
  }

  // Big, friendly skull. Head coordinates below are offsets from the neck pivot.
  current = "head";
  const hy = BONEFOLK_PIVOTS.head[1];
  const cy = hy + 0.245;
  const rx = 0.242, ry = 0.222, rz = 0.202;
  ell([0, cy, -0.012], [rx, ry, rz], BONE, 2);
  ell([0, hy + 0.125, 0.025], [0.172, 0.112, 0.153], BONE, 2);
  ell([0, hy + 0.035, -0.018], [0.067, 0.085, 0.065], BONE, 1);
  const faceZ = (x: number, y: number) =>
    -0.012 + rz * Math.sqrt(Math.max(0, 1 - (x * x) / (rx * rx) - ((y - cy) ** 2) / (ry * ry)));
  for (const s of [-1, 1]) {
    const x = s * 0.091;
    const y = cy - 0.005;
    const z = faceZ(x, y);
    const angle = s * 0.37;
    ell([x, y, z - 0.012], [0.079, 0.091, 0.035], SOCKET, 1, [0, angle, -s * 0.10]);
    const e = new THREE.SphereGeometry(1, 10, 7);
    e.scale(0.039, 0.054, 0.018);
    e.rotateY(angle);
    e.translate(x, y - 0.004, z + 0.024);
    eyes.push({ geo: e, bone: joints.indexOf("head"), color: BONE });
    tube([
      [s * 0.025, cy + 0.078, faceZ(0.025, cy + 0.078) + 0.006],
      [s * 0.095, cy + 0.103, faceZ(0.095, cy + 0.103) + 0.004],
      [s * 0.164, cy + 0.079, faceZ(0.164, cy + 0.079) - 0.002],
    ], [0.026, 0.032, 0.021], BONE, 6);
    ell([s * 0.145, hy + 0.126, 0.105], [0.067, 0.047, 0.061], BONE, 1);
  }
  ell([0, hy + 0.143, 0.178], [0.027, 0.035, 0.018], SOCKET, 1);
  ell([0, hy + 0.075, 0.145], [0.119, 0.043, 0.035], DARK, 1);
  for (let i = -1; i <= 1; i++) {
    ell([i * 0.057, hy + 0.085, 0.174 - Math.abs(i) * 0.012], [0.026, 0.033, 0.022], BONE);
  }

  // Lower jaw hinges behind the cheeks and always overlaps the sides of the skull.
  current = "jaw";
  tube([
    [-0.137, hy + 0.112, -0.015],
    [-0.139, hy + 0.052, 0.065],
    [-0.083, hy + 0.026, 0.143],
    [0, hy + 0.019, 0.165],
    [0.083, hy + 0.026, 0.143],
    [0.139, hy + 0.052, 0.065],
    [0.137, hy + 0.112, -0.015],
  ], [0.035, 0.037, 0.040, 0.043, 0.040, 0.037, 0.035], BONE, 18, 7);

  current = "head";
  if (horns) {
    for (const s of [-1, 1]) {
      tube([
        [s * 0.135, cy + 0.145, -0.005],
        [s * 0.192, cy + 0.225, -0.015],
        [s * 0.235, cy + 0.305, -0.035],
        [s * 0.215, cy + 0.385, -0.055],
      ], [0.066, 0.054, 0.032, 0.005], BONE, 10, 8);
      ell([s * 0.145, cy + 0.165, -0.008], [0.068, 0.055, 0.068], JOINT, 1);
    }
  }
  if (hat) {
    // Soft pointed cap, bent backward, seated around the crown.
    const crown = new THREE.LatheGeometry(
      [[0, -0.025], [0.205, -0.025], [0.216, 0.015], [0.192, 0.075], [0.145, 0.145], [0.092, 0.215], [0.043, 0.285], [0, 0.34]].map(
        ([x, y]) => new THREE.Vector2(x!, y!),
      ),
      16,
    );
    const cp = crown.getAttribute("position");
    for (let i = 0; i < cp.count; i++) {
      const y = cp.getY(i);
      const bend = Math.max(0, y / 0.34) ** 2;
      cp.setXYZ(i, cp.getX(i) + bend * 0.13, y - bend * 0.035, cp.getZ(i) * 0.88 - bend * 0.10);
    }
    crown.computeVertexNormals();
    crown.translate(0, cy + 0.145, -0.012);
    add(crown, CLOTH);
    const brim = new THREE.TorusGeometry(0.207, 0.039, 7, 24);
    brim.rotateX(Math.PI / 2);
    brim.scale(1.13, 0.65, 1.0);
    brim.translate(0, cy + 0.145, -0.012);
    add(brim, TRIM);
    const band = new THREE.TorusGeometry(0.204, 0.022, 5, 20);
    band.rotateX(Math.PI / 2);
    band.scale(1, 1, 0.88);
    band.translate(0, cy + 0.183, -0.012);
    add(band, JOINT);
  }

  current = "body";
  if (cloth) {
    // Open shoulder mantle and a short, soft-edged cape; the ribs stay visible.
    const cols = 14;
    const rows = 6;
    const positions: number[] = [];
    const indices: number[] = [];
    const layer = (cols + 1) * (rows + 1);
    for (let side = 0; side < 2; side++) {
      for (let i = 0; i <= rows; i++) {
        const t = i / rows;
        for (let j = 0; j <= cols; j++) {
          const u = j / cols;
          const a = THREE.MathUtils.lerp(-2.85, 2.85, u); // 0 = back
          const width = 0.115 + 0.205 * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2) + 0.025 * t;
          const depth = 0.095 + 0.105 * Math.sin(Math.min(1, t * 1.6) * Math.PI / 2) + 0.035 * t;
          const y = 1.285 - t * (0.48 - 0.25 * Math.abs(Math.sin(a / 2))) - (i === rows ? 0.035 * Math.cos(u * Math.PI * 6) : 0);
          const thick = side === 0 ? 0 : -0.018;
          positions.push(Math.sin(a) * (width + thick), y, -Math.cos(a) * (depth + thick) - 0.008);
        }
      }
    }
    // Winding is chosen below from the actual surface orientation.
    const quad = (a: number, b: number, c: number, d: number) => indices.push(a, b, c, b, d, c);
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const a = i * (cols + 1) + j;
        const b = a + 1;
        const c = a + cols + 1;
        const d = c + 1;
        quad(a, c, b, d);
        quad(layer + a, layer + b, layer + c, layer + d);
      }
    }
    for (let j = 0; j < cols; j++) {
      quad(j, j + 1, layer + j, layer + j + 1);
      const a = rows * (cols + 1) + j;
      quad(a, layer + a, a + 1, layer + a + 1);
    }
    for (let i = 0; i < rows; i++) {
      const a = i * (cols + 1);
      const b = a + cols + 1;
      quad(a, layer + a, b, layer + b);
      const c = a + cols;
      const d = b + cols;
      quad(c, d, layer + c, layer + d);
    }
    const cape = new THREE.BufferGeometry();
    cape.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    cape.setIndex(indices);
    cape.computeVertexNormals();
    // The back-centre outer normal must point towards -z.
    const mid = 2 * (cols + 1) + cols / 2;
    if (cape.getAttribute("normal").getZ(mid) > 0) {
      const ix = cape.index!;
      for (let i = 0; i < ix.count; i += 3) {
        const a = ix.getX(i + 1);
        ix.setX(i + 1, ix.getX(i + 2));
        ix.setX(i + 2, a);
      }
      cape.computeVertexNormals();
    }
    add(cape, CLOTH);
    ell([0, 1.255, 0.112], [0.043, 0.043, 0.028], BONE, 1);
  }

  for (const s of [-1, 1]) {
    current = s < 0 ? "armL" : "armR";
    const sh: V = [s * 0.285, 1.19, 0];
    const el: V = [s * 0.36, 0.94, -0.012];
    const hand: V = [s * 0.405, 0.70, 0.055];
    ell(sh, [0.069, 0.066, 0.065], BONE, 1);
    bone(sh, el, 0.037);
    ell(el, [0.049, 0.047, 0.047], JOINT, 1);
    tube([el, [s * 0.397, 0.82, 0.016], hand], [0.037, 0.028, 0.033], BONE, 4);
    ell(hand, [0.052, 0.061, 0.047], BONE, 1);
    for (let k = -1; k <= 1; k++) {
      const x = hand[0] + k * 0.028;
      tube([[x, 0.70, 0.075], [x + s * 0.006, 0.655, 0.091], [x, 0.635, 0.073]], [0.019, 0.018, 0.014], BONE, 3, 5);
    }

    current = s < 0 ? "legL" : "legR";
    const hip: V = [s * 0.115, 0.69, 0];
    const knee: V = [s * 0.132, 0.365, 0.025];
    const ankle: V = [s * 0.137, 0.085, 0.005];
    ell(hip, [0.058, 0.056, 0.055], JOINT, 1);
    bone(hip, knee, 0.043);
    ell([knee[0], knee[1], knee[2] + 0.014], [0.055, 0.052, 0.052], BONE, 1);
    bone(knee, ankle, 0.036);
    ell([s * 0.137, 0.047, 0.065], [0.079, 0.047, 0.132], BONE, 1);
  }

  if (sword) {
    current = "armR";
    const hand = new THREE.Vector3(0.405, 0.69, 0.09);
    transform = new THREE.Matrix4().compose(
      hand,
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0.30, 0, -0.32)),
      new THREE.Vector3(1, 1, 1),
    );
    tube([[0, -0.09, 0], [0, 0, 0], [0, 0.10, 0]], 0.026, CLOTH, 2);
    ell([0, -0.105, 0], [0.041, 0.041, 0.041], JOINT, 1);
    tube([[-0.105, 0.14, 0], [-0.055, 0.105, 0], [0.055, 0.105, 0], [0.105, 0.14, 0]], [0.018, 0.027, 0.027, 0.018], JOINT, 8);
    const blade = new THREE.LatheGeometry(
      [[0, 0.11], [0.043, 0.12], [0.061, 0.22], [0.057, 0.43], [0.036, 0.55], [0, 0.66]].map(([x, y]) => new THREE.Vector2(x!, y!)),
      8,
    );
    blade.scale(1, 1, 0.30);
    blade.computeVertexNormals();
    add(blade, "#e5dced");
    transform = null;
  }

  const result = {
    body: combine(parts),
    eyes: combine(eyes, joints.map((j) => BONEFOLK_PIVOTS[j])),
  };
  // Cover the whole animated silhouette, including the sword and walking feet.
  result.body.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.65);
  cache.set(key, result);
  return result;
}

let bodyMaterial: THREE.Material | null = null;
function sharedBodyMaterial(): THREE.Material {
  if (!bodyMaterial) {
    const m = new THREE.Mesh(undefined, new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true }));
    applyShadowClone(m);
    bodyMaterial = m.material as THREE.Material;
  }
  return bodyMaterial;
}

type Anchor = { joint: Joint; index: number; point: V };
function makeRig(look: BoneFolkLook) {
  const geo = boneFolkGeometry(look);
  const root = new THREE.Group();
  root.name = "bonefolk";
  const mesh = new THREE.SkinnedMesh(geo.body, sharedBodyMaterial());
  mesh.name = "bonefolk-body";
  mesh.castShadow = true;
  // Already purple. Keep the camera's temporary see-through material intact so it can restore the solid one.
  mesh.userData.num155Skip = true;
  mesh.receiveShadow = false;
  root.add(mesh);
  const bones = {} as Record<Joint, THREE.Bone>;
  for (const j of joints) {
    const b = new THREE.Bone();
    b.name = "bonefolk-joint-" + j;
    bones[j] = b;
  }
  for (const j of joints) {
    const p = BONEFOLK_PIVOTS[j];
    const parent = PARENT[j];
    const q = parent ? BONEFOLK_PIVOTS[parent] : [0, 0, 0];
    bones[j].position.set(p[0] - q[0]!, p[1] - q[1]!, p[2] - q[2]!);
    (parent ? bones[parent] : mesh).add(bones[j]);
  }
  const anchors: Anchor[] = [
    { index: 0, joint: "body", point: [-0.255, 1.18, -0.065] },
    { index: 1, joint: "body", point: [0.255, 1.18, -0.065] },
    { index: 2, joint: "body", point: [-0.10, 1.10, -0.105] },
    { index: 3, joint: "body", point: [0.12, 1.19, -0.09] },
    { index: 4, joint: "head", point: [0, 1.66, -0.17] },
    { index: 5, joint: "armL", point: [-0.35, 0.95, -0.025] },
    { index: 6, joint: "armR", point: [0.35, 0.95, -0.025] },
    { index: 7, joint: "legL", point: [-0.13, 0.48, -0.015] },
  ];
  if (look.cloth || look.hat) {
    anchors[4] = { index: 4, joint: "body", point: [0, 1.25, -0.15] };
  }
  for (const a of anchors) {
    const b = bones[a.joint];
    const p = BONEFOLK_PIVOTS[a.joint];
    const list = (b.userData.flameAnchors ??= []) as { index: number; point: V }[];
    list.push({ index: a.index, point: [a.point[0] - p[0], a.point[1] - p[1], a.point[2] - p[2]] });
  }
  const eyeMesh = new THREE.Mesh(geo.eyes, shadowEyeMaterial());
  eyeMesh.name = "bonefolk-eyes";
  eyeMesh.userData = { num155Eye: true, num155Fx: true };
  bones.head.add(eyeMesh);
  root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(joints.map((j) => bones[j])));
  return { root, mesh, bones };
}

/** A rounded purple shadow skeleton. Geometry is shared; each copy has its own animated joints. */
export function BoneFolk({
  horns = false,
  hat = false,
  cloth = "",
  sword = false,
  walk = true,
}: {
  horns?: boolean;
  hat?: boolean;
  cloth?: string;
  sword?: boolean;
  walk?: boolean;
}) {
  const clothed = Boolean(cloth);
  const rig = useMemo(() => makeRig({ horns, hat, cloth: clothed, sword }), [horns, hat, clothed, sword]);
  useEffect(() => () => rig.mesh.skeleton.dispose(), [rig]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const s = Math.sin(t * (walk ? 5 : 2.2));
    const b = rig.bones;
    b.armL.rotation.x = s * (walk ? 0.7 : 0.65);
    b.armR.rotation.x = -s * (walk ? 0.7 : 0.45);
    b.legL.rotation.x = -s * (walk ? 0.55 : 0.08);
    b.legR.rotation.x = s * (walk ? 0.55 : 0.08);
    b.body.position.y = -0.64 * (1 - Math.cos(b.legL.rotation.x));
    b.head.rotation.z = Math.sin(t * 1.7 + (hat ? 1.4 : 0)) * 0.055;
    b.head.rotation.y = Math.sin(t * 1.1 + (hat ? 2 : 0)) * 0.10;
    b.jaw.rotation.x = 0.025 + Math.abs(Math.sin(t * 3)) * 0.12;
  });
  return (
    <ShadowClone seed={hat ? 2 : 1}>
      <primitive object={rig.root} dispose={null} />
    </ShadowClone>
  );
}
