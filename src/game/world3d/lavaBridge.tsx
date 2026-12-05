import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../store";
import { sfx } from "../audio";
import { gentleHurt } from "../relics";
import { live } from "./live";
import { lamb } from "./mats";
import { puffAt } from "./fx";
import { roomZ } from "./dungeonLayout";

/**
 * Brief 20 phase 6: the tutorial bridge. A lava stream crosses the Cinder Pit's first big hall; a short stone bridge
 * spans it. Every few seconds a rock tumbles off the ledge into the stream and pops with a hiss, so you can SEE
 * lava burns before you ever touch it. Stepping in costs a heart (never the last) and puts you back where you stood.
 */
// Run 408 STREAM_MOVE: was roomZ(1) + 14 (z -34), right across both Stone Crossing push lanes (stones start at
// roomZ(1) + 18, plates at + 6 / - 4), so the hero pushing a stone north had to step into the stream behind it, got
// burned and popped back, and the stones could never reach their plates. Now 12 m further south, near the room's
// door: you still meet the bridge first, and the push lanes are clear of lava.
export const STREAM = { z: roomZ(1) + 26, halfW: 1.15, xMax: 45 };
export const BRIDGE = { x: 0, half: 1.7 };
export const ROCK_PERIOD = 4.6;
export const bridgeStats = { burns: 0, rockPops: 0 };
if (typeof window !== "undefined") (window as unknown as { __lavaBridge?: unknown }).__lavaBridge = { STREAM, BRIDGE, bridgeStats };

/** True when (x, z) is in the stream itself (not on the bridge). */
export function inStream(x: number, z: number) {
  return Math.abs(z - STREAM.z) < STREAM.halfW * 0.9 && Math.abs(x) < STREAM.xMax && Math.abs(x - BRIDGE.x) > BRIDGE.half;
}

function useBridgeGeo() {
  return useMemo(() => {
    // a gently arched deck, extruded from its side outline (spans z across the stream)
    const s = new THREE.Shape();
    const L = STREAM.halfW + 1.3;
    // low enough that the hero's feet (on the flat floor) stay on top of it
    s.moveTo(-L, -0.25);
    s.quadraticCurveTo(0, -0.05, L, -0.25);
    s.lineTo(L, 0.04);
    s.quadraticCurveTo(0, 0.2, -L, 0.04);
    s.closePath();
    const deck = new THREE.ExtrudeGeometry(s, { depth: BRIDGE.half * 2, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1, curveSegments: 8 });
    deck.translate(0, 0, -BRIDGE.half);
    deck.rotateY(Math.PI / 2); // outline now runs along z
    const post = new THREE.CylinderGeometry(0.11, 0.14, 0.75, 6);
    const rail = new THREE.CylinderGeometry(0.05, 0.05, L * 2, 5);
    rail.rotateX(Math.PI / 2);
    // the tumbling rock: a squashed, skewed octahedron (an angular lump)
    const rock = new THREE.OctahedronGeometry(0.34, 0);
    rock.scale(1.2, 0.75, 0.95);
    rock.rotateY(0.5);
    const stream = new THREE.PlaneGeometry(STREAM.xMax * 2, STREAM.halfW * 2, 24, 2);
    stream.rotateX(-Math.PI / 2);
    // a low triangular rock lip along each bank (a 3-sided prism lying along x)
    const bankShape = new THREE.CylinderGeometry(0.32, 0.32, STREAM.xMax * 2, 3, 1);
    bankShape.rotateZ(Math.PI / 2);
    bankShape.scale(1, 0.55, 1);
    // drifting dark crust flakes on the lava
    const crust = new THREE.CircleGeometry(0.4, 5);
    crust.rotateX(-Math.PI / 2);
    crust.scale(2.2, 1, 0.6);
    return { deck, post, rail, rock, stream, bank: bankShape, crust, L };
  }, []);
}

const ROCK_X = [-6, 5, -11, 9];

