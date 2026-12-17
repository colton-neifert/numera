import { useMemo, useRef } from "react";
import { StaticMerge } from "../staticMerge";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heroGaze } from "../heroFace";
import { live } from "../live";
import { lamb } from "../mats";
import { softSkinMat } from "../people/softSkin";
import { noseGeo } from "../people/softBody";
import { getQuality } from "../../quality";
import type { EyeMode, EyeStyle } from "../expression";
import type { EyePreset, MouthPreset } from "../people/facePresets";
const DEFAULT_EYES: EyeStyle = { sx: 1, sy: 1, tilt: 0, pupil: 1, iris: 1, spark2: false };

/**
 * Storybook head + face that is actually *on* the head.
 *
 * The skull is a sculpted ellipsoid (full cranium, soft cheeks, small chin) and every feature — eyes, lids,
 * brows, blush, mouth — is a thin piece of geometry projected onto that surface, a millimetre or so proud of
 * it. Nothing floats in front of the face, so it holds up from the side and from far away.
 * Head space: centre ≈ (0, 0.8, 0.02), face looks down −Z (same convention the old primitives used).
 */

import { SKULL_C as C, sculpt } from "./skull";
export { SKULL_C, SKULL_R, skullPoint } from "./skull";

let HEAD_GEO: THREE.BufferGeometry | null = null;
let HEAD_MESH: THREE.Mesh | null = null;

export function headGeo() {
  if (HEAD_GEO) return HEAD_GEO;
  const W = 48;
  const H = 44;
  const g = new THREE.SphereGeometry(1, W, H);
  const p = g.getAttribute("position");
  const v = new THREE.Vector3();
  const o = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    sculpt(v, o);
    p.setXYZ(i, o.x, o.y, o.z);
  }
  g.computeVertexNormals();
  // Close the UV seam so there is no shading crease down the side of the head.
  const n = g.getAttribute("normal");
  for (let j = 0; j <= H; j++) {
    const a = j * (W + 1);
    const b = a + W;
    const nx = n.getX(a) + n.getX(b);
    const ny = n.getY(a) + n.getY(b);
    const nz = n.getZ(a) + n.getZ(b);
    const l = Math.hypot(nx, ny, nz) || 1;
    n.setXYZ(a, nx / l, ny / l, nz / l);
    n.setXYZ(b, nx / l, ny / l, nz / l);
  }
  g.computeBoundingSphere();
  HEAD_GEO = g;
  return g;
}

let HERO_HEAD: THREE.BufferGeometry | null = null;
/** Run 147m: the hero's own head (Payton's ref mannequin): same cranium and upper face as the elf egg (so every
 *  projected feature still sits on it), but the cheeks taper in straight planes to a slightly pointed chin. */
export function heroHeadGeo() {
  if (HERO_HEAD) return HERO_HEAD;
  const g = headGeo().clone();
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const t = Math.min(1, Math.max(0, (0.76 - y) / 0.28));
    const wf = Math.min(1, Math.max(0, (0.18 - z) / 0.3));
    x *= 1 - 0.34 * t * (0.4 + 0.6 * t) * wf;
    // Run 147z19: narrower jaw (extra taper only below the cheekbones, so eye-line width and face length hold).
    const jt = Math.min(1, Math.max(0, (0.7 - y) / 0.2));
    x *= 1 - 0.12 * jt * wf;
    if (y < 0.58) {
      const k = Math.min(1, (0.58 - y) / 0.1) * Math.max(0, 1 - Math.abs(x) / 0.13) * wf;
      x *= 1 - 0.22 * Math.min(1, (0.58 - y) / 0.1) * wf; // Run 147z19: sharper chin point (narrower, not lower)
      y -= 0.03 * k; // Run 147q: only a small point // Run 147p: longer, sharper chin (ref)
      z -= 0.014 * k;
    }
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  g.computeBoundingSphere();
  HERO_HEAD = g;
  return g;
}

const ray = new THREE.Raycaster();
const from = new THREE.Vector3();
const dir = new THREE.Vector3(0, 0, 1);
const hitCache = new Map<number, [number, number, number, number, number, number]>();

/** Front-surface point + normal of the skull under face-plane coordinates (x, y). */
function onFace(x: number, y: number) {
  const key = Math.round(x * 2000) * 8192 + Math.round(y * 2000);
  let h = hitCache.get(key);
  if (!h) {
    if (!HEAD_MESH) {
      HEAD_MESH = new THREE.Mesh(headGeo(), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      HEAD_MESH.updateMatrixWorld(true);
    }
    from.set(x, y, -2);
    ray.set(from, dir);
    const hit = ray.intersectObject(HEAD_MESH, false)[0];
    if (hit) {
      const nn = hit.normal ?? new THREE.Vector3(0, 0, -1);
      h = [hit.point.x, hit.point.y, hit.point.z, nn.x, nn.y, nn.z];
    } else {
      // Off the silhouette: fall back to the centre plane so stray vertices tuck in behind the edge.
      h = [x, y, C.z, 0, 0, -1];
    }
    hitCache.set(key, h);
  }
  return h;
}

/** Wrap a flat 2D mesh onto the face, `lift` metres proud of the skin. */
function wrap(pts: [number, number][], tris: number[], lift: number) {
  const pos = new Float32Array(pts.length * 3);
  const nrm = new Float32Array(pts.length * 3);
  pts.forEach(([x, y], i) => {
    const h = onFace(x, y);
    pos[i * 3] = h[0] + h[3] * lift;
    pos[i * 3 + 1] = h[1] + h[4] * lift;
    pos[i * 3 + 2] = h[2] + h[5] * lift;
    nrm[i * 3] = h[3];
    nrm[i * 3 + 1] = h[4];
    nrm[i * 3 + 2] = h[5];
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nrm, 3));
  g.setIndex(tris);
  return g;
}

const geoCache = new Map<string, THREE.BufferGeometry>();
function cached(key: string, make: () => THREE.BufferGeometry) {
  let g = geoCache.get(key);
  if (!g) {
    g = make();
    geoCache.set(key, g);
  }
  return g;
}

/** Filled ellipse, tessellated in rings so it bends with the skull. Faces −Z. */
function ellipse(cx: number, cy: number, rx: number, ry: number, rot: number, lift: number, segs = 26, rings = 3) {
  return cached(`e${cx},${cy},${rx},${ry},${rot},${lift},${segs}`, () => {
    const pts: [number, number][] = [[cx, cy]];
    const tris: number[] = [];
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    for (let r = 1; r <= rings; r++) {
      for (let k = 0; k < segs; k++) {
        const a = (k / segs) * Math.PI * 2;
        const ex = (Math.cos(a) * rx * r) / rings;
        const ey = (Math.sin(a) * ry * r) / rings;
        pts.push([cx + ex * c - ey * s, cy + ex * s + ey * c]);
      }
    }
    for (let k = 0; k < segs; k++) tris.push(0, 1 + ((k + 1) % segs), 1 + k);
    for (let r = 1; r < rings; r++) {
      const a0 = 1 + (r - 1) * segs;
      const b0 = 1 + r * segs;
      for (let k = 0; k < segs; k++) {
        const k1 = (k + 1) % segs;
        tris.push(a0 + k, a0 + k1, b0 + k, a0 + k1, b0 + k1, b0 + k);
      }
    }
    return wrap(pts, tris, lift);
  });
}

/** A stroke along a 2D polyline with a width profile (0 … 1 along its length). Faces −Z. */
function stroke(key: string, line: [number, number][], width: (u: number) => number, lift: number) {
  return cached(`s${key},${lift}`, () => {
    const pts: [number, number][] = [];
    const tris: number[] = [];
    line.forEach((p, i) => {
      const a = line[Math.max(0, i - 1)]!;
      const b = line[Math.min(line.length - 1, i + 1)]!;
      const tx = b[0] - a[0];
      const ty = b[1] - a[1];
      const tl = Math.hypot(tx, ty) || 1;
      const w = width(i / (line.length - 1)) / 2;
      pts.push([p[0] - (ty / tl) * w, p[1] + (tx / tl) * w], [p[0] + (ty / tl) * w, p[1] - (tx / tl) * w]);
      if (i < line.length - 1) {
        const k = i * 2;
        tris.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      }
    });
    // Both windings: strokes are thin enough that orientation flips with the curve.
    const flip: number[] = [];
    for (let i = 0; i < tris.length; i += 3) flip.push(tris[i]!, tris[i + 2]!, tris[i + 1]!);
    return wrap(pts, tris.concat(flip), lift);
  });
}

/** Closed shape between an upper and a lower curve (open mouths). */
function lens(key: string, upper: [number, number][], lower: [number, number][], lift: number) {
  return cached(`l${key},${lift}`, () => {
    const pts: [number, number][] = [];
    const tris: number[] = [];
    const n = upper.length;
    for (let i = 0; i < n; i++) {
      const u = upper[i]!;
      const l = lower[i]!;
      const m: [number, number] = [(u[0] + l[0]) / 2, (u[1] + l[1]) / 2];
      pts.push(u, m, l);
      if (i < n - 1) {
        const k = i * 3;
        tris.push(k, k + 1, k + 3, k + 1, k + 4, k + 3, k + 1, k + 2, k + 4, k + 2, k + 5, k + 4);
        tris.push(k, k + 3, k + 1, k + 1, k + 3, k + 4, k + 1, k + 4, k + 2, k + 2, k + 4, k + 5);
      }
    }
    return wrap(pts, tris, lift);
  });
}

function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number, n = 14): [number, number][] {
  return Array.from({ length: n }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / (n - 1);
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry] as [number, number];
  });
}

