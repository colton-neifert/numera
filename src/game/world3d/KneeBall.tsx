import { useGame } from "../store";
/**
 * NUM-186 KNEE BALL scene: the field (worn grass, chalk lines), a stack of 3 hay bales as each team's goal, a stitched leather ball, the two
 * teams of kneeling villagers and the flag man who lets you in. Everything is placed from the `field` prop, so the
 * new town can hand in its own field later (for now: TEMP_KNEEBALL_FIELD). The match itself runs in kneeBallSim.ts.
 *
 * Kal (Dec 29): "it's like soccer and there's hay bales, and everyone has to be on their knees".
 */
import { useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt } from "./field";
import { inTown } from "./newTownRules";
import { live } from "./live";
import { lamb } from "./mats";
import { FolkRig, type FolkLink, type FolkRefs } from "./people/folkRig";
import { folkSpec } from "./people/folkSpec";
import {
  BALE_SIZE,
  BALL_R,
  GOAL_BOX_HALF,
  TEAM_COLORS,
  goalStacks,
  kneeBallHome,
  toLocal,
  toWorld,
  type KneeField,
} from "./kneeBallRules";
import { heroOf, makeMatch, type KneeMatch, type KneePlayer } from "./kneeBallSim";
import { attachKneeMatch, detachKneeMatch, flagManSpot, tickKneeBall } from "./kneeBallActs";
import { kneeLive } from "./kneeBallLive";
import { heroBallPoint } from "./kneeHeroPose";
import { easeKnee, releaseCheaterKneel, stepKneeBlend, type FolkKneel } from "./kneeGround";
import { applyFolkTeamShirt, disposeFolkTeamShirt, villagerShirtsOn } from "./kneeTeamShirt";
import { announcerQuiet, announcerVolume, isResting, stepTournament, waitingBenchPose } from "./kneeTournament";
import type { FolkBenchSit } from "./benchSit";
import { playKneeSound, stopKneeCrowd } from "../kneeSounds";
import { cheat, cheaterPose, type CheaterPose } from "./kneeCheat";
import { tickSavedBoosts } from "./kneeBoosts";
import { NORTH_BENCH_SEAT, SOUTH_BENCH_SEAT, sidelineBenches, spectatorSeats, spectatorState } from "./kneeSpectators";
import { kneeRefDrag, REF_DRAG_LINE } from "./kneeRefDrag";

/** How close the hero must be (m from the field centre) before the match runs and is drawn. */
export const KNEEBALL_NEAR = 150;

const CHALK = "#f4f1e6";

function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  if (typeof document === "undefined") return null;
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const c = cv.getContext("2d");
  if (!c) return null;
  draw(c, w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

function rnd(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Worn grass with chalk lines painted on: boundary, halfway line, centre circle, goal boxes. */
function fieldTexture(f: KneeField) {
  const PPM = 24;
  const mu = 3;
  const mv = 3;
  const W = f.w + mu * 2;
  const D = f.d + mv * 2;
  return canvasTex(Math.round(W * PPM), Math.round(D * PPM), (c, w, h) => {
    const r = rnd(186);
    // px of local (u, v)
    const px = (u: number) => (u + f.w / 2 + mu) * PPM;
    const py = (v: number) => (v + f.d / 2 + mv) * PPM;
    c.fillStyle = "#6f9a3c";
    c.fillRect(0, 0, w, h);
    // grass mottling
    for (let i = 0; i < 2600; i++) {
      const g = 120 + Math.floor(r() * 50);
      c.fillStyle = `rgba(${Math.floor(g * 0.62)},${g},${Math.floor(g * 0.36)},0.35)`;
      c.beginPath();
      c.ellipse(r() * w, r() * h, 3 + r() * 9, 2 + r() * 6, r() * 3, 0, Math.PI * 2);
      c.fill();
    }
    // worn patches: goal mouths, centre, and knee tracks
    const worn = (u: number, v: number, ru: number, rv: number, a: number) => {
      const g = c.createRadialGradient(px(u), py(v), 0, px(u), py(v), Math.max(ru, rv) * PPM);
      g.addColorStop(0, `rgba(150,124,72,${a})`);
      g.addColorStop(0.6, `rgba(140,122,66,${a * 0.55})`);
      g.addColorStop(1, "rgba(140,122,66,0)");
      c.save();
      c.translate(px(u), py(v));
      c.scale(1, rv / ru);
      c.translate(-px(u), -py(v));
      c.fillStyle = g;
      c.fillRect(0, 0, w, h);
      c.restore();
    };
    worn(0, 0, 6, 5, 0.55);
    worn(f.w / 2 - 3, 0, 6, 5, 0.6);
    worn(-f.w / 2 + 3, 0, 6, 5, 0.6);
    for (let i = 0; i < 26; i++) worn((r() - 0.5) * f.w * 0.9, (r() - 0.5) * f.d * 0.85, 1.5 + r() * 3, 1 + r() * 2, 0.25 + r() * 0.2);
    // soft edge fade into the meadow
    c.globalCompositeOperation = "destination-out";
    const fade = 2.2 * PPM;
    const edge = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
      const g = c.createLinearGradient(x0, y0, x1, y1);
      g.addColorStop(0, "rgba(0,0,0,1)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      c.fillStyle = g;
      c.fillRect(rx, ry, rw, rh);
    };
    edge(0, 0, fade, 0, 0, 0, fade, h);
    edge(w, 0, w - fade, 0, w - fade, 0, fade, h);
    edge(0, 0, 0, fade, 0, 0, w, fade);
    edge(0, h, 0, h - fade, 0, h - fade, w, fade);
    c.globalCompositeOperation = "source-over";

    // chalk
    const line = (pts: [number, number][], width = 0.14) => {
      c.lineCap = "round";
      c.lineJoin = "round";
      for (const [col, a, extra] of [[CHALK, 0.55, 0.06], [CHALK, 0.92, 0]] as const) {
        c.strokeStyle = col;
        c.globalAlpha = a;
        c.lineWidth = (width + extra) * PPM;
        c.beginPath();
        pts.forEach(([u, v], i) => (i ? c.lineTo(px(u), py(v)) : c.moveTo(px(u), py(v))));
        c.stroke();
      }
      c.globalAlpha = 1;
    };
    const hw = f.w / 2;
    const hd = f.d / 2;
    line([[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd], [-hw, -hd]]);
    line([[0, -hd], [0, hd]]);
    const circ: [number, number][] = [];
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      circ.push([Math.cos(a) * 4.5, Math.sin(a) * 4.5]);
    }
    line(circ);
    for (const s of [-1, 1]) {
      const gb = 7;
      line([[s * hw, -GOAL_BOX_HALF], [s * (hw - gb), -GOAL_BOX_HALF], [s * (hw - gb), GOAL_BOX_HALF], [s * hw, GOAL_BOX_HALF]]);
    }
    // centre spot
    c.fillStyle = CHALK;
    c.beginPath();
    c.arc(px(0), py(0), 0.22 * PPM, 0, Math.PI * 2);
    c.fill();
    // chalk speckles so lines look hand-drawn
    void worn;
  });
}

/** The shared terrain is level under the pitch (field.ts); players and objects stand on it. */
export function kneeLevel(f: KneeField) {
  return heightAt(f.x, f.z);
}

/** Painted pitch surface, draped directly over the shared terrain. */
function groundGrid(f: KneeField, mu: number, mv: number, step: number, lift: number) {
  const W = f.w + mu * 2;
  const D = f.d + mv * 2;
  const nu = Math.ceil(W / step);
  const nv = Math.ceil(D / step);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const u = -W / 2 + (W * i) / nu;
      const v = -D / 2 + (D * j) / nv;
      const w = toWorld(f, u, v);
      pos.push(u, heightAt(w.x, w.z) + lift, v);
      uv.push(i / nu, 1 - j / nv);
    }
  }
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i;
      const b = a + 1;
      const c = a + nu + 1;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function leatherTexture() {
  return canvasTex(256, 256, (c, w, h) => {
    const r = rnd(7);
    c.fillStyle = "#8a4f2a";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1800; i++) {
      c.fillStyle = `rgba(${60 + r() * 60},${30 + r() * 30},${15 + r() * 20},0.18)`;
      c.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
    }
    // panel seams of an old stitched ball
    c.strokeStyle = "#3e2212";
    c.lineWidth = 3;
    for (const x of [0, 64, 128, 192, 256]) {
      c.beginPath();
      c.moveTo(x, 0);
      for (let y = 0; y <= h; y += 8) c.lineTo(x + Math.sin(y * 0.05) * 6, y);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(0, 128);
    c.lineTo(w, 128);
    c.stroke();
    // stitches across the seams
    c.strokeStyle = "#e8d3a8";
    c.lineWidth = 2.2;
    for (const x of [0, 64, 128, 192, 256]) {
      for (let y = 6; y < h; y += 12) {
        c.beginPath();
        c.moveTo(x - 6, y - 3);
        c.lineTo(x + 6, y + 3);
        c.stroke();
      }
    }
    for (let x = 6; x < w; x += 12) {
      c.beginPath();
      c.moveTo(x - 3, 122);
      c.lineTo(x + 3, 134);
      c.stroke();
    }
  });
}

