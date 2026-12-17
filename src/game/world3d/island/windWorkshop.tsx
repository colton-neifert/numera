/**
 * NUM-8 Island Plan Phase 4: the Workshop on the Wind Cliff (rules in windWorkshopRules.ts). Art + play.
 *
 * Art is iPad-safe: one merged, vertex-coloured mesh for the stone ruin (floor, broken wall arcs, rubble, the stone
 * workbench and the dial pedestals), one for the crashed flyer's brass body + spars, one double-sided mesh for its torn
 * kite-cloth wings, three gear dials sharing one geometry, two hatch halves, four bells sharing one geometry, and the
 * shared treasure chest once it has risen. About 14 draw calls, no shadows, no textures; nothing draws past 260 m
 * except the wreck (it is the landmark you spot from the Field, two draw calls out to 900 m).
 *
 * Sounds are recorded clips already in the game (0 new ElevenLabs credits): quick-tick + hit-metal for a gear click,
 * door-open + rock-roll for the hatch, sapphire-bell played higher for each bell, grapple-bonk for a wrong try, wind-2
 * when you first step onto the top.
 */
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { playClip } from "../../audio";
import { useGame } from "../../store";
import { revealItem } from "../../items";
import { offerPickup } from "../../groundPickup";
import { live } from "../live";
import { sparkAt } from "../fx";
import { gfxLevel } from "../lush/atmo";
import { addBareDisc } from "../lush/grid";
import { NIGHT_DESAT, NIGHT_DESAT_GLSL } from "../lush/palette";
import { ChestAppear } from "../chestAppear";
import { TreasureChest } from "../secrets";
import {
  WS,
  WS_BELLS,
  WS_BELL_R,
  WS_BENCH,
  WS_COINS,
  WS_DIALS,
  WS_DIAL_R,
  WS_DRAW_R,
  WS_HATCH,
  WS_HATCH_USE_R,
  WS_LINES,
  WS_Q,
  WS_WRECK,
  WS_WRECK_DRAW_R,
  bellRate,
  dialLabel,
  inWorkshop,
  lockOpens,
  makeBells,
  makeLock,
  ringBell,
  turnDial,
  wsPrize,
  wsStage,
  type Bells,
  type LockState,
  type WsStage,
} from "./windWorkshopRules";

// Run 534: dry grass blades poked up through the flagstone floor; keep the ruin floor bare.
addBareDisc(WS_HATCH.x, WS_HATCH.z, 10.0);

/* ------------------------------ session state ------------------------------ */

export const wsLive = {
  lock: null as LockState | null,
  bells: null as Bells | null,
  bellNext: 0,
  /** Seconds left on each bell's swing. */
  ringT: [0, 0, 0, 0],
  /** Clicks turned on each dial (the gear rotates to match). */
  dialClicks: [0, 0, 0],
  told: "" as WsStage | "",
  /** The chest rose this session (play the appear light once). */
  chestRose: false,
  /** The hatch just opened / the bells just rose this session (animate instead of popping). */
  hatchT: 0,
  bellT: 0,
};

function clip(name: string, vol: number, rate = 1) {
  try {
    playClip(name, vol, { rate });
  } catch {
    /* sound never blocks */
  }
}

/** Solid pedestals the hero must walk round (pushed out to this radius). */
const SOLID_R = 0.7;
function pushOut(px: number, pz: number, r: number) {
  const dx = live.x - px;
  const dz = live.z - pz;
  const d = Math.hypot(dx, dz);
  if (d >= r || d < 1e-4) return;
  live.x = px + (dx / d) * r;
  live.z = pz + (dz / d) * r;
}