function Ink({ geo, color, glow = 0, layer, opacity }: { geo: THREE.BufferGeometry; color: string; glow?: number; layer: number; opacity?: number }) {
  return (
    <mesh geometry={geo} renderOrder={layer}>
      <meshLambertMaterial
        color={color}
        emissive={color}
        emissiveIntensity={glow}
        transparent={opacity !== undefined}
        opacity={opacity ?? 1}
        depthWrite={opacity === undefined}
        polygonOffset
        polygonOffsetFactor={-layer}
        polygonOffsetUnits={-layer * 2}
      />
    </mesh>
  );
}

const EYE_Y = 0.828;
const EYE_X = 0.108;
const MM = 0.0011;

function irisTones(hex: string) {
  const c = new THREE.Color(hex);
  const hsl = { h: 0, s: 0, l: 0 };
  c.getHSL(hsl);
  const rim = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s + 0.1), Math.max(0.06, hsl.l * 0.45));
  const mid = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.1 + 0.1), Math.max(0.22, Math.min(0.42, hsl.l + 0.12)));
  const low = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.1 + 0.16), Math.max(0.36, Math.min(0.58, hsl.l + 0.3)));
  return { rim: `#${rim.getHexString()}`, mid: `#${mid.getHexString()}`, low: `#${low.getHexString()}` };
}

/**
 * Run 158 HERO_BRAVE (Payton: "his face looks sad"): the hero's upper lash line follows the eye's own tilt (outer
 * corners up) and ends in a short upward flick at the outer corner, instead of an arc whose heavy outer end dipped
 * down the side of the eye (a droopy, sad read).
 */
function heroLash(cx: number, rx: number, ry: number, sd: number, rot: number): [number, number][] {
  const pts = arc(0, 0, rx * 1.02, ry * 1.02, sd > 0 ? Math.PI * 0.92 : Math.PI * 0.08, sd > 0 ? Math.PI * 0.16 : Math.PI * 0.84, 14);
  pts.push([sd * rx * 1.2, ry * 0.5]);
  const c = Math.cos(rot), s2 = Math.sin(rot);
  return pts.map(([x, y]) => [cx + x * c - y * s2, EYE_Y + x * s2 + y * c] as [number, number]);
}

/** Run NUM-3: villager lash line with a short outer flick, same family as the hero's, a little softer. */
function animeLash(cx: number, rx: number, ry: number, sd: number, rot: number): [number, number][] {
  const pts = arc(0, 0, rx * 1.02, ry * 1.02, sd > 0 ? Math.PI * 0.92 : Math.PI * 0.08, sd > 0 ? Math.PI * 0.16 : Math.PI * 0.84, 14);
  pts.push([sd * rx * 1.12, ry * 0.42]);
  const c = Math.cos(rot), s2 = Math.sin(rot);
  return pts.map(([x, y]) => [cx + x * c - y * s2, EYE_Y + x * s2 + y * c] as [number, number]);
}

export function LushEyes({
  color,
  wide = 1,
  lashes,
  gaze,
  mode = "open",
  style,
  skin,
}: {
  color: string;
  wide?: number;
  lashes?: boolean;
  gaze?: boolean;
  /** Brief 7 eye state from the shared expression system. */
  mode?: EyeMode;
  /** Per-character eye design (shape, tilt, iris and pupil size). */
  style?: EyeStyle;
  skin?: string;
}) {
  const tone = useMemo(() => irisTones(color), [color]);
  const st = style ?? DEFAULT_EYES;
  const rx = 0.058 * wide * st.sx;
  const ry = 0.074 * wide * st.sy * (mode === "wide" ? 1.08 : 1);
  const pupilK = st.pupil * (mode === "wide" ? 0.55 : 1);
  const irisK = st.iris * (mode === "wide" ? 0.82 : 1);
  const k = `${wide},${st.sx},${st.sy},${st.tilt},${mode}`;
  // Hero: iris, pupil and catch-light slide together toward heroGaze (both eyes share one offset).
  const irisL = useRef<THREE.Group>(null);
  const irisR = useRef<THREE.Group>(null);
  const leftOpen = useRef<THREE.Group>(null);
  const leftShut = useRef<THREE.Group>(null);
  useFrame(() => {
    if (!gaze) return;
    const ox = heroGaze.x * rx * 0.36, oy = heroGaze.y * ry * 0.28;
    // Lift toward the viewer a hair as it slides so the inks never sink into the curved skull.
    const oz = -0.0015 - Math.abs(ox) * 0.35;
    irisL.current?.position.set(ox, oy, oz);
    irisR.current?.position.set(ox, oy, oz);
    // Run 176 AIM_WINK: live.aimWink flips every frame while drawing — toggle left open vs shut without a React re-render.
    const wink = live.aimWink;
    if (leftOpen.current) leftOpen.current.visible = !wink;
    if (leftShut.current) leftShut.current.visible = wink;
  });
  if (mode === "happy" || mode === "closed") {
    // ^ ^ smiling arcs (happy) or a soft lash curve (closed); no white, so nothing can stare.
    return (
      <group>
        {[-1, 1].map((sd) => (
          <Ink
            key={sd}
            geo={stroke(
              `${mode}${sd},${k}`,
              mode === "happy" ? arc(sd * EYE_X, EYE_Y - 0.02, rx, ry * 0.55, Math.PI * 0.1, Math.PI * 0.9, 14) : arc(sd * EYE_X, EYE_Y + 0.012, rx, 0.03, Math.PI * 1.08, Math.PI * 1.92, 14),
              (u) => 0.008 + 0.007 * Math.sin(u * Math.PI),
              MM * 3,
            )}
            color="#1c100b"
            layer={3}
          />
        ))}
      </group>
    );
  }
  // Run 176 AIM_WINK: left open + left shut both mounted; useFrame flips visibility from live.aimWink.
  return (
    <group>
      {gaze ? (
        <group ref={leftShut} visible={false}>
          <Ink
            geo={stroke(
              `winkL,${k}`,
              arc(-EYE_X, EYE_Y + 0.012, rx, 0.03, Math.PI * 1.08, Math.PI * 1.92, 14),
              (u) => 0.008 + 0.007 * Math.sin(u * Math.PI),
              MM * 3,
            )}
            color="#1c100b"
            layer={3}
          />
        </group>
      ) : null}
      {[-1, 1].map((sd) => {
        const cx = sd * EYE_X;
        const ix = cx - sd * 0.006;
        const iy = EYE_Y - 0.006;
        // Run 147: the half/squint lid. Its lower edge IS the lash line (the line used to sit across the middle of the
        // eye with the lashes left floating at the open-eye top, so it read as a brow fallen into the eye). A sad/sleepy
        // "half" now only droops over the top third.
        const lid = mode === "half" ? { y: EYE_Y + ry * 0.86, rx: rx * 1.12, ry: ry * 0.54, rot: sd * -0.05 } : { y: EYE_Y + ry * 0.92, rx: rx * 1.12, ry: ry * 0.44, rot: sd * 0.28 };
        const lidPt = (a: number): [number, number] => {
          const px = Math.cos(a) * lid.rx, py = Math.sin(a) * lid.ry;
          return [cx + px * Math.cos(lid.rot) - py * Math.sin(lid.rot), lid.y + px * Math.sin(lid.rot) + py * Math.cos(lid.rot)];
        };
        const lidLine = Array.from({ length: 14 }, (_, i) => lidPt(Math.PI * (sd > 0 ? 1.12 + (0.76 * i) / 13 : 1.88 - (0.76 * i) / 13)));
        const lidded = mode === "half" || mode === "squint";
        return (
          <group key={sd} ref={gaze && sd < 0 ? leftOpen : undefined}>
            <Ink geo={ellipse(cx, EYE_Y, rx, ry, sd * (-0.08 - st.tilt), MM)} color="#fffdf8" layer={1} />
            <group ref={sd < 0 ? irisL : irisR}>
              {/* Anime iris: dark rim ring, mid body, lighter lower crescent, pupil, big + small highlight. */}
              <Ink geo={ellipse(ix, iy, rx * 0.62 * irisK, ry * 0.66 * irisK, 0, MM * 1.5)} color={tone.rim} layer={2} />
              <Ink geo={ellipse(ix, iy, rx * 0.54 * irisK, ry * 0.58 * irisK, 0, MM * 2)} color={tone.mid} layer={2} />
              <Ink geo={ellipse(ix, iy - ry * 0.2 * irisK, rx * 0.4 * irisK, ry * 0.3 * irisK, 0, MM * 2.5, 16, 2)} color={tone.low} layer={3} />
              <Ink geo={ellipse(ix, iy, rx * 0.26 * pupilK, ry * 0.3 * pupilK, 0, MM * 3, 12, 2)} color="#1a120e" layer={3} />
              <Ink geo={ellipse(ix - sd * 0.012, iy + ry * 0.22, rx * 0.17 * (st.hl ?? 1), ry * 0.14 * (st.hl ?? 1), 0.2, MM * 4, 8, 1)} color="#ffffff" layer={4} />
              {st.spark2 ? <Ink geo={ellipse(ix + sd * 0.014, iy - ry * 0.26, rx * 0.07, ry * 0.06, 0, MM * 4, 6, 1)} color="#ffffff" layer={4} /> : null}
            </group>
            {mode === "half" || mode === "squint" ? (
              // Skin-coloured lid over the top of the eye: sleepy/sad droop or a flat angry/resolved top.
              <mesh geometry={ellipse(cx, lid.y, lid.rx, lid.ry, lid.rot, MM * 5, 20, 2)} renderOrder={5}>
                {/* Same lit skin material as the skull (rim light included), so the lid never shows as a patch. */}
                {lamb(skin ?? "#f2c8a8", { kind: "skin", rim: true })}
              </mesh>
            ) : null}
            {/* upper lash line, heavier toward the outer corner */}
            <Ink
              geo={stroke(
                `lid${sd},${k}`,
                lidded
                  ? lidLine
                  : gaze
                    ? heroLash(cx, rx, ry, sd, sd * (-0.08 - st.tilt))
                    : lashes
                      ? animeLash(cx, rx, ry, sd, sd * (-0.08 - st.tilt))
                      : arc(cx, EYE_Y, rx * 1.02, ry * 1.02, sd > 0 ? Math.PI * 0.94 : Math.PI * 0.06, sd > 0 ? Math.PI * 0.12 : Math.PI * 0.88, 16),
                (u) => (gaze ? 1.6 : lashes ? 1.35 : 1.12) /* Run 147z30: hero lash line heavier (ref); NUM-3: mascara flick only with lashes */ * (0.006 + 0.012 * Math.pow(u, 1.4)),
                MM * 7,
              )}
              color="#1c100b"
              layer={7}
            />
            {lashes
              ? [0.12, 0.22].map((a, i) => (
                  <Ink
                    key={i}
                    geo={stroke(
                      `lash${sd},${i},${k}`,
                      lidded
                        ? (() => {
                            // Run 147: lashes ride the lowered lid's outer end instead of floating at the open-eye top.
                            const [ox, oy] = lidLine[lidLine.length - 1 - i * 2];
                            return [
                              [ox, oy],
                              [ox + sd * rx * 0.4, oy + ry * 0.2 + i * 0.01],
                            ] as [number, number][];
                          })()
                        : [
                            [cx + sd * Math.cos(Math.PI * a) * rx, EYE_Y + Math.sin(Math.PI * a) * ry],
                            [cx + sd * Math.cos(Math.PI * a) * rx * 1.42, EYE_Y + Math.sin(Math.PI * a) * ry * 1.32 + 0.006],
                          ],
                      (u) => 0.011 * (1 - u * 0.8),
                      MM * 7,
                    )}
                    color="#1c100b"
                    layer={7}
                  />
                ))
              : null}
          </group>
        );
      })}
    </group>
  );
}

