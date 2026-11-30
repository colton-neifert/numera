// Brief 20 phase 9e (Payton, approved brief 20 section 7.2, room "Hook Crossing"): the Reed Crypt's room 8. A wide
// channel runs wall to wall; its current pushes hard back toward the near bank, so swimming across never works (it
// just carries you back). Ring to ring with the hookshot: near bank -> the mossy islet's ring -> a far-bank ring. On the
// east side a ledge stands in the channel behind a waterfall, with a heart chest; only its gold ring gets you there.
// iPad: one merged vertex-coloured mesh for the stone, posts and rings; the channel is one water sheet plus one
// scrolling foam sheet; the waterfall is one scrolling plane; no lights.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { sfx } from "../audio";
import { useGame } from "../store";
import { splashAt } from "./fx";
import { setTempleHooks } from "./hookshot";
import { live } from "./live";
import { waterMaterial } from "./lush/water";
import { CROSS, CROSS_CURB, CROSS_ISLE, CROSS_RINGS, HEART_CHEST, HEART_FALL, HEART_LEDGE, HOOK_RING_Y, POOL_BED, POOL_SURF, SWIRL_POOL_ON, crossFlow, inCross } from "./swirlPool";

function paint(g: THREE.BufferGeometry, c: string, jitter = 0.08, seed = 1) {
  const col = new THREE.Color(c);
  const n = g.getAttribute("position").count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const k = 1 + ((Math.abs(Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453) % 1) - 0.5) * jitter;
    a[i * 3] = col.r * k;
    a[i * 3 + 1] = col.g * k;
    a[i * 3 + 2] = col.b * k;
  }
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}
const merge = (parts: THREE.BufferGeometry[]) => {
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  g.computeVertexNormals();
  return g;
};
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: string, seed: number) => {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return paint(g, c, 0.1, seed);
};

function ringPost(parts: THREE.BufferGeometry[], x: number, z: number, base: number, seed: number) {
  const post = new THREE.CylinderGeometry(0.2, 0.26, HOOK_RING_Y + 0.6, 8);
  post.translate(x, base + (HOOK_RING_Y + 0.6) / 2, z);
  parts.push(paint(post, "#4f6f68", 0.12, seed));
  const cap = new THREE.ConeGeometry(0.3, 0.3, 8);
  cap.translate(x, base + HOOK_RING_Y + 0.75, z);
  parts.push(paint(cap, "#3f5f58", 0.1, seed + 1));
  // a ring on each side, so it reads from every way you come at it
  for (const a of [0, Math.PI / 2]) {
    const ring = new THREE.TorusGeometry(0.4, 0.075, 8, 20);
    ring.rotateY(a);
    ring.translate(x, base + HOOK_RING_Y, z);
    parts.push(paint(ring, "#e8b830", 0.06, seed + 2));
  }
}