export function stepWindWorkshop(_dt: number) {
  for (let i = 0; i < 4; i++) wsLive.ringT[i] = Math.max(0, wsLive.ringT[i]! - _dt);
  if (live.house || live.realm !== "surface" || live.mounted || live.swim) return;
  if (!inWorkshop(live.x, live.z) || live.y < WS.top - 3) {
    if (!inWorkshop(live.x, live.z)) wsLive.told = "";
    return;
  }
  const g = useGame.getState();
  const stage = wsStage(g.quests);
  // Walk round the pedestals, the bench and the bells (they are solid stone and brass).
  for (const d of WS_DIALS) pushOut(d.x, d.z, SOLID_R);
  if (stage !== "lock") for (const b of WS_BELLS) pushOut(b.x, b.z, SOLID_R);
  pushOut(WS_BENCH.x, WS_BENCH.z, 1.25);
  if (wsLive.told !== stage) {
    if (wsLive.told === "") clip("wind-2", 0.7);
    wsLive.told = stage;
    if (stage === "lock") live.hint = WS_LINES.arrive;
    else if (stage === "bells") live.hint = WS_LINES.arriveBells;
    else if (stage === "chest") live.hint = WS_LINES.arriveChest;
  }
  if (live.chestOpen) return;
  if (stage === "lock") stepLock(g);
  else if (stage === "bells") stepBells(g);
  else if (stage === "chest") stepChest(g);
}

type G = ReturnType<typeof useGame.getState>;

function stepLock(g: G) {
  const s = (wsLive.lock ??= makeLock(g.grade, g.mathRung));
  WS_DIALS.forEach((d, i) => {
    const dial = s.dials[i]!;
    offerPickup({
      key: "ws-dial-" + i + "-" + s.tries,
      x: d.x,
      z: d.z,
      r: WS_DIAL_R,
      verb: "Turn",
      name: dialLabel(dial),
      take: () => {
        turnDial(s, i);
        wsLive.dialClicks[i] = (wsLive.dialClicks[i] ?? 0) + 1;
        clip("quick-tick", 0.9, 0.62);
        clip("hit-metal", 0.32, 0.55);
      },
    });
  });
  offerPickup({
    key: "ws-try-" + s.tries,
    x: WS_HATCH.x,
    z: WS_HATCH.z,
    r: WS_HATCH_USE_R,
    verb: "Try",
    name: "the Gear Lock",
    take: () => {
      if (lockOpens(s)) {
        g.noteMath(true);
        g.setQuest(WS_Q.lock, 1);
        wsLive.hatchT = 0.0001;
        wsLive.lock = null;
        clip("door-open", 0.9, 0.7);
        clip("rock-roll", 0.7, 0.75);
        sparkAt(WS_HATCH.x, WS.top + 0.4, WS_HATCH.z, 10);
        live.banner = WS_LINES.lockOpen;
        live.bannerMs = 2600;
      } else {
        g.noteMath(false);
        clip("grapple-bonk", 0.9, 0.8);
        clip("hit-metal", 0.5, 0.45);
        live.hint = WS_LINES.lockWrong;
        const next = makeLock(useGame.getState().grade, useGame.getState().mathRung);
        next.tries = s.tries + 1;
        wsLive.lock = next;
      }
    },
  });
}

function stepBells(g: G) {
  const b = (wsLive.bells ??= makeBells(g.grade));
  WS_BELLS.forEach((p, i) => {
    offerPickup({
      key: "ws-bell-" + i + "-" + b.labels.join(","),
      x: p.x,
      z: p.z,
      r: WS_BELL_R,
      verb: "Ring",
      name: "the bell " + b.labels[i],
      take: () => {
        const { res, next } = ringBell(b, wsLive.bellNext, i);
        if (res === "again") return;
        if (res === "wrong") {
          clip("sapphire-bell", 0.35, 0.62);
          clip("grapple-bonk", 0.8, 0.7);
          live.hint = WS_LINES.bellWrong;
          wsLive.bells = makeBells(useGame.getState().grade);
          wsLive.bellNext = 0;
          wsLive.ringT = [0, 0, 0, 0];
          return;
        }
        wsLive.ringT[i] = 1.6;
        clip("sapphire-bell", 0.55, bellRate(next - 1));
        sparkAt(p.x, WS.top + 2.0, p.z, 4);
        wsLive.bellNext = next;
        if (res === "done") {
          g.setQuest(WS_Q.bells, 1);
          wsLive.chestRose = true;
          wsLive.bells = null;
          wsLive.bellNext = 0;
          live.banner = WS_LINES.bellsDone;
          live.bannerMs = 2400;
        }
      },
    });
  });
}

