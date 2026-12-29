// Run 159 BRIEF19_SHIELD (Payton's reference): the starter shield is a heater shield of vertical wood planks with a
// scooped top and a pointed bottom, a steel rim with rivets, and the gold Oakstead mark (a spiral that grows into a
// tree with curling branches and roots, with diamond sparks round it) on the face. Same origin and size class as the
// old round shield (face toward +Z, about 0.74 x 0.92), so every hand, back and pickup placement still fits.
import * as THREE from "three";
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { lamb } from "./mats";
import { live } from "./live";

const W = 0.37; // half width
const TOP = 0.44; // top corners
const SCOOP = 0.05; // how far the top edge dips in the middle (gentle)
// Run 158 SHIELD_SHAPE (Payton): far less pointy. The sides run straight and parallel down to about belt height
// (SIDE), then taper to a short, blunt point at the bottom centre.
const TIP = -0.45; // bottom point
const SIDE = -0.16; // y where the straight sides start tapering
const topY = (x: number) => TOP - SCOOP * (1 - (x / W) * (x / W));
const botY = (x: number) => {
  const u = Math.min(1, Math.abs(x) / W);
  // a soft shoulder at the sides, a near-straight taper, and a rounded (blunt) tip in the middle
  const b = 0.16;
  const v = (Math.sqrt(u * u + b * b) - b) / (Math.sqrt(1 + b * b) - b);
  return TIP + (SIDE - TIP) * Math.pow(v, 0.9);
};

/** Closed outline, clockwise from the top-left corner. */
function outline(n = 24): THREE.Vector2[] {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= n; i++) {
    const x = -W + (2 * W * i) / n;
    pts.push(new THREE.Vector2(x, topY(x)));
  }
  for (let i = 0; i <= n; i++) {
    const x = W - (2 * W * i) / n;
    pts.push(new THREE.Vector2(x, botY(x)));
  }
  return pts;
}

let GEO: { planks: THREE.BufferGeometry[]; rim: THREE.BufferGeometry; back: THREE.BufferGeometry; rivets: THREE.Vector3[]; emblem: THREE.CanvasTexture; mark: THREE.BufferGeometry; emblemCarved: THREE.CanvasTexture; markBig: THREE.BufferGeometry } | null = null;
function parts() {
  if (GEO) return GEO;
  const N = 5;
  const gap = 0.006;
  const planks: THREE.BufferGeometry[] = [];
  for (let i = 0; i < N; i++) {
    const x0 = -W + (2 * W * i) / N + gap, x1 = -W + (2 * W * (i + 1)) / N - gap;
    const s = new THREE.Shape();
    const M = 8;
    for (let k = 0; k <= M; k++) {
      const x = x0 + ((x1 - x0) * k) / M;
      if (k === 0) s.moveTo(x, botY(x));
      else s.lineTo(x, botY(x));
    }
    for (let k = M; k >= 0; k--) {
      const x = x0 + ((x1 - x0) * k) / M;
      s.lineTo(x, topY(x));
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.005, bevelSegments: 1, curveSegments: 4 });
    // a gentle curve across the face (planks follow a shallow arc, like a real shield)
    const p = g.getAttribute("position");
    for (let v = 0; v < p.count; v++) {
      const x = p.getX(v);
      p.setZ(v, p.getZ(v) - 0.09 * (x / W) * (x / W) - 0.02);
    }
    g.computeVertexNormals();
    planks.push(g);
  }
  const ring = outline(28);
  const curve = new THREE.CatmullRomCurve3(
    ring.map((q) => new THREE.Vector3(q.x, q.y, 0.035 - 0.09 * (q.x / W) * (q.x / W))),
    true,
    "catmullrom",
    0.1,
  );
  const rim = new THREE.TubeGeometry(curve, 96, 0.022, 6, true);
  rim.scale(1, 1, 0.75);
  // Back boards: a cross batten and the arm strap seat.
  const back = new THREE.BoxGeometry(0.6, 0.07, 0.03);
  const rivets: THREE.Vector3[] = [];
  for (let i = 0; i < ring.length; i += 4) {
    const q = ring[i]!;
    rivets.push(new THREE.Vector3(q.x * 0.93, q.y * 0.95 + (q.y < 0 ? 0.0 : -0.01), 0.04 - 0.09 * (q.x / W) * (q.x / W) + 0.012));
  }
  // the mark follows the face's curve so it lies on the planks from any angle
  const mkMark = (sz: number) => {
    const m = new THREE.PlaneGeometry(sz, sz, 12, 1);
    const mp = m.getAttribute("position");
    for (let v = 0; v < mp.count; v++) {
      const x = mp.getX(v);
      mp.setZ(v, 0.031 - 0.09 * (x / W) * (x / W));
    }
    m.computeVertexNormals();
    return m;
  };
  const mark = mkMark(0.64);
  const markBig = mkMark(0.76); // Run 316: the carved crest fills the middle of the wooden face
  GEO = { planks, rim, back, rivets, emblem: emblemTex(), mark, emblemCarved: emblemTex(true), markBig };
  return GEO;
}