/** Closed eyes for blinks and sleep: a lash-dark curve where the eye was. */
export function LushLids({ wide = 1 }: { wide?: number }) {
  const rx = 0.058 * wide;
  return (
    <group>
      {[-1, 1].map((sd) => (
        <Ink
          key={sd}
          geo={stroke(`shut${sd},${wide}`, arc(sd * EYE_X, EYE_Y + 0.012, rx, 0.03, Math.PI * 1.08, Math.PI * 1.92, 14), (u) => 0.007 + 0.006 * Math.sin(u * Math.PI), MM * 3)}
          color="#1c100b"
          layer={3}
        />
      ))}
    </group>
  );
}

export function LushWrinkles() {
  const col = "#b08a72";
  return (
    <group>
      {[-1, 1].map((sd) => (
        <Ink
          key={`c${sd}`}
          geo={stroke(
            `crow${sd}`,
            [
              [sd * 0.148, EYE_Y + 0.012],
              [sd * 0.168, EYE_Y + 0.02],
              [sd * 0.188, EYE_Y + 0.01],
            ],
            () => 0.0045,
            MM * 3,
          )}
          color={col}
          layer={2}
          opacity={0.7}
        />
      ))}
      {[-1, 1].map((sd) => (
        <Ink
          key={`n${sd}`}
          geo={stroke(
            `naso${sd}`,
            [
              [sd * 0.028, 0.7],
              [sd * 0.052, 0.668],
              [sd * 0.07, 0.642],
            ],
            () => 0.005,
            MM * 3,
          )}
          color={col}
          layer={2}
          opacity={0.65}
        />
      ))}
      <Ink
        geo={stroke(
          "browline",
          [
            [-0.06, EYE_Y + 0.072],
            [0, EYE_Y + 0.066],
            [0.06, EYE_Y + 0.072],
          ],
          () => 0.004,
          MM * 3,
        )}
        color={col}
        layer={2}
        opacity={0.55}
      />
      <Ink
        geo={stroke(
          "fore",
          [
            [-0.08, EYE_Y + 0.132],
            [0, EYE_Y + 0.126],
            [0.08, EYE_Y + 0.132],
          ],
          () => 0.0042,
          MM * 2,
        )}
        color={col}
        layer={2}
        opacity={0.5}
      />
    </group>
  );
}

/** Run 147z17: lab override (charlab ?brow=mad) to check the hero's brows in each expression. */
export const browLab = { kind: "" };

export function LushBrows({ kind: kind0, girl, color = "#3a2416", eyeTop = 0.08, hero }: { kind: string; girl?: boolean; color?: string; /** Eye half-height above EYE_Y. */ eyeTop?: number; /** Run 147r: ref brows - thick, straight, steep. */ hero?: boolean }) {
  const kind = hero && browLab.kind ? browLab.kind : kind0;
  if (kind === "none") return null;
  const tilt = (sd: number) => {
    if (kind === "mad") return sd * -0.42;
    if (kind === "brave") return sd * -0.2;
    if (kind === "sad" || kind === "worried") return sd * 0.36;
    if (kind === "raised") return sd * 0.1;
    if (kind === "quirk") return sd > 0 ? 0.16 : -0.04;
    return sd * (hero ? -0.26 : girl ? 0.14 : -0.06); // Run 147z16/z17: hero brows angle down toward the nose (ref)
  };
  const liftOf = (sd: number) => (kind === "raised" ? (hero ? 0.003 : 0.014) /* Run 147z17: hero raised brows stay below the bangs */ : kind === "mad" ? -0.012 : kind === "quirk" ? (sd > 0 ? (hero ? 0.006 : 0.02) : -0.004) : 0);
  return (
    <group>
      {[-1, 1].map((sd) => {
        const t = hero && kind === "mad" ? sd * 0.42 : hero && kind === "brave" ? sd * 0.2 /* Run 158 HERO_BRAVE: a touch determined, not a scowl */ : tilt(sd);
        const cx = sd * (EYE_X + 0.004);
        const cy = EYE_Y + (hero ? 0.13 : 0.122) /* Run 147z15: up with the larger eyes; NUM-3: villager brows sit above the anime eye */ + liftOf(sd); // Run 147z2: hero brows higher, up under the bangs (ref face close-up)
        const width = (u: number) => (hero ? 0.05 /* Run 147z28: thicker (ref).  Run 147z17 (ref close-up): a wedge - broad at the temple end, tapering to a point at the nose */ * (0.18 + 0.82 * (sd > 0 ? u : 1 - u)) : (girl ? 0.022 : 0.028) * (0.35 + 0.65 * (sd > 0 ? u : 1 - u)));
        const raw = Array.from({ length: 9 }, (_, i) => {
          const u = i / 8 - 0.5;
          const x = u * (hero ? 0.13 : 0.118);
          const y = -u * u * (hero ? 0.03 : 0.06);
          return [cx + x * Math.cos(t) - y * Math.sin(t), cy + x * Math.sin(t) + y * Math.cos(t)] as [number, number];
        });
        // Run 147: never let a brow (its lower edge) dip onto the eye: a tilted mad/sad/worried brow on a big NPC eye
        // reached about 0.03 m into the white. Lift the whole stroke so it clears the eye top by a hair.
        const low = Math.min(...raw.map(([, y], i) => y - width(i / 8) * 0.5));
        const up = Math.max(0, EYE_Y + eyeTop + (hero ? 0.008 : 0.012) - low);
        const line = raw.map(([x, y]) => [x, y + up] as [number, number]);
        return <Ink key={sd} geo={stroke(`brow${sd},${kind},${girl ? 1 : 0}${hero ? "h" : ""},${up.toFixed(4)}`, line, width, MM * 6)} color={color} layer={6} />;
      })}
    </group>
  );
}

const MOUTH_Y = 0.648;

