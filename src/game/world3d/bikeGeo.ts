/** Run 315 BIG_DADDY_BIKE (Payton): a big, sleek, original gold-and-black sportbike. Swept / lathed parts only
 *  (no ball, sphere, or box primitives; no brand marks). Faces -z, origin on the ground under the seat. */
import * as THREE from "three";
import { sweep, type Ring } from "./horseGeo";

export const BIKE_BLACK = "#141418";
export const BIKE_GOLD = "#d4a41a";
export const BIKE_GOLD_LT = "#f0c14a";
export const BIKE_CHROME = "#c5ccd4";
export const BIKE_STEEL = "#5c636a";
export const BIKE_TIRE = "#1a1816";
export const BIKE_GLASS = "#8ab4d8";
export const BIKE_SEAT = "#1a1410";
export const BIKE_SEAT_Y = 0.64;
export const BIKE_WHEEL_R = { front: 0.31, rear: 0.33 };

function lathe(pts: [number, number][], segs = 28) {
  return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), segs);
}

function tube(pts: [number, number, number][], r: number, segs = 8) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(curve, Math.max(8, pts.length * 4), r, segs, false);
}

function wheel(radius: number, tireW: number) {
  const tire = lathe(
    [
      [radius - 0.06, -tireW * 0.42],
      [radius + 0.012, -tireW * 0.28],
      [radius + 0.02, 0],
      [radius + 0.012, tireW * 0.28],
      [radius - 0.06, tireW * 0.42],
      [radius - 0.11, tireW * 0.22],
      [radius - 0.11, -tireW * 0.22],
      [radius - 0.06, -tireW * 0.42],
    ],
    32,
  );
  const rim = lathe(
    [
      [0.01, -0.012],
      [radius - 0.13, -0.018],
      [radius - 0.09, -0.014],
      [radius - 0.085, 0],
      [radius - 0.09, 0.014],
      [radius - 0.13, 0.018],
      [0.01, 0.012],
    ],
    28,
  );
  const hub = lathe(
    [
      [0.0, -0.04],
      [0.055, -0.038],
      [0.062, -0.012],
      [0.062, 0.012],
      [0.055, 0.038],
      [0.0, 0.04],
    ],
    16,
  );
  const spokes: THREE.BufferGeometry[] = [];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    spokes.push(tube([[c * 0.06, s * 0.06, 0], [c * (radius - 0.12), s * (radius - 0.12), 0]], 0.01, 6));
  }
  const rotor = lathe(
    [
      [0.07, -0.006],
      [radius - 0.16, -0.005],
      [radius - 0.16, 0.005],
      [0.07, 0.006],
    ],
    24,
  );
  return { tire, rim, hub, spokes, rotor };
}

/** Main upper fairing / nose, pointing toward -z. */
function fairing(): Ring[] {
  return [
    { y: 0.42, z: -1.12, rx: 0.02, ry: 0.02, c: BIKE_BLACK },
    { y: 0.48, z: -1.02, rx: 0.1, ry: 0.08, c: BIKE_BLACK },
    { y: 0.55, z: -0.86, rx: 0.22, ry: 0.16, c: BIKE_BLACK },
    { y: 0.6, z: -0.58, rx: 0.28, ry: 0.2, c: BIKE_BLACK },
    { y: 0.62, z: -0.28, rx: 0.3, ry: 0.2, c: BIKE_BLACK },
    { y: 0.6, z: 0.05, rx: 0.26, ry: 0.16, c: BIKE_BLACK },
    { y: 0.64, z: 0.32, rx: 0.18, ry: 0.1, c: BIKE_BLACK },
    { y: 0.78, z: 0.7, rx: 0.12, ry: 0.07, c: BIKE_BLACK },
    { y: 0.86, z: 0.98, rx: 0.08, ry: 0.05, c: BIKE_BLACK },
    { y: 0.9, z: 1.16, rx: 0.012, ry: 0.012, c: BIKE_BLACK },
  ];
}

function lowerBelly(): Ring[] {
  return [
    { y: 0.28, z: -0.7, rx: 0.04, ry: 0.03, c: BIKE_BLACK },
    { y: 0.26, z: -0.45, rx: 0.2, ry: 0.08, c: BIKE_BLACK },
    { y: 0.24, z: -0.1, rx: 0.22, ry: 0.09, c: BIKE_BLACK },
    { y: 0.26, z: 0.3, rx: 0.16, ry: 0.07, c: BIKE_BLACK },
    { y: 0.32, z: 0.55, rx: 0.06, ry: 0.04, c: BIKE_BLACK },
    { y: 0.36, z: 0.68, rx: 0.01, ry: 0.01, c: BIKE_BLACK },
  ];
}

