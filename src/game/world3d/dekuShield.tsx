// Run 159 BRIEF19_SHIELD (Payton's reference): the starter shield is a heater shield of vertical wood planks with a
// scooped top and a pointed bottom, a steel rim with rivets, and the gold Oakstead mark (a spiral that grows into a
// tree with curling branches and roots, with diamond sparks round it) on the face. Same origin and size class as the
// old round shield (face toward +Z, about 0.74 x 0.92), so every hand, back and pickup placement still fits.
import * as THREE from "three";
import { lamb } from "./mats";

const W = 0.37; // half width
const TOP = 0.44; // top corners
const SCOOP = 0.075; // how far the top edge dips in the middle
const TIP = -0.48; // bottom point
const SIDE = 0.06; // y where the straight sides start curving to the point
const topY = (x: number) => TOP - SCOOP * (1 - (x / W) * (x / W));
const botY = (x: number) => {
  const u = Math.min(1, Math.abs(x) / W);
  // sides come straight down to SIDE, then sweep in to the point (convex curve)
  return TIP + (SIDE - TIP) * Math.sqrt(1 - (1 - u) * (1 - u));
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

let GEO: { planks: THREE.BufferGeometry[]; rim: THREE.BufferGeometry; back: THREE.BufferGeometry; rivets: THREE.Vector3[]; emblem: THREE.CanvasTexture; mark: THREE.BufferGeometry } | null = null;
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
  const mark = new THREE.PlaneGeometry(0.56, 0.56, 10, 1);
  const mp = mark.getAttribute("position");
  for (let v = 0; v < mp.count; v++) {
    const x = mp.getX(v);
    mp.setZ(v, 0.031 - 0.09 * (x / W) * (x / W));
  }
  mark.computeVertexNormals();
  GEO = { planks, rim, back, rivets, emblem: emblemTex(), mark };
  return GEO;
}

/** The Oakstead mark in gold: spiral -> trunk -> curling branches, curling roots, diamond sparks. */
function emblemTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.lineCap = "round";
  g.lineJoin = "round";
  const draw = (col: string, lw: number) => {
    g.strokeStyle = col;
    g.lineWidth = lw;
    // spiral, centre (128,150), winding out to its top where the trunk rises
    g.beginPath();
    for (let t = 0; t <= 1; t += 0.01) {
      const a = Math.PI * 2 * 2.1 * t + Math.PI * 0.5;
      const r = 2 + 24 * t;
      const x = 128 + Math.cos(a) * r, y = 150 - Math.sin(a) * r;
      if (t === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
    // trunk
    g.beginPath();
    g.moveTo(128, 126);
    g.quadraticCurveTo(132, 104, 128, 78);
    g.stroke();
    // branches with curled tips
    const curl = (sx: number, sy: number, cx: number, cy: number, ex: number, ey: number, dir: number, rr: number) => {
      g.beginPath();
      g.moveTo(sx, sy);
      g.quadraticCurveTo(cx, cy, ex, ey);
      g.arc(ex + dir * rr, ey, rr, dir > 0 ? Math.PI : 0, dir > 0 ? Math.PI * 2.6 : -Math.PI * 1.6, dir < 0);
      g.stroke();
    };
    curl(128, 102, 92, 98, 66, 70, 1, 11);
    curl(128, 102, 164, 98, 190, 70, -1, 11);
    curl(128, 84, 116, 62, 112, 42, 1, 7);
    curl(128, 84, 140, 62, 144, 42, -1, 7);
    // roots under the spiral
    curl(122, 174, 100, 186, 80, 206, 1, 9);
    curl(134, 174, 156, 186, 176, 206, -1, 9);
    g.beginPath();
    g.moveTo(128, 176);
    g.lineTo(128, 214);
    g.stroke();
  };
  draw("#4a3008", 18);
  draw("#e2bb48", 10);
  draw("#fff0b0", 2.2);
  // diamond sparks
  const spark = (x: number, y: number, s: number) => {
    g.beginPath();
    g.moveTo(x, y - s);
    g.lineTo(x + s * 0.6, y);
    g.lineTo(x, y + s);
    g.lineTo(x - s * 0.6, y);
    g.closePath();
    g.fillStyle = "#4a3008";
    g.fill();
    g.beginPath();
    g.moveTo(x, y - s * 0.72);
    g.lineTo(x + s * 0.4, y);
    g.lineTo(x, y + s * 0.72);
    g.lineTo(x - s * 0.4, y);
    g.closePath();
    g.fillStyle = "#f2d060";
    g.fill();
  };
  spark(40, 128, 13);
  spark(216, 128, 13);
  spark(56, 34, 10);
  spark(200, 34, 10);
  spark(128, 20, 9);
  spark(62, 222, 8);
  spark(194, 222, 8);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

const PLANK_COLS = ["#b98e58", "#a87c48", "#c29a62", "#ab8250", "#b48a56"];
export function DekuShield() {
  const P = parts();
  return (
    <group>
      {P.planks.map((g, i) => (
        <mesh key={i} geometry={g} castShadow>
          {lamb(PLANK_COLS[i % PLANK_COLS.length]!, { kind: "wood" })}
        </mesh>
      ))}
      <mesh geometry={P.rim} castShadow>
        {lamb("#8a929c", { kind: "stone" }) /* brushed steel: matte grey, no mirror shine */}
      </mesh>
      {P.rivets.map((v, i) => (
        <mesh key={i} position={v} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.014, 0.017, 0.012, 8]} />
          {lamb("#6e767e", { kind: "stone" })}
        </mesh>
      ))}
      {/* the gold mark, on the face, centred a little high */}
      <mesh geometry={P.mark} position={[0, 0.03, 0]}>
        <meshLambertMaterial map={P.emblem} transparent alphaTest={0.4} />
      </mesh>
      {/* back: a cross batten and a leather arm strap + grip */}
      <mesh geometry={P.back} position={[0, 0.14, -0.06]}>
        {lamb("#7a5632", { kind: "wood" })}
      </mesh>
      <mesh position={[0, -0.12, -0.06]}>
        <boxGeometry args={[0.5, 0.07, 0.03]} />
        {lamb("#7a5632", { kind: "wood" })}
      </mesh>
      <mesh position={[0, 0.02, -0.085]}>
        <boxGeometry args={[0.06, 0.26, 0.025]} />
        {lamb("#4a2e1a", { kind: "leather" })}
      </mesh>
    </group>
  );
}
