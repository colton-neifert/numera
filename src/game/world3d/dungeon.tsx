import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { WorldId } from "../types";
import { isDungeon, isDeepDungeon, WORLD_TINT, heightAt } from "./field";
import { useGame } from "../store";
import { live } from "./live";
import { sfx } from "../audio";
import { DUNGEON_ROOM, HALL_HALF, dungeonRoomCount, dungeonSpan, lastRoomZ, roomCenters, roomZ, splitZ, cavernWalls } from "./dungeonLayout";
import { CavernRooms } from "./cavernDungeon";
import { Near } from "./nearMount";

export type Wall = { x: number; z: number; w: number; d: number };

export { DUNGEON_ROOM, lastRoomZ, roomZ } from "./dungeonLayout";

function splitDoor(z: number): Wall[] {
  const gap = 4.3;
  const outer = HALL_HALF;
  const w = outer - gap;
  const cx = (outer + gap) * 0.5;
  return [
    { x: -cx, z, w, d: 1.18 },
    { x: cx, z, w, d: 1.18 },
  ];
}

function chainWalls(rooms: number): Wall[] {
  const zMax = 28.4;
  const zMin = zMax - rooms * DUNGEON_ROOM;
  const mid = (zMax + zMin) * 0.5;
  const depth = zMax - zMin;
  const walls: Wall[] = [
    { x: 0, z: zMax, w: HALL_HALF * 2 + 2, d: 1.35 },
    { x: 0, z: zMin, w: HALL_HALF * 2 + 2, d: 1.35 },
    { x: HALL_HALF, z: mid, w: 1.35, d: depth + 2 },
    { x: -HALL_HALF, z: mid, w: 1.35, d: depth + 2 },
  ];
  for (let i = 0; i < rooms - 1; i++) walls.push(...splitDoor(splitZ(i)));
  return walls;
}

const WALLS = new Map<number, Wall[]>();

function wallsFor(rooms: number) {
  let w = WALLS.get(rooms);
  if (!w) {
    w = chainWalls(rooms);
    WALLS.set(rooms, w);
  }
  return w;
}

export function dungeonWalls(world: WorldId): Wall[] {
  if (!isDungeon(world)) return [];
  if (world === "cavern") return cavernWalls();
  return wallsFor(dungeonRoomCount(world));
}

export function dungeonBounds(world?: WorldId): { x: number; zMin: number; zMax: number } {
  if (world && isDungeon(world)) return dungeonSpan(world);
  return { x: 39.4, zMin: -43.2, zMax: 35.2 };
}

function shoveWall(x: number, z: number, w: Wall, rad: number): { x: number; z: number } | null {
  const hx = w.w * 0.5 + rad;
  const hz = w.d * 0.5 + rad;
  const dx = x - w.x;
  const dz = z - w.z;
  if (Math.abs(dx) >= hx || Math.abs(dz) >= hz) return null;
  const ox = hx - Math.abs(dx);
  const oz = hz - Math.abs(dz);
  if (ox < oz) return { x: w.x + Math.sign(dx || 1) * hx, z };
  return { x, z: w.z + Math.sign(dz || 1) * hz };
}

export function collideWalls(walls: Wall[], x: number, z: number, rad = 0.78): boolean {
  for (const w of walls) {
    const hx = w.w * 0.5 + rad;
    const hz = w.d * 0.5 + rad;
    if (Math.abs(x - w.x) < hx && Math.abs(z - w.z) < hz) return true;
  }
  return false;
}

export function clampDungeon(x: number, z: number, world?: WorldId): { x: number; z: number } {
  if (world === "keep") {
    const r = 15.4;
    const d = Math.hypot(x, z);
    if (d > r) {
      x *= r / d;
      z *= r / d;
    }
    return { x, z };
  }
  const b = dungeonBounds(world);
  let nx = Math.max(-b.x, Math.min(b.x, x));
  let nz = Math.max(b.zMin, Math.min(b.zMax, z));
  const walls = world ? dungeonWalls(world) : [];
  for (const w of walls) {
    const hit = shoveWall(nx, nz, w, 0.72);
    if (hit) {
      nx = hit.x;
      nz = hit.z;
    }
  }
  return { x: nx, z: nz };
}

export function dungeonCam(nx: number, nz: number, ny: number, world?: WorldId): { x: number; y: number; z: number } {
  let cx = 0;
  let cz = 13.05;
  if (world && isDungeon(world)) {
    const rooms = roomCenters(dungeonRoomCount(world));
    cz = rooms[0]!;
    for (const r of rooms) {
      if (nz < r + DUNGEON_ROOM * 0.45) cz = r;
    }
  } else {
    if (nz <= -8.05) cz = -16.15;
    else if (nz <= 6.15) cz = -1.05;
  }
  if (Math.abs(nx) > 8.2) cx = Math.sign(nx) * 10.4;
  return { x: cx, y: ny + 8.4, z: cz };
}

