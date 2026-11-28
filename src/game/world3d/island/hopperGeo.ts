import * as THREE from "three";

/**
 * Run 335 HOPPER_LOOK: the island hoppers as real little creatures (a squat horned-toad / frog shape), built from
 * smooth lofted meshes instead of a pear blob: one seamless body + head with a flat belly, a clear face (bulging
 * eyes with lids, pupils and a highlight, a smile, nostrils), folded back legs and thin front legs with toes.
 * Unit size: about 1 m nose to tail, 0.6 m tall. +z is forward (the face), y up, feet at y 0.
 */

export type BodyTone = { back: string; belly: string; spot?: string; cracks?: boolean };

/** Ring-loft through sections along z: {z, y (centre), rx, ry}. Flat-ish belly. Smooth normals. */
function loftBody(sec: [number, number, number, number][], tone: BodyTone, seg = 28) {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const back = new THREE.Color(tone.back);
  const belly = new THREE.Color(tone.belly);
  const spot = tone.spot ? new THREE.Color(tone.spot) : null;
  const c = new THREE.Color();
  for (let i = 0; i < sec.length; i++) {
    const [z, y, rx, ry] = sec[i]!;
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      const sy = Math.sin(a);
      // Belly flattens (a squat crawler), the back stays round.
      const yy = sy < 0 ? sy * 0.72 : sy;
      const px = Math.cos(a) * rx;
      const py = y + yy * ry;
      pos.push(px, py, z);
      const up = Math.max(0, Math.min(1, (sy + 0.35) / 0.9));
      c.copy(belly).lerp(back, up);
      if (spot && up > 0.6) {
        const n = Math.sin(px * 31 + z * 17) * Math.sin(z * 23 - px * 11);
        if (n > 0.55) c.lerp(spot, 0.75);
      }
      if (tone.cracks) {
        const k1 = Math.abs(Math.sin(a * 2.4 + z * 10));
        const k2 = Math.abs(Math.sin(z * 14 + a * 1.6 + 0.9));
        const gap = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(a * 5.5 - z * 6));
        const crack = Math.max(0, 1 - Math.min(k1, k2) / 0.16) * gap * up;
        // The red channel > 0.45 marks a crack for the glow overlay; the base stays charcoal.
        if (crack > 0.35) c.setRGB(0.12 + crack * 0.88, 0.11 + crack * 0.36, 0.1);
      }
      col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < sec.length - 1; i++)
    for (let j = 0; j < seg; j++) {
      const a = i * (seg + 1) + j;
      const b = a + seg + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A tapered tube along a smooth curve through `pts` (radius per point, lerped), rounded ends. */
export function taperTube(pts: THREE.Vector3[], radii: number[], radial = 10, perSeg = 6) {
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const n = (pts.length - 1) * perSeg;
  const frames = curve.computeFrenetFrames(n, false);
  const pos: number[] = [];
  const idx: number[] = [];
  const rAt = (t: number) => {
    const f = t * (radii.length - 1);
    const i = Math.min(radii.length - 2, Math.floor(f));
    return radii[i]! + (radii[i + 1]! - radii[i]!) * (f - i);
  };
  const p = new THREE.Vector3();
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    curve.getPointAt(t, p);
    // round the two ends
    const endK = Math.sqrt(Math.max(0.05, Math.min(1, Math.min(t, 1 - t) * n * 0.9)));
    const r = rAt(t) * (i === 0 || i === n ? 0.35 : endK);
    const N = frames.normals[i]!;
    const B = frames.binormals[i]!;
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      pos.push(p.x + (N.x * Math.cos(a) + B.x * Math.sin(a)) * r, p.y + (N.y * Math.cos(a) + B.y * Math.sin(a)) * r, p.z + (N.z * Math.cos(a) + B.z * Math.sin(a)) * r);
    }
  }
  for (let i = 0; i < n; i++)
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j;
      const b = a + radial + 1;
      idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Merge geometries that share the same attribute set (position + normal [+ color]). */
