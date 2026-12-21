import * as THREE from "three";
import { useMemo } from "react";
import { atmo } from "../lush/atmo";
import { SKULL_C, skullPoint } from "../lush/skull";
import { dirAt, hairline, scalpAt, type HairStyle } from "../hairLocks";
import { getQuality } from "../../quality";

/**
 * Run 292 PEOPLE_PASS2 (Payton: "lush painterly fantasy", no strand planks): villager hair as smooth sculpted
 * volumes instead of faceted wedges.
 *
 *  - A shell grown over the skull from the hairline to the crown, thicker on top, thinning to nothing at the
 *    hairline so it melts into the scalp. Broad lock ridges run crown-to-hairline with a little swirl, and the
 *    hairline edge is scalloped by those locks, so it reads as combed clumps, not a helmet.
 *  - Long styles add a hanging curtain behind the shoulders (clumped ridges, ragged tips); ponytails and braids are
 *    one swept tube; buns are a wound lathe.
 *  - One shared strand texture (fine light/dark streaks running root to tip) as the colour map; on the High tier it
 *    doubles as a bump map. Smooth normals throughout. One or two draws per head, low poly (≈ 500-1400 tris).
 */

export type SoftHairKind = HairStyle | "short" | "curly" | "spiky";

let strand: THREE.CanvasTexture | null = null;
export function strandTex() {
  if (strand || typeof document === "undefined") return strand;
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 64;
  const g = c.getContext("2d")!;
  g.fillStyle = "#c8c8c8";
  g.fillRect(0, 0, 128, 64);
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 260; i++) {
    const x = rnd() * 128;
    const w = 0.6 + rnd() * 1.6;
    const v = rnd();
    g.fillStyle = v > 0.55 ? `rgba(255,248,236,${0.12 + rnd() * 0.22})` : `rgba(40,28,20,${0.08 + rnd() * 0.2})`;
    g.fillRect(x, 0, w, 64);
  }
  strand = new THREE.CanvasTexture(c);
  strand.wrapS = strand.wrapT = THREE.RepeatWrapping;
  strand.colorSpace = THREE.SRGBColorSpace;
  return strand;
}