export function LushMouth({ kind, skin }: { kind: string; skin?: string }) {
  if (kind === "none") return null;
  const dark = "#5a1c1c";
  if (kind === "o") {
    return (
      <group>
        <Ink geo={ellipse(0, MOUTH_Y - 0.004, 0.026, 0.032, 0, MM * 2, 18, 2)} color={dark} layer={2} />
        <Ink geo={ellipse(0, MOUTH_Y - 0.018, 0.016, 0.012, 0, MM * 3, 12, 1)} color="#c9605c" layer={3} />
      </group>
    );
  }
  if (kind === "talk" || kind === "shout") {
    // Run 148 NPC_MOUTHS: a big open speaking mouth (talk flap) and a wide angry shout, with a tongue.
    const sh = kind === "shout";
    return (
      <group>
        <Ink geo={ellipse(0, MOUTH_Y - 0.008, sh ? 0.066 : 0.052, sh ? 0.046 : 0.034, 0, MM * 2, 20, 2)} color={dark} layer={2} />
        <Ink geo={ellipse(0, MOUTH_Y - (sh ? 0.038 : 0.028), sh ? 0.036 : 0.028, sh ? 0.014 : 0.011, 0, MM * 3, 14, 1)} color="#c9605c" layer={3} />
      </group>
    );
  }
  if (kind === "grin") {
    const n = 13;
    const upper = Array.from({ length: n }, (_, i) => {
      const u = i / (n - 1) - 0.5;
      return [u * 0.13, MOUTH_Y + 0.012 - u * u * 0.02] as [number, number];
    });
    const lower = Array.from({ length: n }, (_, i) => {
      const u = i / (n - 1) - 0.5;
      return [u * 0.13, MOUTH_Y + 0.012 - (0.25 - u * u) * 0.2] as [number, number];
    });
    const teeth = lower.map((l, i) => [l[0], Math.max(l[1], upper[i]![1] - 0.014)] as [number, number]);
    return (
      <group>
        <Ink geo={lens("grin", upper, lower, MM * 2)} color={dark} layer={2} />
        <Ink geo={lens("teeth", upper, teeth, MM * 3)} color="#fdf8ee" glow={0.2} layer={3} />
      </group>
    );
  }
  let line: [number, number][];
  if (kind === "line") line = [[-0.04, MOUTH_Y], [-0.013, MOUTH_Y], [0.013, MOUTH_Y], [0.04, MOUTH_Y]];
  // Run 158 HERO_BRAVE: a small confident almost-smile, corners lifted a hair, the right one a touch more.
  else if (kind === "smirk") line = Array.from({ length: 11 }, (_, i) => {
    const u = i / 10 - 0.5;
    return [u * 0.09, MOUTH_Y - 0.003 + u * u * 0.06 + Math.max(0, u) * 0.012] as [number, number];
  });
  else if (kind === "frown") line = Array.from({ length: 11 }, (_, i) => [(i / 10 - 0.5) * 0.1, MOUTH_Y - 0.018 + (0.25 - (i / 10 - 0.5) ** 2) * 0.1] as [number, number]);
  else if (kind === "cat" || kind === "bolt")
    line = Array.from({ length: 17 }, (_, i) => {
      const u = i / 16 - 0.5;
      return [u * 0.11, MOUTH_Y - 0.004 - Math.abs(Math.sin(u * Math.PI * 2)) * 0.016 + Math.abs(u) * 0.03] as [number, number];
    });
  else line = Array.from({ length: 13 }, (_, i) => [(i / 12 - 0.5) * 0.118, MOUTH_Y - 0.02 + ((i / 12 - 0.5) ** 2) * 0.13] as [number, number]);
  // Clean anime line: thin, tapered, warm brown-rose (no lip-roll relief, which read as a red ring).
  const width = (u: number) => 0.0022 + 0.0042 * Math.sin(u * Math.PI);
  const lip = skin ? tone(skin, -0.12) : "#d9a08e";
  return (
    <group>
      <Ink geo={stroke(`mouth${kind}`, line, width, MM * 4)} color="#6b2f2a" layer={2} />
      {kind === "smile" || kind === "line" || kind === "smirk" ? (
        <Ink geo={ellipse(0, MOUTH_Y - 0.016, 0.022, 0.006, 0, MM * 2, 14, 1)} color={lip} layer={1} opacity={0.35} />
      ) : null}
    </group>
  );
}

export function LushBlush({ color, amount, seed = "", soft }: { color: string; amount: number; seed?: string; /** Run 292: villagers get a soft oval only (no anime hatch lines). */ soft?: boolean }) {
  // Varied per character (Run 32): a soft oval or three little anime hatch lines, always high under the eyes.
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  const lines = !soft && (h & 1) === 1;
  const op = Math.min(0.6, amount * 0.55) * (soft ? 1.05 : 1);
  return (
    <group>
      {[-1, 1].map((sd) =>
        lines ? (
          <group key={sd}>
            <Ink geo={ellipse(sd * 0.17, 0.722, 0.044, 0.022, sd * 0.2, MM, 16, 2)} color={color} layer={1} opacity={op * 0.55} />
            {[-1, 0, 1].map((k) => (
              <Ink key={k} geo={stroke(`bl${sd}${k}`, [[sd * 0.17 + k * 0.022 - 0.008, 0.712], [sd * 0.17 + k * 0.022 + 0.008, 0.73]], () => 0.0026, MM * 2)} color={tone(color, -0.18)} layer={2} opacity={Math.min(0.75, op * 1.3)} />
            ))}
          </group>
        ) : (
          <Ink key={sd} geo={ellipse(sd * 0.168, 0.72, 0.046, 0.026, sd * 0.2, MM, 18, 2)} color={color} layer={1} opacity={op} />
        ),
      )}
    </group>
  );
}

/**
 * NUM-45 Run 547 CUSTOMIZER: cute freckles, a scatter of little warm dots across both cheeks and over the nose
 * bridge (face space like the blush, a layer above it so blush never hides them).
 */
const FRECKLE_DOTS: [number, number, number][] = [
  [0.118, 0.738, 0.0085], [0.142, 0.726, 0.0075], [0.168, 0.742, 0.008], [0.192, 0.728, 0.007], [0.152, 0.708, 0.0065],
  [0.182, 0.704, 0.006], [0.128, 0.712, 0.006], [0.206, 0.716, 0.0055], [0.03, 0.75, 0.0055], [0.052, 0.742, 0.006],
];
export function LushFreckles({ skin }: { skin: string }) {
  const col = tone(skin || "#e8b898", -0.62);
  return (
    <group>
      {[-1, 1].map((sd) =>
        FRECKLE_DOTS.map(([x, y, r], i) => (
          <Ink key={`fr${sd}${i}`} geo={ellipse(sd * x, y, r, r * 0.86, 0, MM * 3, 10, 1)} color={col} layer={3} opacity={0.82} />
        )),
      )}
    </group>
  );
}

function tone(hex: string, amt: number) {
  const c = new THREE.Color(hex);
  c.lerp(new THREE.Color(amt >= 0 ? "#ffffff" : "#5a2a1a"), Math.abs(amt));
  return `#${c.getHexString()}`;
}

let NOSE: THREE.BufferGeometry | null = null;
/** Low-poly hero nose in head space, origin on the skull between the eyes, face looking down -Z. */
function heroNoseGeo() {
  if (NOSE) return NOSE;
  const P: Record<string, [number, number, number]> = {
    top: [0, 0.004, 0.006],
    rL: [-0.011, -0.004, 0.006],
    rR: [0.011, -0.004, 0.006],
    ridge: [0, -0.03, -0.022],
    tip: [0, -0.05, -0.036],
    wL: [-0.024, -0.058, -0.008],
    wR: [0.024, -0.058, -0.008],
    tL: [-0.012, -0.056, -0.03],
    tR: [0.012, -0.056, -0.03],
    bot: [0, -0.066, -0.02],
    bL: [-0.016, -0.064, 0.002],
    bR: [0.016, -0.064, 0.002],
  };
  const T = [
    ["top", "rL", "ridge"], ["top", "ridge", "rR"],
    ["rL", "wL", "ridge"], ["rR", "ridge", "wR"],
    ["ridge", "wL", "tL"], ["ridge", "tR", "wR"],
    ["ridge", "tL", "tip"], ["ridge", "tip", "tR"],
    ["tip", "tL", "bot"], ["tip", "bot", "tR"],
    ["tL", "wL", "bot"], ["tR", "bot", "wR"],
    ["wL", "bL", "bot"], ["wR", "bot", "bR"],
  ];
  const pos: number[] = [];
  for (const t of T) for (const k of t) pos.push(...P[k]!);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  // Wind every face outward (away from a point inside the head).
  const c = new THREE.Vector3(0, -0.03, 0.05);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  const arr = g.getAttribute("position").array as Float32Array;
  for (let i = 0; i < arr.length; i += 9) {
    a.set(arr[i]!, arr[i + 1]!, arr[i + 2]!);
    b.set(arr[i + 3]!, arr[i + 4]!, arr[i + 5]!);
    d.set(arr[i + 6]!, arr[i + 7]!, arr[i + 8]!);
    const n = b.clone().sub(a).cross(d.clone().sub(a));
    const f = a.clone().add(b).add(d).multiplyScalar(1 / 3).sub(c);
    if (n.dot(f) < 0) for (let k = 0; k < 3; k++) { const t = arr[i + 3 + k]!; arr[i + 3 + k] = arr[i + 6 + k]!; arr[i + 6 + k] = t; }
  }
  // Run 32: soft radial normals (away from a point behind the tip) instead of per-facet ones; the facets facing
  // down/sideways went almost black under the sun.
  const nrm: number[] = [];
  const q = new THREE.Vector3();
  const cn = new THREE.Vector3(0, -0.02, 0.06);
  for (let i = 0; i < arr.length; i += 3) {
    q.set(arr[i]!, arr[i + 1]!, arr[i + 2]!).sub(cn).normalize();
    q.z = Math.min(q.z, -0.35);
    q.normalize();
    nrm.push(q.x, q.y, q.z);
  }
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nrm, 3));
  NOSE = g;
  return g;
}

