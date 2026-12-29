import * as THREE from "three";

export const MAX_DRIPS = 64;
export const MAX_MARKS = 72;

export type Drip = {
  active: boolean;
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  ground: number;
  age: number;
  size: number;
};
type Mark = { active: boolean; x: number; y: number; z: number; age: number; life: number; size: number; nx: number; ny: number; nz: number };

function put(a: Float32Array | ArrayLike<number>, i: number, x: number, y: number, z: number, sx: number, sy: number, sz: number) {
  const m = a as Float32Array;
  const o = i * 16;
  m[o] = sx; m[o + 1] = 0; m[o + 2] = 0; m[o + 3] = 0;
  m[o + 4] = 0; m[o + 5] = sy; m[o + 6] = 0; m[o + 7] = 0;
  m[o + 8] = 0; m[o + 9] = 0; m[o + 10] = sz; m[o + 11] = 0;
  m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
}

function setup(mesh: THREE.InstancedMesh, name: string) {
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.visible = false;
  mesh.raycast = () => {};
  mesh.userData = { characterWetFx: true, noCull: true, noCamHit: true, noCamFade: true };
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < mesh.count; i++) put(mesh.instanceMatrix.array, i, 0, -1000, 0, 0, 0, 0);
}

/** Fixed pools: falling water drops and the small dark spots they leave on the ground. */
export class CharacterDrips {
  readonly group = new THREE.Group();
  readonly drops: Drip[] = [];
  readonly marks: Mark[] = [];
  readonly dropMesh: THREE.InstancedMesh;
  readonly markMesh: THREE.InstancedMesh;
  private readonly alpha: THREE.InstancedBufferAttribute;
  private dropCursor = 0;
  private markCursor = 0;