const matCache = new Map<string, THREE.MeshLambertMaterial>();
/** Shared hair material: strand map, smooth shading, a soft sheen band and a warm rim. */
export function softHairMat(color: string, hi: boolean, double = false) {
  const key = `${color}|${hi ? 1 : 0}|${double ? 1 : 0}`;
  let m = matCache.get(key);
  if (m) return m;
  const tex = strandTex();
  m = new THREE.MeshLambertMaterial({
    color,
    map: tex,
    bumpMap: hi ? tex : null,
    bumpScale: hi ? 0.9 : 1,
    side: double ? THREE.DoubleSide : THREE.FrontSide,
  });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uHrSun = { value: atmo.sunDir };
    sh.uniforms.uHrSunCol = { value: atmo.sunColor };
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uHrSun; uniform vec3 uHrSunCol;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          vec3 hN = normalize(normal);
          vec3 hV = normalize(vViewPosition);
          vec3 hL = normalize((viewMatrix * vec4(uHrSun, 0.0)).xyz);
          vec3 hH = normalize(hL + hV);
          float ndh = max(dot(hN, hH), 0.0);
          float sheen = smoothstep(0.72, 0.98, ndh) * (1.0 - smoothstep(0.98, 1.0, ndh) * 0.5);
          totalEmissiveRadiance += uHrSunCol * diffuseColor.rgb * sheen * 0.55;
          float fr = pow(max(0.0, 1.0 - max(dot(hN, hV), 0.0)), 2.4);
          totalEmissiveRadiance += (uHrSunCol * 0.5 + diffuseColor.rgb * 0.5) * fr * 0.35 * smoothstep(-0.3, 0.7, dot(hN, hL));
          totalEmissiveRadiance += diffuseColor.rgb * 0.05;
        }`,
      );
  };
  m.customProgramCacheKey = () => "soft-hair-292";
  matCache.set(key, m);
  return m;
}

const D = Math.PI / 180;
const _d = new THREE.Vector3();
const _p = new THREE.Vector3();
const _q = new THREE.Vector3();

function smooth(a: number, b: number, x: number) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

type Spec = {
  base: HairStyle;
  thick: number;
  /** Lock ridges round the head. */
  locks: number;
  ridge: number;
  /** Swirl of the ridges toward the crown (deg per deg of elevation). */
  swirl: number;
  /** Extra small bumps (curls). */
  curl: number;
  /** Ridge sharpness (spiky). */
  sharp: number;
  /** Hairline lowered by this many degrees (fuller cut). */
  drop: number;
  /** Part line azimuth (deg) or null. */
  part: number | null;
};

function specFor(kind: SoftHairKind): Spec {
  switch (kind) {
    case "short":
      return { base: "parted", thick: 0.075, locks: 18, ridge: 0.18, swirl: 0.1, curl: 0, sharp: 1, drop: 6, part: null };
    case "curly":
      return { base: "messy", thick: 0.14, locks: 16, ridge: 0.22, swirl: 0.2, curl: 0.3, sharp: 1, drop: 4, part: null };
    case "spiky":
      return { base: "parted", thick: 0.11, locks: 14, ridge: 0.5, swirl: 0.35, curl: 0, sharp: 2.4, drop: 0, part: null };
    case "messy":
      return { base: "messy", thick: 0.11, locks: 13, ridge: 0.3, swirl: 0.3, curl: 0.08, sharp: 1.2, drop: 2, part: null };
    case "parted":
      return { base: "parted", thick: 0.085, locks: 16, ridge: 0.2, swirl: 0.12, curl: 0, sharp: 1, drop: 0, part: -28 };
    case "center":
      return { base: "center", thick: 0.09, locks: 16, ridge: 0.2, swirl: 0.1, curl: 0, sharp: 1, drop: 0, part: 0 };
    case "long":
    case "braid":
    case "pony":
      return { base: kind, thick: 0.085, locks: 16, ridge: 0.18, swirl: 0.06, curl: 0, sharp: 1, drop: 0, part: kind === "long" ? -18 : 0 };
    default:
      return { base: "wavy", thick: 0.1, locks: 14, ridge: 0.24, swirl: 0.22, curl: 0.04, sharp: 1, drop: 2, part: -24 };
  }
}

type Builder = { pos: number[]; uv: number[]; idx: number[] };
const nb = (): Builder => ({ pos: [], uv: [], idx: [] });
function toGeo(b: Builder) {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(b.uv, 2));
  g.setIndex(b.idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
/** Grid of (cols+1) x (rows+1) vertices, quads between them. */
function grid(b: Builder, cols: number, rows: number, at: (i: number, j: number) => [number, number, number], uvAt: (i: number, j: number) => [number, number], flip = false) {
  const o = b.pos.length / 3;
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const p = at(i, j);
      b.pos.push(p[0], p[1], p[2]);
      const t = uvAt(i, j);
      b.uv.push(t[0], t[1]);
    }
  }
  const W = cols + 1;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = o + j * W + i, c = a + 1, d = a + W, e = d + 1;
      if (flip) b.idx.push(a, c, d, c, e, d);
      else b.idx.push(a, d, c, c, d, e);
    }
  }
}

/** The shell's first and last columns sit on the same meridian: share their normals so no seam shows. */
function weldSeam(g: THREE.BufferGeometry, cols: number, rows: number) {
  const n = g.getAttribute("normal") as THREE.BufferAttribute;
  const W = cols + 1;
  for (let j = 0; j <= rows; j++) {
    const a = j * W, b = j * W + cols;
    const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b);
    const l = Math.hypot(x, y, z) || 1;
    n.setXYZ(a, x / l, y / l, z / l);
    n.setXYZ(b, x / l, y / l, z / l);
  }
  n.needsUpdate = true;
}

const cache = new Map<string, { shell: THREE.BufferGeometry; hang: THREE.BufferGeometry | null }>();

/** Skull-space hair volumes for one style (head space: centre (0,0.8,0.02), face toward −Z). */
export function softHairGeo(kind: SoftHairKind, under: boolean, hi: boolean) {
  const key = `${kind}|${under ? 1 : 0}|${hi ? 1 : 0}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const sp = specFor(kind);
  const cols = hi ? 56 : 36;
  const rows = hi ? 16 : 10;
  const long = sp.base === "long";
  // Hairline per column, scalloped by the locks so the edge reads as lock tips.
  const lineAt = (a: number) => {
    const base = hairline(a, sp.base) - sp.drop;
    const sc = Math.cos((a * D) * sp.locks * 0.5 + 0.7);
    return base - 3.2 * Math.max(0, sc) - (sp.curl > 0 ? 2 : 0);
  };
  const top = under ? 22 : 90;
  const shell = nb();
  grid(
    shell,
    cols,
    rows,
    (i, j) => {
      const a = -180 + (360 * i) / cols;
      const e0 = Math.min(top - 4, lineAt(a));
      const v = j / rows;
      const e = e0 + (top - e0) * (1 - (1 - v) * (1 - v));
      skullPoint(dirAt(a, e, _d), _p);
      // Thickness: none at the hairline, full by a third of the way up, a bit more at the crown and back.
      const edge = smooth(0, 0.32, v);
      const crown = 1 + 0.25 * smooth(30, 80, e) + (Math.abs(a) > 100 ? 0.12 : 0);
      // Lock ridges crown-to-edge with a swirl; partings dip; curls add small bumps.
      const ang = (a + e * sp.swirl * 2) * D * sp.locks;
      let ridge = Math.cos(ang);
      ridge = Math.sign(ridge) * Math.pow(Math.abs(ridge), 1 / sp.sharp);
      let k = sp.thick * edge * crown * (1 + sp.ridge * ridge * smooth(0.1, 0.6, v) * (1 - smooth(0.85, 1, v) * 0.6));
      if (sp.curl > 0) k *= 1 + sp.curl * Math.sin(a * D * 23 + e * D * 17) * Math.cos(e * D * 19 - a * D * 5);
      if (sp.part !== null && !under) {
        const da = Math.abs(((a - sp.part + 540) % 360) - 180);
        k *= 1 - 0.55 * Math.exp(-(da * da) / 18) * smooth(45, 70, e);
      }
      if (under) k *= 1 - smooth(top - 10, top, e) * 0.6;
      _q.copy(_p).sub(SKULL_C);
      const r = _q.length();
      _q.multiplyScalar((r + Math.max(0.004, k * 0.38)) / r).add(SKULL_C);
      return [_q.x, _q.y, _q.z];
    },
    (i, j) => [(i / cols) * 6, (j / rows) * 1.2],
  );
  // Close the crown: a fan cap is unnecessary since the top row collapses at e = 90.
  let hang: Builder | null = null;
  if (long) {
    hang = nb();
    const hc = hi ? 34 : 22;
    const hr = hi ? 10 : 7;
    // A curtain from ear to ear round the back, from the hairline down past the shoulders.
    grid(
      hang,
      hc,
      hr,
      (i, j) => {
        const a = 62 + ((360 - 124) * i) / hc;
        const t = j / hr;
        const e0 = lineAt(a) + 4;
        skullPoint(dirAt(a, e0, _d), _p);
        _q.copy(_p).sub(SKULL_C).setY(0).normalize();
        const back = Math.cos((a - 180) * D);
        const ridge = Math.cos(a * D * 20) * 0.012 + Math.cos(a * D * 7 + 1) * 0.008;
        const len = 0.5 + 0.08 * back + 0.035 * Math.sin(a * D * 11);
        const out = 0.035 + 0.06 * Math.sin(t * Math.PI * 0.85) + 0.03 * t + ridge * smooth(0.05, 0.4, t);
        const y = _p.y - len * t;
        const sidePull = (1 - Math.abs(back)) * 0.02 * t;
        return [_p.x + _q.x * (out - sidePull), y, _p.z + _q.z * out + 0.03 * t * Math.max(0, back)];
      },
      (i, j) => [(i / hc) * 4, (j / hr) * 1.6],
      true,
    );
  }
  const shellGeo = toGeo(shell);
  weldSeam(shellGeo, cols, rows);
  const out = { shell: shellGeo, hang: hang ? toGeo(hang) : null };
  cache.set(key, out);
  return out;
}