function strawTexture() {
  return canvasTex(256, 128, (c, w, h) => {
    const r = rnd(99);
    c.fillStyle = "#d2ad55";
    c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      const y = r() * h;
      const x = r() * w;
      c.strokeStyle = r() > 0.5 ? "rgba(120,86,30,0.45)" : "rgba(240,214,130,0.5)";
      c.lineWidth = 1 + r();
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 8 + r() * 22, y + (r() - 0.5) * 3);
      c.stroke();
    }
  });
}

function checkTexture() {
  return canvasTex(128, 80, (c, w, h) => {
    const n = 8;
    const m = 5;
    for (let j = 0; j < m; j++)
      for (let i = 0; i < n; i++) {
        c.fillStyle = (i + j) % 2 ? "#141414" : "#f6f6f2";
        c.fillRect((i * w) / n, (j * h) / m, w / n + 1, h / m + 1);
      }
  });
}

function KneeFieldGround({ f }: { f: KneeField }) {
  const geo = useMemo(() => groundGrid(f, 3, 3, 2, 0.035), [f]);
  const tex = useMemo(() => fieldTexture(f), [f]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} receiveShadow>
      <meshLambertMaterial map={tex ?? undefined} color={tex ? "#ffffff" : "#6f9a3c"} transparent alphaTest={0.02} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} />
    </mesh>
  );
}

/**
 * Kal (Dec 29): each team's goal is one stack of 3 round hay bales, two side by side on the bottom and one on top,
 * about 1.2 m per bale, with a small team-coloured flag. It wobbles and puffs hay when a scoring ball hits it.
 */
function HayBaleStack({ f, team, straw, m }: { f: KneeField; team: 0 | 1; straw: THREE.Texture | null; m: KneeMatch }) {
  const st = goalStacks(f).find((q) => q.team === team)!;
  const w = toWorld(f, st.u, st.v);
  const y = heightAt(w.x, w.z);
  const g = useRef<THREE.Group>(null);
  const puff = useRef<THREE.Group>(null);
  const R = BALE_SIZE / 2;
  const topY = R + BALE_SIZE * 0.866;
  const flag = useRef<THREE.Mesh>(null);
  useFrame((state) => {
    const t = m.stackHit[team];
    if (g.current) {
      const k = t < 1.2 ? Math.sin(t * 22) * 0.09 * (1 - t / 1.2) : 0;
      g.current.rotation.z = k;
      g.current.rotation.x = k * 0.6;
    }
    if (puff.current) {
      const on = t < 0.9;
      puff.current.visible = on;
      if (on) {
        const e = t / 0.9;
        puff.current.children.forEach((c, i) => {
          const a = (i / 10) * Math.PI * 2;
          const rr = 0.6 + e * 1.6;
          c.position.set(Math.cos(a) * rr, 0.5 + Math.sin(e * Math.PI) * (0.8 + (i % 3) * 0.4), Math.sin(a) * rr);
          c.scale.setScalar(Math.max(0.01, 0.22 * (1 - e) + 0.05));
        });
      }
    }
    if (flag.current) flag.current.rotation.y = Math.sin(state.clock.elapsedTime * 2.6 + team) * 0.2;
  });
  const bale = (key: string, py: number, pv: number) => (
    <group key={key} position={[0, py, pv]}>
      {/* round bale lying on its side, axis along the pitch length */}
      <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
        <cylinderGeometry args={[R, R, BALE_SIZE, 22]} />
        <meshLambertMaterial map={straw ?? undefined} color={straw ? "#ffffff" : "#d2ad55"} />
      </mesh>
      {[-0.3, 0.3].map((x) => (
        <mesh key={x} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[R + 0.005, 0.025, 6, 24]} />
          {lamb("#7a5a2a", { kind: "wood" })}
        </mesh>
      ))}
      {[-BALE_SIZE / 2 - 0.005, BALE_SIZE / 2 + 0.005].map((x) => (
        <mesh key={"e" + x} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <torusGeometry args={[R * 0.52, 0.02, 5, 20]} />
          {lamb("#b08c3e")}
        </mesh>
      ))}
    </group>
  );
  return (
    <group position={[st.u, y, st.v]} name={"kneeGoalStack" + team}>
      <group ref={g}>
        {bale("a", R, -R)}
        {bale("b", R, R)}
        {bale("c", topY, 0)}
        {/* small team flag on a stick on top */}
        <mesh position={[0, topY + R + 0.45, 0]}>
          <cylinderGeometry args={[0.025, 0.03, 0.95, 6]} />
          {lamb("#6a4a2c", { kind: "wood" })}
        </mesh>
        <mesh ref={flag} position={[0.3, topY + R + 0.72, 0]} castShadow>
          <planeGeometry args={[0.58, 0.36]} />
          <meshLambertMaterial color={TEAM_COLORS[team]} side={THREE.DoubleSide} />
        </mesh>
      </group>
      <group ref={puff} visible={false}>
        {Array.from({ length: 10 }, (_, i) => (
          <mesh key={i}>
            <dodecahedronGeometry args={[1, 0]} />
            {lamb(i % 2 ? "#e2c36a" : "#cfa94e")}
          </mesh>
        ))}
      </group>
    </group>
  );
}