function tank(): Ring[] {
  return [
    { y: 0.68, z: -0.38, rx: 0.04, ry: 0.03, c: BIKE_BLACK },
    { y: 0.78, z: -0.22, rx: 0.16, ry: 0.09, c: BIKE_BLACK },
    { y: 0.8, z: 0.0, rx: 0.18, ry: 0.1, c: BIKE_BLACK },
    { y: 0.74, z: 0.2, rx: 0.14, ry: 0.07, c: BIKE_BLACK },
    { y: 0.68, z: 0.32, rx: 0.03, ry: 0.02, c: BIKE_BLACK },
  ];
}

function seat(): Ring[] {
  return [
    { y: 0.66, z: 0.16, rx: 0.04, ry: 0.02, c: BIKE_SEAT },
    { y: 0.655, z: 0.28, rx: 0.13, ry: 0.045, c: BIKE_SEAT },
    { y: 0.67, z: 0.46, rx: 0.11, ry: 0.04, c: BIKE_SEAT },
    { y: 0.74, z: 0.62, rx: 0.07, ry: 0.03, c: BIKE_SEAT },
    { y: 0.78, z: 0.72, rx: 0.015, ry: 0.01, c: BIKE_SEAT },
  ];
}

function windscreen(): Ring[] {
  return [
    { y: 0.62, z: -0.92, rx: 0.02, ry: 0.01, c: BIKE_GLASS },
    { y: 0.78, z: -0.78, rx: 0.16, ry: 0.02, c: BIKE_GLASS },
    { y: 0.92, z: -0.6, rx: 0.14, ry: 0.012, c: BIKE_GLASS },
    { y: 0.98, z: -0.46, rx: 0.08, ry: 0.008, c: BIKE_GLASS },
    { y: 0.96, z: -0.38, rx: 0.01, ry: 0.004, c: BIKE_GLASS },
  ];
}

function stripe(): Ring[] {
  return [
    { y: 0.57, z: -0.95, rx: 0.01, ry: 0.01, c: BIKE_GOLD },
    { y: 0.66, z: -0.55, rx: 0.015, ry: 0.03, c: BIKE_GOLD },
    { y: 0.68, z: -0.1, rx: 0.015, ry: 0.028, c: BIKE_GOLD },
    { y: 0.72, z: 0.4, rx: 0.012, ry: 0.02, c: BIKE_GOLD },
    { y: 0.84, z: 0.95, rx: 0.01, ry: 0.012, c: BIKE_GOLD },
    { y: 0.9, z: 1.14, rx: 0.004, ry: 0.004, c: BIKE_GOLD },
  ];
}

function engine(): Ring[] {
  return [
    { y: 0.32, z: -0.18, rx: 0.05, ry: 0.05, c: BIKE_GOLD },
    { y: 0.38, z: -0.02, rx: 0.16, ry: 0.12, c: BIKE_GOLD },
    { y: 0.36, z: 0.16, rx: 0.14, ry: 0.11, c: BIKE_GOLD },
    { y: 0.34, z: 0.32, rx: 0.08, ry: 0.07, c: BIKE_GOLD },
    { y: 0.34, z: 0.42, rx: 0.02, ry: 0.02, c: BIKE_GOLD },
  ];
}

function frontFender(): Ring[] {
  return [
    { y: 0.52, z: -1.08, rx: 0.01, ry: 0.01, c: BIKE_BLACK },
    { y: 0.56, z: -0.98, rx: 0.12, ry: 0.03, c: BIKE_BLACK },
    { y: 0.54, z: -0.82, rx: 0.13, ry: 0.035, c: BIKE_BLACK },
    { y: 0.5, z: -0.68, rx: 0.11, ry: 0.03, c: BIKE_BLACK },
    { y: 0.44, z: -0.58, rx: 0.02, ry: 0.01, c: BIKE_BLACK },
  ];
}