/** A swept clump: tube along a curve, fluted into strands; `braid` adds woven bulges. */
function clumpGeo(pts: [number, number, number][], r0: number, r1: number, braid: boolean, hi: boolean) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const segs = hi ? 28 : 18;
  const rad = hi ? 12 : 9;
  const b = nb();
  const frames = curve.computeFrenetFrames(segs, false);
  grid(
    b,
    rad,
    segs,
    (i, j) => {
      const t = j / segs;
      const c = curve.getPointAt(t);
      const th = (i / rad) * Math.PI * 2;
      let r = r0 + (r1 - r0) * t;
      r *= 1 - smooth(0.88, 1, t) * 0.85;
      r *= 1 + 0.12 * Math.cos(th * 5 + t * 6);
      if (braid) r *= 1 + 0.22 * Math.abs(Math.sin(t * 22 + (i % 2) * 1.2));
      const n = frames.normals[j]!, bn = frames.binormals[j]!;
      const ct = Math.cos(th), st = Math.sin(th);
      return [c.x + (n.x * ct + bn.x * st) * r, c.y + (n.y * ct + bn.y * st) * r, c.z + (n.z * ct + bn.z * st) * r];
    },
    (i, j) => [(i / rad) * 2, (j / segs) * 2],
  );
  return toGeo(b);
}