/** Grant the prize at the chest's reveal (called by the shared chest cutscene). */
export function grantWorkshopPrize() {
  const g = useGame.getState();
  g.setQuest(WS_Q.chest, 1);
  const first = wsPrize(g.hasGlider, true);
  if (first === "kite") {
    g.grantGlider();
    revealItem("kite", true);
    live.hint = WS_LINES.kite;
    return "kite" as const;
  }
  if (g.grantHeartContainer(WS_Q.heart)) {
    revealItem("container", true);
    live.hint = WS_LINES.container;
    return "container" as const;
  }
  g.addCoins(WS_COINS);
  revealItem("coin", true);
  live.hint = WS_LINES.coins;
  return "coins" as const;
}

function stepChest(g: G) {
  offerPickup({
    key: "ws-chest",
    x: WS_HATCH.x,
    z: WS_HATCH.z,
    r: WS_HATCH_USE_R,
    verb: "Open",
    name: "the flyer's chest",
    take: () => {
      const item = !g.hasGlider ? "kite" : "container";
      live.chestOpen = { id: "ws-chest", x: WS_HATCH.x, z: WS_HATCH.z, t: 0, item, coins: 0, granted: false, kind: "big", grantLater: () => void grantWorkshopPrize() };
      live.yaw = Math.atan2(-(WS_HATCH.x - live.x), -(WS_HATCH.z - live.z));
      live.speed = 0;
    },
  });
}

/* ------------------------------ geometry ------------------------------ */

type Part = { geo: THREE.BufferGeometry; color: string; at?: [number, number, number]; rot?: [number, number, number]; sc?: [number, number, number] };

/** Bake primitives into one non-indexed geometry with a vertex colour per part. */
export function bakeParts(parts: Part[]): THREE.BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const col: number[] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const c = new THREE.Color();
  for (const p of parts) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo.clone();
    q.setFromEuler(new THREE.Euler(...(p.rot ?? [0, 0, 0])));
    m.compose(new THREE.Vector3(...(p.at ?? [0, 0, 0])), q, new THREE.Vector3(...(p.sc ?? [1, 1, 1])));
    g.applyMatrix4(m);
    g.computeVertexNormals();
    c.set(p.color);
    const a = g.getAttribute("position");
    const n = g.getAttribute("normal");
    for (let i = 0; i < a.count; i++) {
      pos.push(a.getX(i), a.getY(i), a.getZ(i));
      const nx = n.getX(i), ny = n.getY(i), nz = n.getZ(i);
      if (nx * nx + ny * ny + nz * nz < 0.25) nor.push(0, 1, 0);
      else nor.push(nx, ny, nz);
      col.push(c.r, c.g, c.b);
    }
    g.dispose();
    p.geo.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

const STONE = "#a39d90";
const STONE_DK = "#7d776b";
const STONE_LT = "#bdb6a6";
const BRASS = "#c99a3e";
const BRASS_DK = "#8f6a26";
const BRASS_LT = "#e6c06a";
const IRON = "#4a4a50";
const CLOTH_A = "#e2a84a";
const CLOTH_B = "#2a3a66";
const CLOTH_C = "#d8d2c2";
const CLOTH_D = "#b8452e";

const cyl = (rt: number, rb: number, h: number, seg = 8) => new THREE.CylinderGeometry(rt, rb, h, seg);
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const rock = (r: number) => new THREE.DodecahedronGeometry(r, 0);

/** A gear: a disc with square teeth round the rim, axis along +z, centred. */
function gearParts(r: number, thick: number, teeth: number, color: string, hub: string): Part[] {
  const out: Part[] = [{ geo: cyl(r, r, thick, 20), color, rot: [Math.PI / 2, 0, 0] }];
  for (let k = 0; k < teeth; k++) {
    const a = (k / teeth) * Math.PI * 2;
    out.push({ geo: box(r * 0.26, r * 0.22, thick * 0.9), color, at: [Math.cos(a) * (r + r * 0.09), Math.sin(a) * (r + r * 0.09), 0], rot: [0, 0, a] });
  }
  out.push({ geo: cyl(r * 0.28, r * 0.28, thick * 1.5, 10), color: hub, rot: [Math.PI / 2, 0, 0] });
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    out.push({ geo: cyl(r * 0.14, r * 0.14, thick * 1.2, 7), color: hub, at: [Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, 0], rot: [Math.PI / 2, 0, 0] });
  }
  return out;
}

