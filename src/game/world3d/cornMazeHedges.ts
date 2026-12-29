/** NUM-175: static, instanced corn hedges. Every piece stays inside the collision cell it draws. */
import * as THREE from "three";
import { sampleH } from "./lush/grid";
import {
  CORN_MAZE_CELL, CORN_MAZE_COLS, CORN_MAZE_ROW_COUNT, CORN_MAZE_WALL_H,
  cellBox, cellCenter, isWallCell,
} from "./cornMazeRules";

type P = [number, number, number];

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

class Builder {
  pos: number[] = [];
  nor: number[] = [];
  col: number[] = [];

  tri(a: P, b: P, c: P, ca: string, hint: P, cb = ca, cc = ca) {
    const u = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const v = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const n = u.cross(v);
    if (n.lengthSq() < 1e-12) return;
    n.normalize();
    if (n.x * hint[0] + n.y * hint[1] + n.z * hint[2] < 0) {
      [b, c] = [c, b];
      [cb, cc] = [cc, cb];
      n.negate();
    }
    this.pos.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) this.nor.push(n.x, n.y, n.z);
    for (const h of [ca, cb, cc]) {
      const color = new THREE.Color(h);
      this.col.push(color.r, color.g, color.b);
    }
  }

  quad(a: P, b: P, c: P, d: P, bottom: string, top: string, hint: P) {
    this.tri(a, b, c, bottom, hint, bottom, top);
    this.tri(a, c, d, bottom, hint, top, top);
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

const HALF = CORN_MAZE_CELL / 2;
const BODY_TOP = CORN_MAZE_WALL_H - 0.28;

function bodyGeometry() {
  const b = new Builder();
  const n = 2;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const x0 = -HALF + (CORN_MAZE_CELL * i) / n, x1 = -HALF + (CORN_MAZE_CELL * (i + 1)) / n;
    const z0 = -HALF + (CORN_MAZE_CELL * j) / n, z1 = -HALF + (CORN_MAZE_CELL * (j + 1)) / n;
    b.quad([x0, BODY_TOP, z0], [x1, BODY_TOP, z0], [x1, BODY_TOP, z1], [x0, BODY_TOP, z1], "#294d20", "#294d20", [0, 1, 0]);
  }
  // Packed vertical strips read as rows of corn stalks from the ground; square corners follow the collider.
  const sides: { n: P; at: (t: number, y: number) => P }[] = [
    { n: [1, 0, 0], at: (t, y) => [HALF, y, t] },
    { n: [-1, 0, 0], at: (t, y) => [-HALF, y, t] },
    { n: [0, 0, 1], at: (t, y) => [t, y, HALF] },
    { n: [0, 0, -1], at: (t, y) => [t, y, -HALF] },
  ];
  for (const s of sides) {
    const strips = 8;
    for (let i = 0; i < strips; i++) {
      const t0 = -HALF + (CORN_MAZE_CELL * i) / strips;
      const t1 = -HALF + (CORN_MAZE_CELL * (i + 1)) / strips;
      const low = i % 2 ? "#1d3519" : "#233d1b";
      const high = i % 3 === 0 ? "#3d6025" : i % 2 ? "#2c5020" : "#355a22";
      b.quad(s.at(t0, -0.9), s.at(t1, -0.9), s.at(t1, 1.25), s.at(t0, 1.25), low, high, s.n);
      b.quad(s.at(t0, 1.25), s.at(t1, 1.25), s.at(t1, BODY_TOP), s.at(t0, BODY_TOP), high, high, s.n);
    }
  }
  return b.build();
}

/** A broad, folded, pointed corn leaf. Four triangles. */
function blade(b: Builder, base: P, angle: number, length: number, width: number, rise: number, drop: number, dark: string, light: string, hint: P = [0, 1, 0]) {
  const dx = Math.cos(angle), dz = Math.sin(angle);
  const px = -dz, pz = dx;
  const lim = HALF - 0.015;
  const point = (t: number, side = 0, lift = 0): P => [
    Math.max(-lim, Math.min(lim, base[0] + dx * length * t + px * side)),
    base[1] + rise * (t === 0 ? 0 : t === 1 ? 0.35 : 1) - drop * t * t + lift,
    Math.max(-lim, Math.min(lim, base[2] + dz * length * t + pz * side)),
  ];
  const a = point(0);
  const l = point(0.45, width);
  const r = point(0.45, -width);
  const m = point(0.45, 0, 0.12);
  const tip = point(1);
  b.tri(a, l, m, dark, hint, dark, light);
  b.tri(a, m, r, dark, hint, light, dark);
  b.tri(l, tip, m, dark, hint, light, light);
  b.tri(m, tip, r, light, hint, light, dark);
}