const clumpCache = new Map<string, THREE.BufferGeometry>();
function ponyGeo(braid: boolean, hi: boolean) {
  const key = `${braid ? "b" : "p"}${hi ? 1 : 0}`;
  let g = clumpCache.get(key);
  if (!g) {
    const root = scalpAt(180, braid ? 6 : 26);
    const pts: [number, number, number][] = braid
      ? [[root.x, root.y, root.z - 0.02], [0, root.y - 0.08, root.z + 0.06], [0, root.y - 0.24, root.z + 0.07], [0, root.y - 0.42, root.z + 0.04]]
      : [[root.x, root.y, root.z - 0.02], [0, root.y + 0.02, root.z + 0.08], [0, root.y - 0.12, root.z + 0.14], [0, root.y - 0.3, root.z + 0.12], [0, root.y - 0.42, root.z + 0.08]];
    g = clumpGeo(pts, braid ? 0.04 : 0.055, braid ? 0.022 : 0.03, braid, hi);
    clumpCache.set(key, g);
  }
  return g;
}

/** Two face-framing locks for long-haired styles: from the temple, past the cheek, down toward the shoulder. */
function frameGeo(hi: boolean, long: boolean) {
  const key = `frame${hi ? 1 : 0}${long ? "l" : "s"}`;
  let g = clumpCache.get(key);
  if (!g) {
    const parts: THREE.BufferGeometry[] = [];
    for (const sd of [-1, 1]) {
      const a = scalpAt(sd * 34, 46), b = scalpAt(sd * 62, 18), c = scalpAt(sd * 80, -14);
      const out = (p: THREE.Vector3, k: number) => {
        const d = p.clone().sub(SKULL_C).normalize();
        return [p.x + d.x * k, p.y + d.y * k, p.z + d.z * k] as [number, number, number];
      };
      const end: [number, number, number] = [sd * 0.25, long ? 0.36 : 0.46, c.z - 0.03];
      parts.push(clumpGeo([out(a, 0.03), out(b, 0.04), out(c, 0.035), end], 0.06, 0.035, false, hi));
    }
    g = mergeTwo(parts[0]!, parts[1]!);
    clumpCache.set(key, g);
  }
  return g;
}
function mergeTwo(a: THREE.BufferGeometry, b: THREE.BufferGeometry) {
  const pa = a.getAttribute("position").array as Float32Array, pb = b.getAttribute("position").array as Float32Array;
  const ua = a.getAttribute("uv").array as Float32Array, ub = b.getAttribute("uv").array as Float32Array;
  const na = a.getAttribute("normal").array as Float32Array, nbb = b.getAttribute("normal").array as Float32Array;
  const ia = Array.from(a.getIndex()!.array), ib = Array.from(b.getIndex()!.array);
  const off = pa.length / 3;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([...pa, ...pb], 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute([...na, ...nbb], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([...ua, ...ub], 2));
  g.setIndex([...ia, ...ib.map((i) => i + off)]);
  g.computeBoundingSphere();
  return g;
}

function bunGeo(hi: boolean) {
  const key = `bun${hi ? 1 : 0}`;
  let g = clumpCache.get(key);
  if (!g) {
    const prof: THREE.Vector2[] = [];
    const n = 10;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI;
      prof.push(new THREE.Vector2(Math.max(0.002, Math.sin(a) * 0.085), -Math.cos(a) * 0.062));
    }
    g = new THREE.LatheGeometry(prof, hi ? 28 : 18);
    // Wound: a spiral ridge round the bun so it reads as coiled hair.
    const p = g.getAttribute("position");
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const th = Math.atan2(x, z);
      const k = 1 + 0.07 * Math.cos(th * 2 + y * 90);
      p.setXYZ(i, x * k, y, z * k);
    }
    g.computeVertexNormals();
    clumpCache.set(key, g);
  }
  return g;
}