function ruinGeo(): THREE.BufferGeometry {
  const P: Part[] = [];
  const hx = WS_HATCH.x - WS.x;
  const hz = WS_HATCH.z - WS.z;
  // Round flagstone floor (a slightly raised disc, so it never z-fights the flat cliff top) with a brass inlay ring.
  P.push({ geo: cyl(9.2, 9.6, 0.32, 28), color: STONE, at: [hx, 0.06, hz] });
  P.push({ geo: new THREE.TorusGeometry(2.55, 0.12, 5, 32), color: BRASS_DK, at: [hx, 0.24, hz], rot: [Math.PI / 2, 0, 0] });
  P.push({ geo: new THREE.TorusGeometry(7.2, 0.1, 5, 40), color: BRASS_DK, at: [hx, 0.23, hz], rot: [Math.PI / 2, 0, 0] });
  // Flagstone seams: low darker slabs in a ring.
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    P.push({ geo: box(0.12, 0.05, 4.2), color: STONE_DK, at: [hx + Math.sin(a) * 5.0, 0.235, hz + Math.cos(a) * 5.0], rot: [0, a, 0] });
  }
  // Broken stone wall arcs on the east, west and north rim (the south stays open toward the climb and the view).
  const arcs: [number, number, number][] = [
    [Math.PI * 0.32, Math.PI * 0.62, 1.4],
    [-Math.PI * 0.62, -Math.PI * 0.3, 1.1],
    [-Math.PI * 0.16, Math.PI * 0.12, 0.8],
  ];
  for (const [a0, a1, hMax] of arcs) {
    const n = 7;
    for (let k = 0; k < n; k++) {
      const a = a0 + ((a1 - a0) * (k + 0.5)) / n;
      const h = hMax * (0.45 + 0.55 * Math.abs(Math.sin(k * 2.3 + a0 * 5)));
      P.push({ geo: box(1.5, h, 0.7), color: k % 2 ? STONE_DK : STONE, at: [hx + Math.sin(a) * 9.0, 0.2 + h / 2, hz + Math.cos(a) * 9.0], rot: [0, a, 0] });
    }
  }
  // Fallen blocks and rubble round the rim and on the floor.
  for (let k = 0; k < 16; k++) {
    const a = k * 2.399 + 0.4;
    const r = 7.6 + (k % 4) * 0.7;
    const s = 0.28 + (k % 3) * 0.16;
    P.push({ geo: rock(s), color: k % 3 ? STONE_DK : STONE_LT, at: [hx + Math.sin(a) * r, 0.2 + s * 0.6, hz + Math.cos(a) * r], rot: [k, k * 0.7, 0] });
  }
  // Dial pedestals: squat round stone stumps with a brass collar.
  for (const d of WS_DIALS) {
    const x = d.x - WS.x;
    const z = d.z - WS.z;
    P.push({ geo: cyl(0.52, 0.62, 0.95, 10), color: STONE_LT, at: [x, 0.62, z] });
    P.push({ geo: cyl(0.56, 0.56, 0.12, 10), color: BRASS_DK, at: [x, 1.08, z] });
  }
  // The stone workbench with the flyer's spare gears and a rolled plan.
  {
    const b = WS_BENCH;
    const x = b.x - WS.x;
    const z = b.z - WS.z;
    const c = Math.cos(b.yaw);
    const s = Math.sin(b.yaw);
    const at = (lx: number, y: number, lz: number): [number, number, number] => [x + lx * c + lz * s, y, z - lx * s + lz * c];
    P.push({ geo: box(2.4, 0.18, 1.1), color: STONE_LT, at: at(0, 1.0, 0), rot: [0, b.yaw, 0] });
    P.push({ geo: box(0.45, 0.8, 0.9), color: STONE_DK, at: at(-0.85, 0.55, 0), rot: [0, b.yaw, 0] });
    P.push({ geo: box(0.45, 0.8, 0.9), color: STONE_DK, at: at(0.85, 0.55, 0), rot: [0, b.yaw, 0] });
    const g1 = gearParts(0.32, 0.08, 10, BRASS, BRASS_DK);
    for (const p of g1) {
      p.geo.rotateX(Math.PI / 2);
      p.geo.translate(...at(-0.5, 1.14, 0.1));
    }
    P.push(...g1);
    const g2 = gearParts(0.2, 0.07, 8, BRASS_LT, BRASS_DK);
    for (const p of g2) {
      p.geo.rotateX(Math.PI / 2);
      p.geo.translate(...at(0.1, 1.13, -0.2));
    }
    P.push(...g2);
    P.push({ geo: cyl(0.07, 0.07, 0.9, 8), color: CLOTH_C, at: at(0.7, 1.16, 0.15), rot: [0, b.yaw, Math.PI / 2] });
    P.push({ geo: box(0.08, 0.06, 0.55), color: IRON, at: at(0.45, 1.13, -0.3), rot: [0, b.yaw + 0.4, 0] });
  }
  return bakeParts(P);
}