const PALETTE: [string, string][] = [
  ["#294e1e", "#3c6826"],
  ["#305821", "#47752a"],
  ["#365d22", "#527e2d"],
  ["#405f22", "#64852f"],
  ["#4c6124", "#798634"],
  ["#5c5522", "#9a8133"],
];

function foliageGeometry() {
  const b = new Builder();
  const random = rng(17597);

  // Overlapping crowns cover the whole top, including the corners.
  for (let ix = 0; ix < 3; ix++) for (let iz = 0; iz < 3; iz++) {
    const x = (ix - 1) * 1.04 + (random() - 0.5) * 0.16;
    const z = (iz - 1) * 1.04 + (random() - 0.5) * 0.16;
    const start = random() * Math.PI * 2;
    for (let k = 0; k < 5; k++) {
      const angle = start + (k * Math.PI * 2) / 5 + (random() - 0.5) * 0.35;
      const q = random();
      const pal = PALETTE[q > 0.91 ? 5 : q > 0.73 ? 4 : Math.floor(random() * 4)]!;
      const y = BODY_TOP + 0.03 + random() * 0.16 + (k % 2) * 0.05;
      blade(b, [x - Math.cos(angle) * 0.12, y, z - Math.sin(angle) * 0.12], angle,
        1.05 + random() * 0.4, 0.29 + random() * 0.1, 0.18 + random() * 0.14, 0.12, pal[0], pal[1]);
    }
    if ((ix + iz) % 2 === 0) {
      const y = BODY_TOP + 0.23;
      for (let k = -1; k <= 1; k++) {
        const a: P = [x - 0.055, y, z];
        const c: P = [x + 0.055, y, z];
        const tip: P = [x + k * 0.16, y + 0.34 - Math.abs(k) * 0.08, z + 0.07];
        const d: P = [x, y, z - 0.09];
        b.tri(a, c, tip, "#a88b38", [0, 0.3, 1]);
        b.tri(a, d, tip, "#8f742e", [-1, 0.3, -1]);
        b.tri(c, d, tip, "#b0933d", [1, 0.3, -1]);
      }
    }
  }

  // Leaves and cobs along the sides, kept within the wall.
  for (let side = 0; side < 4; side++) {
    const theta = (side * Math.PI) / 2;
    const nx = Math.cos(theta), nz = Math.sin(theta);
    const tx = -nz, tz = nx;
    for (let k = 0; k < 5; k++) {
      const along = -1.15 + k * 0.55 + (random() - 0.5) * 0.15;
      const y = 0.45 + ((k * 3 + side) % 5) * 0.48;
      const dir = k % 2 === 0 ? 1 : -1;
      const angle = Math.atan2(tz * dir - nz * 0.32, tx * dir - nx * 0.32);
      const pal = PALETTE[(k + side) % 5]!;
      blade(b, [nx * 1.55 + tx * along, y, nz * 1.55 + tz * along], angle,
        0.95 + random() * 0.3, 0.2, 0.42, 0.23, pal[0], pal[1], [nx, 0.8, nz]);
    }
    for (let k = 0; k < 2; k++) {
      const along = k === 0 ? -0.72 : 0.83;
      const y = 1.25 + ((side + k) % 3) * 0.38;
      const cx = nx * 1.48 + tx * along, cz = nz * 1.48 + tz * along;
      const top: P = [cx + tx * 0.08, y + 0.32, cz + tz * 0.08];
      const bottom: P = [cx - tx * 0.04, y - 0.25, cz - tz * 0.04];
      const ring: P[] = [
        [cx + nx * 0.1, y, cz + nz * 0.1],
        [cx + tx * 0.12, y, cz + tz * 0.12],
        [cx - nx * 0.1, y, cz - nz * 0.1],
        [cx - tx * 0.12, y, cz - tz * 0.12],
      ];
      for (let j = 0; j < 4; j++) {
        const p = ring[j]!, q = ring[(j + 1) % 4]!;
        const hint: P = [(p[0] + q[0]) / 2 - cx, 0, (p[2] + q[2]) / 2 - cz];
        b.tri(top, p, q, j % 2 ? "#d6aa32" : "#e5bc43", [hint[0], 0.3, hint[2]]);
        b.tri(bottom, q, p, "#b58c27", [hint[0], -0.3, hint[2]]);
      }
    }
  }
  return b.build();
}

