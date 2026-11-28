/**
 * Run 158 OOT_HUD (Payton, OoT reference): a small minimap in the bottom-right corner, north up. The walkable ground of
 * the overworld is drawn once (lazily, a few rows per idle slice) as a teal shape with a darker outline, roads a
 * shade lighter, water blue; the player is a yellow arrow that turns with him. Original art, no textures from any game.
 */
import { memo, useEffect, useRef } from "react";
import { live } from "../world3d/live";
import { pathU, standingInWater, VX, VZ, VR } from "../world3d/field";
import { RIDGE_C, RIDGE_RX, RIDGE_RZ, RIDGE_THICK, ellipseR } from "../world3d/ridgeData";
import { HUB_EXITS, hubSignSpot } from "../world3d/fieldHub";
import { CASTLE_FIELD, castleFieldD } from "../world3d/field";
import { CITY, CITY_R, CITY_NAME, GATES, PLAZA_R } from "../world3d/cityShape";

const X0 = -280;
const Z0 = -240;
const W = 560;
const H = 480;
const MPP = 2; // metres per map pixel
const PW = W / MPP;
const PH = H / MPP;

type Kind = 0 | 1 | 2 | 3 | 4; // 0 out, 1 ground, 2 road, 3 water, 4 town
let raster: Uint8Array | null = null;
let rasterRows = 0;
let image: HTMLCanvasElement | null = null;

function kindAt(x: number, z: number): Kind {
  const a = Math.atan2(z - RIDGE_C.z, x - RIDGE_C.x);
  const rr = ellipseR(a, RIDGE_RX, RIDGE_RZ) - RIDGE_THICK;
  if (Math.hypot(x - RIDGE_C.x, z - RIDGE_C.z) > rr) return 0;
  const d = castleFieldD(x, z);
  if (d > CASTLE_FIELD.r + 1.9 && d < CASTLE_FIELD.r + 12.4) return 0;
  if (standingInWater(x, z)) return 3;
  if (pathU(x, z) > 0.35) return 2;
  if (Math.hypot(x - VX, z - VZ) < VR) return 4;
  return 1;
}

function step(deadline: () => number) {
  if (!raster) raster = new Uint8Array(PW * PH);
  while (rasterRows < PH && deadline() > 2) {
    const z = Z0 + rasterRows * MPP + MPP / 2;
    for (let i = 0; i < PW; i++) raster[rasterRows * PW + i] = kindAt(X0 + i * MPP + MPP / 2, z);
    rasterRows++;
  }
  if (rasterRows >= PH && !image) paint();
}

function paint() {
  const c = document.createElement("canvas");
  c.width = PW;
  c.height = PH;
  const g = c.getContext("2d")!;
  const img = g.createImageData(PW, PH);
  const col: Record<number, [number, number, number, number]> = {
    0: [0, 0, 0, 0],
    1: [38, 150, 140, 200],
    2: [120, 210, 190, 220],
    3: [60, 120, 220, 220],
    4: [70, 175, 160, 215],
  };
  for (let j = 0; j < PH; j++) {
    for (let i = 0; i < PW; i++) {
      const k = raster![j * PW + i]!;
      let c4 = col[k]!;
      if (k !== 0) {
        // Edge pixels (next to "out") get the dark outline.
        const out = (di: number, dj: number) => {
          const ii = i + di;
          const jj = j + dj;
          return ii < 0 || jj < 0 || ii >= PW || jj >= PH || raster![jj * PW + ii] === 0;
        };
        if (out(1, 0) || out(-1, 0) || out(0, 1) || out(0, -1)) c4 = [14, 60, 64, 255];
      }
      const o = (j * PW + i) * 4;
      img.data[o] = c4[0];
      img.data[o + 1] = c4[1];
      img.data[o + 2] = c4[2];
      img.data[o + 3] = c4[3];
    }
  }
  g.putImageData(img, 0, 0);
  image = c;
}

/** Screen degrees clockwise from north (yaw 0 faces −Z, north). */
const yawDeg = (yaw: number) => (-yaw * 180) / Math.PI;