/**
 * Run 41: elf ear in ear space (+Y out to the tip, +X the lower edge). Top edge straight from the tip back to the
 * head; the lower edge also runs straight from the tip and only near the head curves down into a small rounded
 * lobe that turns back up into the head. Medium thickness (soft bevel, not a pebble, not paper).
 */
const EAR_OUT: [number, number][] = [[-0.04, -0.004], [-0.004, 0.235], [0.05, 0.035]];
/** Run 44: the ear cups slightly across its width (edges curl toward -z, growing toward the base), so from a
 *  three-quarter view it reads as a curved ear, not a flat slab. Details on each face follow the same curve. */
const EAR_CUP = 7;
const cupZ = (x: number, y: number) => EAR_CUP * (x - 0.008) * (x - 0.008) * (1 - Math.min(1, Math.max(0, y / 0.24)) * 0.55);
function cupGeo<T extends THREE.BufferGeometry>(g: T, sign: number) {
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + sign * cupZ(p.getX(i), p.getY(i)));
  p.needsUpdate = true;
  g.computeVertexNormals();
  return g;
}
/** Run 61: thickness taper along the ear (1.12 at the root and lobe -> 0.7 at the tip) and the face height it gives. */
const earTaper = (y: number) => 1.12 - 0.42 * Math.min(1, Math.max(0, y / 0.235));
const earFaceZ = (y: number) => 0.022 * earTaper(y);
/** Lift a flat face detail onto the tapered ear face: +dz is away from the ear's centre plane. */
function onEarFace<T extends THREE.BufferGeometry>(g: T, lift: number) {
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) + lift * (earFaceZ(p.getY(i)) + 0.0007));
  p.needsUpdate = true;
  return g;
}
let _ear: THREE.ExtrudeGeometry | null = null;
function earGeo() {
  if (_ear) return _ear;
  const sh = new THREE.Shape();
  sh.moveTo(...EAR_OUT[0]!);
  sh.lineTo(...EAR_OUT[1]!);
  sh.lineTo(...EAR_OUT[2]!);
  sh.quadraticCurveTo(0.064, 0.0, 0.046, -0.04);
  sh.quadraticCurveTo(0.03, -0.062, 0.012, -0.042);
  sh.quadraticCurveTo(-0.006, -0.022, -0.04, -0.004);
  // Run 61: same outline (bevelSize unchanged, so the front silhouette is identical) but a fuller, rounder section:
  // most of the thickness is now a deep bevel (a lens edge rather than a slab with rounded corners), and it tapers
  // from ~0.049 thick at the root to ~0.031 at the tip (was a flat 0.036), so edge-on and from above it reads as a
  // rounded ear rather than a plank. Concha and rims follow the tapered face (earFaceZ).
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.01, bevelEnabled: true, bevelThickness: 0.017, bevelSize: 0.008, bevelSegments: 6, curveSegments: 12 });
  g.translate(0, 0, -0.005);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * earTaper(p.getY(i)));
  cupGeo(g, -1);
  _ear = g;
  return g;
}
/** Inner ear: the darker concha (an inset of the outline, laid just inside the face so it reads as a hollow). */
const _concha: Record<number, THREE.ShapeGeometry> = {};
function conchaGeo(f: number) {
  if (_concha[f]) return _concha[f]!;
  const sh = new THREE.Shape();
  sh.moveTo(-0.022, 0.012);
  sh.lineTo(-0.004, 0.165);
  sh.lineTo(0.03, 0.04);
  sh.quadraticCurveTo(0.04, 0.0, 0.026, -0.018);
  sh.quadraticCurveTo(0.004, -0.022, -0.022, 0.012);
  // Mesh is z-flipped and sits on face f: its local z maps to -z there, so it bends the other way per face.
  _concha[f] = cupGeo(onEarFace(new THREE.ShapeGeometry(sh, 8), 1), f);
  return _concha[f]!;
}
/**
 * Run 95: the inner ear as its own small inset mesh (not baked, own material), so it reads from the front at eye
 * level. A hollow that follows the ear outline: wide at the head, narrowing to the tip, curving down into the lobe.
 * Laid ~9 mm proud of the ear's front face (just over the helix rim tubes, which hid it at 3-5 mm) (ear space -z: the cupped face that looks forward and up), following the
 * taper and the cup so it hugs the surface.
 */
let _inner: THREE.ShapeGeometry | null = null;
function innerEarGeo() {
  if (_inner) return _inner;
  const sh = new THREE.Shape();
  sh.moveTo(-0.024, 0.006);
  sh.lineTo(-0.006, 0.185);
  sh.quadraticCurveTo(0.004, 0.17, 0.034, 0.045);
  sh.quadraticCurveTo(0.042, 0.0, 0.03, -0.024);
  sh.quadraticCurveTo(0.012, -0.034, -0.008, -0.014);
  sh.quadraticCurveTo(-0.018, -0.004, -0.024, 0.006);
  const g = new THREE.ShapeGeometry(sh, 10);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setZ(i, -(earFaceZ(p.getY(i)) + cupZ(p.getX(i), p.getY(i)) + 0.0095));
  p.needsUpdate = true;
  g.computeVertexNormals();
  _inner = g;
  return g;
}
const _innerMat: Record<string, THREE.MeshLambertMaterial> = {};
function innerEarMat(skin: string) {
  if (_innerMat[skin]) return _innerMat[skin]!;
  // Darker, slightly pinkish tan from the wearer's skin; a little emissive so bright light can't wash it out.
  // Run 147b (Payton): clearly darker than the ear so the shaped hollow reads at a glance (all elves share it).
  const c = new THREE.Color(skin).lerp(new THREE.Color("#7a4a34"), 0.55).multiplyScalar(0.72); // Run 147k: ref ear shadow tone
  _innerMat[skin] = new THREE.MeshLambertMaterial({ color: c, emissive: c.clone().multiplyScalar(0.12), side: THREE.DoubleSide });
  return _innerMat[skin]!;
}

/** Helix rim (along the top edge round the tip and down) and a short antihelix fold inside the concha. */
const _rims: Record<number, THREE.TubeGeometry[]> = {};
function earRims(f: number) {
  if (_rims[f]) return _rims[f]!;
  const V = (x: number, y: number) => new THREE.Vector3(x, y, 0);
  const helix = new THREE.CatmullRomCurve3([V(-0.03, 0.01), V(-0.014, 0.12), V(-0.004, 0.205), V(0.012, 0.16), V(0.038, 0.05), V(0.044, 0.0), V(0.03, -0.03)]);
  const fold = new THREE.CatmullRomCurve3([V(0.0, 0.11), V(0.012, 0.06), V(0.01, 0.015), V(-0.004, -0.004)]);
  _rims[f] = [cupGeo(onEarFace(new THREE.TubeGeometry(helix, 28, 0.0085, 8, false), -1), -f), cupGeo(onEarFace(new THREE.TubeGeometry(fold, 14, 0.0055, 8, false), -1), -f)];
  return _rims[f]!;
}

/**
 * Run 291 REAL_FOLK: a human ear for villagers (Payton: realistic, painterly, not cartoon). A rounded C outline in
 * ear space (+x back along the head, +y up): a full helix over the top, the back edge, and a soft lobe at the
 * bottom, extruded thin with a rounded bevel so it reads as cartilage, plus a darker inset bowl (the concha).
 */
let _hEar: THREE.ExtrudeGeometry | null = null;
let _hConcha: THREE.ExtrudeGeometry | null = null;
function humanEarShape(k: number) {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0.05 * k);
  sh.bezierCurveTo(0.012 * k, 0.082 * k, 0.062 * k, 0.084 * k, 0.07 * k, 0.04 * k);
  sh.bezierCurveTo(0.076 * k, 0.006 * k, 0.058 * k, -0.02 * k, 0.046 * k, -0.04 * k);
  sh.bezierCurveTo(0.04 * k, -0.07 * k, 0.012 * k, -0.084 * k, 0.004 * k, -0.06 * k);
  sh.bezierCurveTo(-0.004 * k, -0.03 * k, -0.006 * k, 0.02 * k, 0, 0.05 * k);
  return sh;
}
function humanEarGeo() {
  if (_hEar) return _hEar;
  const g = new THREE.ExtrudeGeometry(humanEarShape(1), { depth: 0.01, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.007, bevelSegments: 3, curveSegments: 14 });
  g.deleteAttribute("uv");
  g.computeVertexNormals();
  _hEar = g;
  return g;
}
function humanConchaGeo() {
  if (_hConcha) return _hConcha;
  const g = new THREE.ExtrudeGeometry(humanEarShape(0.62), { depth: 0.004, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2, curveSegments: 10 });
  g.deleteAttribute("uv");
  g.translate(0.012, -0.004, 0.016);
  g.computeVertexNormals();
  _hConcha = g;
  return g;
}
function HumanEars({ skin }: { skin: string }) {
  const bowl = useMemo(() => new THREE.Color(skin).lerp(new THREE.Color("#8a4a3a"), 0.4).multiplyScalar(0.8).getStyle(), [skin]);
  return (
    <group>
      {[-1, 1].map((sd) => (
        // Flat against the side of the head at eye-to-nose height, the front edge in and the back edge flared out a little.
        <group key={sd} position={[sd * 0.272, 0.772, 0.04]} rotation={[0, sd * (Math.PI / 2 - 0.32), 0]} scale={[sd, 1, 1]}>
          <group rotation={[0, 0, -0.12]}>
            <mesh geometry={humanEarGeo()} material={softSkinMat(skin)} castShadow dispose={null} />
            <mesh geometry={humanConchaGeo()}>
              {lamb(bowl, { kind: "skin" })}
            </mesh>
          </group>
        </group>
      ))}
    </group>
  );
}