function KneeBallMesh({ m, leather }: { m: KneeMatch; leather: THREE.Texture | null }) {
  const g = useRef<THREE.Group>(null);
  const spin = useRef(0);
  const held = useRef(new THREE.Vector3());
  const offset = useRef(new THREE.Vector3());
  const wasHeld = useRef(false);
  const place = () => {
    const o = g.current;
    if (!o) return;
    const b = m.ball;
    o.visible = !isResting(m);
    const gy = heightAt(b.x, b.z);
    o.position.set(b.x, gy + b.y, b.z);
    const heroHeld = kneeLive.playing && kneeLive.match === m && b.mode === "held" && b.holder === heroOf(m).id;
    if (heroHeld && heroBallPoint(held.current)) {
      if (o.parent) {
        o.parent.updateWorldMatrix(true, false);
        o.parent.worldToLocal(held.current);
      }
      offset.current.copy(held.current).sub(o.position);
      o.position.copy(held.current);
      wasHeld.current = true;
    } else {
      if (wasHeld.current) {
        wasHeld.current = false;
        if (b.mode !== "flight") offset.current.set(0, 0, 0);
      }
      // Ease out the small difference between the hands and the simulated release point.
      if (b.mode === "flight" && offset.current.lengthSq() > 0) o.position.add(offset.current);
      else offset.current.set(0, 0, 0);
    }
    o.updateMatrixWorld(true);
  };
  const placeRef = useRef(place);
  placeRef.current = place;
  useFrame((_, dt) => {
    const o = g.current;
    if (!o) return;
    const b = m.ball;
    if (!wasHeld.current) offset.current.multiplyScalar(Math.exp(-Math.min(dt, 0.05) * 18));
    if (offset.current.lengthSq() < 1e-8) offset.current.set(0, 0, 0);
    place();
    if (b.mode !== "held") spin.current += Math.hypot(b.vx, b.vz) * dt * 2;
    o.rotation.set(spin.current, 0.4, spin.current * 0.3);
  });
  return (
    <group ref={g} name="kneeBallBall">
      <mesh
        castShadow
        onBeforeRender={() => {
          // The hero may animate after this mesh; draw the ball where his hands are this frame.
          if (kneeLive.playing || wasHeld.current) placeRef.current();
        }}
      >
        <sphereGeometry args={[BALL_R, 24, 18]} />
        <meshLambertMaterial map={leather ?? undefined} color={leather ? "#ffffff" : "#8a4f2a"} />
      </mesh>
    </group>
  );
}


/* ------------------------------------------------------------------ kneeling villagers */

const LOOKS = [
  { tunic: "#6a7a4a", hair: "#4a3020", skin: "#e8b890", boots: "#4a3020", pants: "#5a4a38" },
  { tunic: "#5a6a8a", hair: "#2a2018", skin: "#d8a078", boots: "#3a2a1c", pants: "#4a4038" },
  { tunic: "#8a6a3a", hair: "#7a5a30", skin: "#f0c8a0", boots: "#5a3a22", pants: "#5a4a3a" },
  { tunic: "#7a4a5a", hair: "#1e1a18", skin: "#c89070", boots: "#3a2a1c", pants: "#3e3a36" },
  { tunic: "#4a6a6a", hair: "#8a6a3a", skin: "#f2d0b0", boots: "#4a3020", pants: "#4a4a40" },
  { tunic: "#9a8a5a", hair: "#3a2a1a", skin: "#e0a880", boots: "#5a3a22", pants: "#50402e" },
  { tunic: "#6a5a7a", hair: "#5a3a22", skin: "#d8a888", boots: "#3a2a1c", pants: "#44403a" },
  { tunic: "#5a7a3a", hair: "#2a2018", skin: "#f0c0a0", boots: "#4a3020", pants: "#4a4034" },
];

type Joints = Record<"torso" | "head" | "lArm" | "rArm" | "lFore" | "rFore" | "lLeg" | "rLeg" | "lShin" | "rShin" | "lBoot" | "rBoot", RefObject<THREE.Group | null>>;

function setJ(r: RefObject<THREE.Group | null>, x: number, y = 0, z = 0) {
  r.current?.rotation.set(x, y, z);
}

/**
 * Kneeling pose on the hidden old-rig joints (FolkRig copies them). Thighs up (nearly straight down from the hips),
 * shins folded back flat on the ground, body leaning forward a little. Knee-shuffle: the knees rock forward one
 * after the other and the arms swing. Forward is local -z.
 */
export function poseKneel(j: Joints, p: { gait: number; speed: number; hold: boolean; throwT: number; catchT: number; tackleT: number; stunT: number; t: number; seed: number; burst?: number; callT?: number }) {
  const move = Math.min(1, p.speed / 1.2);
  const burst = Math.max(0, Math.min(1, p.burst ?? 0));
  const g = p.gait;
  const rock = Math.sin(g * (1 + burst * 0.55));
  // Equal and opposite thighs while shuffling keep both knees at the same height; faster, wider rock when bursting.
  const base = 0.1 * (1 - move);
  const kneeAmp = 0.24 + burst * 0.14;
  const thighL = base + rock * kneeAmp * move;
  const thighR = base - rock * kneeAmp * move;
  // shin folds back so it lies flat: world angle of the shin is -PI/2 (pointing back, +z)
  const flat = -Math.PI / 2;
  setJ(j.lLeg, thighL, 0, 0.03);
  setJ(j.rLeg, thighR, 0, -0.03);
  setJ(j.lShin, flat - thighL);
  setJ(j.rShin, flat - thighR);
  // toes point back; each visible body then fits its own shins and boots to the pitch
  setJ(j.lBoot, -Math.PI - flat);
  setJ(j.rBoot, -Math.PI - flat);

  let lean = -0.16 - move * 0.1 - burst * 0.24 + Math.sin(p.t * 1.7 + p.seed) * 0.015;
  const swing = rock * (0.45 + burst * 0.4) * move;
  // arms: swing opposite the knees, bent like a sprinter during a burst
  let lArm = -swing;
  let rArm = swing;
  let lFore = 0.35 + burst * 0.7;
  let rFore = 0.35 + burst * 0.7;
  let lArmZ = 0.12;
  let rArmZ = -0.12;

  if (p.hold) {
    // hugging the ball against the chest, in front
    lArm = 1.05;
    rArm = 1.05;
    lFore = 1.25;
    rFore = 1.25;
    lArmZ = -0.42;
    rArmZ = 0.42;
    lean -= 0.06;
  }
  if (p.catchT > 0) {
    // arms out in front, ready to catch
    const k = Math.min(1, p.catchT / 0.15);
    lArm = lArm * (1 - k) + 1.35 * k;
    rArm = rArm * (1 - k) + 1.35 * k;
    lFore = 0.25;
    rFore = 0.25;
    lArmZ = -0.2;
    rArmZ = 0.2;
  }
  if (p.throwT > 0) {
    // throw: arms swing from back over the head to forward
    const u = 1 - Math.min(1, p.throwT / 0.6); // 0 at release -> 1 later
    const a = u < 0.35 ? -0.6 + (u / 0.35) * 3.0 : 2.4 - ((u - 0.35) / 0.65) * 1.2;
    lArm = a * 0.8;
    rArm = a;
    lFore = 0.3;
    rFore = 0.2;
    lArmZ = -0.15;
    rArmZ = 0.15;
    lean -= 0.1 * (1 - u);
  }
  if (p.tackleT > 0) {
    // lunge forward, arms reaching ahead
    const k = Math.min(1, p.tackleT / 0.12);
    lean -= 0.45 * k;
    lArm = lArm * (1 - k) + 1.5 * k;
    rArm = rArm * (1 - k) + 1.5 * k;
    lFore = 0.1;
    rFore = 0.1;
    lArmZ = -0.1;
    rArmZ = 0.1;
  }
  if ((p.callT ?? 0) > 0 && !p.hold && p.throwT <= 0 && p.tackleT <= 0 && p.stunT <= 0) {
    // NUM-220: "Pass to me!" — raise right arm overhead and wave side-to-side.
    const k = Math.min(1, (p.callT ?? 0) / 0.2);
    const wave = Math.sin(p.t * 14 + p.seed) * 0.34;
    rArm = rArm * (1 - k) + 2.65 * k;
    rArmZ = rArmZ * (1 - k) + (-0.32 + wave) * k;
    rFore = 0.32;
  }
  if (p.stunT > 0) {
    // stumbled by a tackle: sit back on the heels, arms out for balance
    lean += 0.3;
    lArm = -0.5;
    rArm = -0.5;
    lArmZ = 0.9;
    rArmZ = -0.9;
  }
  setJ(j.torso, lean);
  setJ(j.head, -lean * 0.6);
  setJ(j.lArm, lArm, 0, lArmZ);
  setJ(j.rArm, rArm, 0, rArmZ);
  setJ(j.lFore, lFore);
  setJ(j.rFore, rFore);
}

