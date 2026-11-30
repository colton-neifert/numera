// Brief 20 phase 9d (Payton, approved brief 20 section 7.2, room "Hookshot room"): the Reed Crypt's room 6. A moat
// of deep blue-green water runs wall to wall across the hall. The near bank is a step up from the water; the far
// bank has a stone curb too high to climb from the water. The HOOKSHOT's big chest stands against the east wall
// behind a thin waterfall (walk through it). Gold hook rings on posts line the far bank: aim at one and the hookshot
// pulls you over the water. Swimming back is always fine (the near bank is climbable), so nobody gets stuck.
// iPad: the basin, curb, posts and rings are one merged vertex-coloured mesh; the moat is one water sheet; the
// waterfall is one textured plane scrolling its UVs; no lights.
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
import { CURB, HOOK_CHEST, HOOK_FALL, HOOK_RINGS, HOOK_RING_Y, MOAT, POOL_BED, POOL_SURF, SWIRL_POOL_ON } from "./swirlPool";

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

/** Basin (bed + two banks' walls), the far curb with its stones, the ring posts and gold rings, the chest nook. */
function roomGeo() {
  const parts: THREE.BufferGeometry[] = [];
  const W = MOAT.hx * 2;
  const depth = -POOL_BED + 0.05;
  // bed
  const bed = new THREE.PlaneGeometry(W, MOAT.hz * 2, 12, 4);
  bed.rotateX(-Math.PI / 2);
  bed.translate(MOAT.x, POOL_BED - 0.02, MOAT.z);
  parts.push(paint(bed, "#234a46", 0.14, 2));
  // the two bank walls (faces toward the water)
  const nWall = new THREE.PlaneGeometry(W, depth);
  nWall.rotateY(Math.PI);
  nWall.translate(MOAT.x, POOL_BED + depth / 2 - 0.02, MOAT.z + MOAT.hz);
  parts.push(paint(nWall, "#2f5c56", 0.1, 3));
  const sWall = new THREE.PlaneGeometry(W, depth + CURB.top);
  sWall.translate(MOAT.x, POOL_BED + (depth + CURB.top) / 2 - 0.02, MOAT.z - MOAT.hz);
  parts.push(paint(sWall, "#2c544f", 0.1, 4));
  // the near bank's lip: a low row of wet flags you climb out over
  parts.push(box(W, 0.08, 0.7, MOAT.x, 0.03, MOAT.z + MOAT.hz + 0.35, "#3f6e66", 5));
  // the far curb: big squared stones, too high to climb from the water
  const n = 14;
  for (let k = 0; k < n; k++) {
    const w = W / n;
    const x = -MOAT.hx + w * (k + 0.5);
    const h = CURB.top + (k % 3) * 0.03;
    parts.push(box(w - 0.06, h, CURB.z0 - CURB.z1, x, h / 2, (CURB.z0 + CURB.z1) / 2, k % 2 ? "#5d8279" : "#557a71", 6 + k));
    // moss along the top edge
    parts.push(box(w * 0.7, 0.04, 0.22, x + (k % 2 ? 0.2 : -0.2), h + 0.02, CURB.z0 - 0.14, "#4e8a3c", 30 + k));
  }
  // posts with gold rings (the ring stands upright, facing north, at hook height)
  for (const [i, r] of HOOK_RINGS.entries()) {
    const post = new THREE.CylinderGeometry(0.2, 0.26, HOOK_RING_Y + 0.6, 8);
    post.translate(r.x, (HOOK_RING_Y + 0.6) / 2, r.z - 0.3);
    parts.push(paint(post, "#4f6f68", 0.12, 50 + i));
    const cap = new THREE.ConeGeometry(0.3, 0.3, 8);
    cap.translate(r.x, HOOK_RING_Y + 0.75, r.z - 0.3);
    parts.push(paint(cap, "#3f5f58", 0.1, 60 + i));
    const ring = new THREE.TorusGeometry(0.4, 0.075, 8, 20);
    ring.translate(r.x, HOOK_RING_Y, r.z);
    parts.push(paint(ring, "#e8b830", 0.06, 70 + i));
    // the bracket from the post to the ring
    parts.push(box(0.1, 0.1, 0.32, r.x, HOOK_RING_Y + 0.4, r.z - 0.15, "#b08a28", 80 + i));
  }
  // the chest nook: a mossy stone floor patch and two short wing walls either side of the fall
  parts.push(box(4.2, 0.05, HOOK_FALL.w + 0.6, HOOK_CHEST.x + 0.2, 0.03, HOOK_CHEST.z, "#3f6e66", 90));
  for (const s of [-1, 1]) parts.push(box(3.2, HOOK_FALL.h, 0.5, HOOK_CHEST.x + 0.75, HOOK_FALL.h / 2, HOOK_CHEST.z + s * (HOOK_FALL.w / 2 + 0.3), "#4c7068", 91 + s));
  // a tall mossy stone face behind the chest, and the lip the water pours from
  parts.push(box(1.2, HOOK_FALL.h + 0.6, HOOK_FALL.w + 1.6, HOOK_CHEST.x + 2.3, (HOOK_FALL.h + 0.6) / 2, HOOK_CHEST.z, "#456a62", 94));
  parts.push(box(1.0, 0.3, HOOK_FALL.w + 1.8, HOOK_CHEST.x + 2.3, HOOK_FALL.h + 0.75, HOOK_CHEST.z, "#4e8a3c", 96));
  {
    // the lip: a stone shelf reaching out from the face over the curtain
    const lipW = HOOK_CHEST.x + 2.3 - HOOK_FALL.x;
    parts.push(box(lipW, 0.4, HOOK_FALL.w + 0.4, HOOK_FALL.x + lipW / 2 - 0.1, HOOK_FALL.h + 0.15, HOOK_FALL.z, "#4a6c64", 95));
  }
  for (const s of [-1, 1]) parts.push(box(2.2 + 0.2, 0.6, 0.5, HOOK_CHEST.x + 1.2, HOOK_FALL.h - 0.1, HOOK_CHEST.z + s * (HOOK_FALL.w / 2 + 0.3), "#4c7068", 97 + s));
  return merge(parts);
}