/** Skull, small rounded ears and a button nose that grows out of the face rather than hovering on it. */
export function LushSkull({ skin, nose = "round", human, noseScale = 1.3 }: { skin: string; nose?: string; /** Run 291: villagers get human ears. */ human?: boolean; /** Run 293: friendly-face nose preset size. */ noseScale?: number }) {
  // Run 147m: the hero's ears measured against the ref mannequin: ~20% shorter, base ~25% broader (scaled in the ear's own frame so its angle stays).
  const earScale: [number, number, number] = nose === "hero" ? [1.32, 1.1, 1.12] /* Run 177 HERO_BODY: long pointed concept ears */ : [1, 1, 1];
  // Run 147s: hero ears sit higher and stick out more (ref).
  const earY = nose === "hero" ? 0.83 : 0.79;
  const earTilt = nose === "hero" ? -0.98 : -0.95; // Run 147z25: hero ears point more outward (ref front)
  const tip = useMemo(() => onFace(0, 0.728), []);
  const bridge = useMemo(() => onFace(0, 0.772), []);
  return (
    <group>
      {human ? (
        // Run 292: villagers wear the soft skin (wrap light, warm scatter at the edges) instead of flat Lambert.
        <mesh geometry={headGeo()} material={softSkinMat(skin)} castShadow receiveShadow dispose={null} />
      ) : (
        <mesh geometry={nose === "hero" ? heroHeadGeo() : headGeo()} castShadow receiveShadow>
          {lamb(skin, { kind: "skin", rim: true, flat: nose === "hero" })}
        </mesh>
      )}
      {human ? <HumanEars skin={skin} /> : null}
      {/* Run 165: the ears sit in one named group so a closed helm (Heavy Armor outfit) can hide them. */}
      <group name={nose === "hero" ? "heroEars" : undefined} visible={!human}>
      {/* Run 66: both ears bake into one draw (vertex colours) instead of 14; they never move on their own. */}
      <StaticMerge>
      {[-1, 1].map((sd) => (
        <group key={sd} position={[sd * 0.286, earY, 0.05]} rotation={[0, sd * -0.15, sd * -0.12]}>
          {/* Elf ear (Run 32c): the lobe stretches up into a smooth tapered point, pointing out to the side and a little up (Run 38: no longer swept back). */}
          <group rotation={[0.06, 0, sd * earTilt]}>
            {/* Run 41: a thicker elf ear with a real outline (see earGeo): straight top edge, the lower edge swooping
                down into a small lobe that curls up into the head. Turned on its long axis so it reads from the
                front and the side. Mirrored per side so the straight edge is always on top. */}
            <group rotation={[0, sd * 0.75, 0]} scale={[sd * earScale[0], earScale[1], earScale[2]]}>
              <mesh geometry={earGeo()} castShadow>
                {lamb(skin, { kind: "skin", rim: true })}
              </mesh>
              {/* Run 92/95 (Payton): no baked inner ear here any more (the back one showed through from behind and the
                  front one never read); the inner ear is its own mesh below the merge. Both faces keep the light rims. */}
              {[1, -1].map((f) => (
                <group key={f} scale={[1, 1, f]}>
                  {earRims(f).map((g, k) => (
                    <mesh key={k} geometry={g}>
                      {lamb(tone(skin, k ? -0.02 : 0.08), { kind: "skin" })}
                    </mesh>
                  ))}
                </group>
              ))}
            </group>
          </group>
        </group>
      ))}
      </StaticMerge>
      {/* Run 95: the inner ear, outside the merge (own material), in the same ear frame as above. */}
      {[-1, 1].map((sd) => (
        <group key={sd} position={[sd * 0.286, earY, 0.05]} rotation={[0, sd * -0.15, sd * -0.12]}>
          <group rotation={[0.06, 0, sd * earTilt]}>
            <group rotation={[0, sd * 0.75, 0]} scale={[sd * earScale[0], earScale[1], earScale[2]]}>
              <mesh geometry={innerEarGeo()} material={innerEarMat(skin)} />
            </group>
          </group>
        </group>
      ))}
      </group>
      {human ? (
        // Run 292: a sculpted nose (bridge, rounded tip, wings) grown from between the eyes, per-villager kind.
        <mesh geometry={noseGeo(nose, getQuality() === "high")} material={softSkinMat(skin)} position={[bridge[0], bridge[1] + 0.02, bridge[2] + 0.016]} scale={noseScale} castShadow dispose={null} />
      ) : nose === "hero" ? (
        // Faceted nose that grows out of the face: bridge from between the eyes, a ridge, a rounded tip and
        // two small wings, so it reads as a shape in profile instead of a pasted-on plank.
        <mesh geometry={heroNoseGeo()} position={[bridge[0], bridge[1] - 0.012, bridge[2]]} scale={[0.62, 0.72, 0.9]} castShadow>
          {lamb(tone(skin, 0.02), { kind: "skin" })}
        </mesh>
      ) : // NPC noses: a soft button, a forward-and-down point, a narrow bridge, a hook, or a wide tip.
      // (The old upward cone read as a dark speck from the front, not a nose.)
      nose === "line" ? (
        <mesh position={[tip[0], tip[1] + 0.012, tip[2] - 0.004]} rotation={[0.18, 0, 0]} castShadow>
          <cylinderGeometry args={[0.011, 0.014, 0.07, 6]} />
          {lamb(tone(skin, -0.04), { kind: "skin", flat: true })}
        </mesh>
      ) : nose === "pointy" ? (
        <mesh position={[tip[0], tip[1] - 0.004, tip[2] - 0.014]} rotation={[-1.85, 0, 0]} castShadow>
          <coneGeometry args={[0.024, 0.06, 5]} />
          {lamb(tone(skin, -0.04), { kind: "skin", flat: true })}
        </mesh>
      ) : nose === "hook" ? (
        <group>
          <mesh position={[bridge[0], bridge[1] - 0.01, bridge[2] - 0.008]} rotation={[-1.15, 0, 0]} castShadow>
            <coneGeometry args={[0.02, 0.05, 5]} />
            {lamb(tone(skin, -0.03), { kind: "skin", flat: true })}
          </mesh>
          <mesh position={[tip[0], tip[1] - 0.02, tip[2] - 0.03]} rotation={[-2.35, 0, 0]} castShadow>
            <coneGeometry args={[0.016, 0.042, 5]} />
            {lamb(tone(skin, -0.05), { kind: "skin", flat: true })}
          </mesh>
        </group>
      ) : nose === "wide" ? (
        <mesh position={[tip[0], tip[1] - 0.008, tip[2] - 0.016]} scale={[1.55, 0.72, 0.95]} castShadow>
          <icosahedronGeometry args={[0.03, 1]} />
          {lamb(tone(skin, -0.04), { kind: "skin" })}
        </mesh>
      ) : nose === "button" ? (
        <mesh position={[tip[0], tip[1] + 0.004, tip[2] - 0.004]} scale={[0.85, 0.72, 0.8]} castShadow>
          <icosahedronGeometry args={[0.022, 1]} />
          {lamb(tone(skin, -0.03), { kind: "skin" })}
        </mesh>
      ) : nose === "bulb" ? (
        // Mossbeard: a distinct big round nose, different from the hero's faceted bridge and the tiny NPC button.
        <group>
          <mesh position={[bridge[0], bridge[1] - 0.02, bridge[2] - 0.01]} scale={[0.7, 0.9, 0.85]} castShadow>
            <icosahedronGeometry args={[0.028, 1]} />
            {lamb(tone(skin, -0.02), { kind: "skin" })}
          </mesh>
          <mesh position={[tip[0], tip[1] - 0.012, tip[2] - 0.028]} scale={[1.15, 0.95, 1.05]} castShadow>
            <icosahedronGeometry args={[0.052, 1]} />
            {lamb(tone(skin, -0.05), { kind: "skin" })}
          </mesh>
        </group>
      ) : (
        <mesh position={[tip[0], tip[1] - 0.006, tip[2] - 0.006]} scale={[1, 0.82, 0.78]} castShadow>
          <icosahedronGeometry args={[0.027, 0]} />
          {lamb(tone(skin, -0.04), { kind: "skin", flat: true })}
        </mesh>
      )}
    </group>
  );
}

