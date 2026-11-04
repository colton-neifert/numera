import { useEffect, useMemo, useRef } from "react";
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
  CANOPY_BRIDGES,
  CANOPY_TRUNKS,
  CANOPY_Z,
  CROSS_GAPS,
  CROSS_MARKS,
  CROSS_STARTS,
  CROSS_Z,
  MAGMA_PADS,
  MAGMA_TRENCH,
  MAGMA_Z,
  REED_DECK,
  REED_LANES,
  REED_Z,
  VINE_CHEST,
  VINE_HI,
  VINE_LAD,
  VINE_MID,
  WEAVE_MARKS,
  WEAVE_Z,
  jewelPartWalls,
  reedFlow,
  weavePartWalls,
} from "./jewelGraph";
import { setClimbRect, clearClimbRects } from "./ledgeClimb";
import { setExtraLadders } from "./climb";
import { heightAt } from "./field";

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
  if (worldId === "cavern")
    return (
      <>
        <RootWeave />
        <VineClimb />
        <CanopyWalk />
      </>
    );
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
      {/* coloured start pads under the push stones */}
      {CROSS_STARTS.map((s, i) => (
        <group key={`st${i}`} position={[s.x, 0.03, s.z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[1.55, 16]} />
            {lamb("#2a2420")}
          </mesh>
          <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.15, 1.55, 20]} />
            {lamb(s.color, { emissive: s.color, emit: 0.85 })}
          </mesh>
          <mesh position={[0, 0.04, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.55, 12]} />
            {lamb(s.color, { emissive: s.color, emit: 1.1 })}
          </mesh>
        </group>
      ))}
      {/* path chevrons: colour-matched trail from starts toward plates */}
      {CROSS_MARKS.map((m, i) => (
        <group key={`mk${i}`} position={[m.x, 0.045, m.z]}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <circleGeometry args={[m.r, 7]} />
            {lamb("#2a2018")}
          </mesh>
          <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, i * 0.4]}>
            <ringGeometry args={[m.r * 0.35, m.r * 0.85, 8]} />
            {lamb(m.color, { emissive: m.color, emit: 0.95 })}
          </mesh>
        </group>
      ))}
      {CROSS_GAPS.map((g, i) => (
        <group key={i} position={[g.x, 0, g.z]}>
          {/* deep lava bed */}
          <mesh position={[0, -0.72, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[g.hx * 2 + 0.9, g.hz * 2 + 0.9]} />
            {lamb("#ff6a18", { emissive: "#ff4a08", emit: 1.7 })}
          </mesh>
          {/* pit wall cylinder so the gap reads as a hole, not a flat glow */}
          <mesh position={[0, -0.38, 0]}>
            <cylinderGeometry args={[Math.min(g.hx, g.hz) * 0.98, Math.min(g.hx, g.hz) * 1.05, 0.7, 12, 1, true]} />
            {lamb("#3a1810", { emissive: "#ff3a08", emit: 0.35 })}
          </mesh>
          {/* hot emissive floor rim — pops the edge of the cut hole */}
          <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[Math.min(g.hx, g.hz) * 0.92, Math.min(g.hx, g.hz) * 1.22, 24]} />
            {lamb("#ff8a28", { emissive: "#ff5010", emit: 1.55 })}
          </mesh>
          {/* raised iron lip (taller + thicker than the first pass) */}
          {([-1, 1] as const).map((s) => (
            <mesh key={`z${s}`} position={[0, 0.16, s * g.hz]} receiveShadow castShadow>
              <boxGeometry args={[g.hx * 2 + 1.1, 0.36, 0.55]} />
              {lamb("#2e2a28")}
            </mesh>
          ))}
          {([-1, 1] as const).map((s) => (
            <mesh key={`x${s}`} position={[s * g.hx, 0.16, 0]} receiveShadow castShadow>
              <boxGeometry args={[0.55, 0.36, g.hz * 2 + 0.2]} />
              {lamb("#2e2a28")}
            </mesh>
          ))}
          {/* dark stone collar under the plate so the colour ring is not lost in lava */}
          <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[1.7, 20]} />
            {lamb("#1a1614")}
          </mesh>
          {/* thick plate colour cue (actual sink-plate is from puzzleLayer) */}
          <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.15, 1.72, 24]} />
            {lamb(g.color, { emissive: g.color, emit: 1.15 })}
          </mesh>
          <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.55, 0.95, 20]} />
            {lamb(g.color, { emissive: g.color, emit: 1.35 })}
          </mesh>
          <pointLight color={g.color} intensity={2.8} distance={7} position={[0, 0.6, 0]} />
        </group>
      ))}
      <group ref={crust}>
        {CROSS_GAPS.flatMap((g, gi) =>
          [0, 1, 2, 3].map((i) => (
            <mesh key={`${gi}-${i}`} position={[g.x, -0.58, g.z + ((i % 2) * 2 - 1) * 0.75]} rotation={[-Math.PI / 2, 0, i * 0.5]}>
              <circleGeometry args={[0.45, 5]} />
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
  const walls = useMemo(() => weavePartWalls(), []);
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

function VineClimb() {
  const told = useRef(false);
  const z = WEAVE_Z;
  useEffect(() => {
    const base = heightAt(14, z + VINE_CHEST.zOff);
    setClimbRect({
      id: "vine:hi",
      x0: VINE_HI.x0,
      x1: VINE_HI.x1,
      z0: z + VINE_HI.z0,
      z1: z + VINE_HI.z1,
      top: base + VINE_HI.rise,
      show: false,
      base: base - 0.1,
    });
    setClimbRect({
      id: "vine:mid",
      x0: VINE_MID.x0,
      x1: VINE_MID.x1,
      z0: z + VINE_MID.z0,
      z1: z + VINE_MID.z1,
      top: base + VINE_MID.rise,
      show: true,
      base: base - 0.1,
    });
    setExtraLadders("vine", [
      { id: "vine:ladder", x: VINE_LAD.x, z: z + VINE_LAD.zOff, yaw: Math.PI / 2, h: VINE_HI.rise, half: 1.05, deck: true },
    ]);
    return () => {
      clearClimbRects("vine:");
      setExtraLadders("vine", []);
    };
  }, [z]);
  useFrame(() => {
    if (Math.abs(live.z - z) > 28) return;
    if (!told.current && live.x > 6 && Math.abs(live.z - (z + 8)) < 10) {
      told.current = true;
      live.hint = "Vine Climb! Scale the vine wall up to the heart ledge.";
    }
  });
  const y0 = heightAt(VINE_LAD.x, z + VINE_LAD.zOff);
  const cx = (VINE_HI.x0 + VINE_HI.x1) / 2;
  const cz = z + (VINE_HI.z0 + VINE_HI.z1) / 2;
  const hw = (VINE_HI.x1 - VINE_HI.x0) / 2;
  const hd = (VINE_HI.z1 - VINE_HI.z0) / 2;
  const stems = [-0.85, -0.28, 0.28, 0.85];
  return (
    <group>
      {/* root / bark ledge deck */}
      <mesh position={[cx, VINE_HI.rise / 2, cz]} castShadow receiveShadow>
        <boxGeometry args={[hw * 2, VINE_HI.rise, hd * 2]} />
        {lamb("#5a4028")}
      </mesh>
      <mesh position={[cx, VINE_HI.rise + 0.08, cz]} receiveShadow>
        <boxGeometry args={[hw * 2 + 0.3, 0.16, hd * 2 + 0.3]} />
        {lamb("#3a6a28")}
      </mesh>
      {/* bark ridges on the west climb face */}
      {[-1, 0, 1].map((i) => (
        <mesh key={`ridge-${i}`} position={[VINE_HI.x0 + 0.12, VINE_HI.rise * 0.55, cz + i * 1.4]} castShadow>
          <boxGeometry args={[0.35, VINE_HI.rise * 0.85, 1.1]} />
          {lamb("#6a4628")}
        </mesh>
      ))}
      {/* thick vine stems up the climb face (ladder is invisible gameplay; vines are the look) */}
      <group position={[VINE_LAD.x, y0, z + VINE_LAD.zOff]}>
        {stems.map((s, i) => (
          <mesh key={i} position={[0.05, VINE_HI.rise / 2, s]} castShadow>
            <cylinderGeometry args={[0.07 + (i % 2) * 0.02, 0.09, VINE_HI.rise + 0.2, 5]} />
            {lamb(i % 2 ? "#3e6a2a" : "#2f5a22")}
          </mesh>
        ))}
        {Array.from({ length: 9 }, (_, i) => (
          <mesh key={`leaf-${i}`} position={[0.18, 0.35 + i * 0.34, ((i % 3) - 1) * 0.55]} rotation={[0.4, i, 0.2]} castShadow>
            <coneGeometry args={[0.22, 0.55, 5]} />
            {lamb("#5a9a3a")}
          </mesh>
        ))}
      </group>
      {/* hanging vine curtains over the ledge */}
      {[-2.2, 0, 2.2].map((dx, i) => (
        <mesh key={`hang-${i}`} position={[cx + dx, VINE_HI.rise + 2.4, cz - hd + 0.3]} castShadow>
          <cylinderGeometry args={[0.04, 0.06, 4.2, 5]} />
          {lamb("#3e6a2a")}
        </mesh>
      ))}
      {/* sun shaft on the heart deck */}
      <mesh position={[VINE_CHEST.x, VINE_HI.rise + 3.2, z + VINE_CHEST.zOff]} rotation={[0.15, 0, 0.08]}>
        <cylinderGeometry args={[0.55, 1.1, 5.5, 6]} />
        {lamb("#fff4c0", { emissive: "#ffe080", emit: 0.55, opacity: 0.16, transparent: true })}
      </mesh>
      {/* ferns at the ledge rim */}
      {[11.4, 16.6].map((x, i) => (
        <mesh key={`fern-${i}`} position={[x, VINE_HI.rise + 0.4, z + 6.2]} castShadow>
          <coneGeometry args={[0.5, 0.85, 5]} />
          {lamb("#5a9a3a")}
        </mesh>
      ))}
    </group>
  );
}

function CanopyWalk() {
  const told = useRef(false);
  useEffect(() => {
    const base = heightAt(0, CANOPY_Z);
    CANOPY_BRIDGES.forEach((b, i) => {
      setClimbRect({
        id: `canopy:br${i}`,
        x0: b.x - b.hx,
        x1: b.x + b.hx,
        z0: b.z - b.hz,
        z1: b.z + b.hz,
        top: base + b.top,
        show: false,
        base: base - 0.05,
      });
    });
    return () => clearClimbRects("canopy:");
  }, []);
  useFrame(() => {
    if (Math.abs(live.z - CANOPY_Z) > 30) return;
    if (!told.current && Math.abs(live.z - CANOPY_Z) < 16) {
      told.current = true;
      live.hint = "Canopy Walk! Cross the rope bridges — shield-block Thorn Pod seeds.";
    }
  });
  return (
    <group>
      {CANOPY_TRUNKS.map((t, i) => (
        <group key={i} position={[t.x, 0, t.z]}>
          <mesh position={[0, 5.2, 0]} castShadow>
            <cylinderGeometry args={[t.r * 0.85, t.r, 10.4, 8]} />
            {lamb("#5a4028")}
          </mesh>
          <mesh position={[0, 11.2, 0]}>
            <sphereGeometry args={[t.r * 2.2, 8, 6]} />
            {lamb("#4a8a34")}
          </mesh>
        </group>
      ))}
      {CANOPY_BRIDGES.map((b, i) => (
        <group key={`br-${i}`} position={[b.x, b.top, b.z]}>
          {/* plank deck */}
          <mesh position={[0, 0, 0]} receiveShadow castShadow>
            <boxGeometry args={[b.hx * 2, 0.14, b.hz * 2]} />
            {lamb("#8a6238")}
          </mesh>
          {/* side ropes */}
          {([-1, 1] as const).map((s) => (
            <mesh key={s} position={[s * b.hx * 0.95, 0.55, 0]}>
              <boxGeometry args={[0.06, 0.06, b.hz * 2]} />
              {lamb("#b8a070")}
            </mesh>
          ))}
          {/* hanging rope posts */}
          {([-1, 1] as const).flatMap((sz) =>
            ([-1, 1] as const).map((sx) => (
              <mesh key={`${sx}-${sz}`} position={[sx * b.hx * 0.9, 0.7, sz * b.hz * 0.92]}>
                <cylinderGeometry args={[0.05, 0.06, 1.4, 5]} />
                {lamb("#b8a070")}
              </mesh>
            )),
          )}
          {/* cross ties */}
          {[-0.7, -0.35, 0, 0.35, 0.7].map((u, k) => (
            <mesh key={k} position={[0, 0.08, u * b.hz]} rotation={[0, 0, 0]}>
              <boxGeometry args={[b.hx * 2.05, 0.05, 0.22]} />
              {lamb("#6a4628")}
            </mesh>
          ))}
        </group>
      ))}
      {/* hanging vines between trunks */}
      {([-3, 3] as const).flatMap((x, xi) =>
        [-8, 0, 8].map((dz, zi) => (
          <mesh key={`cv-${xi}-${zi}`} position={[x, 6.5, CANOPY_Z + dz]} castShadow>
            <cylinderGeometry args={[0.045, 0.06, 7.5, 5]} />
            {lamb("#3e6a2a")}
          </mesh>
        )),
      )}
      {/* sun shafts through the canopy */}
      {[-6, 0, 6].map((x, i) => (
        <mesh key={`shaft-${i}`} position={[x, 7, CANOPY_Z + (i - 1) * 5]} rotation={[0.2, 0.1 * i, 0.05]}>
          <cylinderGeometry args={[0.7, 1.4, 9, 6]} />
          {lamb("#fff4c0", { emissive: "#ffe080", emit: 0.5, opacity: 0.12, transparent: true })}
        </mesh>
      ))}
      {/* leaf litter under the bridges (reads as depth) */}
      <mesh position={[0, 0.03, CANOPY_Z]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[14, 26]} />
        {lamb("#2a4a20")}
      </mesh>
    </group>
  );
}
