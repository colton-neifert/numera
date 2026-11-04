import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { WorldId } from "../types";
import { live } from "./live";
import { lamb } from "./mats";
import { roomZ } from "./dungeonLayout";
import {
  BRIDGE_LAKE,
  BRIDGE_STRIP,
  BRIDGE_Z,
  CROSS_GAPS,
  CROSS_Z,
  MAGMA_PADS,
  MAGMA_TRENCH,
  MAGMA_Z,
  REED_DECK,
  REED_LANES,
  REED_Z,
  WEAVE_MARKS,
  WEAVE_Z,
  jewelPartWalls,
  reedFlow,
} from "./jewelGraph";

/**
 * Run 177 DUNGEON_GRAPH: visible set-pieces for the jewel temple interior layouts.
 * Collision lives in jewelPartWalls (merged into dungeonWalls); this just draws them.
 */

export function JewelGraphArt({ worldId }: { worldId: WorldId }) {
  if (worldId === "crater")
    return (
      <>
        <StoneCrossing />
        <MagmaChicane />
        <FireBridgeLake />
        <ForgeAlcove />
      </>
    );
  if (worldId === "marsh")
    return (
      <>
        <ReedChannel />
        <EastDock />
      </>
    );
  if (worldId === "cavern") return <RootWeave />;
  return null;
}