export function DungeonShell({ worldId }: { worldId: WorldId }) {
  if (!isDungeon(worldId)) return null;
  const tint = WORLD_TINT[worldId];
  const cave = worldId === "cavern";
  const torch =
    worldId === "lake"
      ? "#60a8e0"
      : worldId === "crater"
        ? "#e07030"
        : worldId === "grave"
          ? "#8878c0"
          : worldId === "echo" || worldId === "vault"
            ? "#a070d0"
            : worldId === "marsh" || worldId === "fen"
              ? "#40a090"
              : worldId === "waste"
                ? "#e0c060"
                : worldId === "grove" || worldId === "ridge"
                  ? "#50a048"
                  : worldId === "spire"
                    ? "#8090a8"
                    : worldId === "hollow"
                      ? "#e07030"
                      : cave
                        ? "#c88850"
                        : "#e08840";
  const floor = cave
    ? "#3a322c"
    : worldId === "marsh" || worldId === "fen"
      ? "#1a3a32"
      : worldId === "crater" || worldId === "hollow"
        ? "#2a1410"
        : worldId === "grave"
          ? "#3a3f4c"
          : worldId === "lake"
            ? "#1a3848"
            : tint.grass;
  const wall = cave ? "#4a4038" : iWall(worldId, tint);
  const ceil = cave ? "#1c1814" : "#1a1410";
  const rooms = dungeonRoomCount(worldId);
  const depth = rooms * DUNGEON_ROOM;
  const floorZ = 28.4 - depth * 0.5;
  const floorW = worldId === "cavern" ? 148 : HALL_HALF * 2 + 8;
  const floorSize: [number, number] = [floorW, depth + 24];
  const centers = roomCenters(rooms);
  const walls = dungeonWalls(worldId);
  return (
    <group>
      <mesh position={[0, -0.02, floorZ]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={floorSize} />
        {darkWorld(worldId) ? (
          <meshLambertMaterial color={floor} map={flagstones(floorSize[0] / 5, floorSize[1] / 5)} />
        ) : (
          <meshLambertMaterial color={floor} />
        )}
      </mesh>
      <mesh position={[0, 11.4, floorZ]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={floorSize} />
        <meshLambertMaterial color={ceil} />
      </mesh>
      {walls.map((w, i) => (
        <mesh key={i} position={[w.x, 4.4, w.z]} castShadow receiveShadow>
          <boxGeometry args={[w.w, 9.0, w.d]} />
          <meshLambertMaterial color={i < 4 ? wall : worldId === "cavern" || darkWorld(worldId) ? wall : floor} />
        </mesh>
      ))}
      {worldId === "cavern" ? (
        <CavernRooms />
      ) : (
        <>
          {centers.map((z, i) => (
            <RoomDress key={i} worldId={worldId} z={z} i={i} tint={tint} cave={cave} />
          ))}
          {[-HALL_HALF + 2.2, HALL_HALF - 2.2].map((x) =>
            centers.map((z) => <Torch key={`${x}-${z}`} x={x} z={z} color={torch} />),
          )}
        </>
      )}
      {cave && worldId !== "cavern" ? <CaveDripsLive /> : null}
      <DungeonFill color={torch} />
      <ambientLight
        intensity={
          worldId === "cavern"
            ? 0.22
            : worldId === "grave" || worldId === "spire"
              ? 0.18
              : worldId === "crater" || worldId === "hollow"
                ? 0.28
                : worldId === "lake" || worldId === "marsh" || worldId === "fen"
                  ? 0.38
                  : cave
                    ? 0.28
                    : 0.55
        }
        color={
          worldId === "crater" || worldId === "hollow"
            ? "#c87840"
            : worldId === "lake" || worldId === "marsh" || worldId === "fen"
              ? "#a8d0d8"
              : worldId === "grave" || worldId === "spire"
                ? "#6878a0"
                : cave
                  ? "#c8b090"
                  : "#f0e4c8"
        }
      />
      <hemisphereLight
        args={[
          torch,
          worldId === "crater" || worldId === "hollow" ? "#1a0804" : cave ? "#1a1410" : "#2a2018",
          worldId === "cavern"
            ? 0.38
            : worldId === "grave" || worldId === "spire"
              ? 0.28
              : cave
                ? 0.42
                : 0.85,
        ]}
      />
    </group>
  );
}

function DungeonFill({ color }: { color: string }) {
  const ref = useRef<THREE.PointLight>(null);
  useFrame(() => {
    if (!ref.current) return;
    ref.current.position.set(live.x, live.y + 2.15, live.z);
  });
  return <pointLight ref={ref} color={color} intensity={2.4} distance={16} decay={2} />;
}

function RoomDress({
  worldId,
  z,
  i,
  tint,
  cave,
}: {
  worldId: WorldId;
  z: number;
  i: number;
  tint: { grass: string; leaf: string };
  cave: boolean;
}) {
  const side = i % 2 ? 1 : -1;
  const px = side * 22;
  const water = worldId === "lake" || worldId === "marsh" || worldId === "fen";
  const fire = worldId === "crater" || worldId === "hollow";
  const dark = worldId === "grave" || worldId === "spire" || worldId === "echo" || worldId === "vault";
  return (
    <group>
      <mesh position={[px, 8.2, z + 8]} rotation={[Math.PI, 0, 0]} castShadow>
        <coneGeometry args={[0.34 + (i % 3) * 0.08, 1.6 + (i % 2) * 0.5, 7]} />
        <meshLambertMaterial color={fire ? "#3a2018" : water ? "#3a5a48" : cave ? "#5a4e42" : tint.leaf} />
      </mesh>
      {cave ? (
        <mesh position={[-px * 0.4, 0.03, z - 6]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[1.4, 12]} />
          <meshLambertMaterial color="#1e62c4" transparent opacity={0.72} />
        </mesh>
      ) : null}
      {/* Water dungeons: moss, wet stone, pools — green-blue identity. */}
      {water ? (
        <group>
          <mesh position={[px * 0.35, 0.03, z - 4]} rotation={[-Math.PI / 2, 0, 0.2]} receiveShadow>
            <circleGeometry args={[1.85, 14]} />
            <meshLambertMaterial color="#1a4860" transparent opacity={0.78} />
          </mesh>
          <mesh position={[-px * 0.55, 0.025, z + 3]} rotation={[-Math.PI / 2, 0, -0.3]} receiveShadow>
            <circleGeometry args={[1.15, 12]} />
            <meshLambertMaterial color="#246858" transparent opacity={0.65} />
          </mesh>
          {/* Moss patches on the wall face. */}
          {[0.4, 1.1, 1.9].map((h, k) => (
            <mesh key={k} position={[side * (HALL_HALF - 0.35), h + (i % 2) * 0.3, z + k * 2.4 - 2]} castShadow>
              <boxGeometry args={[0.18, 0.55 + (k % 2) * 0.25, 0.9]} />
              <meshLambertMaterial color={k % 2 ? "#2a6a40" : "#3a8a52"} />
            </mesh>
          ))}
          {/* Dripping wet ledge. */}
          <mesh position={[side * (HALL_HALF - 0.55), 3.2, z + 1]} castShadow>
            <boxGeometry args={[0.35, 0.12, 1.4]} />
            <meshLambertMaterial color="#4a6a68" />
          </mesh>
          <mesh position={[side * (HALL_HALF - 0.55), 2.85, z + 1.1]}>
            <sphereGeometry args={[0.05, 6, 5]} />
            <meshBasicMaterial color="#9ec8dc" transparent opacity={0.7} depthWrite={false} />
          </mesh>
        </group>
      ) : null}
      {worldId === "grove" || worldId === "ridge" ? (
        <mesh position={[-px * 0.5, 0.04, z + 6]} rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[2.1, 10]} />
          <meshLambertMaterial color="#2a4a22" />
        </mesh>
      ) : null}
      {/* Fire dungeons: dark rock, glowing cracks, lava pools. */}
      {fire ? (
        <group>
          <mesh position={[px * 0.45, 0.04, z]} rotation={[-Math.PI / 2, 0, 0.15]} receiveShadow>
            <circleGeometry args={[1.55, 12]} />
            <meshLambertMaterial color="#c05018" emissive="#e07030" emissiveIntensity={0.55} />
          </mesh>
          <mesh position={[-px * 0.4, 0.035, z + 5]} rotation={[-Math.PI / 2, 0, -0.4]} receiveShadow>
            <circleGeometry args={[0.85, 10]} />
            <meshLambertMaterial color="#a03810" emissive="#e06020" emissiveIntensity={0.4} />
          </mesh>
          {/* Glowing floor cracks. */}
          {[-1.2, 0.4, 1.6].map((ox, k) => (
            <mesh key={k} position={[ox * side * 0.8, 0.06, z + k * 2.2 - 2]} rotation={[0, k * 0.7, 0]}>
              <boxGeometry args={[0.08, 0.04, 1.8]} />
              <meshLambertMaterial color="#e07030" emissive="#ff8030" emissiveIntensity={0.85} />
            </mesh>
          ))}
          {/* Dark basalt chunks. */}
          <mesh position={[-px * 0.7, 0.55, z + 8]} scale={[1.3, 0.9, 1.1]} castShadow>
            <dodecahedronGeometry args={[0.85, 0]} />
            <meshLambertMaterial color="#2a1814" />
          </mesh>
          <mesh position={[px * 0.6, 0.4, z - 3]} scale={[1.1, 0.7, 1]} castShadow>
            <dodecahedronGeometry args={[0.7, 0]} />
            <meshLambertMaterial color="#3a2018" />
          </mesh>
          <pointLight position={[px * 0.45, 1.2, z]} color="#e07030" intensity={2.8} distance={10} />
        </group>
      ) : null}
      {/* Dark dungeons: sparse lantern glow, tomb silhouettes. */}
      {dark ? (
        <group>
          {worldId === "grave" || worldId === "spire" ? (
            <mesh position={[px, 1.1, z + 10]} rotation={[0, i * 0.4, 0]}>
              <boxGeometry args={[0.7, 2.2, 0.22]} />
              <meshLambertMaterial color="#c8d0d8" />
            </mesh>
          ) : (
            <mesh position={[px, 1.35, z + 9]} rotation={[0, i * 0.6, 0.08]}>
              <boxGeometry args={[1.4, 2.4, 0.35]} />
              <meshLambertMaterial color="#6a5a88" emissive="#3a2860" emissiveIntensity={0.35} />
            </mesh>
          )}
          {/* Standing lantern post: planted on the floor (it used to hover mid-hall). */}
          <group position={[-px * 0.85, 0, z + 2]}>
            <mesh position={[0, 0.1, 0]}>
              <boxGeometry args={[0.42, 0.2, 0.42]} />
              <meshLambertMaterial color="#2e2a26" />
            </mesh>
            <mesh position={[0, 1.45, 0]} castShadow>
              <cylinderGeometry args={[0.06, 0.08, 2.7, 6]} />
              <meshLambertMaterial color="#2e2a26" />
            </mesh>
            <mesh position={[0.28, 2.78, 0]}>
              <boxGeometry args={[0.62, 0.07, 0.07]} />
              <meshLambertMaterial color="#2e2a26" />
            </mesh>
            <mesh position={[0.55, 2.66, 0]}>
              <cylinderGeometry args={[0.015, 0.015, 0.2, 4]} />
              <meshLambertMaterial color="#2e2a26" />
            </mesh>
            <mesh position={[0.55, 2.52, 0]}>
              <coneGeometry args={[0.24, 0.16, 4]} />
              <meshLambertMaterial color="#3a3228" />
            </mesh>
            <mesh position={[0.55, 2.24, 0]}>
              <boxGeometry args={[0.26, 0.36, 0.26]} />
              <meshLambertMaterial color="#ffd890" emissive="#f0a040" emissiveIntensity={1.4} />
            </mesh>
            {[-1, 1].map((sx) =>
              [-1, 1].map((sz) => (
                <mesh key={`${sx}${sz}`} position={[0.55 + sx * 0.14, 2.24, sz * 0.14]}>
                  <boxGeometry args={[0.04, 0.4, 0.04]} />
                  <meshLambertMaterial color="#2e2a26" />
                </mesh>
              )),
            )}
            <mesh position={[0.55, 2.04, 0]}>
              <boxGeometry args={[0.32, 0.05, 0.32]} />
              <meshLambertMaterial color="#2e2a26" />
            </mesh>
            {/* Warm pool on the floor so the light reads even on low gfx. A soft-edged decal drawn after
                the ice sheet (it used to z-fight the ice and show a hard cut where the sheet ended). */}
            <mesh position={[0.4, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
              <circleGeometry args={[1.45, 20]} />
              <meshBasicMaterial
                color="#f0b060"
                map={softDisc()}
                transparent
                opacity={0.32}
                depthWrite={false}
                polygonOffset
                polygonOffsetFactor={-4}
                polygonOffsetUnits={-4}
              />
            </mesh>
            <pointLight position={[0.55, 2.2, 0]} color="#f0c070" intensity={2.4} distance={11} />
          </group>
          <Near x={0} z={i ? z + 24 : 18} r={DUNGEON_ROOM * 0.85}>
            <DarkRoomProps worldId={worldId} z={z} i={i} />
          </Near>
        </group>
      ) : null}
      {worldId === "waste" ? (
        <mesh position={[px, 0.35, z + 9]} scale={[1.6, 0.65, 1.4]}>
          <dodecahedronGeometry args={[1, 0]} />
          <meshLambertMaterial color="#c4a060" />
        </mesh>
      ) : null}
      <mesh position={[-px, 0.55, z + 11]} scale={[1.4, 1.0, 1.2]} castShadow>
        <dodecahedronGeometry args={[1, 0]} />
        <meshLambertMaterial color={fire ? "#2a1814" : water ? "#3a5a48" : cave ? "#5a4a3c" : tint.leaf} />
      </mesh>
    </group>
  );
}

function iWall(worldId: WorldId, tint: { grass: string; leaf: string }) {
  if (worldId === "marsh") return "#2a5a48";
  if (worldId === "grove") return "#3a4a28";
  if (worldId === "crater") return "#5a2a18";
  if (worldId === "lake") return "#2a4a68";
  if (worldId === "grave") return "#4a4e58";
  if (worldId === "waste") return "#8a6a40";
  if (worldId === "echo" || worldId === "vault") return "#3a2848";
  if (worldId === "ridge") return "#3a4a28";
  if (worldId === "spire") return "#4a4e58";
  if (worldId === "fen") return "#2a5a48";
  if (worldId === "hollow") return "#5a2a18";
  return tint.leaf;
}

function CaveDripsLive() {
  const g = useRef<THREE.Group>(null);
  const drops = useRef(
    [0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({
      x: ((i % 4) - 1.5) * 8,
      z: roomZ(i % 8) + (i % 3) * 4,
      y: 6.4 + (i % 3) * 0.4,
      v: 2.4 + (i % 3) * 0.35,
    })),
  );
  useFrame((_, dt) => {
    const root = g.current;
    if (!root) return;
    drops.current.forEach((d, i) => {
      d.y -= d.v * dt;
      if (d.y < 0.08) {
        d.y = 7.2;
        if (Math.hypot(live.x - d.x, live.z - d.z) < 10) sfx.drip();
      }
      const m = root.children[i];
      if (m) m.position.set(d.x, d.y, d.z);
    });
  });
  return (
    <group ref={g}>
      {drops.current.map((_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.035, 6, 5]} />
          <meshBasicMaterial color="#9ec8dc" transparent opacity={0.7} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function Torch({ x, z, color }: { x: number; z: number; color: string }) {
  const flame = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!flame.current) return;
    const u = 0.7 + Math.sin(clock.elapsedTime * 9 + x) * 0.2;
    flame.current.scale.setScalar(u);
  });
  return (
    <group position={[x, 3.4, z]}>
      <mesh>
        <cylinderGeometry args={[0.06, 0.08, 0.7, 6]} />
        <meshLambertMaterial color="#4a3220" />
      </mesh>
      <mesh ref={flame} position={[0, 0.45, 0]}>
        <sphereGeometry args={[0.12, 6, 5]} />
        <meshLambertMaterial color="#e07038" emissive="#e07038" emissiveIntensity={1.4} />
      </mesh>
    </group>
  );
}

export const CAVERN_RUBY = { x: 0, z: lastRoomZ("cavern") };
export const MARSH_SAPPHIRE = { x: 0, z: lastRoomZ("marsh") };

export function dungeonPrizeAt(world: WorldId) {
  return { x: 0, z: lastRoomZ(world) };
}

export function DungeonGem({ worldId }: { worldId: WorldId }) {
  const gems = useGame((s) => s.gems);
  const glow = useRef<THREE.MeshLambertMaterial>(null);
  useFrame(({ clock }) => {
    if (glow.current) glow.current.emissiveIntensity = 0.55 + Math.sin(clock.elapsedTime * 2.4) * 0.28;
  });
  const spot =
    worldId === "cavern" && !gems.emerald
      ? { x: 0, z: lastRoomZ(worldId) - 14, color: "#e07a28", emissive: "#e89840" }
      : worldId === "marsh" && !gems.sapphire
        ? { x: 0, z: lastRoomZ(worldId), color: "#2a58c8", emissive: "#3a70e0" }
        : worldId === "crater" && !gems.ruby
          ? { x: 0, z: lastRoomZ(worldId), color: "#c42838", emissive: "#e04040" }
          : null;
  if (!spot) return null;
  const y = heightAt(spot.x, spot.z);
  return (
    <group position={[spot.x, y, spot.z]}>
      <mesh position={[0, 0.22, 0]} receiveShadow>
        <cylinderGeometry args={[0.7, 0.85, 0.42, 8]} />
        <meshLambertMaterial color="#4a3a28" />
      </mesh>
      <mesh position={[0, 0.52, 0]}>
        <cylinderGeometry args={[0.42, 0.5, 0.22, 8]} />
        <meshLambertMaterial color="#6a5040" />
      </mesh>
      <mesh position={[0, 1.15, 0]} rotation={[0, Math.PI / 5, 0]}>
        <octahedronGeometry args={[0.38, 0]} />
        <meshLambertMaterial ref={glow} color={spot.color} emissive={spot.emissive} emissiveIntensity={0.7} />
      </mesh>
      <pointLight color={spot.emissive} intensity={5} distance={7} position={[0, 1.4, 0]} />
    </group>
  );
}

export function DungeonAltar({ worldId }: { worldId: WorldId }) {
  if (!isDungeon(worldId)) return null;
  if (worldId === "cavern" || worldId === "marsh" || worldId === "crater") return null;
  const z = lastRoomZ(worldId);
  const glow = useRef<THREE.MeshLambertMaterial>(null);
  useFrame(({ clock }) => {
    if (glow.current) glow.current.emissiveIntensity = 0.45 + Math.sin(clock.elapsedTime * 2.1) * 0.25;
  });
  const color = isDeepDungeon(worldId) ? "#c9a227" : "#7ad0e8";
  return (
    <group position={[0, 0, z]}>
      <mesh position={[0, 0.22, 0]} receiveShadow>
        <cylinderGeometry args={[0.85, 1.0, 0.44, 8]} />
        <meshLambertMaterial color="#4a3a28" />
      </mesh>
      <mesh position={[0, 0.85, 0]}>
        <cylinderGeometry args={[0.18, 0.22, 0.9, 8]} />
        <meshLambertMaterial ref={glow} color={color} emissive={color} emissiveIntensity={0.55} />
      </mesh>
      <pointLight color={color} intensity={4.2} distance={7} position={[0, 1.4, 0]} />
    </group>
  );
}

function darkWorld(worldId: WorldId) {
  return worldId === "grave" || worldId === "spire" || worldId === "echo" || worldId === "vault";
}

const texCache = new Map<string, THREE.Texture>();

/** Worn flagstones: light stones, dark grout. Multiplied by the floor tint so each dungeon keeps its hue. */
function flagstones(rx: number, ry: number) {
  const key = `flag${rx.toFixed(1)}x${ry.toFixed(1)}`;
  let t = texCache.get(key);
  if (t) return t;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#3a3a3a";
  g.fillRect(0, 0, 256, 256);
  let seed = 7;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const rows = 4;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    let x = r % 2 ? -40 : 0;
    while (x < 256) {
      const w = 48 + rnd() * 40;
      const v = 150 + Math.floor(rnd() * 50);
      g.fillStyle = `rgb(${v},${v},${v + 6})`;
      const inset = 3 + rnd() * 2;
      g.beginPath();
      g.moveTo(x + inset + rnd() * 3, r * rh + inset);
      g.lineTo(x + w - inset - rnd() * 3, r * rh + inset + rnd() * 2);
      g.lineTo(x + w - inset, (r + 1) * rh - inset - rnd() * 3);
      g.lineTo(x + inset + rnd() * 2, (r + 1) * rh - inset);
      g.closePath();
      g.fill();
      // A crack or a worn patch now and then.
      if (rnd() < 0.35) {
        g.strokeStyle = "rgba(40,40,46,0.6)";
        g.lineWidth = 1.5;
        g.beginPath();
        g.moveTo(x + w * 0.3, r * rh + 8);
        g.lineTo(x + w * 0.45 + rnd() * 10, r * rh + rh * 0.5);
        g.lineTo(x + w * 0.4, (r + 1) * rh - 8);
        g.stroke();
      }
      x += w;
    }
  }
  // Wrap the overflow so the tile seams line up.
  t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}

/** Radial falloff so floor glows have no hard rim. */
export function softDisc() {
  let t = texCache.get("disc");
  if (t) return t;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.45, "rgba(255,255,255,0.55)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  t = new THREE.CanvasTexture(c);
  texCache.set("disc", t);
  return t;
}

function hash(n: number) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

const STONE = "#5a5e68";
const STONE_DK = "#44474f";
const ROOT = "#2e2219";

/** A snapped column: plinth, shaft cut at an angle, its top lying beside it. */
function BrokenPillar({ x, z, h, seed }: { x: number; z: number; h: number; seed: number }) {
  const lean = (hash(seed) - 0.5) * 0.08;
  return (
    <group position={[x, 0, z]} rotation={[0, hash(seed + 1) * Math.PI, 0]}>
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.5, 0.44, 1.5]} />
        <meshLambertMaterial color={STONE_DK} />
      </mesh>
      <mesh position={[0, 0.44 + h / 2, 0]} rotation={[lean, 0, lean * 0.6]} castShadow>
        <cylinderGeometry args={[0.5, 0.56, h, 8]} />
        <meshLambertMaterial color={STONE} />
      </mesh>
      {/* Jagged break. */}
      <mesh position={[0.08, 0.44 + h + 0.08, 0]} rotation={[0.35, 0.4, 0.2]}>
        <cylinderGeometry args={[0.3, 0.5, 0.36, 5]} />
        <meshLambertMaterial color={STONE} />
      </mesh>
      {/* Fallen drum and capital. */}
      <mesh position={[1.7, 0.42, 0.6]} rotation={[0, 0.5, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.45, 0.48, 1.3, 8]} />
        <meshLambertMaterial color={STONE} />
      </mesh>
      <mesh position={[-1.2, 0.2, 1.3]} rotation={[0.1, 0.8, 0.15]} castShadow>
        <boxGeometry args={[1.1, 0.4, 1.1]} />
        <meshLambertMaterial color={STONE_DK} />
      </mesh>
      {[0, 1, 2].map((k) => (
        <mesh key={k} position={[-0.6 + k * 0.9, 0.12, -1.0 - hash(seed + k) * 0.6]} rotation={[k, k * 2, 0]} castShadow>
          <dodecahedronGeometry args={[0.18 + hash(seed + k + 4) * 0.14, 0]} />
          <meshLambertMaterial color={STONE_DK} />
        </mesh>
      ))}
    </group>
  );
}

