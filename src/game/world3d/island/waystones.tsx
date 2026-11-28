import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../../store";
import { sfx } from "../../audio";
import { live } from "../live";
import { puffAt } from "../fx";
import { fieldHeight } from "../field";
import { useDisposable } from "../useDisposable";
import { WAYSTONES, WAY_NEAR_R, WAY_TOUCH_R, stoneNear, wayKey, type Waystone } from "./waystoneRules";

/** Shared with the DOM travel button (WaystoneTravel): which stone the hero is standing at right now. */
export const wayState = { near: null as string | null };

/** A carved standing stone: a tapered slab with a rounded, pointed crown, beveled so it never reads as a box. */
function stoneGeo() {
  const s = new THREE.Shape();
  s.moveTo(-0.75, 0);
  s.lineTo(0.75, 0);
  s.quadraticCurveTo(0.62, 1.4, 0.55, 2.3);
  s.quadraticCurveTo(0.45, 2.85, 0, 3.15);
  s.quadraticCurveTo(-0.45, 2.85, -0.55, 2.3);
  s.quadraticCurveTo(-0.62, 1.4, -0.75, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -0.25);
  g.computeVertexNormals();
  return g;
}
/** The floating gem: a lathe with a long lower point and a short crown (not a ball or a box). */
function gemGeo() {
  const pts = [
    new THREE.Vector2(0.001, -0.42),
    new THREE.Vector2(0.2, 0.02),
    new THREE.Vector2(0.17, 0.14),
    new THREE.Vector2(0.001, 0.24),
  ];
  return new THREE.LatheGeometry(pts, 6);
}
/** A rune ring laid flat on the ground around the stone. */
function ringGeo() {
  const g = new THREE.RingGeometry(1.9, 2.25, 36);
  g.rotateX(-Math.PI / 2);
  return g;
}

function OneStone({ w, stone, gem, ring }: { w: Waystone; stone: THREE.BufferGeometry; gem: THREE.BufferGeometry; ring: THREE.BufferGeometry }) {
  const y = useMemo(() => fieldHeight(w.x, w.z), [w.x, w.z]);
  // The rune ring follows the ground (a flat ring sank into sloped spots).
  const ringFit = useDisposable(() => {
    const g = ring.clone();
    const p = g.getAttribute("position") as THREE.BufferAttribute;
    const c = Math.cos(w.yaw);
    const sn = Math.sin(w.yaw);
    for (let i = 0; i < p.count; i++) {
      const lx = p.getX(i);
      const lz = p.getZ(i);
      p.setY(i, fieldHeight(w.x + lx * c + lz * sn, w.z - lx * sn + lz * c) - y + 0.08);
    }
    p.needsUpdate = true;
    return g;
  }, [ring, w.x, w.z, w.yaw, y]);
  const woke = useGame((s) => ((s.quests ?? {})[wayKey(w.id)] ?? 0) > 0);
  const root = useRef<THREE.Group>(null);
  const gemRef = useRef<THREE.Mesh>(null);
  const gemMat = useDisposable(() => new THREE.MeshLambertMaterial({ color: "#8fa0a8", emissive: "#1a2a30" }), []);
  const ringMat = useDisposable(() => new THREE.MeshBasicMaterial({ color: "#5fe0d0", transparent: true, opacity: 0.0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), []);
  useFrame(({ clock }) => {
    const g = root.current;
    if (!g) return;
    const d = Math.hypot(live.x - w.x, live.z - w.z);
    g.visible = d < 320;
    if (!g.visible) return;
    const t = clock.elapsedTime;
    if (gemRef.current) {
      gemRef.current.position.y = 3.9 + Math.sin(t * 1.6 + w.x) * 0.12;
      gemRef.current.rotation.y = t * (woke ? 1.2 : 0.3);
    }
    gemMat.color.set(woke ? "#7ff0e0" : "#8fa0a8");
    gemMat.emissive.set(woke ? "#2fb8a8" : "#1a2a30");
    ringMat.opacity = woke ? 0.45 + 0.2 * Math.sin(t * 2.2) : 0.12;
  });
  // noCull: fogCull took the freshly mounted stone off layer 0 even up close; the stone hides itself past 320 m instead.
  return (
    <group ref={root} position={[w.x, y, w.z]} rotation={[0, w.yaw, 0]} userData={{ noCull: true }}>
      <mesh geometry={stone} position={[0, -0.1, 0]}>
        <meshLambertMaterial color="#8a8478" />
      </mesh>
      <mesh ref={gemRef} geometry={gem} material={gemMat} position={[0, 3.9, 0]} />
      <mesh geometry={ringFit} material={ringMat} />
    </group>
  );
}

/**
 * Run 330 WAYSTONES: a standing stone with a floating gem at each checkpoint. Walk up to one to wake it (the gem lights,
 * saved in quests). Standing at a woken stone, the Travel button (WaystoneTravel) warps you to any other woken stone.
 */
export function Waystones() {
  const stone = useDisposable(() => stoneGeo(), []);
  const gem = useDisposable(() => gemGeo(), []);
  const ring = useDisposable(() => ringGeo(), []);
  const tick = useRef(0);
  useEffect(() => () => void (wayState.near = null), []);
  useFrame((_, dt) => {
    tick.current -= dt;
    if (tick.current > 0) return;
    tick.current = 0.2;
    if (live.house) {
      wayState.near = null;
      return;
    }
    const near = stoneNear(live.x, live.z, WAY_NEAR_R);
    wayState.near = near ? near.id : null;
    const touch = stoneNear(live.x, live.z, WAY_TOUCH_R);
    if (!touch) return;
    const g = useGame.getState();
    if (((g.quests ?? {})[wayKey(touch.id)] ?? 0) > 0) return;
    g.setQuest(wayKey(touch.id), 1);
    sfx.chime();
    puffAt(touch.x, touch.z, undefined, true);
    live.hint = `Waystone woken: ${touch.name}! Stand by any woken waystone and tap Travel.`;
  });
  return (
    <>
      {WAYSTONES.map((w) => (
        <OneStone key={w.id} w={w} stone={stone} gem={gem} ring={ring} />
      ))}
    </>
  );
}