export function mergeGeos(list: THREE.BufferGeometry[]) {
  let total = 0;
  for (const g of list) total += g.getAttribute("position").count;
  const hasCol = list.every((g) => g.getAttribute("color"));
  const pos = new Float32Array(total * 3);
  const nrm = new Float32Array(total * 3);
  const col = hasCol ? new Float32Array(total * 3) : null;
  const idx: number[] = [];
  let o = 0;
  for (const g of list) {
    const p = g.getAttribute("position");
    pos.set(p.array as Float32Array, o * 3);
    nrm.set(g.getAttribute("normal").array as Float32Array, o * 3);
    if (col) col.set(g.getAttribute("color").array as Float32Array, o * 3);
    const gi = g.getIndex();
    if (gi) for (let i = 0; i < gi.count; i++) idx.push(gi.getX(i) + o);
    else for (let i = 0; i < p.count; i++) idx.push(i + o);
    o += p.count;
    g.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
  if (col) g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Body + head in one smooth piece (z -0.44 tail tip .. +0.5 snout). */
export function hopperBody(tone: BodyTone) {
  return loftBody(
    [
      [-0.46, 0.3, 0.004, 0.004],
      [-0.43, 0.3, 0.09, 0.08],
      [-0.36, 0.31, 0.18, 0.15],
      [-0.24, 0.32, 0.27, 0.21],
      [-0.09, 0.33, 0.31, 0.24],
      [0.05, 0.35, 0.29, 0.22],
      [0.15, 0.39, 0.235, 0.18],
      [0.24, 0.44, 0.245, 0.175],
      [0.33, 0.455, 0.235, 0.15],
      [0.41, 0.45, 0.19, 0.115],
      [0.46, 0.445, 0.12, 0.08],
      [0.49, 0.44, 0.05, 0.04],
      [0.5, 0.44, 0.004, 0.004],
    ],
    tone,
  );
}

/** One back leg, folded like a frog's (hip at the origin, so it can swing out on a hop). s = +1 right, -1 left. */
export function backLeg(s: number) {
  const leg = taperTube([V(0, 0, 0), V(s * 0.14, -0.08, 0.15), V(s * 0.12, -0.24, -0.06), V(s * 0.12, -0.29, 0.1)], [0.13, 0.095, 0.062, 0.045]);
  const toes = [-0.45, 0, 0.45].map((a) =>
    taperTube([V(s * 0.12, -0.29, 0.1), V(s * 0.12 + Math.sin(a) * 0.07, -0.295, 0.1 + Math.cos(a) * 0.1), V(s * 0.12 + Math.sin(a) * 0.1, -0.297, 0.1 + Math.cos(a) * 0.15)], [0.03, 0.022, 0.016], 8, 4),
  );
  return mergeGeos([leg, ...toes]);
}
/** One front leg (shoulder at the origin). */
export function frontLeg(s: number) {
  const leg = taperTube([V(0, 0, 0), V(s * 0.08, -0.12, 0.05), V(s * 0.06, -0.26, 0.1)], [0.075, 0.058, 0.044], 10, 5);
  const toes = [-0.5, 0, 0.5].map((a) =>
    taperTube([V(s * 0.06, -0.26, 0.1), V(s * 0.06 + Math.sin(a) * 0.05, -0.265, 0.1 + Math.cos(a) * 0.06), V(s * 0.06 + Math.sin(a) * 0.07, -0.268, 0.1 + Math.cos(a) * 0.09)], [0.022, 0.017, 0.012], 8, 4),
  );
  return mergeGeos([leg, ...toes]);
}
/** The smile: a thin dark curve round the front of the snout. */
export function mouthGeo() {
  return taperTube([V(-0.2, 0.42, 0.3), V(-0.12, 0.395, 0.43), V(0, 0.39, 0.485), V(0.12, 0.395, 0.43), V(0.2, 0.42, 0.3)], [0.008, 0.012, 0.013, 0.012, 0.008], 6, 6);
}
/** Eyelid mound (half dome) that the eyeball sits in. */
export function lidGeo() {
  const g = new THREE.SphereGeometry(0.085, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
  return g;
}
export function eyeballGeo() {
  return new THREE.SphereGeometry(0.068, 18, 14);
}
/** Pupil: a slightly domed lens. */
export function pupilGeo() {
  return new THREE.LatheGeometry([new THREE.Vector2(0.001, 0), new THREE.Vector2(0.036, 0.004), new THREE.Vector2(0.03, 0.014), new THREE.Vector2(0.001, 0.018)], 14);
}
export function horn(s: number) {
  return taperTube([V(0, 0, 0), V(s * 0.04, 0.08, -0.03), V(s * 0.09, 0.14, -0.1), V(s * 0.13, 0.17, -0.18)], [0.04, 0.03, 0.018, 0.004], 8, 5);
}
export function spineSpike() {
  return taperTube([V(0, 0, 0), V(0, 0.07, -0.03), V(0, 0.13, -0.08)], [0.035, 0.02, 0.003], 8, 4);
}
/** A faceted ice shard (crystals SHOULD be faceted). */
export function iceShard(h: number) {
  const g = new THREE.ConeGeometry(0.05, h, 5, 1);
  g.translate(0, h / 2, 0);
  return g;
}
/** A lily-pad leaf cap with a notch and a vein ridge. */
export function leafCap() {
  const g = new THREE.CircleGeometry(0.2, 24, 0.25, Math.PI * 2 - 0.5);
  const p = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i);
    const r = Math.hypot(x, y);
    p.setZ(i, -r * r * 1.6);
  }
  g.rotateX(-Math.PI / 2);
  g.computeVertexNormals();
  return g;
}
/** Desert frill: a ribbed half-fan standing up behind the head. */
export function frill() {
  const pos: number[] = [];
  const idx: number[] = [];
  const SEG = 18;
  for (let i = 0; i <= SEG; i++) {
    const a = -Math.PI * 0.1 + (i / SEG) * Math.PI * 1.2;
    const rib = 1 + 0.12 * Math.cos(i * Math.PI);
    for (const [r, z] of [[0.12, 0], [0.27 * rib, -0.05]] as const) pos.push(Math.cos(a) * r, Math.sin(a) * r, z);
  }
  for (let i = 0; i < SEG; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A long flicking tongue (unit length ~1.15 m along +z). Attack-only; the face itself is unchanged. */
export function tongueGeo() {
  return taperTube(
    [V(0, 0, 0), V(0, -0.02, 0.28), V(0.01, -0.05, 0.62), V(0, -0.04, 0.9), V(0, -0.02, 1.15)],
    [0.032, 0.028, 0.024, 0.02, 0.014],
    8,
    5,
  );
}