/* ------------------------------------------------------------------------------------------------------------
 * Run 292 PEOPLE_PASS2 (Payton: painterly-real villagers, "no anime ink eyes"): soft-shaded villager eyes, lids,
 * brows and lips. No black outlines: a warm socket shadow, an almond warm-white eye with the upper lid's shadow
 * across it, a layered iris clipped by the lids, a thin brown lash line, a faint crease and lower lid, feathered
 * brows and coloured lips. The hero keeps LushEyes / LushBrows / LushMouth.
 * ---------------------------------------------------------------------------------------------------------- */

/** Filled convex polygon (fan from its centroid), wrapped on the face. */
function poly(key: string, pts: [number, number][], lift: number) {
  return cached(`p${key},${lift}`, () => {
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length;
    const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const all: [number, number][] = [[cx, cy], ...pts];
    const tris: number[] = [];
    for (let i = 0; i < pts.length; i++) tris.push(0, 1 + ((i + 1) % pts.length), 1 + i);
    return wrap(all, tris, lift);
  });
}

function mixHex(a: string, b: string, t: number) {
  return `#${new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString()}`;
}

type Almond = { up: (t: number) => [number, number]; lo: (t: number) => [number, number]; upY: (x: number) => number; loY: (x: number) => number };
/** Almond eye: t runs inner corner (0) to outer corner (1). The upper lid peaks a little toward the inside. */
function almond(sd: number, rx: number, ry: number, tilt: number, open = 1, lowLift = 0): Almond {
  const cx = sd * EYE_X;
  const xAt = (t: number) => cx + sd * (-rx + 2 * rx * t);
  const yT = (t: number) => EYE_Y - ry * 0.12 + (t - 0.5) * tilt * rx;
  const upH = (t: number) => ry * open * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.85)), 0.8);
  const loH = (t: number) => ry * (0.62 - lowLift) * Math.pow(Math.sin(Math.PI * Math.pow(t, 1.1)), 1.15);
  const up = (t: number) => [xAt(t), yT(t) + upH(t)] as [number, number];
  const lo = (t: number) => [xAt(t), yT(t) - loH(t)] as [number, number];
  const tOf = (x: number) => Math.min(1, Math.max(0, ((x - cx) * sd + rx) / (2 * rx)));
  return { up, lo, upY: (x) => up(tOf(x))[1], loY: (x) => lo(tOf(x))[1] };
}
const samp = (f: (t: number) => [number, number], n: number, t0 = 0, t1 = 1) => Array.from({ length: n }, (_, i) => f(t0 + ((t1 - t0) * i) / (n - 1)));

/** Run 293 FRIENDLY_FACE: the base friendly eye height (× preset sy × wide); brows and blinks share it. */
export const FRIENDLY_EYE_RY = 0.074 * 0.74;
export const FRIENDLY_EYE_RX = 0.058 * 0.96;

/**
 * Run 293 FRIENDLY_FACE (Payton: the realistic eyes were "creepy, like a picture"): friendly painted eyes. Bigger
 * than real, a bright warm white, one clear iris colour with a darker rim and a lighter painted crescent low in it,
 * a dark pupil, a big soft highlight and a small second one, a dark-brown lash line with optional flicks, soft
 * crease and lid shadow so the eye sits IN the face. Shape comes from a named EyePreset (facePresets.ts).
 */
export function SoftEyes({ color, wide = 1, mode = "open", preset, skin }: { color: string; wide?: number; mode?: EyeMode; preset: EyePreset; skin: string }) {
  const p = preset;
  const tone3 = useMemo(() => irisTones(p.irisColor ?? color), [color, p.irisColor]);
  const rx = FRIENDLY_EYE_RX * wide * p.sx;
  const ry = FRIENDLY_EYE_RY * wide * p.sy * (mode === "wide" ? 1.12 : 1);
  const lid = mixHex(skin, "#5a2a1e", 0.4);
  const socket = mixHex(skin, "#7a3a2c", 0.5);
  const lash = "#2a1a12";
  const liner = p.liner ?? 1;
  const k = `f${wide.toFixed(3)},${p.sx},${p.sy},${p.tilt},${p.iris},${p.lid},${p.lashes},${liner},${mode}`;
  if (mode === "happy" || mode === "closed") return <SoftShut wide={wide} skin={skin} happy={mode === "happy"} sx={p.sx} />;
  return (
    <group>
      {[-1, 1].map((sd) => {
        const A = almond(sd, rx, ry, p.tilt, 1 - p.lid * (mode === "wide" ? 0.2 : 1));
        const cx = sd * EYE_X;
        const upper = samp(A.up, 15);
        const lower = samp(A.lo, 15);
        const ri = Math.min(ry * (p.iris + 0.34), rx * 0.66);
        const icy = EYE_Y - ry * 0.06;
        const icx = cx + sd * rx * 0.03;
        const clip = (rr: number, n: number, ox = 0, oy = 0) =>
          Array.from({ length: n }, (_, i) => {
            const a = (i / n) * Math.PI * 2;
            const x = icx + ox + Math.cos(a) * rr;
            const y = icy + oy + Math.sin(a) * rr;
            return [x, Math.min(A.upY(x) - 0.001, Math.max(A.loY(x) + 0.001, y))] as [number, number];
          });
        const shadowLo = upper.map(([x, y], i) => [x, y - ry * 0.26 * Math.sin((Math.PI * i) / 14)] as [number, number]);
        const crease = samp((t) => { const [x, y] = A.up(t); return [x + sd * rx * 0.04, y + ry * 0.48 + ry * 0.1 * Math.sin(Math.PI * t)]; }, 11, 0.12, 0.95);
        const lashW = (u: number) => 0.0072 * liner * (0.3 + 0.7 * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.95)));
        const outer = upper[14]!;
        return (
          <group key={sd}>
            <Ink geo={ellipse(cx + sd * rx * 0.05, EYE_Y + ry * 0.35, rx * 1.5, ry * 1.5, sd * 0.1, MM, 22, 3)} color={socket} layer={1} opacity={0.1} />
            <Ink geo={stroke(`fCr${sd},${k}`, crease, (u) => 0.0034 * Math.sin(Math.PI * u), MM * 2.5)} color={lid} layer={3} opacity={0.38} />
            <Ink geo={lens(`fEw${sd},${k}`, upper, lower, MM * 3)} color="#f8f2ea" glow={0.12} layer={4} />
            <Ink geo={poly(`fIr${sd},${k}`, clip(ri, 24), MM * 4)} color={tone3.rim} layer={6} />
            <Ink geo={poly(`fIm${sd},${k}`, clip(ri * 0.84, 22), MM * 4.5)} color={tone3.mid} layer={7} />
            <Ink geo={poly(`fIl${sd},${k}`, clip(ri * 0.5, 18, 0, -ri * 0.32), MM * 5)} color={tone3.low} layer={8} opacity={0.75} />
            {/* Radial iris streaks (Payton's eye sheet): fine darker spokes from the pupil out toward the rim. */}
            {Array.from({ length: 12 }, (_, n) => {
              const a = (n / 12) * Math.PI * 2 + 0.2;
              const r0 = ri * 0.46, r1 = ri * (0.74 + 0.08 * ((n * 7) % 3) / 2);
              const pts: [number, number][] = [[icx + Math.cos(a) * r0, icy + Math.sin(a) * r0], [icx + Math.cos(a) * r1, icy + Math.sin(a) * r1]];
              if (pts.some(([x, y]) => y > A.upY(x) - 0.002 || y < A.loY(x) + 0.002)) return null;
              return <Ink key={`s${n}`} geo={stroke(`fSp${sd},${n},${k}`, pts, (u) => ri * 0.07 * (1 - u * 0.6), MM * 5.2)} color={tone3.rim} layer={8} opacity={0.45} />;
            })}
            <Ink geo={poly(`fPu${sd},${k}`, clip(ri * 0.46, 18), MM * 5.5)} color="#140c08" layer={9} />
            <Ink geo={lens(`fSh${sd},${k}`, upper, shadowLo, MM * 6)} color="#5a3a2c" layer={10} opacity={0.22} />
            <Ink geo={ellipse(icx - ri * 0.3, Math.min(icy + ri * 0.34, A.upY(icx) - ri * 0.3), ri * 0.27, ri * 0.24, 0, MM * 6.5, 14, 1)} color="#ffffff" glow={0.7} layer={11} opacity={0.95} />
            <Ink geo={ellipse(icx + ri * 0.32, icy - ri * 0.3, ri * 0.12, ri * 0.1, 0, MM * 6.6, 10, 1)} color="#ffffff" glow={0.6} layer={11} opacity={0.75} />
            <Ink geo={stroke(`fLa${sd},${k}`, [...upper.slice(1), [outer[0] + sd * rx * 0.16, outer[1] + ry * 0.16]], lashW, MM * 7)} color={lash} layer={12} />
            {Array.from({ length: p.lashes }, (_, n) => {
              const t = 0.95 - n * 0.14;
              const [x, y] = A.up(t);
              return (
                <Ink key={n} geo={stroke(`fFl${sd},${n},${k}`, [[x, y], [x + sd * rx * (0.2 + 0.05 * n), y + ry * (0.3 + 0.05 * n)]], (u) => 0.0048 * (1 - u * 0.85), MM * 7.2)} color={lash} layer={12} />
              );
            })}
            <Ink geo={stroke(`fLo${sd},${k}`, lower.slice(2, 14), (u) => 0.0028 * Math.sin(Math.PI * u), MM * 7)} color={lid} layer={12} opacity={0.55} />
          </group>
        );
      })}
    </group>
  );
}