function rearHugger(): Ring[] {
  return [
    { y: 0.52, z: 0.48, rx: 0.02, ry: 0.01, c: BIKE_BLACK },
    { y: 0.6, z: 0.62, rx: 0.12, ry: 0.03, c: BIKE_BLACK },
    { y: 0.62, z: 0.78, rx: 0.13, ry: 0.035, c: BIKE_BLACK },
    { y: 0.56, z: 0.95, rx: 0.1, ry: 0.03, c: BIKE_BLACK },
    { y: 0.46, z: 1.04, rx: 0.02, ry: 0.01, c: BIKE_BLACK },
  ];
}

const frontWh = wheel(BIKE_WHEEL_R.front, 0.13);
const rearWh = wheel(BIKE_WHEEL_R.rear, 0.16);

const headlight = lathe(
  [
    [0.0, 0.0],
    [0.09, 0.004],
    [0.1, 0.018],
    [0.08, 0.028],
    [0.0, 0.03],
  ],
  24,
);
const lightRing = lathe(
  [
    [0.09, 0.0],
    [0.11, 0.004],
    [0.11, 0.02],
    [0.09, 0.024],
  ],
  24,
);

const beam = lathe(
  [
    [0.0, 0],
    [0.06, 0.02],
    [0.22, 1.4],
    [0.48, 3.6],
    [0.62, 5.4],
    [0.04, 5.6],
    [0.0, 5.6],
  ],
  20,
);

export const bikeGeos = {
  fairing: sweep(fairing(), 16, 3),
  belly: sweep(lowerBelly(), 14, 3),
  tank: sweep(tank(), 16, 3),
  seat: sweep(seat(), 14, 3),
  screen: sweep(windscreen(), 12, 3),
  stripe: sweep(stripe(), 8, 3),
  engine: sweep(engine(), 14, 3),
  frontFender: sweep(frontFender(), 12, 3),
  rearHugger: sweep(rearHugger(), 12, 3),
  frontTire: frontWh.tire,
  frontRim: frontWh.rim,
  frontHub: frontWh.hub,
  frontSpokes: frontWh.spokes,
  frontRotor: frontWh.rotor,
  rearTire: rearWh.tire,
  rearRim: rearWh.rim,
  rearHub: rearWh.hub,
  rearSpokes: rearWh.spokes,
  rearRotor: rearWh.rotor,
  headlight,
  lightRing,
  beam,
  forkL: tube(
    [
      [-0.05, 0.72, -0.42],
      [-0.07, 0.5, -0.62],
      [-0.08, 0.32, -0.82],
    ],
    0.022,
  ),
  forkR: tube(
    [
      [0.05, 0.72, -0.42],
      [0.07, 0.5, -0.62],
      [0.08, 0.32, -0.82],
    ],
    0.022,
  ),
  swingL: tube(
    [
      [-0.06, 0.38, 0.12],
      [-0.08, 0.34, 0.42],
      [-0.09, 0.33, 0.72],
    ],
    0.024,
  ),
  swingR: tube(
    [
      [0.06, 0.38, 0.12],
      [0.08, 0.34, 0.42],
      [0.09, 0.33, 0.72],
    ],
    0.024,
  ),
  exhaust: tube(
    [
      [0.1, 0.32, 0.2],
      [0.16, 0.3, 0.42],
      [0.18, 0.36, 0.7],
      [0.16, 0.5, 0.95],
      [0.12, 0.58, 1.12],
    ],
    0.032,
    8,
  ),
  exhaustTip: lathe(
    [
      [0.0, 0],
      [0.038, 0.01],
      [0.04, 0.07],
      [0.03, 0.09],
      [0.0, 0.09],
    ],
    12,
  ),
  bar: tube(
    [
      [-0.28, 0.74, -0.4],
      [-0.16, 0.76, -0.46],
      [0, 0.77, -0.48],
      [0.16, 0.76, -0.46],
      [0.28, 0.74, -0.4],
    ],
    0.016,
    8,
  ),
  gripL: tube(
    [
      [-0.28, 0.74, -0.4],
      [-0.36, 0.72, -0.34],
    ],
    0.02,
    8,
  ),
  gripR: tube(
    [
      [0.28, 0.74, -0.4],
      [0.36, 0.72, -0.34],
    ],
    0.02,
    8,
  ),
  pegL: tube(
    [
      [-0.12, 0.34, 0.22],
      [-0.24, 0.32, 0.26],
    ],
    0.016,
  ),
  pegR: tube(
    [
      [0.12, 0.34, 0.22],
      [0.24, 0.32, 0.26],
    ],
    0.016,
  ),
};

export const BIKE_FRONT_Z = -0.82;
export const BIKE_REAR_Z = 0.72;
