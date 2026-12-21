import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { splitCoop } from "./splitCoop";
import { cam2 } from "./splitCoopRender";
import { useGame } from "../store";
import { touchState } from "../input";
import {
  canSprint,
  drinkStaminaPotion,
  freshStamina,
  setStaminaMax,
  staminaSpeedMul,
  stepStamina,
  wheelRings,
  type Stamina,
} from "../stamina";
import { staminaHoldsWhileGliding } from "./glideRules";

/**
 * Run 294 STAMINA (Payton): the hero's stamina wheel, sprint bookkeeping and sweat drips.
 * Rules live in ../stamina.ts; this is the per-frame glue and the two little visuals.
 */
export const heroStam: Stamina = freshStamina(1);
let idleT = 0;

/** Called once a frame from the hero controller. Returns the speed multiplier for this frame. */
export function tickHeroStamina(dt: number, wantSprint: boolean, moving: boolean): number {
  setStaminaMax(heroStam, useGame.getState().staminaMax ?? 1);
  const sprinting = wantSprint && moving && canSprint(heroStam);
  // NUM-103: no refill while the kite is open. Gliding drains stamina every frame, and the rest delay (0.55 s) is
  // longer than one frame, so holding the delay at 0 means the wheel can never refill mid-glide.
  if (staminaHoldsWhileGliding(Boolean(live.gliding), Boolean(live.henGlide))) heroStam.rest = 0;
  stepStamina(heroStam, dt, sprinting, !moving);
  // The iPad Sprint toggle lets go by itself when he is winded or has stopped for a moment.
  idleT = moving ? 0 : idleT + dt;
  if (touchState.sprintToggle && (heroStam.winded || idleT > 0.7)) touchState.sprintToggle = false;
  live.sprintBoost = sprinting;
  live.winded = heroStam.winded;
  return staminaSpeedMul(heroStam, sprinting);
}

/** Drink hook for a stamina potion (shop / chest / gift). */
export function drinkHeroStaminaPotion() {
  drinkStaminaPotion(heroStam);
}

/** Debug / QA hook. */
if (typeof window !== "undefined") {
  (window as unknown as { __stamina?: unknown }).__stamina = {
    s: heroStam,
    drink: drinkHeroStaminaPotion,
    grant: (a?: number) => useGame.getState().grantStamina(a),
  };
}

// Run 423 (Payton: "smaller and thicker, just a smaller hole"): a fat ring with a tiny hole, same on-screen pixel scale.
const C = 176;
const R0 = 15;
const RW = 15;
const RGAP = 19;

function drawWheel(g: CanvasRenderingContext2D, s: Stamina, flashOn: boolean) {
  g.clearRect(0, 0, C, C);
  const rings = wheelRings(s);
  const top = -Math.PI / 2;
  rings.forEach((r, i) => {
    const rad = R0 + i * RGAP;
    g.lineCap = "round";
    // Backing (only as much of the ring as exists: a half-wheel gift is a half ring).
    g.lineWidth = RW + 5;
    g.strokeStyle = "rgba(18,14,10,0.62)";
    g.beginPath();
    g.arc(C / 2, C / 2, rad, top, top + Math.PI * 2 * r.cap);
    g.stroke();
    g.lineWidth = RW;
    g.strokeStyle = s.winded ? "rgba(120,40,30,0.55)" : "rgba(60,70,40,0.5)";
    g.beginPath();
    g.arc(C / 2, C / 2, rad, top, top + Math.PI * 2 * r.cap);
    g.stroke();
    if (r.fill > 0.002) {
      g.strokeStyle = r.potion ? "#f4d050" : s.winded ? (flashOn ? "#ff5a3c" : "#c8402e") : r.fill < 0.25 && i === 0 && rings.length === 1 ? "#e9c34a" : "#79d65e";
      g.beginPath();
      g.arc(C / 2, C / 2, rad, top, top + Math.PI * 2 * r.fill);
      g.stroke();
      // soft light edge along the inside of the fill
      g.lineWidth = 2.5;
      g.strokeStyle = "rgba(255,255,240,0.45)";
      g.beginPath();
      g.arc(C / 2, C / 2, rad - RW / 2 + 2, top, top + Math.PI * 2 * r.fill);
      g.stroke();
    }
  });
  // Winded: the empty wheel flashes red as a whole.
  if (s.winded && flashOn) {
    g.lineWidth = RW + 4;
    g.strokeStyle = "rgba(255,70,50,0.35)";
    g.beginPath();
    g.arc(C / 2, C / 2, R0, 0, Math.PI * 2);
    g.stroke();
  }
}

