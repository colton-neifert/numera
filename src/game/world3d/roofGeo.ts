// Run 159 BRIEF19_ROOFS: real roof architecture for the village houses, one vertex-coloured mesh per roof.
// A bell-cast gable (a touch flatter at the eaves), a dark deck under overlapping tile courses (each course a
// raised butt edge, so the roof reads as laid tiles, not a striped slab), eave fascia and soffit, barge boards
// down both rakes, a capped ridge, and gable ends that follow the roof line (plaster with timbers, or boards on
// log houses). Four styles from the house's roof colour: clay (V-crease tiles), slate (thin narrow tiles),
// shingle (mossy wood) and thatch (thick shaggy courses, fat ridge). Cached per size + style; matte, no shine.
import * as THREE from "three";

export type RoofStyle = "clay" | "slate" | "shingle" | "thatch";
export function roofStyleFor(hex: string): RoofStyle {
  const h = hex.toLowerCase();
  if (h === "#6c7c92") return "slate";
  if (h === "#7a8c48") return "shingle";
  if (h === "#b89456") return "thatch";
  return "clay";
}

/** Roof envelope shared with the house shell: eave height, ridge height, eave half-depth. */
/** Ridge-end overhang past the wall: 0.55, or 0.7 for thatch (roofGeo draws the slopes out to w/2 + this). */
export function roofEndOver(style: RoofStyle) {
  return style === "thatch" ? 0.7 : 0.55;
}

/**
 * NUM-206: height of the drawn roof deck (the tile undersides) above the house base at local z, before the
 * houseTallOf vertical scale. Same bell-cast profile roofGeo draws: eave (s=0) to ridge (s=1).
 */
export function roofDeckY(d: number, lz: number) {
  const { half, yE, yR } = roofDims(d);
  const s = Math.max(0, Math.min(1, 1 - Math.abs(lz) / half));
  return yE + (yR - yE) * (0.8 * s + 0.2 * s * s);
}

export function roofDims(d: number) {
  const half = d * 0.5 + 0.62;
  const rise = Math.tan(0.82) * half * 0.72;
  return { half, yE: 2.92, yR: 3.12 + rise + 0.12, wallTop: 3.1 };
}

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

const CACHE = new Map<string, THREE.BufferGeometry>();
let MAT: THREE.MeshStandardMaterial | null = null;
export function roofMaterial() {
  if (!MAT) {
    MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0 });
    // Look pass 3c: thatch faces (aStraw = 1) get fine straw strands running down the slope, bundle tone drift and a
    // ragged darker butt, so a thatched roof reads as straw instead of planks. Other roofs have no aStraw (reads 0).
    MAT.customProgramCacheKey = () => "roof-straw2";
    MAT.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float aStraw; varying float vStraw; varying vec3 vRoofP;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvStraw = aStraw; vRoofP = position;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>
varying float vStraw; varying vec3 vRoofP;
float stH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float stN(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(stH(i), stH(i + vec2(1.0, 0.0)), f.x), mix(stH(i + vec2(0.0, 1.0)), stH(i + vec2(1.0, 1.0)), f.x), f.y); }`)
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
  if (vStraw > 0.5) {
    vec2 q = vec2(vRoofP.x, vRoofP.y * 0.9 + abs(vRoofP.z) * 0.45);
    // Look pass 3f: coarser strands too, so the straw still reads at village distance (the fine ones alias away).
    float fine = stN(vec2(q.x * 46.0, q.y * 2.2)) * 0.6 + stN(vec2(q.x * 97.0, q.y * 4.5 + 3.0)) * 0.4;
    float fade = 1.0 - smoothstep(0.6, 2.2, fwidth(q.x * 46.0));
    float coarse = stN(vec2(q.x * 13.0, q.y * 0.9 + 7.0)) * 0.65 + stN(vec2(q.x * 21.0, q.y * 1.6)) * 0.35;
    float cfade = 1.0 - smoothstep(0.6, 2.0, fwidth(q.x * 21.0));
    float strand = mix(0.5, fine, fade) * 0.55 + mix(0.5, coarse, cfade) * 0.45;
    float bundle = stN(vec2(q.x * 3.1, q.y * 1.4));
    diffuseColor.rgb *= (0.66 + 0.68 * strand) * (0.88 + 0.24 * bundle);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.92, 0.96, 0.86), smoothstep(0.55, 0.85, bundle) * 0.5);
  }`,
        );
    };
  }
  return MAT;
}