/** Villager hair: sculpted shell (+ curtain / pony / braid / bun). Lives in head space like HeroHair. */
export function SoftHair({ color, kind, under, bun, hiOverride }: { color: string; kind: SoftHairKind; under: boolean; bun?: boolean; hiOverride?: boolean }) {
  const hi = hiOverride ?? getQuality() === "high";
  const geo = useMemo(() => softHairGeo(kind, under, hi), [kind, under, hi]);
  const mat = softHairMat(color, hi);
  const dark = softHairMat(shadeHex(color, -0.1), hi, true);
  const bunAt = useMemo(() => scalpAt(180, 52), []);
  return (
    <group>
      <mesh geometry={geo.shell} material={mat} castShadow receiveShadow dispose={null} />
      {geo.hang ? <mesh geometry={geo.hang} material={dark} castShadow dispose={null} /> : null}
      {!under && (kind === "pony" || kind === "braid") ? <mesh geometry={ponyGeo(kind === "braid", hi)} material={mat} castShadow dispose={null} /> : null}
      {!under && (kind === "pony" || kind === "braid" || kind === "long") ? <mesh geometry={frameGeo(hi, kind === "long")} material={mat} castShadow dispose={null} /> : null}
      {bun && !under ? (
        <mesh geometry={bunGeo(hi)} material={mat} position={[bunAt.x, bunAt.y + 0.03, bunAt.z + 0.05]} rotation={[-0.9, 0, 0]} castShadow dispose={null} />
      ) : null}
    </group>
  );
}

function shadeHex(hex: string, amt: number) {
  const c = new THREE.Color(hex);
  c.lerp(new THREE.Color(amt >= 0 ? "#ffffff" : "#000000"), Math.abs(amt));
  return `#${c.getHexString()}`;
}