/** NUM-93: the other player sees the stamina wheel only within this distance (m). */
export const STAM_NEAR_M = 13;

/** The wheel floats beside the hero (screen-right of him, at shoulder height) and only shows while it matters. */
export function StaminaWheel() {
  const { tex, ctx } = useMemo(() => {
    if (typeof document === "undefined") return { tex: null, ctx: null };
    const c = document.createElement("canvas");
    c.width = c.height = C;
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return { tex: t, ctx: c.getContext("2d") };
  }, []);
  const mat = useMemo(
    () => new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false, fog: false }),
    [tex],
  );
  useEffect(() => () => {
    mat.dispose();
    tex?.dispose();
  }, [mat, tex]);
  const spr = useRef<THREE.Sprite>(null);
  const key = useRef("");
  const right = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }) => {
    const sp = spr.current;
    if (!sp || !ctx || !tex) return;
    const s = heroStam;
    const show = live.mounted ? 0 : s.show;
    sp.visible = show > 0.01;
    if (!sp.visible) return;
    const flashOn = s.winded && Math.floor(s.flashT * 5) % 2 === 0;
    const k = `${Math.round(s.cur * 200)}|${Math.round(s.bonus * 200)}|${s.max}|${s.winded ? 1 : 0}|${flashOn ? 1 : 0}|${s.bonusT > 0 ? 1 : 0}`;
    if (k !== key.current) {
      key.current = k;
      drawWheel(ctx, s, flashOn);
      tex.needsUpdate = true;
    }
    mat.opacity = Math.min(1, show);
    // NUM-93 (Kal t1514u): in split screen Player 2's half only shows Player 1's wheel when the two are close.
    sp.userData.op = mat.opacity;
    if (!sp.userData.obr) {
      sp.userData.obr = 1;
      sp.onBeforeRender = (_r, _s, cam) => {
        const far = splitCoop.on && Math.hypot(splitCoop.p2.x - live.x, splitCoop.p2.z - live.z) > STAM_NEAR_M;
        mat.opacity = cam === cam2 && far ? 0 : (sp.userData.op as number) ?? 1;
      };
    }
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    sp.position.set(live.x + right.x * 0.78, live.y + 1.35, live.z + right.z * 0.78);
    const sc = 0.165 * (0.85 + 0.15 * Math.min(1, show));
    sp.scale.set(sc, sc, 1);
  });
  return <sprite ref={spr} material={mat} renderOrder={999} frustumCulled={false} visible={false} />;
}

/** A tiny teardrop texture (round bottom, pointed top), drawn once. */
let dropTex: THREE.CanvasTexture | null = null;
function sweatTex() {
  if (dropTex || typeof document === "undefined") return dropTex;
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 48;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(14, 32, 1, 16, 32, 14);
  grd.addColorStop(0, "rgba(255,255,255,0.95)");
  grd.addColorStop(0.35, "rgba(205,235,255,0.85)");
  grd.addColorStop(1, "rgba(150,200,240,0.5)");
  g.fillStyle = grd;
  g.beginPath();
  g.moveTo(16, 3);
  g.bezierCurveTo(19, 16, 29, 24, 29, 33);
  g.bezierCurveTo(29, 41, 23, 46, 16, 46);
  g.bezierCurveTo(9, 46, 3, 41, 3, 33);
  g.bezierCurveTo(3, 24, 13, 16, 16, 3);
  g.fill();
  g.fillStyle = "rgba(255,255,255,0.9)";
  g.beginPath();
  g.ellipse(11, 33, 2.4, 4, -0.3, 0, Math.PI * 2);
  g.fill();
  dropTex = new THREE.CanvasTexture(c);
  dropTex.colorSpace = THREE.SRGBColorSpace;
  return dropTex;
}