  constructor() {
    const profile = [
      new THREE.Vector2(0.001, -0.5),
      new THREE.Vector2(0.30, -0.40),
      new THREE.Vector2(0.48, -0.16),
      new THREE.Vector2(0.43, 0.08),
      new THREE.Vector2(0.23, 0.32),
      new THREE.Vector2(0.001, 0.62),
    ];
    const dropGeo = new THREE.LatheGeometry(profile, 7);
    const dropMat = new THREE.MeshBasicMaterial({
      color: "#b9e2f5", transparent: true, opacity: 0.88, depthWrite: false,
    });
    this.dropMesh = new THREE.InstancedMesh(dropGeo, dropMat, MAX_DRIPS);
    setup(this.dropMesh, "characterWetDrops");
    this.dropMesh.renderOrder = 3;

    const markGeo = new THREE.PlaneGeometry(1, 1);
    markGeo.rotateX(-Math.PI / 2);
    this.alpha = new THREE.InstancedBufferAttribute(new Float32Array(MAX_MARKS), 1);
    this.alpha.setUsage(THREE.DynamicDrawUsage);
    markGeo.setAttribute("dripAlpha", this.alpha);
    const markMat = new THREE.MeshBasicMaterial({
      color: "#263126", transparent: true, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      side: THREE.DoubleSide,
    });
    markMat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float dripAlpha; varying float vDripAlpha; varying vec2 vDripUv;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvDripAlpha = dripAlpha; vDripUv = uv;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vDripAlpha; varying vec2 vDripUv;")
        .replace("#include <color_fragment>", "#include <color_fragment>\nfloat dr = length(vDripUv - 0.5) * 2.0;\ndiffuseColor.a *= vDripAlpha * (1.0 - smoothstep(0.45, 1.0, dr));");
    };
    markMat.customProgramCacheKey = () => "character-wet-ground-v1";
    this.markMesh = new THREE.InstancedMesh(markGeo, markMat, MAX_MARKS);
    setup(this.markMesh, "characterWetMarks");
    this.markMesh.renderOrder = 2;
    this.group.add(this.markMesh, this.dropMesh);
    this.group.name = "characterWetEffects";
    this.group.userData.characterWetFx = true;
    for (let i = 0; i < MAX_DRIPS; i++) this.drops.push({ active: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, ground: 0, age: 0, size: 0 });
    for (let i = 0; i < MAX_MARKS; i++) this.marks.push({ active: false, x: 0, y: 0, z: 0, age: 0, life: 0, size: 0, nx: 0, ny: 1, nz: 0 });
  }

  emit(x: number, y: number, z: number, vx: number, vz: number, ground: number, size: number) {
    let index = -1;
    for (let n = 0; n < MAX_DRIPS; n++) {
      const i = (this.dropCursor + n) % MAX_DRIPS;
      if (!this.drops[i]!.active) { index = i; break; }
    }
    if (index < 0) return false;
    this.dropCursor = (index + 1) % MAX_DRIPS;
    const d = this.drops[index]!;
    d.active = true;
    d.x = x; d.y = y; d.z = z;
    d.vx = vx; d.vz = vz; d.vy = -0.25;
    d.ground = ground;
    d.age = 0;
    d.size = size;
    return true;
  }

  setGround(d: Drip, ground: number, nx = 0, ny = 1, nz = 0) {
    d.ground = ground;
    // Store the normal in the drop? Ground marks use the hero floor normal supplied at emission.
    this.pendingNormals.set(nx, ny, nz);
  }
  private pendingNormals = new THREE.Vector3(0, 1, 0);

  land(d: Drip, nx = 0, ny = 1, nz = 0) {
    const m = this.marks[this.markCursor]!;
    this.markCursor = (this.markCursor + 1) % MAX_MARKS;
    m.active = true;
    m.x = d.x; m.y = d.ground + 0.018; m.z = d.z;
    m.age = 0;
    m.life = 4.5;
    m.size = d.size * 2.7;
    m.nx = nx; m.ny = ny; m.nz = nz;
    d.active = false;
  }

  update(dt: number, nx = 0, ny = 1, nz = 0) {
    let drops = 0, marks = 0;
    const da = this.dropMesh.instanceMatrix.array;
    const ma = this.markMesh.instanceMatrix.array;
    const alpha = this.alpha.array as Float32Array;
    for (let i = 0; i < MAX_DRIPS; i++) {
      const d = this.drops[i]!;
      if (d.active && dt > 0) {
        d.age += dt;
        d.vy -= 11 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.z += d.vz * dt;
        if (d.y <= d.ground) this.land(d, nx, ny, nz);
        else if (d.age > 2) d.active = false;
      }
      if (d.active) {
        const s = d.size * Math.min(1, 0.35 + d.age * 12);
        put(da, i, d.x, d.y, d.z, s, s * (1.15 + Math.min(0.65, -d.vy * 0.12)), s);
        drops++;
      } else put(da, i, 0, -1000, 0, 0, 0, 0);
    }
    for (let i = 0; i < MAX_MARKS; i++) {
      const m = this.marks[i]!;
      if (m.active && dt > 0) {
        m.age += dt;
        if (m.age >= m.life) m.active = false;
      }
      if (m.active) {
        const grow = Math.min(1, 0.6 + m.age * 8);
        const s = m.size * grow;
        put(ma, i, m.x, m.y, m.z, s, 1, s * 0.82);
        const o = i * 16;
        // Align the flat mark with the ground slope.
        ma[o + 1] = -m.nx / Math.max(0.2, m.ny) * s;
        ma[o + 9] = -m.nz / Math.max(0.2, m.ny) * s * 0.82;
        alpha[i] = 0.48 * Math.min(1, (m.life - m.age) / 1.6);
        marks++;
      } else {
        put(ma, i, 0, -1000, 0, 0, 0, 0);
        alpha[i] = 0;
      }
    }
    const was = this.dropMesh.visible || this.markMesh.visible;
    this.dropMesh.visible = drops > 0;
    this.markMesh.visible = marks > 0;
    if (drops || marks || was) {
      this.dropMesh.instanceMatrix.needsUpdate = true;
      this.markMesh.instanceMatrix.needsUpdate = true;
      this.alpha.needsUpdate = true;
    }
  }

  clear() {
    for (const d of this.drops) d.active = false;
    for (const m of this.marks) m.active = false;
    this.update(0);
  }

  dispose() {
    this.clear();
    this.dropMesh.dispose();
    this.markMesh.dispose();
    this.dropMesh.geometry.dispose();
    this.markMesh.geometry.dispose();
    (this.dropMesh.material as THREE.Material).dispose();
    (this.markMesh.material as THREE.Material).dispose();
  }
}