function Gravestone({ x, z, seed }: { x: number; z: number; seed: number }) {
  const tilt = (hash(seed) - 0.5) * 0.35;
  const kind = Math.floor(hash(seed + 2) * 3);
  return (
    <group position={[x, 0, z]} rotation={[tilt * 0.6, (hash(seed + 1) - 0.5) * 0.5, tilt]}>
      {kind === 2 ? (
        <>
          <mesh position={[0, 0.75, 0]} castShadow>
            <boxGeometry args={[0.22, 1.5, 0.2]} />
            <meshLambertMaterial color="#6a6e78" />
          </mesh>
          <mesh position={[0, 1.05, 0]} castShadow>
            <boxGeometry args={[0.8, 0.2, 0.2]} />
            <meshLambertMaterial color="#6a6e78" />
          </mesh>
        </>
      ) : (
        <>
          <mesh position={[0, 0.48, 0]} castShadow>
            <boxGeometry args={[0.8, 0.96, 0.2]} />
            <meshLambertMaterial color={kind ? "#5e626c" : "#6e727c"} />
          </mesh>
          <mesh position={[0, 0.96, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.4, 0.4, 0.2, 10, 1, false, 0, Math.PI]} />
            <meshLambertMaterial color={kind ? "#5e626c" : "#6e727c"} />
          </mesh>
          {/* Worn carving. */}
          <mesh position={[0, 0.68, 0.105]}>
            <boxGeometry args={[0.42, 0.06, 0.01]} />
            <meshBasicMaterial color="#2a2c32" />
          </mesh>
          <mesh position={[0, 0.82, 0.105]}>
            <boxGeometry args={[0.06, 0.32, 0.01]} />
            <meshBasicMaterial color="#2a2c32" />
          </mesh>
        </>
      )}
      {/* Sunken earth in front. */}
      <mesh position={[0, 0.02, 0.85]} rotation={[-Math.PI / 2, 0, 0]} scale={[0.75, 1.2, 1]}>
        <circleGeometry args={[0.6, 8]} />
        <meshLambertMaterial color="#1e1a18" />
      </mesh>
    </group>
  );
}