export const Minimap = memo(function Minimap({ show, size = 112 }: { show: boolean; size?: number }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!show) return;
    let id = 0;
    let idle = 0;
    // Small fixed time slices on a timer (idle callbacks can starve while the 3D view keeps the main thread busy).
    const build = () => {
      if (image) return;
      const t0 = performance.now();
      step(() => 6 - (performance.now() - t0));
      idle = window.setTimeout(build, 40);
    };
    build();
    const span = 150; // metres shown across
    const tick = () => {
      const c = cv.current;
      const g = c?.getContext("2d");
      if (c && g) {
        const s = c.width;
        g.clearRect(0, 0, s, s);
        g.save();
        g.beginPath();
        g.arc(s / 2, s / 2, s / 2 - 2, 0, Math.PI * 2);
        g.clip();
        g.fillStyle = "rgba(8,20,22,0.55)";
        g.fillRect(0, 0, s, s);
        if (image) {
          const ix = (live.x - X0) / MPP;
          const iz = (live.z - Z0) / MPP;
          g.imageSmoothingEnabled = false;
          const w = span / MPP;
          g.drawImage(image, ix - w / 2, iz - w / 2, w, w, 0, 0, s, s);
        }
        g.restore();
        // Run 275: no gold ring around the minimap.
        // North tick.
        g.fillStyle = "#f6e6a0";
        g.font = `bold ${Math.round(s * 0.11)}px sans-serif`;
        g.textAlign = "center";
        g.fillText("N", s / 2, s * 0.13);
        // Run 177 FIELD_HUB: ridge-exit ticks (short labels) when they sit inside the current map window.
        if ((!live.realm || live.realm === "surface") && !live.house) {
          g.font = `bold ${Math.max(8, Math.round(s * 0.07))}px sans-serif`;
          g.textAlign = "center";
          g.textBaseline = "middle";
          for (const e of HUB_EXITS) {
            const p = hubSignSpot(e.id);
            const mx = s / 2 + ((p.x - live.x) / span) * s;
            const mz = s / 2 + ((p.z - live.z) / span) * s;
            const dx = mx - s / 2, dz = mz - s / 2;
            if (dx * dx + dz * dz > (s / 2 - 6) * (s / 2 - 6)) continue;
            g.fillStyle = "rgba(255, 230, 140, 0.95)";
            g.beginPath();
            g.arc(mx, mz, Math.max(2.2, s * 0.018), 0, Math.PI * 2);
            g.fill();
            const label = e.name.replace(/^The\s+/, "").split(" ")[0]!.slice(0, 6);
            g.fillStyle = "rgba(255, 245, 200, 0.9)";
            g.fillText(label, mx, mz - s * 0.055);
          }
        }
        // Run 329 ROUND_CITY: Ringhold's round wall, gates and plaza (the city sits past the ridge, off the raster).
        if ((!live.realm || live.realm === "surface") && !live.house) {
          const cx = s / 2 + ((CITY.x - live.x) / span) * s;
          const cz = s / 2 + ((CITY.z - live.z) / span) * s;
          const rr = (CITY_R / span) * s;
          if (Math.hypot(cx - s / 2, cz - s / 2) < s / 2 + rr) {
            g.save();
            g.beginPath();
            g.arc(s / 2, s / 2, s / 2 - 2, 0, Math.PI * 2);
            g.clip();
            g.fillStyle = "rgba(196, 186, 164, 0.55)";
            g.beginPath();
            g.arc(cx, cz, rr, 0, Math.PI * 2);
            g.fill();
            g.lineWidth = Math.max(2, s * 0.022);
            g.strokeStyle = "rgba(240, 232, 214, 0.95)";
            g.stroke();
            g.fillStyle = "rgba(120, 190, 220, 0.9)";
            g.beginPath();
            g.arc(cx, cz, Math.max(1.5, (PLAZA_R / span) * s * 0.5), 0, Math.PI * 2);
            g.fill();
            g.fillStyle = "rgba(70, 50, 30, 0.95)";
            for (const gt of GATES) {
              g.beginPath();
              g.arc(cx + Math.sin(gt.a) * rr, cz + Math.cos(gt.a) * rr, Math.max(2, s * 0.02), 0, Math.PI * 2);
              g.fill();
            }
            g.restore();
            g.font = `bold ${Math.max(8, Math.round(s * 0.075))}px sans-serif`;
            g.textAlign = "center";
            g.textBaseline = "middle";
            g.fillStyle = "rgba(255, 245, 200, 0.95)";
            const ly = Math.max(s * 0.2, Math.min(s * 0.85, cz - rr - s * 0.05));
            if (Math.hypot(cx - s / 2, ly - s / 2) < s / 2 - 8) g.fillText(CITY_NAME, cx, ly);
          }
        }
        // Player arrow.
        g.save();
        g.translate(s / 2, s / 2);
        g.rotate((yawDeg(live.yaw) * Math.PI) / 180);
        g.fillStyle = "#ffe23a";
        g.beginPath();
        g.moveTo(0, -s * 0.085);
        g.lineTo(s * 0.06, s * 0.065);
        g.lineTo(0, s * 0.03);
        g.lineTo(-s * 0.06, s * 0.065);
        g.closePath();
        g.fill();
        g.restore();
      }
      id = window.setTimeout(tick, 100);
    };
    tick();
    return () => {
      window.clearTimeout(id);
      window.clearTimeout(idle);
    };
  }, [show]);
  if (!show) return null;
  return <canvas ref={cv} width={size * 2} height={size * 2} style={{ width: size, height: size }} className="drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)]" data-testid="minimap" aria-label="Map of the area. The yellow arrow is you." />;
});
