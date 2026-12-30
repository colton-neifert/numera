import { useMemo, useRef, useState } from "react";
import { rockGeo, fieldRockMaterial } from "./rockMat";
import { grassClumpGeo } from "./grassClump";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt, ROCKS, GROTTO_ROCKS, blownRocks, rockKey, rockGone, rockRadius, type RockSpot } from "./field";
import { live } from "./live";
import { lamb } from "./mats";
import { sfx } from "../audio";
import { useGame } from "../store";
import { playerMaxHp } from "../content";
import { revealItem } from "../items";
import { beginRealm } from "./realms";
import { RockCrack } from "./crack";
import { secretFound, payOnce } from "./discovery";
import { heartShape } from "./bottles";
import { jailBlast } from "./jailQuest";
import { smashHit } from "./smash";

export const SECRET_HOLES: RockSpot[] = GROTTO_ROCKS.map((r) => ({ ...r, s: 1, r: 0, k: 0 }));

const SECRET_AT = new Set(SECRET_HOLES.map((r) => rockKey(r.x, r.z)));

let synced = -1;
export function syncBlownRocks() {
  const seen = useGame.getState().seenItems ?? [];
  if (seen.length === synced) return;
  synced = seen.length;
  for (const s of seen) {
    if (s.startsWith("rk:")) blownRocks.add(s.slice(3));
  }
}

export function shatterRocks(x: number, z: number) {
  syncBlownRocks();
  grottoBlast(x, z);
  jailBlast(x, z);
  let secret = false;
  for (const r of ROCKS) {
    const key = rockKey(r.x, r.z);
    if (blownRocks.has(key)) continue;
    const reach = Math.max(1.75, rockRadius(r.s) + 1.3);
    if (Math.hypot(r.x - x, r.z - z) > reach) continue;
    blownRocks.add(key);
    useGame.getState().discover(`rk:${key}`);
    synced = (useGame.getState().seenItems ?? []).length;
    if (SECRET_AT.has(key)) secret = true;
  }
  if (secret) {
    sfx.grind();
    sfx.secret();
    live.listen = "The ground gives way.";
  }
}

/**
 * Run 155 GROTTO (Payton): every rock bombs, a few hide a black hole. Each hole drops him into its own cave:
 * a comic heap of coins and hearts to the ceiling, an empty echoing room, or a room with an off-colour cracked
 * wall to bomb, with a Reviver (a glowing heart that refills every heart and can be bottled) or a heart behind.
 */
export type GrottoKind = "pile" | "wall" | "empty";
export const GROTTO_KINDS: GrottoKind[] = ["pile", "wall", "empty", "pile", "empty", "wall"];
/** What's behind each wall: index 1 a Reviver, index 5 the heart container the old hole gave. */
const BEHIND: Record<number, "reviver" | "container"> = { 1: "reviver", 5: "container" };
/** How the rock above gives itself away: 0 a crack, 1 an off colour, 2 a ring of small stones. */
export const holeTell = (i: number) => i % 3;

export const GROTTO = { x: 3600, z: 3600 };
const CEIL = 4.6;
/** The ground height the hero stands at in the grotto realm (the room is built on it). */
const FLOOR_Y = heightAt(GROTTO.x, GROTTO.z);
const WALL_Z = 7.7;

const holeKey = (i: number) => {
  const r = SECRET_HOLES[i];
  return r ? rockKey(r.x, r.z) : "";
};
const q = (id: string) => useGame.getState().quests?.[id] ?? 0;
export const wallOpen = (i: number) => q(`gw:${holeKey(i)}`) > 0;