/** Roots pushing out of the wall foot and crawling over the flags. */
function WallRoot({ x, z, dir, seed }: { x: number; z: number; dir: number; seed: number }) {
  const segs = useRef(
    Array.from({ length: 4 }, (_, k) => {
      const len = 1.6 - k * 0.25;
      return { len, r: 0.2 - k * 0.04, yaw: (hash(seed + k) - 0.5) * 0.9 };
    }),
  ).current;
  let px = 0;
  let pz = 0;
  let a = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
  return (
    <group position={[x, 0, z]}>
      {segs.map((sg, k) => {
        a += sg.yaw;
        const cx = px + (Math.sin(a) * sg.len) / 2;
        const cz = pz + (Math.cos(a) * sg.len) / 2;
        px += Math.sin(a) * sg.len;
        pz += Math.cos(a) * sg.len;
        return (
          <mesh key={k} position={[cx, sg.r * 0.6, cz]} rotation={[Math.PI / 2, 0, -a]} castShadow>
            <cylinderGeometry args={[Math.max(0.05, sg.r - 0.04), sg.r, sg.len + 0.12, 5]} />
            <meshLambertMaterial color={ROOT} />
          </mesh>
        );
      })}
      {/* Where it breaks out of the wall. */}
      <mesh position={[0, 0.5, 0]} rotation={[0, 0, dir * 0.9]} castShadow>
        <cylinderGeometry args={[0.16, 0.26, 1.2, 5]} />
        <meshLambertMaterial color={ROOT} />
      </mesh>
    </group>
  );
}