/** The crashed flyer: brass body tipped on its side, bent prop, wooden-brass spars. Wings are a separate cloth mesh. */
function wreckGeo(): { body: THREE.BufferGeometry; cloth: THREE.BufferGeometry } {
  const B: Part[] = [];
  B.push({ geo: cyl(0.85, 0.65, 4.2, 12), color: BRASS, at: [0, 0.75, 0], rot: [Math.PI / 2 - 0.12, 0, 0.28] });
  B.push({ geo: new THREE.ConeGeometry(0.85, 1.4, 12), color: BRASS_LT, at: [0, 0.55, 2.75], rot: [Math.PI / 2 - 0.12, 0, 0.28] });
  B.push({ geo: cyl(0.66, 0.5, 0.35, 12), color: BRASS_DK, at: [0, 0.95, -2.2], rot: [Math.PI / 2 - 0.12, 0, 0.28] });
  // Riveted bands.
  for (const z of [-1.2, 0, 1.2]) B.push({ geo: new THREE.TorusGeometry(0.8, 0.06, 5, 16), color: BRASS_DK, at: [0, 0.75 - z * 0.12, z], rot: [-0.12, 0, 0.28] });
  // A round window.
  B.push({ geo: cyl(0.3, 0.3, 0.08, 12), color: "#7fc8d8", at: [0.62, 1.15, 0.9], rot: [0, 0, Math.PI / 2 + 0.28] });
  // Bent three-blade prop on the nose.
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2;
    B.push({ geo: box(0.22, 1.5, 0.06), color: IRON, at: [Math.sin(a) * 0.6, 0.5 + Math.cos(a) * 0.6, 3.5], rot: [0.25 * k, 0, a] });
  }
  // Spars: the wing frame (brass-capped wood), one wing up, one crumpled on the ground.
  const spar = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, r = 0.07) => {
    const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
    const g = cyl(r, r, len, 6);
    const dir = new THREE.Vector3(x1 - x0, y1 - y0, z1 - z0).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    const e = new THREE.Euler().setFromQuaternion(q);
    B.push({ geo: g, color: "#7a5230", at: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], rot: [e.x, e.y, e.z] });
  };
  spar(0.5, 1.3, 0.4, 2.6, 4.8, -0.6);
  spar(2.6, 4.8, -0.6, 3.4, 3.2, -2.8);
  spar(0.5, 1.3, 0.4, 3.4, 3.2, -2.8);
  spar(-0.6, 0.4, 0.3, -4.6, 0.25, -1.0);
  spar(-4.6, 0.25, -1.0, -3.0, 0.2, -3.2);
  spar(-0.6, 0.4, 0.3, -3.0, 0.2, -3.2);
  // Tail fin.
  B.push({ geo: box(0.08, 1.2, 1.0), color: BRASS_DK, at: [0.25, 1.6, -2.5], rot: [-0.2, 0, 0.28] });
  // Scattered gears and a dented tank.
  const g1 = gearParts(0.38, 0.1, 10, BRASS, BRASS_DK);
  for (const p of g1) {
    p.geo.rotateX(Math.PI / 2 - 0.1);
    p.geo.translate(1.8, 0.12, 2.2);
  }
  B.push(...g1);
  B.push({ geo: cyl(0.35, 0.35, 0.9, 10), color: IRON, at: [-1.6, 0.3, 2.4], rot: [Math.PI / 2, 0.6, 0] });

  // Cloth: torn kite-cloth panels between the spars (double-sided, gold / navy / cream / red stripes).
  const pos: number[] = [];
  const col: number[] = [];
  const c = new THREE.Color();
  const tri = (a: number[], b: number[], d: number[], color: string) => {
    c.set(color);
    pos.push(...a, ...b, ...d);
    for (let k = 0; k < 3; k++) col.push(c.r, c.g, c.b);
  };
  const lerp3 = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i]! - v) * t);
  const panel = (root: number[], tip: number[], back: number[], colors: string[], tear: number) => {
    const n = colors.length;
    for (let k = 0; k < n; k++) {
      const t0 = k / n;
      const t1 = (k + 1) / n;
      const a = lerp3(root, tip, t0);
      const b = lerp3(root, tip, t1);
      const a2 = lerp3(root, back, t0);
      const b2 = lerp3(root, back, t1 * (k === n - 1 ? tear : 1));
      tri(a, b, a2, colors[k]!);
      tri(b, b2, a2, colors[k]!);
    }
  };
  panel([0.5, 1.3, 0.4], [2.6, 4.8, -0.6], [3.4, 3.2, -2.8], [CLOTH_A, CLOTH_B, CLOTH_C, CLOTH_D], 0.6);
  panel([-0.6, 0.4, 0.3], [-4.6, 0.25, -1.0], [-3.0, 0.2, -3.2], [CLOTH_A, CLOTH_B, CLOTH_C, CLOTH_D], 0.7);
  const cloth = new THREE.BufferGeometry();
  cloth.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  cloth.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  cloth.computeVertexNormals();
  cloth.computeBoundingSphere();
  return { body: bakeParts(B), cloth };
}