function grottoBlast(x: number, z: number) {
  if (live.realm !== "grotto") return;
  const i = live.grottoIdx;
  if (GROTTO_KINDS[i] !== "wall" || wallOpen(i)) return;
  if (Math.abs(x - GROTTO.x) > 2.6 || z < GROTTO.z + WALL_Z - 2.6) return;
  useGame.getState().setQuest(`gw:${holeKey(i)}`, 1);
  secretFound(`gw:${holeKey(i)}`);
  sfx.grind();
  sfx.secret();
  live.trauma = Math.min(1, live.trauma + 0.5);
  live.listen = "The wall falls in.";
  wallTick++;
}
let wallTick = 0;

export function collideGrotto(nx: number, nz: number) {
  if (live.realm !== "grotto") return null;
  const i = live.grottoIdx;
  const x0 = GROTTO.x - 6;
  const x1 = GROTTO.x + 6;
  const z0 = GROTTO.z - 5;
  const open = GROTTO_KINDS[i] === "wall" && wallOpen(i);
  const inGap = Math.abs(nx - GROTTO.x) < 1.25;
  const z1 = open && inGap ? GROTTO.z + 11 : GROTTO.z + 7;
  let x = nx;
  let z = nz;
  if (z > GROTTO.z + 7.2 && open) {
    // In the alcove: its own narrow sides.
    if (x < GROTTO.x - 1.25) x = GROTTO.x - 1.25;
    if (x > GROTTO.x + 1.25) x = GROTTO.x + 1.25;
  }
  if (x < x0) x = x0;
  if (x > x1) x = x1;
  if (z > z1) z = z1;
  if (z < z0 && Math.abs(x - GROTTO.x) > 1.2) z = z0;
  if (x === nx && z === nz) return null;
  return { x, z };
}

function Hole({ r }: { r: RockSpot }) {
  const y = heightAt(r.x, r.z);
  return (
    <group position={[r.x, y, r.z]}>
      {/* Pitch black: an unlit pit you can't see the bottom of. */}
      <mesh position={[0, -1.6, 0]}>
        <cylinderGeometry args={[1.08, 0.9, 3.4, 12, 1, true]} />
        <meshBasicMaterial color="#000000" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, -2.6, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[1.1, 12]} />
        <meshBasicMaterial color="#000000" />
      </mesh>
      {/* The mouth itself: flat black laid over the grass, so it reads as a hole from any angle. */}
      <mesh position={[0, 0.045, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={2}>
        <circleGeometry args={[1.02, 14]} />
        <meshBasicMaterial color="#000000" polygonOffset polygonOffsetFactor={-2} />
      </mesh>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[1.0, 1.5, 12]} />
        {lamb("#7a5a3a", { kind: "dirt" })}
      </mesh>
    </group>
  );
}