function roomGeo() {
  const parts: THREE.BufferGeometry[] = [];
  const W = CROSS.hx * 2;
  const depth = -POOL_BED + 0.05;
  const bed = new THREE.PlaneGeometry(W, CROSS.hz * 2, 12, 6);
  bed.rotateX(-Math.PI / 2);
  bed.translate(0, POOL_BED - 0.02, CROSS.z);
  parts.push(paint(bed, "#21443f", 0.14, 2));
  const nWall = new THREE.PlaneGeometry(W, depth);
  nWall.rotateY(Math.PI);
  nWall.translate(0, POOL_BED + depth / 2 - 0.02, CROSS.z + CROSS.hz);
  parts.push(paint(nWall, "#2f5c56", 0.1, 3));
  const sWall = new THREE.PlaneGeometry(W, depth + CROSS_CURB.top);
  sWall.translate(0, POOL_BED + (depth + CROSS_CURB.top) / 2 - 0.02, CROSS.z - CROSS.hz);
  parts.push(paint(sWall, "#2c544f", 0.1, 4));
  parts.push(box(W, 0.08, 0.7, 0, 0.03, CROSS.z + CROSS.hz + 0.35, "#3f6e66", 5));
  const n = 14;
  for (let k = 0; k < n; k++) {
    const w = W / n;
    const x = -CROSS.hx + w * (k + 0.5);
    const h = CROSS_CURB.top + (k % 3) * 0.03;
    parts.push(box(w - 0.06, h, CROSS_CURB.z0 - CROSS_CURB.z1, x, h / 2, (CROSS_CURB.z0 + CROSS_CURB.z1) / 2, k % 2 ? "#5d8279" : "#557a71", 6 + k));
    parts.push(box(w * 0.7, 0.04, 0.22, x + (k % 2 ? 0.2 : -0.2), h + 0.02, CROSS_CURB.z0 - 0.14, "#4e8a3c", 30 + k));
  }
  // the islet: a squat mossy stone drum
  {
    const R = CROSS_ISLE.r;
    const side = new THREE.CylinderGeometry(R, R * 1.08, CROSS_ISLE.top - POOL_BED + 0.05, 20, 1);
    side.translate(CROSS_ISLE.x, (CROSS_ISLE.top + POOL_BED) / 2, CROSS_ISLE.z);
    parts.push(paint(side, "#4f7a70", 0.14, 40));
    const top = new THREE.CylinderGeometry(R * 0.96, R, 0.08, 20);
    top.translate(CROSS_ISLE.x, CROSS_ISLE.top + 0.03, CROSS_ISLE.z);
    parts.push(paint(top, "#4e8a3c", 0.18, 41));
  }
  // the heart ledge: a block of stone in the channel against the east wall, a tall face behind the chest
  {
    const L = HEART_LEDGE;
    const w = L.x1 - L.x0;
    const d = L.z0 - L.z1;
    parts.push(box(w, L.top - POOL_BED + 0.05, d, (L.x0 + L.x1) / 2, (L.top + POOL_BED) / 2, (L.z0 + L.z1) / 2, "#4f7a70", 50));
    parts.push(box(w - 0.1, 0.06, d - 0.1, (L.x0 + L.x1) / 2, L.top + 0.03, (L.z0 + L.z1) / 2, "#3f6e66", 51));
    parts.push(box(1.0, HEART_FALL.h + 0.6, HEART_FALL.w + 1.4, L.x1 - 0.5, L.top + (HEART_FALL.h + 0.6) / 2, HEART_CHEST.z, "#456a62", 52));
    const lipW = L.x1 - HEART_FALL.x;
    parts.push(box(lipW, 0.4, HEART_FALL.w + 0.4, HEART_FALL.x + lipW / 2 - 0.1, L.top + HEART_FALL.h + 0.15, HEART_FALL.z, "#4a6c64", 53));
    parts.push(box(lipW, 0.12, HEART_FALL.w + 0.6, HEART_FALL.x + lipW / 2 - 0.1, L.top + HEART_FALL.h + 0.4, HEART_FALL.z, "#4e8a3c", 54));
  }
  for (const [i, r] of CROSS_RINGS.entries()) {
    const onIsle = Math.hypot(r.x - CROSS_ISLE.x, r.z - CROSS_ISLE.z) < CROSS_ISLE.r;
    const onLedge = r.x > HEART_LEDGE.x0 && r.z < HEART_LEDGE.z0 && r.z > HEART_LEDGE.z1;
    ringPost(parts, r.x, r.z, onIsle ? CROSS_ISLE.top : onLedge ? HEART_LEDGE.top : 0, 60 + i * 4);
  }
  return merge(parts);
}