function StoneCrossing() {
  const told = useRef(false);
  const crust = useRef<THREE.Group>(null);
  useFrame(() => {
    if (Math.abs(live.z - CROSS_Z) > 32) return;
    if (!told.current && Math.abs(live.z - CROSS_Z) < 16) {
      told.current = true;
      live.hint = "Stone Crossing! Push each coloured stone onto its plate — they fill the lava gaps.";
    }
    if (crust.current) {
      crust.current.children.forEach((c, i) => {
        c.position.x = ((((live.playT * 0.85 + i * 6.1) % 10) + 10) % 10) - 5;
      });
    }
  });
  return (
    <group>
      {CROSS_GAPS.map((g, i) => (
        <group key={i} position={[g.x, 0, g.z]}>
          <mesh position={[0, -0.55, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[g.hx * 2 + 0.6, g.hz * 2 + 0.6]} />
            {lamb("#ff6a18", { emissive: "#ff4a08", emit: 1.45 })}
          </mesh>
          {/* iron lip */}
          {([-1, 1] as const).map((s) => (
            <mesh key={`z${s}`} position={[0, 0.1, s * g.hz]} receiveShadow>
              <boxGeometry args={[g.hx * 2 + 0.8, 0.22, 0.4]} />
              {lamb("#3a3634")}
            </mesh>
          ))}
          {([-1, 1] as const).map((s) => (
            <mesh key={`x${s}`} position={[s * g.hx, 0.1, 0]} receiveShadow>
              <boxGeometry args={[0.4, 0.22, g.hz * 2]} />
              {lamb("#3a3634")}
            </mesh>
          ))}
          {/* plate ring colour cue (actual plate is from puzzleLayer) */}
          <mesh position={[0, 0.06, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.05, 1.45, 16]} />
            {lamb(g.color, { emissive: g.color, emit: 0.55 })}
          </mesh>
        </group>
      ))}
      <group ref={crust}>
        {CROSS_GAPS.flatMap((g, gi) =>
          [0, 1, 2].map((i) => (
            <mesh key={`${gi}-${i}`} position={[g.x, -0.48, g.z + ((i % 2) * 2 - 1) * 0.7]} rotation={[-Math.PI / 2, 0, i]}>
              <circleGeometry args={[0.4, 5]} />
              {lamb("#2a1810")}
            </mesh>
          )),
        )}
      </group>
    </group>
  );
}

function MagmaChicane() {
  const walls = useMemo(() => jewelPartWalls("crater"), []);
  const crust = useRef<THREE.Group>(null);
  const told = useRef(false);
  useFrame(() => {
    if (Math.abs(live.z - MAGMA_Z) > 28) return;
    if (!told.current && Math.abs(live.z - MAGMA_Z) < 14) {
      told.current = true;
      live.hint = "A magma chicane! Zigzag the stone pads — lava fills the middle.";
    }
    if (crust.current) {
      crust.current.children.forEach((c, i) => {
        c.position.x = ((((live.playT * 0.9 + i * 7.1) % 14) + 14) % 14) - 7;
      });
    }
  });
  const t = MAGMA_TRENCH;
  return (
    <group>
      {walls.map((w, i) => (
        <mesh key={i} position={[w.x, 2.1, w.z]} castShadow receiveShadow>
          <boxGeometry args={[w.w, 4.2, w.d]} />
          {lamb("#5a3228")}
        </mesh>
      ))}
      {/* lava bed under the trench hole */}
      <mesh position={[t.x, -0.55, t.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[t.hx * 2 + 1.2, t.hz * 2 + 1.2]} />
        {lamb("#ff6a18", { emissive: "#ff4a08", emit: 1.5 })}
      </mesh>
      <group ref={crust}>
        {[0, 1, 2, 3, 4].map((i) => (
          <mesh key={i} position={[0, -0.48, t.z + ((i % 2) * 2 - 1) * 1.6]} rotation={[-Math.PI / 2, 0, i * 0.4]}>
            <circleGeometry args={[0.55, 5]} />
            {lamb("#2a1810")}
          </mesh>
        ))}
      </group>
      {/* stone pads */}
      {MAGMA_PADS.map((p, i) => (
        <group key={i} position={[p.x, 0.08, p.z]}>
          <mesh castShadow receiveShadow>
            <cylinderGeometry args={[p.r, p.r * 1.08, 0.28, 7]} />
            {lamb("#6a4a38")}
          </mesh>
          <mesh position={[0, 0.16, 0]}>
            <cylinderGeometry args={[p.r * 0.82, p.r * 0.82, 0.06, 7]} />
            {lamb("#8a6a48")}
          </mesh>
        </group>
      ))}
      {/* iron lip around the trench */}
      {([-1, 1] as const).map((s) => (
        <mesh key={`z${s}`} position={[0, 0.12, t.z + s * t.hz]} receiveShadow>
          <boxGeometry args={[t.hx * 2 + 1.6, 0.28, 0.55]} />
          {lamb("#3a3634")}
        </mesh>
      ))}
      {([-1, 1] as const).map((s) => (
        <mesh key={`x${s}`} position={[s * t.hx, 0.12, t.z]} receiveShadow>
          <boxGeometry args={[0.55, 0.28, t.hz * 2]} />
          {lamb("#3a3634")}
        </mesh>
      ))}
    </group>
  );
}

function ReedChannel() {
  const walls = useMemo(() => jewelPartWalls("marsh"), []);
  const told = useRef(false);
  const water = useRef<THREE.Group>(null);
  useFrame((_, raw) => {
    if (Math.abs(live.z - REED_Z) > 28) return;
    const dt = Math.min(0.05, raw);
    if (!told.current && Math.abs(live.z - REED_Z) < 14) {
      told.current = true;
      live.hint = "Twin reed lanes! Currents pull opposite ways — climb the middle deck to leave.";
    }
    if (live.swim && !live.roomWarp) {
      const f = reedFlow(live.x, live.z);
      if (f) {
        live.x += f.vx * dt;
        live.z += f.vz * dt;
      }
    }
    if (water.current) {
      water.current.children.forEach((c, i) => {
        c.position.y = -0.22 + Math.sin(live.playT * 1.5 + i) * 0.03;
      });
    }
  });
  const deck = REED_DECK;
  return (
    <group>
      {walls.map((w, i) => (
        <mesh key={i} position={[w.x, 1.1, w.z]} castShadow receiveShadow>
          <boxGeometry args={[w.w, 2.2, w.d]} />
          {lamb("#5a4028")}
        </mesh>
      ))}
      {/* wet lanes */}
      <group ref={water}>
        {REED_LANES.map((h, i) => (
          <mesh key={i} position={[h.x, -0.22, h.z]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[h.hx * 2 - 0.4, h.hz * 2 - 0.4]} />
            {lamb("#1e6a5e", { emissive: "#0e4a40", emit: 0.45 })}
          </mesh>
        ))}
      </group>
      {/* center deck — visual plank thickness; walkable top is nearly floor height so swim→deck is one step */}
      <mesh position={[deck.x, 0.12, deck.z]} castShadow receiveShadow>
        <boxGeometry args={[deck.hx * 2, 0.24, deck.hz * 2]} />
        {lamb("#8a6238")}
      </mesh>
      {/* plank lines */}
      {[-6, -2, 2, 6].map((oz, i) => (
        <mesh key={i} position={[0, 0.25, deck.z + oz]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[deck.hx * 1.85, 0.12]} />
          {lamb("#4a3420")}
        </mesh>
      ))}
      {/* reed clumps in the lanes */}
      {([-14, -9, 9, 14] as const).flatMap((x, xi) =>
        [-6, 0, 6].map((oz, zi) => (
          <mesh key={`${xi}-${zi}`} position={[x, 0.9, REED_Z + oz]} castShadow>
            <cylinderGeometry args={[0.07, 0.09, 1.8 + (xi + zi) * 0.15, 5]} />
            {lamb("#5e9a36")}
          </mesh>
        )),
      )}
    </group>
  );
}

function FireBridgeLake() {
  const told = useRef(false);
  const crust = useRef<THREE.Group>(null);
  useFrame(() => {
    if (Math.abs(live.z - BRIDGE_Z) > 36) return;
    if (!told.current && Math.abs(live.z - (BRIDGE_Z - 8)) < 16) {
      told.current = true;
      live.hint = "Fire Bridge! Stay on the stone strip — lava under both sides.";
    }
    if (crust.current) {
      crust.current.children.forEach((c, i) => {
        c.position.x = ((((live.playT * 0.7 + i * 5.3) % 16) + 16) % 16) - 8;
      });
    }
  });
  const b = BRIDGE_LAKE;
  const strip = BRIDGE_STRIP;
  return (
    <group>
      <mesh position={[b.x, -0.6, b.z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[b.hx * 2 + 0.8, b.hz * 2 + 0.8]} />
        {lamb("#ff6a18", { emissive: "#ff4a08", emit: 1.55 })}
      </mesh>
      <group ref={crust}>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <mesh key={i} position={[0, -0.52, b.z + ((i % 3) - 1) * 5]} rotation={[-Math.PI / 2, 0, i * 0.5]}>
            <circleGeometry args={[0.7, 5]} />
            {lamb("#2a1810")}
          </mesh>
        ))}
      </group>
      {/* stone strip */}
      <mesh position={[strip.x, strip.top / 2 + 0.04, strip.z]} castShadow receiveShadow>
        <boxGeometry args={[strip.hx * 2, 0.2, strip.hz * 2]} />
        {lamb("#6a4a38")}
      </mesh>
      {([-1, 1] as const).map((s) => (
        <mesh key={s} position={[s * strip.hx, 0.22, strip.z]} receiveShadow>
          <boxGeometry args={[0.28, 0.35, strip.hz * 2]} />
          {lamb("#3a3634")}
        </mesh>
      ))}
    </group>
  );
}