const rand = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** The heap: coins and hearts piled up to the ceiling, which spill flat across the floor when he dives in. */
function Pile({ at, done, onTake }: { at: [number, number, number]; done: boolean; onTake: () => void }) {
  const N = 520;
  const H = 90;
  const coins = useRef<THREE.InstancedMesh>(null);
  const hearts = useRef<THREE.InstancedMesh>(null);
  const spill = useRef(done ? 2 : -1);
  const pts = useMemo(() => {
    const mk = (n: number, seed: number) =>
      Array.from({ length: n }, (_, k) => {
        const h = Math.pow(rand(k + seed), 0.75) * (CEIL - 0.1);
        const rr = (1 - h / CEIL) * 3.1 * Math.sqrt(rand(k * 3.3 + seed + 9)) + 0.05;
        const a = rand(k * 7.7 + seed) * Math.PI * 2;
        const fa = a + (rand(k + seed + 2) - 0.5) * 0.6;
        const fr = 1.5 + rand(k * 1.9 + seed) * 4.2;
        return { x: Math.cos(a) * rr, y: h, z: Math.sin(a) * rr, fx: Math.cos(fa) * fr, fz: Math.sin(fa) * fr * 0.8 - 1.2, rx: rand(k + 4) * 6, ry: rand(k + 5) * 6 };
      });
    return { c: mk(N, 0), h: mk(H, 50) };
  }, []);
  const o = useMemo(() => new THREE.Object3D(), []);
  const put = (m: THREE.InstancedMesh | null, list: typeof pts.c, u: number, flat: number) => {
    if (!m) return;
    list.forEach((p, k) => {
      const e = Math.min(1, Math.max(0, u * 1.4 - rand(k + 11) * 0.4));
      const arc = Math.sin(e * Math.PI) * 1.2;
      o.position.set(p.x + (p.fx - p.x) * e, p.y * (1 - e) * (1 - e) + arc + flat * e, p.z + (p.fz - p.z) * e);
      o.rotation.set(p.rx * (1 - e) + (Math.PI / 2) * e * (m === coins.current ? 1 : 0), p.ry, 0);
      o.updateMatrix();
      m.setMatrixAt(k, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  };
  const posed = useRef(-2);
  useFrame((_, dt) => {
    if (live.realm !== "grotto") return;
    if (spill.current < 0 && Math.hypot(live.x - (GROTTO.x + at[0]), live.z - (GROTTO.z + at[2])) < 3.4) {
      spill.current = 0;
      onTake();
    }
    if (spill.current >= 0 && spill.current < 1) spill.current = Math.min(1, spill.current + dt / 1.3);
    const u = spill.current < 0 ? 0 : Math.min(1, spill.current);
    if (u === posed.current) return;
    posed.current = u;
    put(coins.current, pts.c, u, 0.03);
    put(hearts.current, pts.h, u, 0.12);
  });
  return (
    <group position={at}>
      <instancedMesh ref={coins} args={[undefined, undefined, N]} frustumCulled={false}>
        <cylinderGeometry args={[0.16, 0.16, 0.04, 10]} />
        <meshStandardMaterial color="#f2c23a" emissive="#5a3a00" metalness={0.6} roughness={0.35} />
      </instancedMesh>
      <instancedMesh ref={hearts} args={[undefined, undefined, H]} frustumCulled={false} scale={1}>
        <primitive object={heartGeoSmall} attach="geometry" />
        <meshStandardMaterial color="#ff3a5c" emissive="#8a0a24" roughness={0.4} />
      </instancedMesh>
    </group>
  );
}
const heartGeoSmall = (() => {
  const g = heartShape.clone();
  g.scale(0.42, 0.42, 0.42);
  g.center();
  return g;
})();

/** The Reviver: a glowing heart that floats and sparkles. Touch it for every heart; swing a bottle to catch it. */
function Reviver({ at }: { at: [number, number, number] }) {
  const g = useRef<THREE.Group>(null);
  const halo = useRef<THREE.MeshBasicMaterial>(null);
  const sparks = useRef<THREE.Group>(null);
  const lit = useRef<THREE.PointLight>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const here = live.reviver;
    if (!g.current) return;
    g.current.visible = Boolean(here);
    if (lit.current) lit.current.intensity = here ? 6 + Math.sin(t * 5) * 1.5 : 0;
    if (!here) return;
    here.y = at[1] + Math.sin(t * 2.2) * 0.18;
    g.current.position.set(at[0], here.y, at[2]);
    g.current.rotation.y = t * 1.6;
    if (halo.current) halo.current.opacity = 0.4 + Math.sin(t * 7) * 0.12;
    if (sparks.current) {
      sparks.current.rotation.y = -t * 2.4;
      sparks.current.children.forEach((c, k) => (c.position.y = Math.sin(t * 3 + k * 1.7) * 0.45));
    }
    if (live.reviveT > 0) return;
    if (Math.hypot(live.x - (GROTTO.x + at[0]), live.z - (GROTTO.z + at[2])) < 0.85) {
      live.reviver = null;
      useGame.getState().healAll();
      sfx.fairy();
      sfx.heal();
      live.heroFlash = 1;
      live.listen = "A Reviver! Every heart is full.";
    }
  });
  return (
    <group>
      <pointLight ref={lit} position={[at[0], at[1], at[2]]} color="#ffb0d0" distance={9} decay={1.6} />
      <group ref={g}>
        <mesh geometry={heartShape} position={[0, 0, -0.08]} scale={0.62}>
          <meshStandardMaterial color="#ffd0e0" emissive="#ff5a9a" emissiveIntensity={2.2} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.7, 16, 12]} />
          <meshBasicMaterial ref={halo} color="#ffc0dc" transparent opacity={0.4} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
        <group ref={sparks}>
          {Array.from({ length: 8 }, (_, k) => (
            <mesh key={k} position={[Math.cos(k * 0.785) * 0.8, 0, Math.sin(k * 0.785) * 0.8]}>
              <octahedronGeometry args={[0.06, 0]} />
              <meshBasicMaterial color="#fff6c0" />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}

/** The heart container behind wall 5 (same quest id the old hole used, so a save that has it keeps it). */
function Container({ at, i }: { at: [number, number, number]; i: number }) {
  const id = `hr:${holeKey(i)}`;
  const g = useRef<THREE.Group>(null);
  const [got, setGot] = useState(q(id) > 0);
  useFrame(({ clock }) => {
    if (got || !g.current) return;
    g.current.rotation.y = clock.elapsedTime * 1.4;
    g.current.position.y = at[1] + Math.sin(clock.elapsedTime * 2) * 0.1;
    if (live.realm !== "grotto") return;
    if (Math.hypot(live.x - (GROTTO.x + at[0]), live.z - (GROTTO.z + at[2])) > 0.9) return;
    useGame.getState().setQuest(id, 1);
    secretFound(id);
    setGot(true);
    if (useGame.getState().grantHeartContainer(id)) {
      revealItem("container", true);
      sfx.heart();
      sfx.secret();
      live.listen = "A heart, hidden behind the wall.";
    } else {
      payOnce(`bombRocks#1:${i}`, 20);
      sfx.chest();
      live.listen = "Coins. The heart was already yours.";
    }
  });
  if (got) return null;
  return (
    <group ref={g} position={at}>
      <mesh geometry={heartShape} position={[0, 0, -0.08]} scale={0.8}>
        <meshStandardMaterial color="#ff2a4a" emissive="#a0102a" emissiveIntensity={0.8} />
      </mesh>
    </group>
  );
}

const STONE = "#6e5a4a";
/** Lumpy cave walls: a ring of big flattened stones so the room isn't a box. */
function CaveShell() {
  const lumps = useMemo(() => {
    const out: { p: [number, number, number]; s: [number, number, number]; r: number }[] = [];
    for (let k = 0; k < 34; k++) {
      const side = k % 4;
      const u = rand(k * 2.3) * 2 - 1;
      const h = 0.6 + rand(k * 5.1) * 3.4;
      const sz = 1.0 + rand(k * 1.7) * 1.2;
      let p: [number, number, number];
      if (side === 0) p = [-6.2, h, 1 + u * 6.6];
      else if (side === 1) p = [6.2, h, 1 + u * 6.6];
      else if (side === 2) p = [u * 6, h, WALL_Z + 0.4];
      else p = [u * 6, h, -5.4];
      if (side === 2 && Math.abs(p[0]) < 2.2) continue;
      if (side === 3 && Math.abs(p[0]) < 1.8) continue;
      out.push({ p, s: [sz, sz * 0.8, sz], r: rand(k) * 3 });
    }
    return out;
  }, []);
  return (
    <>
      {lumps.map((l, k) => (
        <mesh geometry={rockGeo(0.8)} key={k} position={l.p} scale={l.s} rotation={[l.r, l.r * 0.6, 0]}>
          {lamb(k % 3 ? STONE : "#5e4c3e")}
        </mesh>
      ))}
    </>
  );
}

export function GrottoRoom() {
  const ref = useRef<THREE.Group>(null);
  const [idx, setIdx] = useState(-1);
  const [tick, setTick] = useState(0);
  const echoed = useRef(-1);
  const seenWall = useRef(0);
  useFrame(() => {
    if (seenWall.current !== wallTick) {
      seenWall.current = wallTick;
      setTick((n) => n + 1);
    }
    if (ref.current) ref.current.visible = live.realm === "grotto";
    if (live.realm === "grotto" && live.grottoFall === 2 && !live.realmWarp && live.grounded) {
      live.grottoFall = 0;
      sfx.thud();
      sfx.land();
      live.trauma = Math.min(1, live.trauma + 0.45);
    }
    if (live.realm === "grotto" && live.grottoIdx !== idx) setIdx(live.grottoIdx);
    if (live.realmWarp || live.roomWarp || live.house || live.gateCross) return;
    if (!live.realm || live.realm === "surface") {
      for (let i = 0; i < SECRET_HOLES.length; i++) {
        const r = SECRET_HOLES[i]!;
        if (!rockGone(r.x, r.z)) continue;
        if (Math.hypot(live.x - r.x, live.z - r.z) > 0.82) continue;
        // He drops into the black: a falling whoosh, a fade, and he lands in the cave from the ceiling hole.
        live.grottoBack = { x: r.x, z: r.z };
        live.grottoIdx = i;
        live.grottoFall = 1;
        const k = GROTTO_KINDS[i];
        live.reviver = k === "wall" && BEHIND[i] === "reviver" ? { x: GROTTO.x, y: 1.2, z: GROTTO.z + 9.6 } : null;
        echoed.current = -1;
        sfx.wind();
        sfx.dive();
        beginRealm("grotto", "", GROTTO.x, GROTTO.z + 0.8, 0);
        return;
      }
      return;
    }
    if (live.realm !== "grotto") return;
    if (live.grottoFall === 0 && echoed.current !== live.grottoIdx) {
      echoed.current = live.grottoIdx;
      const k = GROTTO_KINDS[live.grottoIdx];
      if (k === "empty") {
        sfx.echo();
        live.listen = "Empty. Your footsteps echo.";
      } else if (k === "wall" && !wallOpen(live.grottoIdx)) live.listen = "One wall looks different.";
    }
    if (Math.hypot(live.x - GROTTO.x, live.z - (GROTTO.z - 3.2)) < 1.15) {
      const back = live.grottoBack ?? { x: GROTTO.x, z: GROTTO.z };
      live.grottoPop = 7;
      live.reviver = null;
      live.grottoIdx = -1;
      beginRealm("surface", "", back.x + 1.6, back.z, 0);
    }
  });
  const kind = GROTTO_KINDS[idx];
  const key = holeKey(idx);
  const open = kind === "wall" && wallOpen(idx);
  void tick;
  return (
    <group ref={ref} position={[GROTTO.x, FLOOR_Y, GROTTO.z]}>
      <ambientLight intensity={0.25} color="#ffe2b0" />
      <mesh position={[0, -0.2, 1]} receiveShadow>
        <boxGeometry args={[12.6, 0.4, 14]} />
        {lamb("#5e4a3c", { kind: "dirt" })}
      </mesh>
      <mesh position={[0, CEIL + 0.2, 1]}>
        <boxGeometry args={[12.6, 0.4, 14]} />
        {lamb("#3a2c22")}
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 6.5, CEIL / 2, 1]}>
          <boxGeometry args={[0.6, CEIL + 0.4, 14]} />
          {lamb(STONE, { kind: "stone", flat: true })}
        </mesh>
      ))}
      <mesh position={[0, CEIL / 2, -6]}>
        <boxGeometry args={[13, CEIL + 0.4, 0.6]} />
        {lamb(STONE, { kind: "stone", flat: true })}
      </mesh>
      <CaveShell />
      {/* The far wall: whole, or with an off-colour cracked plug to bomb, or blown open to an alcove. */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 4, CEIL / 2, WALL_Z + 0.3]}>
          <boxGeometry args={[5.4, CEIL + 0.4, 0.6]} />
          {lamb(STONE, { kind: "stone", flat: true })}
        </mesh>
      ))}
      {/* Backing stone, so no gap in the far wall ever shows the sky. */}
      <mesh position={[0, CEIL / 2, open ? WALL_Z + 4.4 : WALL_Z + 0.9]}>
        <boxGeometry args={[13, CEIL + 0.6, 0.4]} />
        {lamb("#4e3e32")}
      </mesh>
      {open && (
        <mesh position={[0, CEIL / 2 + 1.6, WALL_Z + 2]}>
          <boxGeometry args={[13, 1.8, 4.6]} />
          {lamb("#4e3e32")}
        </mesh>
      )}
      {kind !== "wall" && (
        <mesh position={[0, CEIL / 2, WALL_Z + 0.3]}>
          <boxGeometry args={[2.8, CEIL + 0.4, 0.6]} />
          {lamb(STONE, { kind: "stone", flat: true })}
        </mesh>
      )}
      {kind === "wall" && !open && (
        <group position={[0, 1.5, WALL_Z]}>
          <mesh>
            <boxGeometry args={[2.8, 3, 0.7]} />
            {lamb("#a58660", { kind: "stone", flat: true })}
          </mesh>
          <group position={[0, 0, -0.38]} rotation={[-Math.PI / 2, 0, 0]}>
            <RockCrack r={1.25} tilt={0.4} w={0.09} />
          </group>
          <mesh position={[0, 2.4, 0]}>
            <boxGeometry args={[2.8, 1.8, 0.6]} />
            {lamb(STONE, { kind: "stone", flat: true })}
          </mesh>
        </group>
      )}
      {kind === "wall" && open && (
        <group>
          <mesh position={[0, CEIL - 1.2, WALL_Z + 0.3]}>
            <boxGeometry args={[2.8, 2.4, 0.6]} />
            {lamb(STONE, { kind: "stone", flat: true })}
          </mesh>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[s * 1.75, 1.6, WALL_Z + 2]}>
              <boxGeometry args={[0.5, 3.2, 3.8]} />
              {lamb("#5e4c3e", { kind: "stone", flat: true })}
            </mesh>
          ))}
          <mesh position={[0, 1.6, WALL_Z + 3.9]}>
            <boxGeometry args={[3.6, 3.2, 0.5]} />
            {lamb("#5e4c3e", { kind: "stone", flat: true })}
          </mesh>
          <mesh position={[0, -0.2, WALL_Z + 2]}>
            <boxGeometry args={[3.8, 0.4, 4.4]} />
            {lamb("#5e4a3c", { kind: "dirt" })}
          </mesh>
          <mesh position={[0, 3.3, WALL_Z + 2]}>
            <boxGeometry args={[3.6, 0.3, 3.8]} />
            {lamb("#3a2c22")}
          </mesh>
          {[0, 1, 2, 3, 4].map((k) => (
            <mesh key={k} position={[(rand(k) - 0.5) * 2.4, 0.15, WALL_Z - 0.6 - rand(k + 3) * 1.4]} scale={0.2 + rand(k + 7) * 0.25}>
              <dodecahedronGeometry args={[1, 0]} />
              {lamb("#a58660")}
            </mesh>
          ))}
          {BEHIND[idx] === "reviver" && <Reviver at={[0, 1.2, 9.6]} />}
          {BEHIND[idx] === "container" && <Container key={key} at={[0, 1.1, 9.6]} i={idx} />}
        </group>
      )}
      {kind === "pile" && (
        <Pile
          key={key}
          at={[0, 0, 5.0]}
          done={q(`gp:${key}`) > 0}
          onTake={() => {
            if (q(`gp:${key}`) > 0) return;
            const g = useGame.getState();
            g.setQuest(`gp:${key}`, 1);
            secretFound(`gp:${key}`);
            g.addCoins(idx === 0 ? 50 : 35);
            g.healAll();
            sfx.coinPile();
            sfx.heart();
            live.trauma = Math.min(1, live.trauma + 0.3);
            live.listen = "Coins and hearts, everywhere!";
            setTick((n) => n + 1);
          }}
        />
      )}
      {/* The shaft he fell down: a dim column of daylight from the hole above. */}
      <mesh position={[0, CEIL - 0.6, 0.8]}>
        <cylinderGeometry args={[0.9, 1.4, 1.4, 10, 1, true]} />
        <meshBasicMaterial color="#1a120c" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, CEIL / 2, 0.8]}>
        <cylinderGeometry args={[0.85, 1.35, CEIL, 10, 1, true]} />
        <meshBasicMaterial color="#fff2c4" transparent opacity={0.12} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      {/* The way out: a bright beam to stand in. */}
      <mesh position={[0, CEIL / 2, -3.2]}>
        <cylinderGeometry args={[0.45, 0.9, CEIL, 8, 1, true]} />
        <meshBasicMaterial color="#fff2c4" transparent opacity={0.5} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <pointLight position={[0, CEIL - 0.4, 1]} intensity={9} distance={16} decay={1.4} color="#ffd9a0" />
    </group>
  );
}