type Drop = { t: number; life: number; x: number; y: number; z: number; vx: number; vy: number; vz: number };
const N_DROPS = 10;

/**
 * Sweat drips: every so often while sprinting (more often as the wheel runs low, and while winded) a few small drops
 * flick off the sides of his face and arc back and down.
 */
export function SweatDrops() {
  const mats = useMemo(() => {
    const t = sweatTex();
    return Array.from({ length: N_DROPS }, () => new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.9 }));
  }, []);
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats]);
  const refs = useRef<(THREE.Sprite | null)[]>([]);
  const drops = useRef<Drop[]>(Array.from({ length: N_DROPS }, () => ({ t: 0, life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 })));
  const next = useRef(1.2);
  useFrame((_, dt0) => {
    const dt = Math.min(dt0, 0.05);
    const s = heroStam;
    const active = (live.sprintBoost || s.winded) && !live.mounted && !live.swim;
    if (active) {
      next.current -= dt;
      if (next.current <= 0) {
        const low = 1 - Math.min(1, (s.cur + s.bonus) / Math.max(1, s.max));
        next.current = s.winded ? 0.5 + Math.random() * 0.7 : 1.4 - low * 0.8 + Math.random() * 0.9;
        const n = 1 + (Math.random() < 0.45 ? 1 : 0) + (s.winded && Math.random() < 0.4 ? 1 : 0);
        const fx = -Math.sin(live.yaw);
        const fz = -Math.cos(live.yaw);
        const rx = Math.cos(live.yaw);
        const rz = -Math.sin(live.yaw);
        for (let k = 0; k < n; k++) {
          const d = drops.current.find((q) => q.t >= q.life);
          if (!d) break;
          const side = Math.random() < 0.5 ? -1 : 1;
          d.t = 0;
          d.life = 0.5 + Math.random() * 0.35;
          d.x = live.x + rx * side * 0.1 + fx * 0.06;
          d.z = live.z + rz * side * 0.1 + fz * 0.06;
          d.y = live.y + 1.5 + Math.random() * 0.08;
          const out = 0.9 + Math.random() * 0.9;
          const run = live.sprintBoost ? Math.abs(live.speed) * 0.35 : 0;
          d.vx = rx * side * out - fx * (0.6 + Math.random() * 0.6) + fx * run;
          d.vz = rz * side * out - fz * (0.6 + Math.random() * 0.6) + fz * run;
          d.vy = 1.1 + Math.random() * 0.9;
        }
      }
    } else next.current = Math.min(next.current, 0.4 + Math.random() * 0.4);
    drops.current.forEach((d, i) => {
      const sp = refs.current[i];
      if (!sp) return;
      if (d.t >= d.life) {
        sp.visible = false;
        return;
      }
      d.t += dt;
      d.vy -= 9.8 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += d.vz * dt;
      sp.visible = true;
      sp.position.set(d.x, d.y, d.z);
      const u = d.t / d.life;
      const sc = 0.045 * (u < 0.15 ? u / 0.15 : 1);
      sp.scale.set(sc * 0.66, sc, 1);
      mats[i]!.opacity = 0.9 * (u > 0.7 ? (1 - u) / 0.3 : 1);
    });
  });
  return (
    <group>
      {mats.map((m, i) => (
        <sprite key={i} ref={(el) => { refs.current[i] = el; }} material={m} visible={false} frustumCulled={false} />
      ))}
    </group>
  );
}