function sheet(nx: number, nz: number, edgeOn: boolean) {
  const pos: number[] = [];
  const edge: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const t = j / nz;
      pos.push(-CROSS.hx + (i / nx) * CROSS.hx * 2, 0, -CROSS.hz + t * CROSS.hz * 2);
      edge.push(edgeOn ? Math.pow(Math.abs(t - 0.5) * 2, 3) * 0.8 : 0);
      uv.push((i / nx) * 4, t * 2);
    }
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** White foam streaks (alpha) for the rushing current; scrolled along +z each frame. */
function streakTexture(vertical: boolean) {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const x = c.getContext("2d")!;
  x.fillStyle = vertical ? "rgba(170,220,235,0.28)" : "rgba(0,0,0,0)";
  x.fillRect(0, 0, 64, 128);
  for (let i = 0; i < (vertical ? 46 : 26); i++) {
    const px = (i * 37) % 64;
    const len = vertical ? 20 + ((i * 53) % 60) : 10 + ((i * 29) % 26);
    const py = (i * 71) % 128;
    x.fillStyle = `rgba(235,250,255,${(vertical ? 0.25 : 0.35) + ((i * 13) % 10) / 22})`;
    x.fillRect(px, py, vertical ? 1 + (i % 3) : 1, len);
    x.fillRect(px, py - 128, vertical ? 1 + (i % 3) : 1, len);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (vertical) t.repeat.set(2, 1.4);
  return t;
}

export const crossStats = { pushed: 0, curtain: 0 };

export function HookCrossing() {
  const geo = useMemo(() => ({ room: roomGeo(), water: sheet(24, 10, true), foam: sheet(8, 4, false) }), []);
  const tex = useMemo(() => (typeof document === "undefined" ? null : { fall: streakTexture(true), foam: streakTexture(false) }), []);
  const told = useRef({ flow: -1e9, rings: false, curtain: false });
  useEffect(() => {
    if (!SWIRL_POOL_ON) return;
    setTempleHooks("hookCrossing", CROSS_RINGS.map((r) => ({ ...r, y: HOOK_RING_Y + 0.3 })));
    return () => setTempleHooks("hookCrossing", null);
  }, []);
  useFrame((_, raw) => {
    if (!SWIRL_POOL_ON) return;
    const dt = Math.min(0.05, raw);
    if (tex) {
      tex.fall.offset.y += dt * 1.6;
      // the texture's v runs with +z on this sheet; scroll so the streaks rush toward the near bank
      tex.foam.offset.y -= dt * (CROSS.flow / (CROSS.hz * 2)) * 2;
    }
    if (Math.abs(live.z - CROSS.z) > 40) return;
    // the current: a swimmer is carried back toward the near bank
    if (live.swim && inCross(live.x, live.z) && !live.roomWarp && !live.hook) {
      const f = crossFlow(live.x, live.z);
      live.z += f * dt;
      crossStats.pushed += f * dt;
      if (live.playT - told.current.flow > 12) {
        told.current.flow = live.playT;
        const hasHook = (useGame.getState().quests?.hook ?? 0) >= 1;
        live.hint = hasHook ? "The current is too strong to swim! Hook the gold rings across." : "The current is too strong to swim across!";
      }
      if (Math.random() < dt * 1.5) splashAt(live.x, live.z, POOL_SURF, false);
    }
    const inFall = Math.abs(live.x - HEART_FALL.x) < 0.6 && Math.abs(live.z - HEART_FALL.z) < HEART_FALL.w / 2 && live.y > 0.1;
    if (inFall && !told.current.curtain) {
      told.current.curtain = true;
      crossStats.curtain++;
      sfx.splash();
      splashAt(live.x, live.z, HEART_LEDGE.top + 0.2, false);
    } else if (!inFall) told.current.curtain = false;
  }, -1);
  if (!SWIRL_POOL_ON) return null;
  return (
    <group>
      <mesh geometry={geo.room} receiveShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      <mesh geometry={geo.water} position={[0, POOL_SURF, CROSS.z]}>
        <primitive object={waterMaterial("river")} attach="material" />
      </mesh>
      {tex ? (
        <>
          <mesh geometry={geo.foam} position={[0, POOL_SURF + 0.03, CROSS.z]}>
            <meshBasicMaterial map={tex.foam} transparent depthWrite={false} toneMapped={false} />
          </mesh>
          <mesh position={[HEART_FALL.x, HEART_LEDGE.top + HEART_FALL.h / 2, HEART_FALL.z]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[HEART_FALL.w, HEART_FALL.h]} />
            <meshBasicMaterial map={tex.fall} transparent depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
          </mesh>
        </>
      ) : null}
    </group>
  );
}