type V = [number, number, number];
export function roofGeo(w: number, d: number, color: string, gable: "plaster" | "boards" | "stone" = "plaster") {
  const style = roofStyleFor(color);
  const key = `${w.toFixed(2)}:${d.toFixed(2)}:${color}:${gable}`;
  const hit = CACHE.get(key);
  if (hit) return hit;
  const pos: number[] = [];
  const col: number[] = [];
  const base = new THREE.Color(color);
  const tmp = new THREE.Color();
  const strawA: number[] = [];
  let straw = 0;
  const tri = (a: V, b: V, c: V, k: THREE.Color) => {
    pos.push(...a, ...b, ...c);
    strawA.push(straw, straw, straw);
    for (let i = 0; i < 3; i++) col.push(k.r, k.g, k.b);
  };
  // a,b,c,d counter-clockwise seen from the outside.
  const quad = (a: V, b: V, c: V, dd: V, k: THREE.Color) => {
    tri(a, b, c, k);
    tri(a, c, dd, k);
  };
  const shade = (c: THREE.Color, amt: number, hue = 0) => {
    tmp.copy(c);
    if (hue) tmp.offsetHSL(hue, 0, 0);
    tmp.lerp(amt < 0 ? DARK : LIGHT, Math.abs(amt));
    return tmp.clone();
  };
  const r = rng(Math.round(w * 97 + d * 31) + style.length * 7);

  const { half, yE, yR, wallTop } = roofDims(d);
  const R = yR - yE;
  const xr = w * 0.5 + (style === "thatch" ? 0.7 : 0.55);
  // Profile from eave (s=0) to ridge (s=1): bell-cast, a little flatter at the eave.
  const prof = (s: number): [number, number] => [half * (1 - s), yE + R * (0.8 * s + 0.2 * s * s)];
  const norm = (s: number): [number, number] => {
    const e = 1e-3;
    const [z0, y0] = prof(Math.max(0, s - e));
    const [z1, y1] = prof(Math.min(1, s + e));
    const tz = z1 - z0, ty = y1 - y0;
    const l = Math.hypot(tz, ty);
    return [ty / l, -tz / l]; // outward (+z, +y) for the south slope
  };
  const at = (x: number, s: number, lift: number): V => {
    const [z, y] = prof(s);
    const [nz, ny] = norm(s);
    return [x, y + ny * lift, z + nz * lift];
  };
  const slopeLen = (() => {
    let L = 0;
    for (let i = 0; i < 40; i++) {
      const [a, b] = prof(i / 40), [c, e] = prof((i + 1) / 40);
      L += Math.hypot(c - a, e - b);
    }
    return L;
  })();

  const P = {
    clay: { course: 0.46, tile: 0.62, butt: 0.075, vary: 0.07, hue: 0.012 },
    slate: { course: 0.34, tile: 0.42, butt: 0.04, vary: 0.09, hue: 0.02 },
    shingle: { course: 0.36, tile: 0.36, butt: 0.05, vary: 0.11, hue: 0.03 },
    thatch: { course: 0.95, tile: 0.34, butt: 0.15, vary: 0.08, hue: 0.012 },
  }[style];
  const deckCol = shade(base, -0.62);
  const wood = new THREE.Color("#5a3a22");
  const woodDark = new THREE.Color("#3e281a");
  const DECK = 0.18;

  // One slope (south, +z); the north slope is the mirror image.
  const start = pos.length;
  // Deck under the tiles (seams show it) and the soffit underneath.
  const SN = 14;
  for (let i = 0; i < SN; i++) {
    const s0 = i / SN, s1 = (i + 1) / SN;
    quad(at(-xr, s0, 0), at(xr, s0, 0), at(xr, s1, 0), at(-xr, s1, 0), deckCol);
    quad(at(-xr, s1, -DECK), at(xr, s1, -DECK), at(xr, s0, -DECK), at(-xr, s0, -DECK), shade(wood, -0.25));
  }
  // Eave fascia board.
  {
    const a = at(-xr, 0, 0.02), b = at(xr, 0, 0.02), c = at(xr, 0, -DECK - 0.08), e = at(-xr, 0, -DECK - 0.08);
    quad(e, c, b, a, wood);
  }
  // Tile courses.
  const n = Math.max(4, Math.round(slopeLen / P.course));
  for (let i = 0; i < n; i++) {
    const s0 = i / n, s1 = Math.min(1, (i + 1.04) / n);
    const stag = (i % 2) * 0.5;
    const nt = Math.ceil((2 * xr) / P.tile) + 1;
    for (let j = -1; j < nt; j++) {
      let x0 = -xr + (j + stag) * P.tile;
      let x1 = x0 + P.tile;
      const gap = style === "thatch" ? 0 : 0.012;
      x0 = Math.max(-xr, x0 + gap);
      x1 = Math.min(xr, x1 - gap);
      if (x1 - x0 < 0.05) continue;
      const t = P.butt * (0.75 + r() * 0.5);
      const k = shade(base, (r() - 0.5) * 2 * P.vary - (1 - s0) * 0.05, (r() - 0.5) * P.hue);
      const kb = shade(k, -0.42);
      // Thatch: the butt edge wanders, bundles droop a little.
      const ds = style === "thatch" ? (r() - 0.5) * 0.25 / n : 0;
      const sl = Math.max(0, s0 + ds);
      if (style === "clay") {
        // V-crease tile: raised edges, a gutter down the middle.
        const xm = (x0 + x1) * 0.5;
        const k2 = shade(k, -0.08);
        quad(at(x0, sl, t), at(xm, sl, t * 0.55), at(xm, s1, 0.01), at(x0, s1, 0.02), k);
        quad(at(xm, sl, t * 0.55), at(x1, sl, t), at(x1, s1, 0.02), at(xm, s1, 0.01), k2);
        quad(at(x0, sl, -0.01), at(xm, sl, -0.01), at(xm, sl, t * 0.55), at(x0, sl, t), kb);
        quad(at(xm, sl, -0.01), at(x1, sl, -0.01), at(x1, sl, t), at(xm, sl, t * 0.55), kb);
      } else if (style === "thatch") {
        // Continuous shaggy course: the butt thickness wanders smoothly along x, so bundles swell and dip.
        const tf = (x: number) => P.butt * (0.8 + 0.25 * Math.sin(x * 2.3 + i * 1.7) + 0.15 * Math.sin(x * 5.1 + i * 0.6));
        const t0 = tf(x0), t1 = tf(x1);
        // Look pass 3f (Payton: thatch "looks like planks"): fewer, deeper courses with a rounded (bulging) profile
        // instead of a flat slab, and a soft straw-coloured butt instead of a dark plank edge.
        const sm = s0 + (s1 - s0) * 0.4;
        straw = 1;
        quad(at(x0, s0, t0), at(x1, s0, t1), at(x1, sm, t1 * 0.82), at(x0, sm, t0 * 0.82), shade(k, -0.03));
        quad(at(x0, sm, t0 * 0.82), at(x1, sm, t1 * 0.82), at(x1, s1, 0.02), at(x0, s1, 0.02), k);
        quad(at(x0, s0 - 0.004, -0.01), at(x1, s0 - 0.004, -0.01), at(x1, s0, t1), at(x0, s0, t0), shade(k, -0.06));
        straw = 0;
      } else {
        quad(at(x0, sl, t), at(x1, sl, t), at(x1, s1, 0.015), at(x0, s1, 0.015), k);
        quad(at(x0, sl, -0.01), at(x1, sl, -0.01), at(x1, sl, t), at(x0, sl, t), kb);
      }
    }
  }
  // Barge boards down the rake at both gable ends (wide plank, darker edge).
  for (const sx of [-1, 1]) {
    const xo = sx * (xr + 0.06), xi = sx * (xr - 0.06);
    const BH = style === "thatch" ? 0.42 : 0.34;
    for (let i = 0; i < SN; i++) {
      const s0 = i / SN, s1 = (i + 1) / SN;
      const top0 = at(xo, s0, P.butt + 0.06), top1 = at(xo, s1, P.butt + 0.06);
      const bot0 = at(xo, s0, -BH), bot1 = at(xo, s1, -BH);
      const kk = shade(wood, (r() - 0.5) * 0.08);
      // outer face (normal ±x)
      if (sx > 0) quad(bot0, bot1, top1, top0, kk);
      else quad(bot1, bot0, top0, top1, kk);
      // top edge
      const ti0 = at(xi, s0, P.butt + 0.06), ti1 = at(xi, s1, P.butt + 0.06);
      if (sx > 0) quad(ti0, top0, top1, ti1, woodDark);
      else quad(top0, ti0, ti1, top1, woodDark);
      // bottom edge (seen from below)
      const bi0 = at(xi, s0, -BH), bi1 = at(xi, s1, -BH);
      if (sx > 0) quad(bot0, bi0, bi1, bot1, woodDark);
      else quad(bi0, bot0, bot1, bi1, woodDark);
      // inner face
      if (sx > 0) quad(bi1, bi0, ti0, ti1, woodDark);
      else quad(bi0, bi1, ti1, ti0, woodDark);
    }
  }
  // Mirror the slope to the north side (z -> -z, winding flipped).
  const end = pos.length;
  for (let i = start; i < end; i += 9) {
    const v = pos.slice(i, i + 9);
    const c = col.slice((i / 3) * 3, (i / 3) * 3 + 9);
    // flip: a, c, b
    pos.push(v[0]!, v[1]!, -v[2]!, v[6]!, v[7]!, -v[8]!, v[3]!, v[4]!, -v[5]!);
    const sv = strawA[i / 3]!;
    strawA.push(sv, sv, sv);
    // north slope a touch darker (it faces away from the sun mostly)
    for (let q = 0; q < 9; q++) col.push(c[q]! * 0.9);
  }
  // Ridge cap: a rounded roll of capping tiles along the top.
  {
    const rr = style === "thatch" ? 0.34 : 0.17;
    const yC = yR + (style === "thatch" ? 0.08 : 0.02);
    const capL = style === "thatch" ? 1.2 : 0.5;
    const nc = Math.ceil((2 * xr + 0.1) / capL);
    straw = style === "thatch" ? 1 : 0;
    const SEG = 6;
    for (let c = 0; c < nc; c++) {
      const x0 = -xr - 0.05 + c * ((2 * xr + 0.1) / nc), x1 = x0 + (2 * xr + 0.1) / nc;
      const k = shade(base, style === "thatch" ? -0.18 + (r() - 0.5) * 0.08 : -0.3 + (r() - 0.5) * 0.1);
      for (let g = 0; g < SEG; g++) {
        const a0 = (g / SEG) * Math.PI, a1 = ((g + 1) / SEG) * Math.PI;
        const p = (x: number, a: number, grow: number): V => [x, yC + Math.sin(a) * rr * grow, Math.cos(a) * rr * 1.15 * grow];
        // each cap flares slightly at its lower (x0) end so the joints read
        quad(p(x1, a0, 0.96), p(x1, a1, 0.96), p(x0, a1, 1.06), p(x0, a0, 1.06), k);
      }
      // the flared lip face
      for (let g = 0; g < SEG; g++) {
        const a0 = (g / SEG) * Math.PI, a1 = ((g + 1) / SEG) * Math.PI;
        const p = (a: number, grow: number): V => [x0, yC + Math.sin(a) * rr * grow, Math.cos(a) * rr * 1.15 * grow];
        quad(p(a0, 0.9), p(a0, 1.06), p(a1, 1.06), p(a1, 0.9), shade(k, -0.35));
      }
    }
  }
  straw = 0;
  // Gable ends following the roof line (from the wall top up to the underside of the deck).
  {
    const xg = w * 0.5 + 0.01;
    const under = (z: number) => {
      // invert prof for |z|: s = 1 - |z|/half
      const s = 1 - Math.abs(z) / half;
      return prof(s)[1] - DECK - 0.02;
    };
    const plaster = new THREE.Color(gable === "boards" ? "#8a6240" : gable === "stone" ? "#c9bca4" : "#efe2cc");
    const NZ = 16;
    const zw = d * 0.5;
    for (const sx of [-1, 1]) {
      for (let i = 0; i < NZ; i++) {
        const z0 = -zw + (i / NZ) * 2 * zw, z1 = -zw + ((i + 1) / NZ) * 2 * zw;
        const k = gable === "boards" ? shade(plaster, (i % 2 ? -0.1 : 0.04) + (r() - 0.5) * 0.06) : shade(plaster, (r() - 0.5) * 0.03);
        const a: V = [sx * xg, wallTop - 0.02, z0], b: V = [sx * xg, wallTop - 0.02, z1];
        const c: V = [sx * xg, under(z1), z1], e: V = [sx * xg, under(z0), z0];
        if (sx > 0) quad(a, e, c, b, k);
        else quad(b, c, e, a, k);
      }
      if (gable === "plaster") {
        // Timbers: tie beam, collar beam, king post and two braces, standing proud of the plaster.
        const xo = sx * (xg + 0.05);
        const beam = (y0: number, y1: number, z0: number, z1: number, hw: number) => {
          // a flat bar from (z0,y0) to (z1,y1), half-width hw
          const dz = z1 - z0, dy = y1 - y0, l = Math.hypot(dz, dy) || 1;
          const oz = (-dy / l) * hw, oy = (dz / l) * hw;
          const A: V = [xo, y0 - oy, z0 - oz], B: V = [xo, y1 - oy, z1 - oz], C: V = [xo, y1 + oy, z1 + oz], D: V = [xo, y0 + oy, z0 + oz];
          const k = shade(woodDark, (r() - 0.5) * 0.1);
          if (sx > 0) quad(A, D, C, B, k);
          else quad(A, B, C, D, k);
        };
        const yTop = under(0);
        const yCol = wallTop + (yTop - wallTop) * 0.5;
        let zc = 0;
        while (zc < zw && under(zc + 0.05) > yCol + 0.12) zc += 0.05;
        beam(wallTop + 0.08, wallTop + 0.08, -zw + 0.05, zw - 0.05, 0.1);
        beam(yCol, yCol, -zc, zc, 0.08);
        beam(wallTop + 0.08, yTop - 0.05, 0, 0, 0.09);
        beam(wallTop + 0.12, yCol, -zw * 0.62, -0.1, 0.06);
        beam(wallTop + 0.12, yCol, zw * 0.62, 0.1, 0.06);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  if (style === "thatch") g.setAttribute("aStraw", new THREE.Float32BufferAttribute(strawA, 1));
  g.computeVertexNormals();
  g.computeBoundingBox();
  g.computeBoundingSphere();
  CACHE.set(key, g);
  return g;
}
const DARK = new THREE.Color("#1a120e");
const LIGHT = new THREE.Color("#fff4e0");
