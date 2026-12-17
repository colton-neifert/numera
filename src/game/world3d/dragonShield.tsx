/**
 * NUM-5: the Dragon-Scale Shield, Sapphire's gift when she wakes. Same heater size as the Hero's Shield
 * (dekuShield.tsx: 0.74 m wide), a curved face of overlapping blue dragon scales painted once on a canvas, a
 * silver-blue rim and a round crystal boss. Three draw calls, geometry shared by every copy (iPad budget).
 */
import { useMemo } from "react";
import * as THREE from "three";

const W = 0.37, TOP = 0.44, TIP = -0.47, SIDE = -0.14;
const topY = (x: number) => TOP - 0.05 * (1 - (x / W) * (x / W));
const botY = (x: number) => {
  const u = Math.min(1, Math.abs(x) / W);
  return TIP + (SIDE - TIP) * Math.pow(u, 0.85);
};
const bend = (x: number) => -0.09 * (x / W) * (x / W);

function scaleTex() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 320;
  const g = c.getContext("2d")!;
  g.fillStyle = "#123a72";
  g.fillRect(0, 0, 256, 320);
  const R = 22;
  for (let row = 0; row < 18; row++) {
    const y = row * R * 0.78;
    for (let col = -1; col < 8; col++) {
      const x = col * R * 1.6 + (row % 2 ? R * 0.8 : 0);
      const k = 1 - (y / 320) * 0.45 - (x / 256) * 0.15;
      const gr = g.createRadialGradient(x - 4, y + 10, 2, x, y + 6, R);
      gr.addColorStop(0, "rgb(" + Math.round(120 * k + 40) + "," + Math.round(200 * k + 30) + "," + Math.round(255 * Math.min(1, k + 0.2)) + ")");
      gr.addColorStop(0.65, "rgb(" + Math.round(40 * k + 20) + "," + Math.round(110 * k + 30) + "," + Math.round(200 * k + 40) + ")");
      gr.addColorStop(1, "#0b2450");
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(x - R * 0.8, y);
      g.quadraticCurveTo(x - R * 0.85, y + R * 1.1, x, y + R * 1.25);
      g.quadraticCurveTo(x + R * 0.85, y + R * 1.1, x + R * 0.8, y);
      g.closePath();
      g.fill();
      g.strokeStyle = "rgba(10, 26, 60, 0.75)";
      g.lineWidth = 2.2;
      g.stroke();
      g.strokeStyle = "rgba(220, 245, 255, 0.45)";
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(x - R * 0.45, y + R * 0.5);
      g.quadraticCurveTo(x - R * 0.35, y + R * 0.9, x, y + R * 1.0);
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

let GEO: { face: THREE.BufferGeometry; rim: THREE.BufferGeometry; boss: THREE.BufferGeometry; faceMat: THREE.MeshLambertMaterial; rimMat: THREE.MeshLambertMaterial; bossMat: THREE.MeshLambertMaterial } | null = null;
function parts() {
  if (GEO) return GEO;
  const s = new THREE.Shape();
  const N = 24;
  for (let i = 0; i <= N; i++) {
    const x = -W + (2 * W * i) / N;
    if (i === 0) s.moveTo(x, botY(x));
    else s.lineTo(x, botY(x));
  }
  for (let i = N; i >= 0; i--) {
    const x = -W + (2 * W * i) / N;
    s.lineTo(x, topY(x));
  }
  const face = new THREE.ExtrudeGeometry(s, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1, curveSegments: 4 });
  const p = face.getAttribute("position");
  const uv = face.getAttribute("uv");
  for (let v = 0; v < p.count; v++) {
    const x = p.getX(v), y = p.getY(v);
    p.setZ(v, p.getZ(v) + bend(x) - 0.02);
    uv.setXY(v, (x + W) / (2 * W), (y - TIP) / (TOP - TIP));
  }
  face.computeVertexNormals();
  const ring: THREE.Vector3[] = [];
  for (let i = 0; i <= N; i++) { const x = -W + (2 * W * i) / N; ring.push(new THREE.Vector3(x, topY(x), 0.04 + bend(x))); }
  for (let i = 0; i <= N; i++) { const x = W - (2 * W * i) / N; ring.push(new THREE.Vector3(x, botY(x), 0.04 + bend(x))); }
  const rim = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ring, true, "catmullrom", 0.1), 80, 0.026, 6, true);
  const boss = new THREE.IcosahedronGeometry(0.075, 1);
  boss.scale(1, 1.15, 0.55);
  boss.translate(0, 0.08, 0.07);
  GEO = {
    face, rim, boss,
    faceMat: new THREE.MeshLambertMaterial({ map: scaleTex(), color: "#ffffff" }),
    rimMat: new THREE.MeshLambertMaterial({ color: "#9fc4e0", emissive: "#1a3048", emissiveIntensity: 0.35 }),
    bossMat: new THREE.MeshLambertMaterial({ color: "#7fe6ff", emissive: "#2aa8d8", emissiveIntensity: 0.65 }),
  };
  return GEO;
}

export function DragonScaleShield() {
  const P = useMemo(() => parts(), []);
  return (
    <group name="dragonScaleShield">
      <mesh geometry={P.face} material={P.faceMat} castShadow />
      <mesh geometry={P.rim} material={P.rimMat} castShadow />
      <mesh geometry={P.boss} material={P.bossMat} />
    </group>
  );
}