export function collideRockHoles(_nx: number, _nz: number): { x: number; z: number } | null {
  return null;
}

export function BombRocks() {
  const [tick, setTick] = useState(0);
  const cell = useRef("");
  useFrame(() => {
    syncBlownRocks();
    const key = `${Math.round(live.x / 16)}:${Math.round(live.z / 16)}:${blownRocks.size}`;
    if (key !== cell.current) {
      cell.current = key;
      setTick((n) => n + 1);
    }
  });
  void tick;
  return (
    <group>
      {ROCKS.map((r, i) => {
        if (rockGone(r.x, r.z)) return null;
        if (Math.hypot(r.x - live.x, r.z - live.z) > 110) return null;
        const y = heightAt(r.x, r.z);
        const h = SECRET_INDEX.get(rockKey(r.x, r.z));
        const tell = h === undefined ? -1 : holeTell(h);
        // Look pass run301: grey-brown boulder-scale stone (not the cliff shader's green turf wash).
        // Tells stay readable. Dirt clods and grass tufts sell the seated base. Collision is unchanged.
        const tints = ["#8e8778", "#94897c", "#7a746c", "#9a8f80", "#837c70", "#8a8074"];
        const tint = tell === 1 ? "#9c8462" : tints[i % tints.length]!;
        const geo = rockGeo(1, i % 6);
        const mat = fieldRockMaterial(tint);
        const rad = rockRadius(r.s);
        const tuftGeo = grassClumpGeo();
        const dirtMat = fieldRockMaterial("#5c4e3a");
        return (
          <group key={rockKey(r.x, r.z)}>
            <group position={[r.x, y + 0.18 * r.s, r.z]} rotation={[0.08, r.r, 0.04]} scale={[r.s * 0.78, r.s * 0.72, r.s * 0.84]}>
              <mesh geometry={geo} material={mat} castShadow={r.s > 1} receiveShadow />
              {tell === 0 && (
                <>
                  <RockCrack r={0.7} tilt={r.k * 2.4} w={0.075} />
                  <RockCrack r={0.71} tilt={r.k * 2.4 + 1.3} w={0.028} from={0.38} to={0.72} steps={4} />
                </>
              )}
              {tell === 1 && (
                <mesh geometry={rockGeo(1, 4)} material={fieldRockMaterial("#6a5a3e")} position={[0, 0.48, 0]} rotation={[0.15, r.r, 0.1]} scale={[0.42, 0.12, 0.38]} />
              )}
              {[0, 1, 2].map((j) => {
                const a = r.k * 5.1 + j * 2.2;
                return (
                  <mesh key={j} geometry={rockGeo(1, (i + j + 2) % 6)} material={mat} position={[Math.cos(a) * 0.95, -0.34, Math.sin(a) * 0.95]} rotation={[a, a * 0.7, 0]} scale={0.08 + j * 0.025} />
                );
              })}
            </group>
            <mesh geometry={rockGeo(1, (i + 3) % 6)} material={dirtMat} position={[r.x, y + 0.03, r.z]} rotation={[0.04, r.r, 0.02]} scale={[rad * 1.22, 0.08, rad * 1.12]} receiveShadow />
            {[0, 1, 2, 3].map((j) => {
              const a = r.k * 4.3 + j * 1.65;
              const d = rad * (1.02 + (j % 2) * 0.16);
              return (
                <mesh key={`t${j}`} geometry={tuftGeo} position={[r.x + Math.cos(a) * d, y + 0.015, r.z + Math.sin(a) * d]} rotation={[0, a, 0]} scale={0.9 + (j % 3) * 0.18}>
                  {lamb("#4a7a32")}
                </mesh>
              );
            })}
            {tell === 2 &&
              Array.from({ length: 8 }, (_, j) => {
                const a = j * 0.785 + r.r;
                const d = rockRadius(r.s) + 1.0;
                const px = r.x + Math.cos(a) * d;
                const pz = r.z + Math.sin(a) * d;
                return (
                  <mesh geometry={rockGeo(1)} key={j} position={[px, heightAt(px, pz) + 0.12, pz]} rotation={[a, a * 1.3, 0]} scale={[0.32, 0.24, 0.3]}>
                    {lamb("#a88a6b")}
                  </mesh>
                );
              })}
          </group>
        );
      })}
      {SECRET_HOLES.map((r) => (rockGone(r.x, r.z) ? <Hole key={rockKey(r.x, r.z)} r={r} /> : null))}
    </group>
  );
}
const SECRET_INDEX = new Map(SECRET_HOLES.map((r, i) => [rockKey(r.x, r.z), i]));