function ForgeAlcove() {
  const z = roomZ(3);
  const x = -48;
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.4, 1.1, 1.6]} />
        {lamb("#3a3634")}
      </mesh>
      <mesh position={[0, 1.25, 0]} castShadow>
        <boxGeometry args={[1.6, 0.35, 1.1]} />
        {lamb("#56504a")}
      </mesh>
      <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[2.8, 10]} />
        {lamb("#ff7a20", { emissive: "#ff5a10", emit: 1.1 })}
      </mesh>
      {([-1, 1] as const).map((s) => (
        <mesh key={s} position={[s * 1.8, 2.4, -1.2]} castShadow>
          <cylinderGeometry args={[0.06, 0.06, 4.2, 5]} />
          {lamb("#3a3634")}
        </mesh>
      ))}
    </group>
  );
}

function EastDock() {
  const z = roomZ(1);
  const x = 45;
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
        <boxGeometry args={[6.4, 0.24, 8.2]} />
        {lamb("#8a6238")}
      </mesh>
      {[-2.5, 0, 2.5].map((oz, i) => (
        <mesh key={i} position={[0, 0.26, oz]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[5.8, 0.14]} />
          {lamb("#4a3420")}
        </mesh>
      ))}
      {/* beached canoe silhouette */}
      <mesh position={[1.6, 0.45, -1.2]} rotation={[0, 0.4, 0.08]} castShadow>
        <boxGeometry args={[1.1, 0.45, 3.4]} />
        {lamb("#5a4028")}
      </mesh>
      <mesh position={[-2.2, 1.4, 2.4]} castShadow>
        <cylinderGeometry args={[0.08, 0.1, 2.6, 5]} />
        {lamb("#b8a070")}
      </mesh>
      <mesh position={[-2.2, 2.55, 2.4]}>
        <sphereGeometry args={[0.28, 8, 6]} />
        {lamb("#ffd27a", { emissive: "#ffb040", emit: 1.3 })}
      </mesh>
    </group>
  );
}