/** A little cluster of glowing caps — the only cold light down here besides the lanterns. */
function Fungus({ x, z, seed, color }: { x: number; z: number; seed: number; color: string }) {
  const n = 3 + Math.floor(hash(seed) * 3);
  return (
    <group position={[x, 0, z]}>
      {Array.from({ length: n }, (_, k) => {
        const a = k * 2.4 + seed;
        const r = 0.15 + hash(seed + k) * 0.45;
        const h = 0.12 + hash(seed + k + 9) * 0.22;
        const cap = 0.07 + hash(seed + k + 3) * 0.08;
        return (
          <group key={k} position={[Math.cos(a) * r, 0, Math.sin(a) * r]}>
            <mesh position={[0, h / 2, 0]}>
              <cylinderGeometry args={[0.02, 0.03, h, 4]} />
              <meshLambertMaterial color="#b8c4c0" />
            </mesh>
            <mesh position={[0, h, 0]} scale={[1, 0.55, 1]}>
              <sphereGeometry args={[cap, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2]} />
              <meshBasicMaterial color={color} />
            </mesh>
          </group>
        );
      })}
      <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} renderOrder={3}>
        <circleGeometry args={[0.9, 14]} />
        <meshBasicMaterial color={color} map={softDisc()} transparent opacity={0.22} depthWrite={false} polygonOffset polygonOffsetFactor={-4} polygonOffsetUnits={-4} />
      </mesh>
    </group>
  );
}

