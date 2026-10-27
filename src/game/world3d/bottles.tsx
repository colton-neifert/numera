import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { useGame } from "../store";
import { sfx } from "../audio";
import { standingInWater } from "./field";

/**
 * Run 151 BOTTLE (Payton): swing the bottle to catch things. Empty: a heart lying nearby goes in (it saves you
 * the next time you fall), or at the water's edge a fish. A fish swung over water is let go. Nana's Drink is
 * still drunk from the backpack. Contents: quests.bottleIn (0 empty, 2 fish, 3 heart).
 */
export function bottleUse() {
  const g = useGame.getState();
  const q = g.quests ?? {};
  const inside = q.bottleIn ?? 0;
  const fx = -Math.sin(live.yaw);
  const fz = -Math.cos(live.yaw);
  // At the water's edge: the feet, ahead, or anywhere in a small ring around him.
  let wet = live.swim || standingInWater(live.x, live.z) || standingInWater(live.x + fx * 2.2, live.z + fz * 2.2);
  for (let a = 0; a < 8 && !wet; a++) wet = standingInWater(live.x + Math.cos(a * 0.785) * 1.8, live.z + Math.sin(a * 0.785) * 1.8);
  live.bottleSwish = 0.45;
  if (inside === 0 && (q.tonic ?? 0) < 2) {
    // Run 155 REVIVER: a grotto's glowing heart can be bottled; it lifts him up with every heart if he falls.
    const rv = live.reviver;
    if (rv && Math.hypot(rv.x - live.x, rv.z - live.z) < 2.6) {
      live.reviver = null;
      useGame.setState({ quests: { ...q, bottleIn: 4 } });
      sfx.fairy();
      sfx.sparkle();
      live.hint = "You caught a Reviver! If you fall, it lifts you up with every heart.";
      return;
    }
    const i = live.drops.findIndex((d) => d.kind === "heart" && Math.hypot(d.x - live.x, d.z - live.z) < 2.4);
    if (i >= 0) {
      live.drops.splice(i, 1);
      useGame.setState({ quests: { ...q, bottleIn: 3 } });
      sfx.fairy();
      live.hint = "You caught a heart! It will lift you up if you fall.";
      return;
    }
    if (wet) {
      useGame.setState({ quests: { ...q, bottleIn: 2 } });
      sfx.splash();
      sfx.fish();
      live.hint = "You caught a fish in the bottle!";
      return;
    }
    sfx.throw();
    live.hint = "Swish! Nothing caught. Try by water or a heart.";
    return;
  }
  if (inside === 2 && wet) {
    useGame.setState({ quests: { ...q, bottleIn: 0 } });
    sfx.splash();
    live.hint = "Bye, fish! You let it swim away.";
    return;
  }
  if (inside === 2) live.hint = "A fish. Let it go by the water.";
  else if (inside === 4) live.hint = "A Reviver. If you fall, it brings back every heart.";
  else if (inside === 3) live.hint = "A heart. It saves you when you fall.";
  else live.hint = "Nana's Drink. Drink it from the backpack.";
  sfx.menuMove();
}

export const heartShape = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, -0.5);
  s.bezierCurveTo(-0.55, -0.05, -0.55, 0.45, -0.25, 0.45);
  s.bezierCurveTo(-0.08, 0.45, 0, 0.32, 0, 0.22);
  s.bezierCurveTo(0, 0.32, 0.08, 0.45, 0.25, 0.45);
  s.bezierCurveTo(0.55, 0.45, 0.55, -0.05, 0, -0.5);
  return new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 });
})();

/** The bottled heart's revive: it rises out of the fallen hero, hangs, then slams back into him with a burst. */
export function ReviveHeart() {
  const g = useRef<THREE.Group>(null);
  const halo = useRef<THREE.MeshBasicMaterial>(null);
  const burst = useRef<THREE.Mesh>(null);
  const burstMat = useRef<THREE.MeshBasicMaterial>(null);
  useFrame(() => {
    const t = live.reviveT;
    if (!g.current || !burst.current || !burstMat.current || !halo.current) return;
    const showH = t >= 0.6 && t < 1.9;
    g.current.visible = showH;
    if (showH) {
      let y: number;
      let s: number;
      if (t < 1.6) {
        const u = (t - 0.6) / 1.0;
        const e = 1 - (1 - u) * (1 - u);
        y = 0.5 + e * 2.6 + Math.sin(t * 6) * 0.06 * u;
        s = 0.3 + e * 0.6;
      } else {
        const u = (t - 1.6) / 0.3;
        y = 3.1 - u * u * 2.6;
        s = 0.9 + u * 0.4;
      }
      g.current.position.set(live.x, live.y + y, live.z);
      g.current.rotation.y = t * 4;
      g.current.scale.setScalar(s);
      halo.current.opacity = 0.35 + Math.sin(t * 12) * 0.1;
    }
    const showB = t >= 1.9 && t < 2.4;
    burst.current.visible = showB;
    if (showB) {
      const u = (t - 1.9) / 0.5;
      burst.current.position.set(live.x, live.y + 0.15, live.z);
      burst.current.scale.setScalar(0.5 + u * 3.5);
      burstMat.current.opacity = 0.9 * (1 - u);
    }
  });
  return (
    <>
      <group ref={g} visible={false}>
        <mesh geometry={heartShape} position={[0, 0, -0.08]}>
          <meshStandardMaterial color="#ff3a6a" emissive="#ff2a5a" emissiveIntensity={1.4} />
        </mesh>
        <mesh>
          <sphereGeometry args={[0.85, 16, 12]} />
          <meshBasicMaterial ref={halo} color="#ff9ab8" transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      </group>
      <mesh ref={burst} rotation={[-Math.PI / 2, 0, 0]} visible={false}>
        <ringGeometry args={[0.6, 1, 40]} />
        <meshBasicMaterial ref={burstMat} color="#ff9ab8" transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
}