export type CornHedgeCell = { col: number; row: number; x: number; z: number; y: number };

export function cornHedgeCells(): CornHedgeCell[] {
  const cells: CornHedgeCell[] = [];
  for (let row = 0; row < CORN_MAZE_ROW_COUNT; row++) for (let col = 0; col < CORN_MAZE_COLS; col++) {
    if (!isWallCell(col, row)) continue;
    const c = cellCenter(col, row);
    cells.push({ col, row, x: c.x, z: c.z, y: sampleH(c.x, c.z) });
  }
  return cells;
}

export function createCornHedges() {
  const cells = cornHedgeCells();
  const body = bodyGeometry();
  const foliage = foliageGeometry();
  const ground = new Float32Array(cells.length * 4);
  cells.forEach((c, i) => {
    const box = cellBox(c.col, c.row);
    ground[i * 4] = sampleH(box.minX, box.minZ);
    ground[i * 4 + 1] = sampleH(box.maxX, box.minZ);
    ground[i * 4 + 2] = sampleH(box.minX, box.maxZ);
    ground[i * 4 + 3] = sampleH(box.maxX, box.maxZ);
  });
  const groundAttr = new THREE.InstancedBufferAttribute(ground, 4);
  body.setAttribute("cornGround", groundAttr);
  foliage.setAttribute("cornGround", groundAttr);

  const deform: THREE.Material["onBeforeCompile"] = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 cornGround;")
      .replace("#include <begin_vertex>", [
        "#include <begin_vertex>",
        "#ifdef USE_INSTANCING",
        "{",
        "  vec2 cornLocal = (instanceMatrix * vec4(transformed, 1.0)).xz - instanceMatrix[3].xz;",
        "  vec2 cornUv = clamp(cornLocal / " + CORN_MAZE_CELL.toFixed(3) + " + 0.5, 0.0, 1.0);",
        "  float cornY = mix(mix(cornGround.x, cornGround.y, cornUv.x), mix(cornGround.z, cornGround.w, cornUv.x), cornUv.y);",
        "  transformed.y += cornY - instanceMatrix[3].y;",
        "}",
        "#endif",
      ].join("\n"));
  };
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  material.customProgramCacheKey = () => "corn-maze-hedges-175";
  material.onBeforeCompile = deform;

  const bodyMesh = new THREE.InstancedMesh(body, material, cells.length);
  const leafMesh = new THREE.InstancedMesh(foliage, material, cells.length);
  bodyMesh.name = "corn-maze-hedge-body";
  leafMesh.name = "corn-maze-hedge-leaves";
  const m = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const scale = new THREE.Vector3(1, 1, 1);
  const axis = new THREE.Vector3(0, 1, 0);
  const tint = new THREE.Color();
  cells.forEach((c, i) => {
    p.set(c.x, c.y, c.z);
    q.identity();
    m.compose(p, q, scale);
    bodyMesh.setMatrixAt(i, m);
    q.setFromAxisAngle(axis, ((c.col * 3 + c.row * 5) % 4) * Math.PI / 2);
    m.compose(p, q, scale);
    leafMesh.setMatrixAt(i, m);
    const v = ((c.col * 7 + c.row * 11) % 5) / 4;
    tint.setRGB(0.91 + v * 0.09, 0.93 + v * 0.07, 0.91 + v * 0.09);
    leafMesh.setColorAt(i, tint);
  });
  for (const mesh of [bodyMesh, leafMesh]) {
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
    // The vertex shader bends each instance onto the terrain.
    if (mesh.boundingSphere) mesh.boundingSphere.radius += 2;
    mesh.boundingBox?.expandByScalar(2);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.userData = { noCull: true };
  }
  bodyMesh.castShadow = true;

  // Shadows use the same terrain deformation as the visible walls.
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.customProgramCacheKey = () => "corn-maze-hedges-depth-175";
  depth.onBeforeCompile = deform;
  bodyMesh.customDepthMaterial = depth;

  return {
    cells, bodyMesh, leafMesh,
    dispose() {
      body.dispose(); foliage.dispose(); material.dispose(); depth.dispose();
      bodyMesh.dispose(); leafMesh.dispose();
    },
  };
}