/**
 * NUM-216: the cheater on his feet. up 0 = kneeling pose as it is, 1 = standing (or sitting on the bench).
 * Standing: thighs and shins straight down. Walking: legs and arms swing. Sitting: thighs forward, shins down.
 * hang: head bowed.
 */
function poseCheat(j: Joints, pose: CheaterPose, up: number, gait: number, speed: number) {
  if (pose === "none" || up <= 0) return;
  const k = Math.max(0, Math.min(1, up));
  const mix = (r: RefObject<THREE.Group | null>, x: number, y = 0, z = 0) => {
    const o = r.current;
    if (!o) return;
    o.rotation.set(o.rotation.x + (x - o.rotation.x) * k, o.rotation.y + (y - o.rotation.y) * k, o.rotation.z + (z - o.rotation.z) * k);
  };
  const walking = pose === "run" || pose === "walk";
  const swing = walking ? Math.sin(gait) * (pose === "run" ? 0.55 : 0.38) * Math.min(1, speed / 1.2 + 0.3) : 0;
  if (pose === "sit") {
    mix(j.lLeg, -Math.PI / 2, 0, 0.06);
    mix(j.rLeg, -Math.PI / 2, 0, -0.06);
    mix(j.lShin, 0);
    mix(j.rShin, 0);
    mix(j.lBoot, 0);
    mix(j.rBoot, 0);
  } else {
    mix(j.lLeg, swing, 0, 0.03);
    mix(j.rLeg, -swing, 0, -0.03);
    mix(j.lShin, walking ? Math.max(0, -Math.sin(gait)) * 0.35 : 0);
    mix(j.rShin, walking ? Math.max(0, Math.sin(gait)) * 0.35 : 0);
    mix(j.lBoot, 0);
    mix(j.rBoot, 0);
  }
  const bowed = pose === "hang" || pose === "walk" || pose === "sit";
  mix(j.torso, bowed ? 0.12 : 0.04);
  mix(j.head, bowed ? 0.55 : 0.05);
  if (pose === "sit") {
    mix(j.lArm, 0.55, 0, 0.1);
    mix(j.rArm, 0.55, 0, -0.1);
    mix(j.lFore, 0.5);
    mix(j.rFore, 0.5);
  } else {
    mix(j.lArm, -swing * 0.8, 0, 0.1);
    mix(j.rArm, swing * 0.8, 0, -0.1);
    mix(j.lFore, 0.2);
    mix(j.rFore, 0.2);
  }
}

function HiddenJoints({ refs, bodyLift }: { refs: FolkRefs; bodyLift: RefObject<THREE.Group | null> }) {
  return (
    <group visible={false}>
      <group ref={bodyLift} position={[0, 0.04, 0]}>
        <group ref={refs.torso} position={[0, 0.58, 0]}>
          <group ref={refs.head} position={[0, 0.5, 0]} />
          <group ref={refs.lArm} position={[-0.24, 0.41, 0]}>
            <group ref={refs.lFore} position={[0, -0.28, 0.01]}>
              <group ref={refs.lHand} position={[0.006, -0.262, 0.035]} />
            </group>
          </group>
          <group ref={refs.rArm} position={[0.24, 0.41, 0]}>
            <group ref={refs.rFore} position={[0, -0.28, 0.01]}>
              <group ref={refs.rHand} position={[-0.006, -0.262, 0.035]} />
            </group>
          </group>
        </group>
        <group ref={refs.lLeg} position={[-0.14, 0.52, 0]}>
          <group ref={refs.lShin} position={[0, -0.32, 0]}>
            <group ref={refs.lBoot} position={[0, -0.3, -0.02]} />
          </group>
        </group>
        <group ref={refs.rLeg} position={[0.14, 0.52, 0]}>
          <group ref={refs.rShin} position={[0, -0.32, 0]}>
            <group ref={refs.rBoot} position={[0, -0.3, -0.02]} />
          </group>
        </group>
      </group>
    </group>
  );
}

function useFolkRefs() {
  const root = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const lArm = useRef<THREE.Group>(null);
  const rArm = useRef<THREE.Group>(null);
  const lFore = useRef<THREE.Group>(null);
  const rFore = useRef<THREE.Group>(null);
  const lHand = useRef<THREE.Group>(null);
  const rHand = useRef<THREE.Group>(null);
  const lLeg = useRef<THREE.Group>(null);
  const rLeg = useRef<THREE.Group>(null);
  const lShin = useRef<THREE.Group>(null);
  const rShin = useRef<THREE.Group>(null);
  const lBoot = useRef<THREE.Group>(null);
  const rBoot = useRef<THREE.Group>(null);
  const bodyLift = useRef<THREE.Group>(null);
  const link = useRef<FolkLink>({ followers: [] });
  const refs: FolkRefs = { root, torso, head, lArm, rArm, lFore, rFore, lHand, rHand, lLeg, rLeg, lShin, rShin, lBoot, rBoot };
  return { refs, bodyLift, link, root };
}

const benchCache = new WeakMap<KneeField, ReturnType<typeof sidelineBenches>>();