function dialGeo() {
  const parts = gearParts(0.62, 0.16, 12, BRASS, BRASS_DK);
  // A bright pointer notch at the top so the turn reads.
  parts.push({ geo: box(0.14, 0.34, 0.2), color: CLOTH_D, at: [0, 0.5, 0.06] });
  return bakeParts(parts);
}

function hatchHalfGeo(side: 1 | -1) {
  const r = WS_HATCH.r;
  const g = new THREE.CylinderGeometry(r, r, 0.14, 24, 1, false, side > 0 ? 0 : Math.PI, Math.PI);
  const parts: Part[] = [{ geo: g, color: BRASS }];
  for (let k = 0; k < 3; k++) parts.push({ geo: box(0.1, 0.06, r * 1.6), color: BRASS_DK, at: [side * (0.35 + k * 0.42), 0.09, 0] });
  parts.push({ geo: cyl(0.14, 0.14, 0.1, 8), color: IRON, at: [side * 0.25, 0.1, 0] });
  return bakeParts(parts);
}

/** A bell on a curved brass bracket that stands on a round stone base (local origin = floor). */
function bellStandGeo() {
  const P: Part[] = [];
  P.push({ geo: cyl(0.5, 0.6, 0.45, 10), color: STONE_LT, at: [0, 0.22, 0] });
  P.push({ geo: cyl(0.09, 0.11, 2.0, 8), color: BRASS_DK, at: [0, 1.4, -0.28] });
  P.push({ geo: new THREE.TorusGeometry(0.34, 0.07, 6, 12, Math.PI / 2), color: BRASS_DK, at: [0, 2.4, 0.06], rot: [0, Math.PI / 2, 0] });
  return bakeParts(P);
}
function bellGeo() {
  // Lathe profile of a bell (mouth down), hung from local origin.
  const pts = [
    [0.0, 0.0], [0.08, 0.0], [0.12, -0.06], [0.2, -0.12], [0.26, -0.3], [0.3, -0.5], [0.4, -0.62], [0.42, -0.66], [0.0, -0.66],
  ].map(([x, y]) => new THREE.Vector2(x!, y!));
  const P: Part[] = [{ geo: new THREE.LatheGeometry(pts, 14), color: BRASS_LT }];
  P.push({ geo: new THREE.SphereGeometry(0.09, 8, 6), color: IRON, at: [0, -0.62, 0] });
  P.push({ geo: new THREE.TorusGeometry(0.3, 0.025, 4, 14), color: BRASS_DK, at: [0, -0.5, 0], rot: [Math.PI / 2, 0, 0] });
  return bakeParts(P);
}