/**
 * Run 158 SHIELD_EMBLEM (Payton, from the official Oakstead symbol): drawn as tapered calligraphic strokes on a
 * 512 canvas so it stays crisp from the game camera. A spiral sits at the heart; the trunk below splits into two
 * strands that cup round the spiral and rise to leaf points at the top; two branches leave the strands and curl
 * down at the sides; two roots sweep out along the bottom; diamond sparks ring it (top, upper pair, side pair,
 * lower pair, bottom).
 */
export function emblemTex(carved = false) {
  const S = 512;
  const c = document.createElement("canvas");
  c.width = c.height = S;
  const g = c.getContext("2d")!;
  // reference-sheet coordinates (655 px sheet): the mark spans about x 175..478, y 102..515, centred near (326, 309)
  const SPAN = 430;
  const k = S / SPAN;
  const ox = 326 - SPAN / 2, oy = 309 - SPAN / 2;
  type P = [number, number];
  const X = (q: P): P => [(q[0] - ox) * k, (q[1] - oy) * k];
  const bez = (a: P, b: P, cc: P, d: P, t: number): P => {
    const m = 1 - t;
    return [m * m * m * a[0] + 3 * m * m * t * b[0] + 3 * m * t * t * cc[0] + t * t * t * d[0], m * m * m * a[1] + 3 * m * m * t * b[1] + 3 * m * t * t * cc[1] + t * t * t * d[1]];
  };
  // strokes are sampled to centre points with a width each (reference px), then stamped as discs per pass
  const dots: [number, number, number][] = [];
  const S3 = (a: P, b: P, cc: P, d: P, w0: number, w1: number) => {
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      const [x, y] = bez(a, b, cc, d, t);
      dots.push([x, y, w0 + (w1 - w0) * t]);
    }
  };
  const mir = (q: P): P => [652 - q[0], q[1]];
  const both = (a: P, b: P, cc: P, d: P, w0: number, w1: number) => {
    S3(a, b, cc, d, w0, w1);
    S3(mir(a), mir(b), mir(cc), mir(d), w0, w1);
  };
  // each half of the tree: a leaf point at the top, the strand round the outside of the spiral, in to the trunk,
  // down the trunk, and out into a long root
  both([252, 150], [268, 172], [284, 192], [300, 208], 3, 21); // leaf point
  both([300, 208], [245, 212], [202, 246], [200, 298], 21, 22); // over the shoulder
  both([200, 298], [198, 350], [248, 384], [290, 400], 22, 22); // down round the spiral
  both([290, 400], [306, 408], [312, 420], [312, 440], 22, 20); // into the trunk
  both([312, 440], [312, 462], [312, 470], [300, 482], 20, 17); // trunk
  both([300, 482], [272, 496], [240, 502], [208, 508], 17, 2); // the long root
  both([305, 482], [296, 492], [288, 500], [281, 512], 9, 2); // the short inner root
  // the side branches: leave the strand low, swing out and hook up to a point
  both([250, 394], [210, 386], [172, 364], [166, 330], 20, 14);
  both([166, 330], [163, 312], [164, 296], [168, 282], 14, 3);
  // the spiral: nearly two turns from a curled centre, its outer end running down into the trunk
  const turns = 1.8;
  for (let i = 0; i <= 160; i++) {
    const t = i / 160;
    const ang = Math.PI / 2 - Math.PI * 2 * turns * (1 - t);
    const r = 8 + 70 * t;
    dots.push([326 + Math.cos(ang) * r, 304 + Math.sin(ang) * r, 10 + 12 * Math.min(1, t * 1.6)]);
  }
  S3([326, 376], [326, 386], [322, 396], [318, 408], 22, 20);
  S3([326, 376], [326, 386], [330, 396], [334, 408], 22, 20);
  const diamonds: [number, number, number, number, number][] = [
    // x, y, half-length, half-width, angle
    [326, 155, 52, 15, 0],
    [207, 202, 23, 9, -0.62],
    [445, 202, 23, 9, 0.62],
    [180, 247, 30, 9, 1.17],
    [472, 247, 30, 9, -1.17],
    [261, 437, 28, 9, 0.93],
    [391, 437, 28, 9, -0.93],
    [327, 510, 34, 11, 0],
  ];
  const pass = (col: string, grow: number, dx = 0, dy = 0) => {
    g.fillStyle = col;
    for (const [x, y, w] of dots) {
      const [cx, cy] = X([x, y]);
      g.beginPath();
      g.arc(cx + dx, cy + dy, Math.max(0.5, (w * 0.5 + grow) * k), 0, Math.PI * 2);
      g.fill();
    }
    for (const [x, y, L, Wd, a] of diamonds) {
      const [cx, cy] = X([x, y]);
      const l = Math.max(1, L + grow * 1.6), wd = Math.max(0.5, Wd + grow);
      g.save();
      g.translate(cx + dx, cy + dy);
      g.rotate(a);
      g.beginPath();
      g.moveTo(0, -l * k);
      g.lineTo(wd * k, 0);
      g.lineTo(0, l * k);
      g.lineTo(-wd * k, 0);
      g.closePath();
      g.fill();
      g.restore();
    }
  };
  if (carved) {
    // Run 316 (Payton): the wooden shield's crest is CARVED into the planks: pale cut-edge lip, deep dark groove.
    pass("#e0bd82", 2.6, -1.4, -1.8); // lit lip on the upper-left edge of the cut
    pass("#2a170a", 0.4); // groove
    pass("#4a2c14", -2.2, 0.4, 0.6); // groove floor, a little lighter
  } else {
  pass("#2e1c06", 3.2, 1.5, 2.5); // carved shadow, down-right, so it reads as inlaid on the wood
  pass("#a87420", 0.6);
  pass("#d8a640", -1.2, -0.6, -0.6);
  pass("#f2d27a", -4.5, -1.6, -1.6); // pale gold highlight down the middle of every stroke
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

/** QA: the emblem canvas as a PNG data URL (screenshots/_r158emblem.mjs). */
export const __emblemDataUrl = () => (emblemTex().image as HTMLCanvasElement).toDataURL();

/** The hero's metal-shield emblem, shared without changing either of the hero's shields. */
export function heroShieldEmblem() {
  const P = parts();
  return { geometry: P.mark, texture: P.emblem, size: 0.64 };
}

const PLANK_COLS = ["#b98e58", "#a87c48", "#c29a62", "#ab8250", "#b48a56"];
// Run 158 b17: the Market's fireproof steel shield. Same heater shape; brushed steel plates (no mirror shine),
// a gold rim and gold rivets, and the Oakstead mark in gold on the face.
const STEEL_COLS = ["#a3abb4", "#959ea8", "#abb3bc", "#99a1ab", "#a0a8b1"];
const CHAR = new THREE.Color("#2e1e14");
const FLAMES: [number, number, number][] = [
  [-0.22, -0.12, 0.6],
  [-0.08, -0.28, 0.9],
  [0.06, -0.34, 1],
  [0.2, -0.16, 0.7],
  [0.0, -0.05, 0.55],
];

/** `burnable`: this copy shows live char + flames while the wooden shield is alight (the one in hand). */
export function DekuShield({ metal = false, burnable = false }: { metal?: boolean; burnable?: boolean }) {
  const P = parts();
  const plankMats = useRef<(THREE.MeshLambertMaterial | null)[]>([]);
  const base = useRef<THREE.Color[]>([]);
  const fire = useRef<THREE.Group>(null);
  const lastChar = useRef(0);
  useFrame(({ clock }) => {
    if (!burnable || metal) return;
    const c = live.shieldChar;
    if (Math.abs(c - lastChar.current) > 0.01) {
      lastChar.current = c;
      plankMats.current.forEach((m, i) => {
        if (!m) return;
        if (!base.current[i]) base.current[i] = m.color.clone();
        m.color.copy(base.current[i]!).lerp(CHAR, Math.min(0.85, c));
      });
    }
    const g = fire.current;
    if (!g) return;
    const on = live.shieldFire > 0;
    g.visible = on;
    if (!on) return;
    const t = clock.elapsedTime;
    g.children.forEach((m, i) => {
      const k = FLAMES[i]![2] * (0.75 + Math.min(1, live.shieldFire / 1.2) * 0.5);
      m.scale.set(k * (0.85 + Math.sin(t * 13 + i * 2.3) * 0.15), k * (0.8 + Math.sin(t * 17 + i * 1.7) * 0.25), k);
    });
  });
  const cols = metal ? STEEL_COLS : PLANK_COLS;
  return (
    <group>
      {P.planks.map((g, i) => (
        <mesh
          key={i}
          geometry={g}
          castShadow
          ref={(m: THREE.Mesh | null) => {
            plankMats.current[i] = m ? (m.material as THREE.MeshLambertMaterial) : null;
          }}
        >
          {lamb(cols[i % cols.length]!, { kind: metal ? "stone" : "wood" }) /* steel stays matte: brushed, no mirror shine */}
        </mesh>
      ))}
      <mesh geometry={P.rim} castShadow>
        {metal ? lamb("#b8923e", { kind: "metal" }) : lamb("#555b64", { kind: "stone" }) /* brushed steel: matte grey, no mirror shine */}
      </mesh>
      {P.rivets.map((v, i) => (
        <mesh key={i} position={v} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.014, 0.017, 0.012, 8]} />
          {metal ? lamb("#c9a24a", { kind: "metal" }) : lamb("#3f444c", { kind: "stone" })}
        </mesh>
      ))}
      {/* the gold mark, on the face, centred a little high */}
      <mesh geometry={metal ? P.mark : P.markBig} position={[0, metal ? 0.0 : 0.02, metal ? 0.004 : 0]}>
        <meshLambertMaterial map={metal ? P.emblem : P.emblemCarved} transparent alphaTest={0.4} />
      </mesh>
      {burnable && !metal ? (
        <group ref={fire} visible={false} position={[0, 0, 0.06]}>
          {FLAMES.map(([x, y], i) => (
            <mesh key={i} position={[x, y, 0]}>
              <coneGeometry args={[0.07, 0.26, 7, 1, true]} />
              <meshBasicMaterial color={i % 2 ? "#ffb040" : "#ff6a1a"} transparent opacity={0.85} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
            </mesh>
          ))}
        </group>
      ) : null}
      {/* back: a cross batten and a leather arm strap + grip */}
      <mesh geometry={P.back} position={[0, 0.14, -0.06]}>
        {lamb(metal ? "#6a6e74" : "#7a5632", { kind: metal ? "metal" : "wood" })}
      </mesh>
      <mesh position={[0, -0.12, -0.06]}>
        <boxGeometry args={[0.5, 0.07, 0.03]} />
        {lamb(metal ? "#6a6e74" : "#7a5632", { kind: metal ? "metal" : "wood" })}
      </mesh>
      <mesh position={[0, 0.02, -0.085]}>
        <boxGeometry args={[0.06, 0.26, 0.025]} />
        {lamb("#4a2e1a", { kind: "leather" })}
      </mesh>
    </group>
  );
}