/** Top of the nearest sideline bench, in world height. */
function benchTop(f: KneeField, x: number, z: number) {
  let benches = benchCache.get(f);
  if (!benches) benchCache.set(f, (benches = sidelineBenches(f)));
  const l = toLocal(f, x, z);
  let best = benches[0]!;
  let bd = Infinity;
  for (const b of benches) {
    const d = Math.abs(b.u - l.u) + Math.abs(b.v - l.v);
    if (d < bd) { bd = d; best = b; }
  }
  const top = best.side === 1
    ? kneeLevel(f) + SOUTH_BENCH_SEAT.y + SOUTH_BENCH_SEAT.thickness / 2
    : heightAt(best.x, best.z) + NORTH_BENCH_SEAT.y + NORTH_BENCH_SEAT.thickness / 2;
  return { bench: best, top };
}

function KneeVillager({ m, p }: { m: KneeMatch; p: KneePlayer }) {
  const { refs, bodyLift, link, root } = useFolkRefs();
  const place = useRef<THREE.Group>(null);
  const timers = useRef({ throwT: 0, catchT: 0, tackleT: 0, wasThrow: 0 });
  const kneelRef = useRef<FolkKneel>({ phase: 0, weight: 0, level: kneeLevel(m.field), drop: 0, sash: null });
  const sitRef = useRef<FolkBenchSit>({ weight: 0, seat: 0, ground: 0 });
  const sitPhase = useRef(-1);
  const spec = useMemo(() => folkSpec({ ...LOOKS[p.id % LOOKS.length]! }, `kneeball-${p.id}`, false, "villager"), [p.id]);
  const clothMesh = useRef<THREE.SkinnedMesh | null>(null);
  useEffect(() => () => disposeFolkTeamShirt(clothMesh.current), []);
  const clothOf = (g: THREE.Group | null) => {
    if (clothMesh.current || !g) return clothMesh.current;
    g.traverse((o) => {
      const sm = o as THREE.SkinnedMesh;
      if (!clothMesh.current && sm.isSkinnedMesh && (sm.material as THREE.MeshLambertMaterial).map && sm.geometry.getAttribute("color")) clothMesh.current = sm;
    });
    return clothMesh.current;
  };
  useFrame((st, dt) => {
    const o = place.current;
    if (!o) return;
    const gy = heightAt(p.x, p.z);
    o.position.set(p.x, gy, p.z);
    // NUM-230: players sitting out of practice or a small pickup game are not drawn (the cheater still sits on his bench).
    o.visible = !p.out || cheat.who === p.id;
    o.rotation.y = p.yaw;
    const tm = timers.current;
    // pose timers from the sim's cooldowns
    if (p.throwCd > tm.wasThrow + 0.05) tm.throwT = 0.6;
    tm.wasThrow = p.throwCd;
    tm.throwT = Math.max(0, tm.throwT - dt);
    const holding = m.ball.mode === "held" && m.ball.holder === p.id;
    if (p.reach > 0 && holding && tm.throwT <= 0) tm.catchT = Math.max(tm.catchT, p.reach);
    tm.catchT = Math.max(0, tm.catchT - dt);
    if (p.tackleCd > 1.3) tm.tackleT = Math.max(tm.tackleT, 0.4);
    tm.tackleT = Math.max(0, tm.tackleT - dt);
    const cheatPose = cheaterPose(p);
    poseKneel(refs as unknown as Joints, {
      gait: p.gait,
      speed: p.speed,
      hold: holding,
      throwT: tm.throwT,
      catchT: tm.catchT,
      tackleT: tm.tackleT,
      stunT: p.stun,
      t: st.clock.elapsedTime,
      seed: p.id,
      burst: p.burstT > 0 ? Math.min(1, p.burstT / 0.2) : 0,
      callT: p.callT,
    });
    // NUM-216: the cheater stands up on his feet, walks to the bench and sits there.
    poseCheat(refs as unknown as Joints, cheatPose.pose, cheatPose.up, p.gait, p.speed);
    // Villagers play here on their own too; they kneel down smoothly when they arrive.
    const kneel = kneelRef.current;
    kneel.phase = stepKneeBlend(kneel.phase, 1, dt);
    kneel.weight = easeKnee(kneel.phase);
    // The cheater stands, walks and sits out; everyone else stays on their knees.
    releaseCheaterKneel(kneel, cheatPose.pose !== "none" ? cheatPose.up : 0, dt);
    kneel.level = gy;
    // NUM-227: between tournaments the players sit on the benches and walk to the field.
    const waiting = cheatPose.pose === "none" ? waitingBenchPose(m, p) : "none";
    if (waiting === "walk") {
      poseCheat(refs as unknown as Joints, "walk", 1, p.gait, p.speed);
      refs.torso.current?.rotation.set(-0.03, 0, 0);
      refs.head.current?.rotation.set(0, 0, 0);
      kneel.release = 1;
    } else if (waiting === "sit") {
      kneel.release = 1;
    }
    const sitting = waiting === "sit" || cheatPose.pose === "sit";
    const target = sitting ? 1 : 0;
    sitPhase.current = sitPhase.current < 0 ? target : stepKneeBlend(sitPhase.current, target, dt);
    const sit = sitRef.current;
    sit.weight = easeKnee(sitPhase.current);
    sit.ground = gy;
    if (sit.weight > 0) {
      const { bench, top } = benchTop(m.field, p.x, p.z);
      sit.seat = top;
      const seat = toWorld(m.field, toLocal(m.field, p.x, p.z).u, bench.v);
      o.position.x += (seat.x - p.x) * sit.weight;
      o.position.z += (seat.z - p.z) * sit.weight;
      if (sitting) o.rotation.y = Math.atan2(-(m.field.x - seat.x), -(m.field.z - seat.z));
    }
    // NUM-216: team shirts (whole torso and both sleeves) while a match is on the field.
    applyFolkTeamShirt(clothOf(place.current), villagerShirtsOn() ? p.team : null);
    if (root.current) root.current.position.y = 0;
  });
  return (
    <group ref={place} name={`kneeBallPlayer${p.id}`}>
      <group ref={root}>
        <HiddenJoints refs={refs} bodyLift={bodyLift} />
        <FolkRig spec={spec} refs={refs} link={link} lift={bodyLift} hideRoot={root} kneel={kneelRef.current} benchSit={sitRef.current} />
      </group>
    </group>
  );
}

function KneeTeams({ m }: { m: KneeMatch }) {
  return (
    <group name="kneeBallTeams">
      {m.players
        .filter((p) => !p.hero)
        .map((p) => (
          <KneeVillager key={p.id} m={m} p={p} />
        ))}
    </group>
  );
}

/** NUM-220: animated wind streaks trailing behind any bursting player (hero or AI). */
const STREAKS_PER_PLAYER = 4;
const STREAK_OFFSETS: readonly [number, number, number][] = [
  [-0.36, 0.38, 0.0],
  [0.36, 0.48, 0.25],
  [-0.22, 0.78, 0.5],
  [0.24, 0.88, 0.75],
];

