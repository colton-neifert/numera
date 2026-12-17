import * as THREE from "three";

/**
 * NUM-67 PAINTED_EARS (Kal t1297u, numera-peak/peak-opening-v1.jpg): the hero's ears as in the painting: plain,
 * rounded human ears, sitting low on the side of the head (eye line to nose base) and partly tucked under his messy
 * dark brown hair, shaded with the same skin material as the face (vertex colours multiply the skin colour, like the
 * head's cheeks). One closed soft mesh per ear: a rounded C outline (round top that leans back a touch, soft lobe),
 * a rolled helix rim round the top and back, a darker concha bowl inside, rosy rim and lobe.
 *
 * The hero model faces BACKWARD in code (his face looks -Z in proposal space). The old ears (Run 293c) were turned
 * so their bowl faced back (+Z) and their helix curled round the front edge; these face outward and a little
 * forward, with the helix at the back, the way real ears sit.
 *
 * Ear-local frame: +x = toward the back of the head, +y = up, +z = out from the head.
 */
export const HERO_EAR = {
  /** Ear centre in proposal head space (before HEAD_K): out to the side, eye line to nose base, just behind the midline. */
  x: 0.0805,
  y: 1.377,
  z: 0.017,
  /** Outline half-sizes (m): back, front, up, down. ~4.5 cm tall, ~2.3 cm wide. */
  back: 0.0135,
  front: 0.0095,
  up: 0.023,
  down: 0.022,
  /** Out-of-head thickness of the shell and the rolled helix. */
  dome: 0.0034,
  helix: 0.0026,
  bowl: 0.0036,
  /** Opening turns this far forward from straight out (rad), and the top leans back this much (rad). */
  tilt: 0.22,
  lean: 0.2,
} as const;

const sm = (a: number, b: number, x: number) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/** The ear outline at angle t (ccw from the back, +x): round top leaning back, soft narrower lobe. */
export function heroEarOutline(t: number): [number, number] {
  const c = Math.cos(t), s = Math.sin(t);
  const e = 2 / 2.4; // a soft superellipse: rounder than an oval, never pointed
  let x = (c >= 0 ? HERO_EAR.back : HERO_EAR.front) * Math.sign(c) * Math.pow(Math.abs(c), e);
  const y = (s >= 0 ? HERO_EAR.up : HERO_EAR.down) * Math.sign(s) * Math.pow(Math.abs(s), e);
  if (s < 0) x = x * (1 - 0.3 * s * s) - 0.002 * s * s; // lobe narrower and a touch forward
  else x += 0.0015 * s * s; // top leans back
  return [x, y];
}

/** Helix weight round the outline: the back and top roll over, the front (where it joins the head) does not. */
function helixW(t: number) {
  const c = Math.cos(t), s = Math.sin(t);
  return sm(-0.5, 0.35, c + 0.8 * Math.max(0, s)) * (1 - 0.6 * sm(0.4, 0.9, -s));
}

export type HeroEarStats = { width: number; height: number; depth: number; bowlMul: number; rimMul: number };

/** Builds one (left) ear. skinHex is the skin colour the vertex colours are relative to (C.skin). */
export function heroEarGeo(skinHex: string, NR = 9, NT = 40): THREE.BufferGeometry {
  const skin = new THREE.Color(skinHex);
  const mult = (hex: string) => {
    const t = new THREE.Color(hex);
    return new THREE.Color(t.r / skin.r, t.g / skin.g, t.b / skin.b);
  };
  const base = mult("#efc2a2"), bowlC = mult("#cf8f78"), rimC = mult("#f2b49c"), backC = mult("#e2ae92");
  const pos: number[] = [];
  const col: number[] = [];
  const ind: number[] = [];
  const c = new THREE.Color();
  const push = (x: number, y: number, z: number, cc: THREE.Color) => {
    pos.push(x, y, z);
    col.push(cc.r, cc.g, cc.b);
    return pos.length / 3 - 1;
  };
  const front = (r: number, t: number) => {
    const [ox, oy] = heroEarOutline(t);
    const x = ox * r, y = oy * r;
    const edge = Math.pow(Math.max(0, 1 - r * r), 0.8);
    const hw = helixW(t) * Math.exp(-(((r - 0.8) / 0.11) ** 2));
    const bowl = r >= 1 ? 0 : Math.exp(-(((x + 0.0015) / 0.0065) ** 2 + ((y + 0.002) / 0.0095) ** 2));
    let z = HERO_EAR.dome * edge + HERO_EAR.helix * hw - HERO_EAR.bowl * bowl * edge;
    if (r < 1) z = Math.max(z, 0.0008 * edge);
    const lobe = sm(0.45, 0.95, -Math.sin(t)) * sm(0.4, 0.9, r);
    c.copy(base).lerp(bowlC, 0.85 * bowl).lerp(rimC, Math.min(1, 0.55 * hw + 0.5 * lobe));
    return push(x, y, z, c);
  };
  const back = (r: number, t: number) => {
    const [ox, oy] = heroEarOutline(t);
    return push(ox * r, oy * r, -0.0024 * Math.sqrt(Math.max(0, 1 - r * r)), backC);
  };
  const F: number[][] = [];
  const B: number[][] = [];
  const fC = front(0, 0);
  for (let i = 1; i <= NR; i++) F[i] = Array.from({ length: NT }, (_, j) => front(i / NR, (j / NT) * Math.PI * 2));
  const bC = back(0, 0);
  for (let i = 1; i < NR; i++) B[i] = Array.from({ length: NT }, (_, j) => back(i / NR, (j / NT) * Math.PI * 2));
  B[NR] = F[NR];
  for (let j = 0; j < NT; j++) {
    const k = (j + 1) % NT;
    ind.push(fC, F[1][j], F[1][k]);
    ind.push(bC, B[1][k], B[1][j]);
    for (let i = 1; i < NR; i++) {
      ind.push(F[i][j], F[i + 1][j], F[i + 1][k], F[i][j], F[i + 1][k], F[i][k]);
      ind.push(B[i][j], B[i + 1][k], B[i + 1][j], B[i][j], B[i][k], B[i + 1][k]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(ind);
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.userData.earStats = {
    width: g.boundingBox!.max.x - g.boundingBox!.min.x,
    height: g.boundingBox!.max.y - g.boundingBox!.min.y,
    depth: g.boundingBox!.max.z,
    bowlMul: (bowlC.r + bowlC.g + bowlC.b) / 3,
    rimMul: (rimC.r + rimC.g + rimC.b) / 3,
  } satisfies HeroEarStats;
  return g;
}

/** Euler for the LEFT ear (out = -X): opening out and a little forward (-Z, his face side), top leaning back. The right ear mirrors it. */
export const HERO_EAR_ROT: [number, number, number] = [0, -Math.PI / 2 - HERO_EAR.tilt, -HERO_EAR.lean];