/**
 * Dark dungeon rooms are 96 m wide; without this they read as an empty tinted floor. A few purposeful
 * things along the walls (never in the door line or the middle where foes and puzzles sit).
 */
function DarkRoomProps({ worldId, z, i }: { worldId: WorldId; z: number; i: number }) {
  const side = i % 2 ? 1 : -1;
  const graves = worldId === "grave";
  const glow = worldId === "grave" ? "#7ef0d0" : worldId === "spire" ? "#a8d8ff" : "#c890ff";
  const W = HALL_HALF;
  if (i === 0) {
    // Entry room is short (z 8.4..28.4): a root, a couple of stones, a glow by the wall.
    return (
      <group>
        <WallRoot x={-(W - 0.9)} z={20} dir={1} seed={3} />
        {graves ? <Gravestone x={30} z={22} seed={5} /> : null}
        {graves ? <Gravestone x={33.4} z={21} seed={6} /> : null}
        <Fungus x={-(W - 3)} z={14} seed={2} color={glow} />
        <Fungus x={31.5} z={24.5} seed={4} color={glow} />
      </group>
    );
  }
  // roomZ sits near the far wall; the room runs from z-7.6 back to z+56.4.
  const m = z + 24;
  return (
    <group>
      <BrokenPillar x={side * 34} z={m - 16} h={1.6 + hash(i) * 1.8} seed={i * 11 + 1} />
      <BrokenPillar x={-side * 36} z={m + 14} h={0.9 + hash(i + 5) * 1.2} seed={i * 11 + 5} />
      {i % 3 === 1 ? <BrokenPillar x={side * 31} z={m + 24} h={2.6} seed={i * 11 + 8} /> : null}
      {graves
        ? Array.from({ length: 5 }, (_, k) => {
            const gx = -side * (27 + (k % 3) * 3.2 + hash(i * 5 + k) * 1.2);
            const gz = m - 6 - Math.floor(k / 3) * 3.4 + (k % 3) * 0.6;
            return <Gravestone key={`g${k}`} x={gx} z={gz} seed={i * 17 + k} />;
          })
        : null}
      <WallRoot x={side * (W - 0.9)} z={m + 2 + hash(i) * 8} dir={-side} seed={i * 3 + 1} />
      <WallRoot x={-side * (W - 0.9)} z={m - 22 + hash(i + 2) * 6} dir={side} seed={i * 3 + 2} />
      <Fungus x={side * 32.4} z={m - 14.2} seed={i * 7 + 1} color={glow} />
      <Fungus x={side * (W - 3.2)} z={m + 6} seed={i * 7 + 2} color={glow} />
      <Fungus x={-side * 33.5} z={m + 16} seed={i * 7 + 3} color={glow} />
    </group>
  );
}