/**
 * NUM-245: weapon hits break rocks now that bombs are gone (3 normal hits, or one spear-flurry strike).
 * Called every frame from the player loop. Also opens the cracked wall inside a grotto.
 */
export function smashRocksTick() {
  syncBlownRocks();
  if (live.realm === "grotto") {
    const i = live.grottoIdx;
    if (GROTTO_KINDS[i] === "wall" && !wallOpen(i) && smashHit(`gw:${holeKey(i)}`, GROTTO.x, GROTTO.z + WALL_Z, 2.8).broke) {
      grottoSmash(i);
    }
  }
  if (live.house) return;
  for (const r of ROCKS) {
    const key = rockKey(r.x, r.z);
    if (blownRocks.has(key)) continue;
    if (Math.hypot(r.x - live.x, r.z - live.z) > 6) continue;
    const res = smashHit(`rock:${key}`, r.x, r.z, Math.max(1.75, rockRadius(r.s) + 1.3));
    if (res.broke) {
      blownRocks.add(key);
      useGame.getState().discover(`rk:${key}`);
      synced = (useGame.getState().seenItems ?? []).length;
      sfx.grind();
      if (SECRET_AT.has(key)) {
        sfx.secret();
        live.listen = "The ground gives way.";
      } else live.listen = live.listen || "The rock breaks apart.";
    } else if (res.hit) {
      sfx.material?.("stone", true);
    }
  }
}

function grottoSmash(i: number) {
  useGame.getState().setQuest(`gw:${holeKey(i)}`, 1);
  secretFound(`gw:${holeKey(i)}`);
  sfx.grind();
  sfx.secret();
  live.trauma = Math.min(1, live.trauma + 0.5);
  live.listen = "The wall falls in.";
  wallTick++;
}