/** Closed (blink, sleep) or smiling-shut villager eyes: a soft lid line and crease, no black ink. */
export function SoftShut({ wide = 1, skin, happy, sx = 1 }: { wide?: number; skin: string; happy?: boolean; sx?: number }) {
  const rx = FRIENDLY_EYE_RX * wide * sx;
  const lid = mixHex(skin, "#5a2a1e", 0.42);
  const lash = "#2a1a12";
  return (
    <group>
      {[-1, 1].map((sd) => {
        const cx = sd * EYE_X;
        const line = arc(cx, EYE_Y + (happy ? -0.012 : 0.004), rx, happy ? 0.022 : 0.016, happy ? Math.PI * 0.08 : Math.PI * 1.06, happy ? Math.PI * 0.92 : Math.PI * 1.94, 14);
        const crease = arc(cx, EYE_Y + 0.016, rx * 0.92, 0.03, Math.PI * 0.12, Math.PI * 0.88, 11);
        return (
          <group key={sd}>
            <Ink geo={ellipse(cx, EYE_Y + 0.012, rx * 1.3, 0.045, 0, MM, 20, 2)} color={mixHex(skin, "#6a3326", 0.5)} layer={1} opacity={0.14} />
            <Ink geo={stroke(`shC${sd},${wide},${happy ? 1 : 0}`, crease, (u) => 0.003 * Math.sin(Math.PI * u), MM * 2.5)} color={lid} layer={3} opacity={0.38} />
            <Ink geo={stroke(`shL${sd},${wide},${happy ? 1 : 0}`, line, (u) => 0.003 + 0.004 * Math.sin(Math.PI * u), MM * 4)} color={lash} layer={4} />
          </group>
        );
      })}
    </group>
  );
}

/** Feathered villager brows: a soft wide under-layer and a finer hair-coloured stroke, never pure black. */
export function SoftBrows({ kind, girl, color, eyeTop }: { kind: string; girl?: boolean; color: string; eyeTop: number }) {
  if (kind === "none") return null;
  const tilt = (sd: number) =>
    kind === "mad" ? sd * -0.34 : kind === "brave" ? sd * -0.16 : kind === "sad" || kind === "worried" ? sd * 0.3 : kind === "raised" ? sd * 0.08 : kind === "quirk" ? (sd > 0 ? 0.14 : -0.04) : sd * (girl ? 0.1 : -0.04);
  const lift = (sd: number) => (kind === "raised" ? 0.012 : kind === "mad" ? -0.008 : kind === "quirk" && sd > 0 ? 0.016 : 0);
  return (
    <group>
      {[-1, 1].map((sd) => {
        const t = tilt(sd);
        const cx = sd * (EYE_X + 0.008);
        const cy = EYE_Y + eyeTop + 0.03 + lift(sd);
        const line = Array.from({ length: 11 }, (_, i) => {
          const u = i / 10 - 0.5;
          const x = u * 0.112;
          const y = -u * u * 0.05 + (sd * u > 0 ? 0 : 0.004);
          return [cx + x * Math.cos(t) - y * Math.sin(t), cy + x * Math.sin(t) + y * Math.cos(t)] as [number, number];
        });
        const inner = (u: number) => (sd > 0 ? 1 - u : u); // 1 at the nose end
        const w = (u: number) => (girl ? 0.017 : 0.023) * (0.3 + 0.7 * Math.sin(Math.PI * (0.15 + 0.7 * (1 - inner(u) * 0.6))));
        return (
          <group key={sd}>
            <Ink geo={stroke(`sbS${sd},${kind},${girl ? 1 : 0},${eyeTop.toFixed(4)}`, line, (u) => w(u) * 1.7, MM * 5)} color={color} layer={5} opacity={0.22} />
            <Ink geo={stroke(`sbM${sd},${kind},${girl ? 1 : 0},${eyeTop.toFixed(4)}`, line, w, MM * 6)} color={color} layer={6} opacity={0.92} />
          </group>
        );
      })}
    </group>
  );
}

/** Villager lips: coloured upper and lower lip with a soft parting line; open mouths are warm, not ink-black. */
export function SoftMouth({ kind, skin, preset }: { kind: string; skin: string; preset?: MouthPreset }) {
  if (kind === "none") return null;
  const mp = preset ?? { w: 1, curve: 1, lips: 1, lopsided: 0 };
  const lipUp = mixHex(skin, "#a8524a", 0.42);
  const lipLo = mixHex(skin, "#c06a5e", 0.34);
  const part = mixHex(skin, "#4a1c18", 0.72);
  const inside = "#5e2a26";
  // Run 293: friendly by default: even a resting "line" mouth turns up a little; the preset sets width and curve.
  const smile = (kind === "smile" || kind === "grin" ? 1.25 : kind === "smirk" ? 0.75 : kind === "frown" ? -0.7 : 0.35) * (kind === "frown" ? 1 : mp.curve);
  const n = 13;
  const W = (kind === "grin" ? 0.124 : 0.104) * mp.w;
  const mid = (u: number) => MOUTH_Y - 0.012 + smile * (u * u) * 0.09 - (smile > 0 ? 0.004 : 0) + (kind === "smirk" ? Math.max(0, u) * 0.012 : 0) + Math.max(0, u) * mp.lopsided;
  if (kind === "o" || kind === "talk" || kind === "shout") {
    const rw = kind === "o" ? 0.024 : kind === "shout" ? 0.056 : 0.044;
    const rh = kind === "o" ? 0.03 : kind === "shout" ? 0.04 : 0.028;
    const cy = MOUTH_Y - 0.012;
    return (
      <group>
        <Ink geo={ellipse(0, cy, rw * 1.25, rh * 1.25, 0, MM * 2, 20, 2)} color={lipLo} layer={2} opacity={0.75} />
        <Ink geo={ellipse(0, cy, rw, rh, 0, MM * 3, 20, 2)} color={inside} layer={3} />
        {kind !== "o" ? <Ink geo={ellipse(0, cy + rh * 0.62, rw * 0.7, rh * 0.22, 0, MM * 4, 14, 1)} color="#efe4d6" layer={4} opacity={0.85} /> : null}
        <Ink geo={ellipse(0, cy - rh * 0.5, rw * 0.6, rh * 0.32, 0, MM * 4, 14, 1)} color="#b45a52" layer={4} opacity={0.8} />
      </group>
    );
  }
  const line = Array.from({ length: n }, (_, i) => {
    const u = i / (n - 1) - 0.5;
    return [u * W, mid(u)] as [number, number];
  });
  const upTop = line.map(([x, y], i) => {
    const u = i / (n - 1) - 0.5;
    // Cupid's bow: two soft peaks either side of the centre dip.
    const bow = 0.011 * mp.lips * Math.cos(u * Math.PI) * (1 - 0.35 * Math.exp(-(u * u) / 0.004));
    return [x, y + bow] as [number, number];
  });
  const loBot = line.map(([x, y], i) => [x * 0.96, y - 0.016 * mp.lips * Math.pow(Math.cos((i / (n - 1) - 0.5) * Math.PI), 1.2)] as [number, number]);
  if (kind === "frown") {
    // Run 452 (Payton t1306u): the frown's filled lips read as a dark beard on the chin. A thin downturned line only,
    // a bit smaller, in a lighter warm brown.
    const thin = Array.from({ length: n }, (_, i) => {
      const u = i / (n - 1) - 0.5;
      return [u * W * 0.78, MOUTH_Y - 0.008 - u * u * 0.05] as [number, number];
    });
    return (
      <group>
        <Ink geo={stroke(`smFrownThin,${mp.w}`, thin, (u) => 0.0016 + 0.0016 * Math.sin(Math.PI * u), MM * 4)} color={mixHex(skin, "#7a3a30", 0.55)} layer={4} opacity={0.85} />
      </group>
    );
  }
  return (
    <group>
      <Ink geo={lens(`smU${kind},${mp.w},${mp.curve},${mp.lips},${mp.lopsided}`, upTop, line, MM * 2)} color={lipUp} layer={2} opacity={0.62} />
      <Ink geo={lens(`smL${kind},${mp.w},${mp.curve},${mp.lips},${mp.lopsided}`, line, loBot, MM * 2)} color={lipLo} layer={2} opacity={0.55} />
      <Ink geo={ellipse(0, mid(0) - 0.009, 0.014, 0.0035, 0, MM * 3, 10, 1)} color="#f2c8b8" layer={3} opacity={0.35} />
      {kind === "grin" ? (
        <Ink geo={lens(`smT,${mp.w},${mp.curve}`, line, line.map(([x, y], i) => [x * 0.92, y - 0.012 * Math.sin((Math.PI * i) / (n - 1))] as [number, number]), MM * 3)} color="#f1e8dc" layer={3} opacity={0.9} />
      ) : null}
      <Ink geo={stroke(`smP${kind},${mp.w},${mp.curve},${mp.lopsided}`, line, (u) => 0.0024 + 0.0032 * Math.sin(Math.PI * u), MM * 4)} color={part} layer={4} />
    </group>
  );
}