function BurstWindStreaks({ m }: { m: KneeMatch }) {
  const count = m.players.length * STREAKS_PER_PLAYER;
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const geo = useMemo(() => new THREE.PlaneGeometry(0.08, 1.35), []);
  const mat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: "#eef9ff",
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    [],
  );
  useEffect(() => () => { geo.dispose(); mat.dispose(); }, [geo, mat]);

  useFrame((st) => {
    const time = st.clock.elapsedTime;
    let idx = 0;
    for (const p of m.players) {
      const active = (!p.hero || m.heroIn) && !p.out && p.burstT > 0;
      const bx = Math.sin(p.yaw);
      const bz = Math.cos(p.yaw);
      const rx = Math.cos(p.yaw);
      const rz = -Math.sin(p.yaw);
      const gy = active ? heightAt(p.x, p.z) : 0;
      const fade = active ? Math.min(1, p.burstT / 0.2) : 0;
      for (let k = 0; k < STREAKS_PER_PLAYER; k++) {
        const mesh = refs.current[idx++];
        if (!mesh) continue;
        mesh.visible = active;
        if (!active) continue;
        const [side, height, phase] = STREAK_OFFSETS[k]!;
        const cycle = (time * 4.2 + phase + p.id * 0.17) % 1;
        const backDist = 0.55 + cycle * 1.45;
        mesh.position.set(
          p.x + bx * backDist + rx * side,
          gy + height,
          p.z + bz * backDist + rz * side,
        );
        // Lay flat along the backward direction so the streak whips behind the runner.
        mesh.rotation.set(Math.PI / 2, p.yaw, 0);
        const lenScale = (0.65 + (1 - cycle) * 0.75) * fade;
        mesh.scale.set(0.8 + fade * 0.35, lenScale, 1);
      }
    }
  });

  return (
    <group name="kneeBallWindStreaks">
      {Array.from({ length: count }, (_, i) => (
        <mesh
          key={i}
          ref={(el) => { refs.current[i] = el; }}
          geometry={geo}
          material={mat}
          visible={false}
          frustumCulled={false}
        />
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------ the flag man */

export { flagManSpot } from "./kneeBallActs";


/** NUM-220: floating shout bubbles above players calling "Pass to me!" */
function makeBubbleTexture(text: string): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const cv = document.createElement("canvas");
  cv.width = 320;
  cv.height = 96;
  const c = cv.getContext("2d");
  if (!c) return null;
  c.clearRect(0, 0, cv.width, cv.height);
  c.fillStyle = "rgba(255, 251, 232, 0.96)";
  c.strokeStyle = "#3a2810";
  c.lineWidth = 5;
  const r = 24;
  const x = 14, y = 10, w = 292, h = 62;
  c.beginPath();
  c.moveTo(x + r, y);
  c.lineTo(x + w - r, y);
  c.quadraticCurveTo(x + w, y, x + w, y + r);
  c.lineTo(x + w, y + h - r);
  c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  c.lineTo(x + w * 0.56, y + h);
  c.lineTo(x + w * 0.5, y + h + 16);
  c.lineTo(x + w * 0.44, y + h);
  c.lineTo(x + r, y + h);
  c.quadraticCurveTo(x, y + h, x, y + h - r);
  c.lineTo(x, y + r);
  c.quadraticCurveTo(x, y, x + r, y);
  c.closePath();
  c.fill();
  c.stroke();
  c.fillStyle = "#2b1c08";
  c.font = "bold 30px 'Trebuchet MS', sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(text, cv.width / 2, y + h / 2 + 1);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function KneeCallBubbles({ m }: { m: KneeMatch }) {
  const sprites = useRef<(THREE.Sprite | null)[]>([]);
  const texCache = useRef<Map<string, THREE.CanvasTexture>>(new Map());
  const shownLine = useRef<string[]>([]);

  useEffect(
    () => () => {
      for (const tex of texCache.current.values()) tex.dispose();
      texCache.current.clear();
    },
    [],
  );

  useFrame(() => {
    for (let i = 0; i < m.players.length; i++) {
      const p = m.players[i]!;
      const sp = sprites.current[i];
      if (!sp) continue;
      const active = (!p.hero || m.heroIn) && !p.out && p.callT > 0 && Boolean(p.callLine);
      sp.visible = active;
      if (!active) continue;
      if (shownLine.current[i] !== p.callLine) {
        shownLine.current[i] = p.callLine;
        let tex = texCache.current.get(p.callLine);
        if (!tex) {
          const built = makeBubbleTexture(p.callLine);
          if (built) {
            texCache.current.set(p.callLine, built);
            tex = built;
          }
        }
        if (tex) {
          sp.material.map = tex;
          sp.material.needsUpdate = true;
        }
      }
      const gy = heightAt(p.x, p.z);
      const pop = Math.min(1, p.callT / 0.25);
      sp.position.set(p.x, gy + 1.85, p.z);
      sp.scale.set(2.1 * pop, 0.63 * pop, 1);
      sp.material.opacity = pop;
    }
  });

  return (
    <group name="kneeBallCallBubbles">
      {m.players.map((p, i) => (
        <sprite
          key={p.id}
          ref={(el) => { sprites.current[i] = el; }}
          visible={false}
          frustumCulled={false}
        >
          <spriteMaterial transparent depthTest={false} depthWrite={false} />
        </sprite>
      ))}
    </group>
  );
}

function FlagMan({ f }: { f: KneeField }) {
  const { refs, bodyLift, link, root } = useFolkRefs();
  const grp = useRef<THREE.Group>(null);
  const poleGrp = useRef<THREE.Group>(null);
  const shoutRef = useRef<THREE.Sprite>(null);
  const flag = useRef<THREE.Group>(null);
  const cloth = useRef<THREE.Mesh>(null);
  const check = useMemo(() => checkTexture(), []);
  const shoutTex = useMemo(() => makeBubbleTexture(REF_DRAG_LINE), []);
  useEffect(() => () => { shoutTex?.dispose(); }, [shoutTex]);
  const spec = useMemo(() => folkSpec({ tunic: "#3a3a3e", hair: "#2a2018", skin: "#e0b090", boots: "#2a2018", pants: "#2e2e32" }, "kneeball-flagman", false, "villager"), []);
  const spot = flagManSpot(f);
  const w = toWorld(f, spot.u, spot.v);
  const y = heightAt(w.x, w.z);
  // face the middle of the field
  const yaw = Math.atan2(-(f.x - w.x), -(f.z - w.z));
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    const j = refs as unknown as Joints;
    // NUM-220: referee drag-off animation when hero trespasses on an active match.
    if (kneeRefDrag.stage !== "idle" && grp.current) {
      const gy = heightAt(kneeRefDrag.refX, kneeRefDrag.refZ);
      grp.current.position.set(kneeRefDrag.refX, gy, kneeRefDrag.refZ);
      grp.current.rotation.y = kneeRefDrag.refYaw;
      if (poleGrp.current) poleGrp.current.visible = false;
      const stomp = Math.sin(kneeRefDrag.gait);
      const angry = kneeRefDrag.stage === "march" || kneeRefDrag.stage === "run";
      const legAmp = angry ? 0.62 : 0.35;
      setJ(j.lLeg, stomp * legAmp);
      setJ(j.rLeg, -stomp * legAmp);
      setJ(j.lShin, Math.max(0, -stomp * 0.45));
      setJ(j.rShin, Math.max(0, stomp * 0.45));
      setJ(j.torso, angry ? -0.14 : -0.04, 0, stomp * (angry ? 0.08 : 0.02));
      setJ(j.head, angry ? 0.08 : 0, 0, 0);
      if (kneeRefDrag.stage === "march") {
        // Right arm reaches forward gripping the hero's collar; left arm pumps angrily.
        setJ(j.rArm, 1.35, 0, -0.12);
        setJ(j.rFore, 0.25);
        setJ(j.lArm, -stomp * 0.75, 0, 0.15);
        setJ(j.lFore, 0.55);
      } else {
        setJ(j.lArm, -stomp * 0.65, 0, 0.12);
        setJ(j.rArm, stomp * 0.65, 0, -0.12);
        setJ(j.lFore, 0.4);
        setJ(j.rFore, 0.4);
      }
      if (shoutRef.current) {
        const show = kneeRefDrag.shoutT > 0;
        shoutRef.current.visible = show;
        if (show) {
          const pop = Math.min(1, kneeRefDrag.shoutT / 0.25);
          shoutRef.current.scale.set(2.9 * pop, 0.78 * pop, 1);
          shoutRef.current.material.opacity = pop;
        }
      }
      return;
    }
    if (grp.current) {
      grp.current.position.set(w.x, y, w.z);
      grp.current.rotation.y = yaw;
    }
    if (poleGrp.current) poleGrp.current.visible = true;
    if (shoutRef.current) shoutRef.current.visible = false;
    setJ(j.torso, 0, 0, 0);
    setJ(j.head, 0, Math.sin(t * 0.5) * 0.25, 0);
    // right arm raised holding the flag up, left arm relaxed
    setJ(j.lArm, 0.05, 0, 0.12);
    // NUM-216: during the cheater scene he points at the cheater with his free left arm.
    const pt = cheat.point;
    if (pt > 0 && root.current) {
      const g = root.current.parent;
      const baseYaw = g ? g.rotation.y : yaw;
      // world direction from the flag man to the cheater, in his own frame
      const dx = cheat.pointAt.x - w.x;
      const dz = cheat.pointAt.z - w.z;
      const local = Math.atan2(-(dx * Math.cos(baseYaw) - dz * Math.sin(baseYaw)), -(dx * Math.sin(baseYaw) + dz * Math.cos(baseYaw)));
      // arm rotation.x = PI/2 points straight ahead (-z); turn the shoulder so it aims at him
      const aimY = Math.max(-1.4, Math.min(1.4, local));
      const o = j.lArm.current;
      if (o) o.rotation.set(0.05 + (Math.PI / 2 - 0.12 - 0.05) * pt, aimY * pt, 0.12 * (1 - pt));
      const fo = j.lFore.current;
      if (fo) fo.rotation.set(0.2 * (1 - pt), 0, 0);
      const hd = j.head.current;
      if (hd) hd.rotation.set(0, Math.sin(t * 0.5) * 0.25 * (1 - pt) + aimY * 0.6 * pt, 0);
    }
    if (!(pt > 0 && root.current)) setJ(j.lFore, 0.2);
    setJ(j.rArm, 2.75, 0, -0.25);
    setJ(j.rFore, 0.15);
    setJ(j.lLeg, 0);
    setJ(j.rLeg, 0);
    setJ(j.lShin, 0);
    setJ(j.rShin, 0);
    if (cloth.current) cloth.current.rotation.y = Math.sin(t * 3.1) * 0.18;
    void flag;
  });
  return (
    <group ref={grp} position={[w.x, y, w.z]} rotation={[0, yaw, 0]} name="kneeBallFlagMan">
      <group ref={root}>
        <HiddenJoints refs={refs} bodyLift={bodyLift} />
        <FolkRig spec={spec} refs={refs} link={link} lift={bodyLift} hideRoot={root} />
      </group>
      <sprite ref={shoutRef} position={[0, 2.25, 0]} visible={false} frustumCulled={false}>
        <spriteMaterial map={shoutTex ?? undefined} transparent depthTest={false} depthWrite={false} />
      </sprite>
      {/* flag on a pole beside his raised right hand */}
      <group ref={poleGrp} position={[0.42, 0, -0.05]}>
        <mesh position={[0, 1.25, 0]} castShadow>
          <cylinderGeometry args={[0.022, 0.026, 2.5, 8]} />
          {lamb("#6a4a2c", { kind: "wood" })}
        </mesh>
        <group ref={flag} position={[0, 2.2, 0]}>
          <mesh ref={cloth} position={[0.36, 0, 0]} castShadow>
            <planeGeometry args={[0.7, 0.46, 6, 1]} />
            <meshLambertMaterial map={check ?? undefined} color={check ? "#ffffff" : "#dddddd"} side={THREE.DoubleSide} />
          </mesh>
        </group>
      </group>
    </group>
  );
}


/** NUM-220: wooden spectator benches along the -v sideline (matching the +v town benches so both sidelines have seats). */
function KneeSidelineBenches({ f }: { f: KneeField }) {
  const northBenches = useMemo(() => sidelineBenches(f).filter((b) => b.side === -1), [f]);
  return (
    <group name="kneeBallNorthBenches">
      {northBenches.map((b) => {
        const y = heightAt(b.x, b.z);
        return (
          <group key={b.id} position={[b.x, y, b.z]} rotation={[0, f.rotation, 0]}>
            {/* seat plank */}
            <mesh position={[0, NORTH_BENCH_SEAT.y, 0]} castShadow receiveShadow>
              <boxGeometry args={[3.2, NORTH_BENCH_SEAT.thickness, 0.56]} />
              {lamb("#8b6238", { kind: "wood" })}
            </mesh>
            {/* backrest */}
            <mesh position={[0, 0.86, -0.22]} castShadow receiveShadow>
              <boxGeometry args={[3.2, 0.28, 0.08]} />
              {lamb("#7a542e", { kind: "wood" })}
            </mesh>
            {/* two sturdy wooden legs */}
            <mesh position={[-1.25, 0.24, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.16, 0.48, 0.48]} />
              {lamb("#5e3f22", { kind: "wood" })}
            </mesh>
            <mesh position={[1.25, 0.24, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.16, 0.48, 0.48]} />
              {lamb("#5e3f22", { kind: "wood" })}
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

const FAN_LOOKS = [
  { tunic: "#b85a4a", hair: "#3a2416", skin: "#e8b890", boots: "#3d281a", pants: "#4a3e34" },
  { tunic: "#4b7da8", hair: "#6e4e2a", skin: "#f0c8a0", boots: "#463020", pants: "#3e424a" },
  { tunic: "#7a9448", hair: "#1f1a18", skin: "#d69c74", boots: "#3a2618", pants: "#4d4234" },
  { tunic: "#a87e3c", hair: "#8a6234", skin: "#f2d0b0", boots: "#4a3020", pants: "#453b32" },
  { tunic: "#8a527a", hair: "#2b2018", skin: "#deb088", boots: "#38261a", pants: "#423a44" },
  { tunic: "#4c8a7a", hair: "#5a3a22", skin: "#ecc29c", boots: "#442c1c", pants: "#3d4542" },
];

function KneeFan({ m, seat }: { m: KneeMatch; seat: { id: number; x: number; z: number; yaw: number } }) {
  const { refs, bodyLift, link, root } = useFolkRefs();
  const place = useRef<THREE.Group>(null);
  const spec = useMemo(() => folkSpec({ ...FAN_LOOKS[seat.id % FAN_LOOKS.length]! }, `kneeball-fan-${seat.id}`, false, "villager"), [seat.id]);
  const gy = heightAt(seat.x, seat.z);
  const sitRef = useRef<FolkBenchSit>({ weight: 1, seat: benchTop(m.field, seat.x, seat.z).top, ground: gy });

  useFrame((st) => {
    const t = st.clock.elapsedTime;
    const j = refs as unknown as Joints;
    const mood = spectatorState.mood;
    // Seated legs
    setJ(j.lLeg, 1.38, 0, 0.04);
    setJ(j.rLeg, 1.38, 0, -0.04);
    setJ(j.lShin, -1.35);
    setJ(j.rShin, -1.35);
    setJ(j.lBoot, 0.05);
    setJ(j.rBoot, 0.05);

    // Head tracks the ball smoothly
    const toBall = Math.atan2(-(m.ball.x - seat.x), -(m.ball.z - seat.z));
    let headY = toBall - seat.yaw;
    while (headY > Math.PI) headY -= Math.PI * 2;
    while (headY < -Math.PI) headY += Math.PI * 2;
    headY = Math.max(-0.75, Math.min(0.75, headY));

    if (mood === "cheer") {
      const bounce = Math.abs(Math.sin(t * 10 + seat.id * 1.1));
      setJ(j.torso, -0.1 - bounce * 0.08, 0, Math.sin(t * 8 + seat.id) * 0.06);
      setJ(j.head, -0.12, headY * 0.6, 0);
      setJ(j.lArm, 2.55 + bounce * 0.35, 0, 0.28);
      setJ(j.rArm, 2.55 + bounce * 0.35, 0, -0.28);
      setJ(j.lFore, 0.25);
      setJ(j.rFore, 0.25);
      if (place.current) place.current.position.y = gy;
    } else if (mood === "aww") {
      const shake = Math.sin(t * 9 + seat.id) * 0.25;
      setJ(j.torso, 0.16, 0, 0);
      setJ(j.head, 0.22, headY * 0.4 + shake, 0);
      setJ(j.lArm, 0.85, 0, 0.25);
      setJ(j.rArm, 0.85, 0, -0.25);
      setJ(j.lFore, 1.1);
      setJ(j.rFore, 1.1);
      if (place.current) place.current.position.y = gy;
    } else {
      const sway = Math.sin(t * 1.8 + seat.id * 1.3) * 0.03;
      setJ(j.torso, 0.04, 0, sway);
      setJ(j.head, 0.04, headY, 0);
      setJ(j.lArm, 0.52, 0, 0.1);
      setJ(j.rArm, 0.52, 0, -0.1);
      setJ(j.lFore, 0.55);
      setJ(j.rFore, 0.55);
      if (place.current) place.current.position.y = gy;
    }
    sitRef.current.ground = gy;
    sitRef.current.keepArms = mood !== "watch";
    // Players waiting on, or sent to, this bench take priority over overlapping fans.
    if (place.current) {
      place.current.visible = !m.players.some((p) =>
        !p.hero && (!p.out || cheat.who === p.id) && Math.hypot(p.x - seat.x, p.z - seat.z) < 0.9);
    }
  });

  return (
    <group ref={place} position={[seat.x, gy, seat.z]} rotation={[0, seat.yaw, 0]} name={`kneeBallFan${seat.id}`}>
      <group ref={root}>
        <HiddenJoints refs={refs} bodyLift={bodyLift} />
        <FolkRig spec={spec} refs={refs} link={link} lift={bodyLift} hideRoot={root} benchSit={sitRef.current} />
      </group>
    </group>
  );
}

function KneeSpectators({ m, f }: { m: KneeMatch; f: KneeField }) {
  const seats = useMemo(() => spectatorSeats(f), [f]);
  return (
    <group name="kneeBallSpectators">
      {seats.map((s) => (
        <KneeFan key={s.id} m={m} seat={s} />
      ))}
    </group>
  );
}

export function KneeBall({ field }: { field?: KneeField }) {
  const f = field ?? kneeBallHome();
  const match = useMemo(() => makeMatch(f), [f]);
  const [near, setNear] = useState(false);
  const nearRef = useRef(false);
  const check = useRef(0);
  const leather = useMemo(() => leatherTexture(), []);
  const straw = useMemo(() => strawTexture(), []);
  useEffect(() => {
    attachKneeMatch(match, kneeLevel(f));
    // NUM-216: going indoors (or leaving the meadow) unmounts this, and coming back must not restart a running
    // tournament or call it again. The tournament state lives in kneeTournament.ts; only a load resets it (saves.ts).
    return () => {
      stopKneeCrowd();
      detachKneeMatch(match);
    };
  }, [match, f]);
  useFrame((_, dt0) => {
    const d = Math.hypot(live.x - f.x, live.z - f.z);
    check.current -= dt0;
    if (check.current <= 0) {
      check.current = 0.4;
      const n = nearRef.current ? d < KNEEBALL_NEAR + 15 : d < KNEEBALL_NEAR;
      if (n !== nearRef.current) {
        nearRef.current = n;
        setNear(n);
      }
    }
    // NUM-220: bank saved boosts steadily over time even between matches (not double-ticked during active play).
    if (!live.paused && !(kneeLive.playing && match.heroIn && match.phase === "play")) tickSavedBoosts(Math.min(0.05, dt0));
    // NUM-216: the tournament clock runs even when the hero is far away.
    const quiet = announcerQuiet(live) || !inTown(live.x, live.z) || (useGame.getState().currentWorld ?? "meadow") !== "meadow";
    const cues = stepTournament(match, live.day, Math.min(0.05, dt0), kneeLive.playing || match.heroIn, quiet);
    if (cues.length && !quiet) {
      // NUM-216: trumpets, then the megaphone man; last call. Heard only in New Town, quieter with distance.
      const vol = announcerVolume(Math.hypot(live.x - f.x, live.z - f.z));
      for (const c of cues) {
        if (c === "trumpets") playKneeSound("tournament-trumpets", vol);
        else if (c === "announcer") playKneeSound("tournament-announcer", vol);
        else if (c === "lastcall") playKneeSound("tournament-last-call", vol);
      }
    }
    if (!nearRef.current && !kneeLive.playing) {
      stopKneeCrowd();
      return;
    }
    tickKneeBall(match, Math.min(0.05, dt0));
  });
  if (!near) return null;
  return (
    <group name="kneeBall">
      <group position={[f.x, 0, f.z]} rotation={[0, f.rotation, 0]}>
        <KneeFieldGround f={f} />
        <HayBaleStack f={f} team={0} straw={straw} m={match} />
        <HayBaleStack f={f} team={1} straw={straw} m={match} />
      </group>
      <KneeBallMesh m={match} leather={leather} />
      <KneeTeams m={match} />
      <BurstWindStreaks m={match} />
      <KneeCallBubbles m={match} />
      <KneeSidelineBenches f={f} />
      <KneeSpectators m={match} f={f} />
      <FlagMan f={f} />
    </group>
  );
}