function makeMat(key: string, opts: { side?: THREE.Side; emissive?: string } = {}) {
  const m = new THREE.MeshLambertMaterial({ color: "#ffffff", vertexColors: true, flatShading: true, side: opts.side ?? THREE.FrontSide, emissive: opts.emissive ?? "#000000" });
  m.customProgramCacheKey = () => "ws-534-" + key;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNightDesat = NIGHT_DESAT;
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uNightDesat;").replace("#include <color_fragment>", "#include <color_fragment>\n" + NIGHT_DESAT_GLSL);
  };
  return m;
}

/* ------------------------------ component ------------------------------ */

export function WindWorkshop() {
  const { gl } = useThree();
  void gfxLevel(gl);
  const quests = useGame((s) => s.quests);
  const stage = wsStage(quests);
  const geos = useMemo(() => {
    const w = wreckGeo();
    return { ruin: ruinGeo(), wreck: w.body, cloth: w.cloth, dial: dialGeo(), hatchL: hatchHalfGeo(-1), hatchR: hatchHalfGeo(1), stand: bellStandGeo(), bell: bellGeo() };
  }, []);
  const mats = useMemo(
    () => ({
      solid: makeMat("solid"),
      cloth: makeMat("cloth", { side: THREE.DoubleSide }),
      bells: [0, 1, 2, 3].map((i) => makeMat("bell" + i)),
    }),
    [],
  );
  // Run 540 IPAD_PERF: free the baked workshop geometries and materials when the island art unmounts.
  useEffect(
    () => () => {
      for (const g of Object.values(geos)) g.dispose();
      mats.solid.dispose();
      mats.cloth.dispose();
      for (const m of mats.bells) m.dispose();
    },
    [geos, mats],
  );
  const near = useRef<THREE.Group>(null);
  const wreck = useRef<THREE.Group>(null);
  const dials = useRef<(THREE.Group | null)[]>([]);
  const hatchL = useRef<THREE.Mesh>(null);
  const hatchR = useRef<THREE.Mesh>(null);
  const bellRoot = useRef<THREE.Group>(null);
  const bells = useRef<(THREE.Group | null)[]>([]);
  const dialAng = useRef([0, 0, 0]);
  const [, setTick] = useState(0);
  const chestShown = useRef(stage === "chest" || stage === "done");
  useFrame((_, dtIn) => {
    const dt = Math.min(0.05, dtIn);
    const d = Math.hypot(live.x - WS.x, live.z - WS.z);
    const show = live.realm === "surface" && !live.house;
    if (wreck.current) wreck.current.visible = show && d < WS_WRECK_DRAW_R;
    const on = show && d < WS_DRAW_R;
    if (near.current) near.current.visible = on;
    if (!on) return;
    const st = wsStage(useGame.getState().quests);
    // Dials ease toward their clicked angle (a gear click, with a tiny overshoot wobble).
    const lock = wsLive.lock;
    for (let i = 0; i < 3; i++) {
      const n = lock?.dials[i]?.p.choices.length ?? 4;
      const target = -((wsLive.dialClicks[i] ?? 0) * Math.PI * 2) / Math.max(4, n * 2);
      dialAng.current[i]! += (target - dialAng.current[i]!) * (1 - Math.exp(-dt * 14));
      const g = dials.current[i];
      if (g) g.rotation.z = st === "lock" ? dialAng.current[i]! : dialAng.current[i]! + live.playT * 0.4;
    }
    // Hatch halves slide apart once the lock is open.
    const openTarget = st === "lock" ? 0 : 1;
    if (wsLive.hatchT > 0 && wsLive.hatchT < 1) wsLive.hatchT = Math.min(1, wsLive.hatchT + dt / 1.6);
    const hOpen = st === "lock" ? 0 : wsLive.hatchT > 0 ? wsLive.hatchT : openTarget;
    if (hatchL.current) hatchL.current.position.x = WS_HATCH.x - WS.x - hOpen * 1.55;
    if (hatchR.current) hatchR.current.position.x = WS_HATCH.x - WS.x + hOpen * 1.55;
    // Bells rise out of the floor after the lock opens, then sway; a rung bell swings and glows.
    const rise = st === "lock" ? 0 : wsLive.hatchT > 0 ? Math.max(0, Math.min(1, (wsLive.hatchT - 0.3) / 0.7)) : 1;
    if (bellRoot.current) {
      bellRoot.current.visible = rise > 0.001;
      bellRoot.current.position.y = (rise - 1) * 2.9;
    }
    for (let i = 0; i < 4; i++) {
      const b = bells.current[i];
      const t = wsLive.ringT[i] ?? 0;
      const lit = st === "bells" && wsLive.bells ? wsLive.bells.rung.slice(0, wsLive.bellNext).includes(i) : st !== "lock";
      if (b) b.rotation.x = Math.sin(live.playT * 1.3 + i) * 0.04 + Math.sin(t * 14) * 0.45 * Math.min(1, t);
      const m = mats.bells[i]!;
      m.emissive.setRGB(lit ? 0.42 : 0, lit ? 0.3 : 0, lit ? 0.05 : 0);
    }
    if (!chestShown.current && (st === "chest" || st === "done")) {
      chestShown.current = true;
      setTick((n) => n + 1);
    }
  });
  const hy = WS.top;
  const showChest = stage === "chest" || stage === "done";
  return (
    <group userData={{ noCull: true }}>
      <group ref={wreck} position={[WS_WRECK.x, hy, WS_WRECK.z]} rotation={[0, WS_WRECK.yaw, 0]} userData={{ noCull: true }}>
        <mesh geometry={geos.wreck} material={mats.solid} />
        <mesh geometry={geos.cloth} material={mats.cloth} />
      </group>
      <group ref={near} position={[WS.x, hy, WS.z]} userData={{ noCull: true }}>
        <mesh geometry={geos.ruin} material={mats.solid} />
        {/* the dark shaft under the hatch */}
        <mesh position={[WS_HATCH.x - WS.x, 0.225, WS_HATCH.z - WS.z]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[WS_HATCH.r * 0.98, 24]} />
          <meshBasicMaterial color="#120e0a" />
        </mesh>
        <mesh ref={hatchL} geometry={geos.hatchL} material={mats.solid} position={[WS_HATCH.x - WS.x, 0.3, WS_HATCH.z - WS.z]} />
        <mesh ref={hatchR} geometry={geos.hatchR} material={mats.solid} position={[WS_HATCH.x - WS.x, 0.3, WS_HATCH.z - WS.z]} />
        {WS_DIALS.map((d, i) => (
          <group key={i} position={[d.x - WS.x, 1.82, d.z - WS.z]} rotation={[0, d.yaw, 0]}>
            <group ref={(el) => { dials.current[i] = el; }}>
              <mesh geometry={geos.dial} material={mats.solid} />
            </group>
          </group>
        ))}
        <group ref={bellRoot} visible={false}>
          {WS_BELLS.map((b, i) => (
            <group key={i} position={[b.x - WS.x, 0, b.z - WS.z]} rotation={[0, b.yaw + Math.PI, 0]}>
              <mesh geometry={geos.stand} material={mats.solid} />
              <group ref={(el) => { bells.current[i] = el; }} position={[0, 2.38, 0.38]}>
                <mesh geometry={geos.bell} material={mats.bells[i]} />
              </group>
            </group>
          ))}
        </group>
      </group>
      {showChest ? (
        <ChestAppear x={WS_HATCH.x} y={hy + 0.3} z={WS_HATCH.z} play={wsLive.chestRose}>
          <TreasureChest id="ws-chest" x={WS_HATCH.x} z={WS_HATCH.z} open={stage === "done"} size="big" floorY={hy + 0.3} />
        </ChestAppear>
      ) : null}
    </group>
  );
}