function RootWeave() {
  const walls = useMemo(() => jewelPartWalls("cavern"), []);
  const told = useRef(false);
  useFrame(() => {
    if (Math.abs(live.z - WEAVE_Z) > 28) return;
    if (!told.current && Math.abs(live.z - WEAVE_Z) < 14) {
      told.current = true;
      live.hint = "Root weave! Zigzag the moss path around the trunk — heart nook on the east fork.";
    }
  });
  return (
    <group>
      {walls.map((w, i) => (
        <group key={i} position={[w.x, 0, w.z]}>
          <mesh position={[0, 2.4, 0]} castShadow receiveShadow>
            <boxGeometry args={[w.w, 4.8, w.d]} />
            {lamb("#4a3420")}
          </mesh>
          {/* bark ridges */}
          <mesh position={[0, 3.6, Math.max(w.d, w.w) * 0.02]} castShadow>
            <boxGeometry args={[w.w * 0.92, 0.35, w.d * 0.92]} />
            {lamb("#6a4628")}
          </mesh>
          {/* moss cap */}
          <mesh position={[0, 4.95, 0]}>
            <boxGeometry args={[w.w * 0.85, 0.28, w.d * 0.85]} />
            {lamb("#3a6a28")}
          </mesh>
        </group>
      ))}
      {/* center trunk silhouette (taller than the mass) */}
      <mesh position={[0, 4.2, WEAVE_Z]} castShadow>
        <cylinderGeometry args={[2.1, 2.6, 8.4, 8]} />
        {lamb("#5a4028")}
      </mesh>
      <mesh position={[0, 9.2, WEAVE_Z]}>
        <sphereGeometry args={[3.6, 8, 6]} />
        {lamb("#4a8a34")}
      </mesh>
      {/* hanging vines on the weave stubs */}
      {([-8, 8] as const).flatMap((x, xi) =>
        [-1, 1].map((sz, zi) => (
          <mesh key={`${xi}-${zi}`} position={[x, 3.4, WEAVE_Z + sz * 8]} castShadow>
            <cylinderGeometry args={[0.05, 0.07, 5.2, 5]} />
            {lamb("#3e6a2a")}
          </mesh>
        )),
      )}
      {/* moss path markers */}
      {WEAVE_MARKS.map((m, i) => (
        <group key={i} position={[m.x, 0.04, m.z]}>
          <mesh rotation={[-Math.PI / 2, 0, i * 0.3]} receiveShadow>
            <circleGeometry args={[m.r, 7]} />
            {lamb("#3a6a28")}
          </mesh>
          <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, i * 0.5]}>
            <circleGeometry args={[m.r * 0.55, 6]} />
            {lamb("#5a9a3a")}
          </mesh>
        </group>
      ))}
      {/* ferns at the heart fork */}
      {[12, 15].map((x, i) => (
        <mesh key={i} position={[x, 0.45, WEAVE_Z + 8]} castShadow>
          <coneGeometry args={[0.55, 0.9, 5]} />
          {lamb("#5a9a3a")}
        </mesh>
      ))}
    </group>
  );
}