export function LavaBridge() {
  const geo = useBridgeGeo();
  const rockRef = useRef<THREE.Mesh>(null);
  const crustG = useRef<THREE.Group>(null);
  const safe = useRef({ x: 0, z: STREAM.z + 4 });
  const cool = useRef(0);
  const told = useRef(false);
  const lastCycle = useRef(-1);
  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, rawDt);
    cool.current = Math.max(0, cool.current - dt);
    const near = Math.abs(live.z - STREAM.z) < 30;
    if (crustG.current) crustG.current.children.forEach((c, i) => {
      c.position.x = ((((live.playT * 1.4 + i * 9.3) % (STREAM.xMax * 2)) + STREAM.xMax * 2) % (STREAM.xMax * 2)) - STREAM.xMax;
    });
    // the falling rock
    const cyc = Math.floor(live.playT / ROCK_PERIOD);
    const u = (live.playT % ROCK_PERIOD) / ROCK_PERIOD;
    const rx = ROCK_X[cyc % ROCK_X.length]!;
    if (rockRef.current) {
      const fall = u < 0.32 ? u / 0.32 : 1;
      rockRef.current.visible = near && u < 0.34;
      rockRef.current.position.set(rx, 7 - fall * fall * 7.2, STREAM.z + (1 - fall) * -3.5);
      rockRef.current.rotation.set(live.playT * 4, live.playT * 3, 0);
    }
    if (near && u >= 0.32 && lastCycle.current !== cyc) {
      lastCycle.current = cyc;
      bridgeStats.rockPops++;
      puffAt(rx, STREAM.z, 0.3, true);
      if (Math.hypot(live.x - rx, live.z - STREAM.z) < 18) sfx.sizzle();
    }
    if (!near || live.house || live.roomWarp) return;
    if (!told.current && Math.abs(live.z - STREAM.z) < 7) {
      told.current = true;
      live.hint = "A lava stream! See the rock pop? Lava burns. Cross on the bridge.";
    }
    if (inStream(live.x, live.z) && live.y < 0.35) {
      if (cool.current <= 0) {
        cool.current = 0.8;
        bridgeStats.burns++;
        const gs = useGame.getState();
        const hp = gentleHurt(gs.hp, 4);
        if (hp !== gs.hp) {
          useGame.setState({ hp });
          live.heroFlash = 1;
          live.trauma = Math.min(1, live.trauma + 0.25);
          sfx.ouch();
        }
        sfx.sizzle();
        puffAt(live.x, live.z, 0.3, false);
        live.hint = "Ouch! Lava! Use the bridge.";
      }
      live.x = safe.current.x;
      live.z = safe.current.z;
      live.speed = 0;
    } else if (live.grounded && Math.abs(live.z - STREAM.z) > STREAM.halfW + 0.9) {
      safe.current.x = live.x;
      safe.current.z = live.z;
    }
  });
  const stone = () => lamb("#4a3428", { kind: "stone" });
  return (
    <group>
      <mesh geometry={geo.stream} position={[0, 0.04, STREAM.z]}>
        {lamb("#ffb030", { emissive: "#ff8a18", emit: 1.5 })}
      </mesh>
      <group ref={crustG}>
        {Array.from({ length: 10 }, (_, i) => (
          <mesh key={i} geometry={geo.crust} position={[0, 0.06, STREAM.z + ((i * 0.37) % 1 - 0.5) * STREAM.halfW * 1.1]}>
            {lamb("#5a1c0c", { emissive: "#401008", emit: 0.4 })}
          </mesh>
        ))}
      </group>
      {[-1, 1].map((s) => (
        <mesh key={s} geometry={geo.bank} position={[0, 0.05, STREAM.z + s * (STREAM.halfW + 0.1)]}>
          {lamb("#1e120c", { kind: "stone" })}
        </mesh>
      ))}
      <group position={[BRIDGE.x, 0, STREAM.z]}>
        <mesh geometry={geo.deck}>{stone()}</mesh>
        {[-1, 1].map((side) => (
          <group key={side} position={[side * (BRIDGE.half - 0.1), 0, 0]}>
            {[-1, 0, 1].map((k) => (
              <mesh key={k} geometry={geo.post} position={[0, 0.45 + (k === 0 ? 0.32 : 0.1), k * (geo.L - 0.25)]}>{stone()}</mesh>
            ))}
            <mesh geometry={geo.rail} position={[0, 0.98, 0]}>{lamb("#5a3a26", { kind: "wood" })}</mesh>
          </group>
        ))}
      </group>
      <mesh ref={rockRef} geometry={geo.rock} visible={false}>{lamb("#3a2a22", { kind: "stone" })}</mesh>
    </group>
  );
}