/** The moat surface: a grid with aEdge bright along both banks (the painted water shader's shore foam). */
function moatWater() {
  const nx = 24;
  const nz = 8;
  const pos: number[] = [];
  const edge: number[] = [];
  const idx: number[] = [];
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const t = j / nz;
      pos.push(-MOAT.hx + (i / nx) * MOAT.hx * 2, 0, -MOAT.hz + t * MOAT.hz * 2);
      edge.push(Math.pow(Math.abs(t - 0.5) * 2, 3) * 0.8);
    }
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aEdge", new THREE.Float32BufferAttribute(edge, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A streaky see-through falling-water texture (scrolled down each frame). */
function fallTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 128;
  const x = c.getContext("2d")!;
  x.fillStyle = "rgba(170,220,235,0.28)";
  x.fillRect(0, 0, 64, 128);
  for (let i = 0; i < 46; i++) {
    const px = (i * 37) % 64;
    const len = 20 + ((i * 53) % 60);
    const py = (i * 71) % 128;
    x.fillStyle = `rgba(235,250,255,${0.25 + ((i * 13) % 10) / 22})`;
    x.fillRect(px, py, 1 + (i % 3), len);
    x.fillRect(px, py - 128, 1 + (i % 3), len);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(2.5, 1.5);
  return t;
}

export const hookRoomStats = { tooHigh: 0, curtain: 0 };

export function HookRoom() {
  const geo = useMemo(() => ({ room: roomGeo(), water: moatWater() }), []);
  const tex = useMemo(() => (typeof document === "undefined" ? null : fallTexture()), []);
  const told = useRef({ high: -1e9, rings: false, curtain: false });
  const foam = useRef<THREE.Mesh>(null);
  useEffect(() => {
    if (!SWIRL_POOL_ON) return;
    setTempleHooks("hookRoom", HOOK_RINGS.map((r) => ({ ...r, y: HOOK_RING_Y })));
    return () => setTempleHooks("hookRoom", null);
  }, []);
  useFrame(({ clock }, raw) => {
    if (!SWIRL_POOL_ON) return;
    const dt = Math.min(0.05, raw);
    if (tex) tex.offset.y += dt * 1.6;
    if (foam.current) foam.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 5) * 0.06);
    if (Math.abs(live.z - MOAT.z) > 40) return;
    const hasHook = (useGame.getState().quests?.hook ?? 0) >= 1;
    // swimming up to the far curb: it's too high; say so (now and then)
    if (live.swim && live.z < MOAT.z - MOAT.hz + 3.4 && Math.abs(live.z - MOAT.z) < MOAT.hz && live.playT - told.current.high > 10) {
      told.current.high = live.playT;
      hookRoomStats.tooHigh++;
      live.hint = hasHook ? "Too high to climb. Use the hookshot on a gold ring!" : "Too high to climb out here. Something in this room might pull you across.";
    }
    // first time on the near bank holding the hookshot: point at the rings
    if (hasHook && !told.current.rings && !live.swim && live.z > MOAT.z + MOAT.hz && live.z < MOAT.z + MOAT.hz + 6) {
      told.current.rings = true;
      live.hint = "Gold rings! Aim the hookshot at one and it pulls you over.";
    }
    // walking through the waterfall: a splash
    const inFall = Math.abs(live.x - HOOK_FALL.x) < 0.5 && Math.abs(live.z - HOOK_FALL.z) < HOOK_FALL.w / 2;
    if (inFall && !told.current.curtain) {
      told.current.curtain = true;
      hookRoomStats.curtain++;
      sfx.splash();
      splashAt(live.x, live.z, 0.2, false);
    } else if (!inFall) told.current.curtain = false;
  }, -1);
  if (!SWIRL_POOL_ON) return null;
  return (
    <group>
      <mesh geometry={geo.room} receiveShadow>
        <meshLambertMaterial vertexColors />
      </mesh>
      <mesh geometry={geo.water} position={[MOAT.x, POOL_SURF, MOAT.z]}>
        <primitive object={waterMaterial("calm")} attach="material" />
      </mesh>
      {tex ? (
        <mesh position={[HOOK_FALL.x, HOOK_FALL.h / 2, HOOK_FALL.z]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[HOOK_FALL.w, HOOK_FALL.h]} />
          <meshBasicMaterial map={tex} transparent depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
        </mesh>
      ) : null}
      <mesh ref={foam} position={[HOOK_FALL.x, 0.08, HOOK_FALL.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[1.1, HOOK_FALL.w + 0.3]} />
        <meshBasicMaterial color="#e8f6fa" transparent opacity={0.55} depthWrite={false} />
      </mesh>
    </group>
  );
}
