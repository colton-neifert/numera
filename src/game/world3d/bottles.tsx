import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { useGame } from "../store";
import { sfx } from "../audio";
import { standingInWater } from "./field";

/**
 * Run 151 / 176 BOTTLE (Payton): swing to catch things. Empty bottle: Reviver, heart, blue heart,
 * butterfly, frog, plain water (shore) or fish (while swimming). After a catch he looks into the glass.
 * Contents: quests.bottleIn — 0 empty, 2 fish, 3 heart, 4 Reviver, 5 water, 6 butterfly, 7 frog.
 * quests.bottleBlue = 1 means the bottled heart is a blue heart (drink = healAll).
 */
function nearButterfly(x: number, z: number) {
  if (live.house || live.cave || live.dungeon || live.dusk > 0.35) return false;
  const CELL = 12;
  const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
  for (let ix = cx - 1; ix <= cx + 1; ix++) {
    for (let iz = cz - 1; iz <= cz + 1; iz++) {
      let h = (ix * 374761393 + iz * 668265263) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      const u = ((h ^ (h >>> 16)) >>> 0) / 4294967295;
      if (u > 0.42) continue;
      let h2 = (iz * 374761393 + ix * 668265263) | 0;
      h2 = Math.imul(h2 ^ (h2 >>> 13), 1274126177);
      const u2 = ((h2 ^ (h2 >>> 16)) >>> 0) / 4294967295;
      const px = (ix + 0.2 + u2 * 0.6) * CELL;
      const pz = (iz + 0.2 + ((((ix + 7) * 374761393 + (iz - 3) * 668265263) >>> 0) % 1000) / 1000 * 0.6) * CELL;
      if (Math.hypot(px - x, pz - z) < 2.8) return true;
    }
  }
  return false;
}

function catchInto(q: Record<string, number>, code: number, msg: string, kind: "fairy" | "splash" | "fish" | "ok") {
  useGame.setState({ quests: { ...q, bottleIn: code } });
  if (kind === "fairy") { sfx.fairy(); sfx.sparkle(); }
  else if (kind === "splash") sfx.splash();
  else if (kind === "fish") { sfx.splash(); sfx.fish(); }
  else sfx.ok();
  live.hint = msg;
  live.bottleLook = 1.35;
}

export function bottleUse() {
  const g = useGame.getState();
  const q = { ...(g.quests ?? {}) };
  const inside = q.bottleIn ?? 0;
  const fx = -Math.sin(live.yaw);
  const fz = -Math.cos(live.yaw);
  let wet = live.swim || standingInWater(live.x, live.z) || standingInWater(live.x + fx * 2.2, live.z + fz * 2.2);
  for (let a = 0; a < 8 && !wet; a++) wet = standingInWater(live.x + Math.cos(a * 0.785) * 1.8, live.z + Math.sin(a * 0.785) * 1.8);
  live.bottleSwish = 0.55;
  if (inside === 0 && (q.tonic ?? 0) < 2) {
    const rv = live.reviver;
    if (rv && Math.hypot(rv.x - live.x, rv.z - live.z) < 2.6) {
      live.reviver = null;
      q.bottleBlue = 0;
      catchInto(q, 4, "You caught a Reviver! If you fall, it lifts you up with every heart.", "fairy");
      return;
    }
    const bi = live.drops.findIndex((d) => d.kind === "heart" && (d.n || 1) >= 4 && Math.hypot(d.x - live.x, d.z - live.z) < 2.4);
    if (bi >= 0) {
      live.drops.splice(bi, 1);
      q.bottleBlue = 1;
      catchInto(q, 3, "You caught a blue heart! Use the bottle to fill every heart.", "fairy");
      return;
    }
    const i = live.drops.findIndex((d) => d.kind === "heart" && Math.hypot(d.x - live.x, d.z - live.z) < 2.4);
    if (i >= 0) {
      live.drops.splice(i, 1);
      q.bottleBlue = 0;
      catchInto(q, 3, "You caught a heart! It will lift you up if you fall.", "fairy");
      return;
    }
    if (live.carry === "frog" || live.nearPet === "frog") {
      live.carry = null;
      live.nearPet = null;
      q.bottleBlue = 0;
      catchInto(q, 7, "You caught a frog! Look — it hops in the glass.", "ok");
      return;
    }
    if (nearButterfly(live.x, live.z) || nearButterfly(live.x + fx * 1.6, live.z + fz * 1.6)) {
      q.bottleBlue = 0;
      catchInto(q, 6, "You caught a butterfly! Soft wings in the bottle.", "ok");
      return;
    }
    if (live.swim && wet) {
      q.bottleBlue = 0;
      catchInto(q, 2, "You caught a fish in the bottle!", "fish");
      return;
    }
    if (wet) {
      q.bottleBlue = 0;
      catchInto(q, 5, "You caught some water. Clear and cold.", "splash");
      return;
    }
    sfx.throw();
    live.hint = "Swish! Nothing caught. Try by water, a butterfly, a frog, or a heart.";
    return;
  }
  // Release critters / pour water at the shore
  if ((inside === 2 || inside === 5 || inside === 6 || inside === 7) && wet) {
    const who = inside === 2 ? "fish" : inside === 6 ? "butterfly" : inside === 7 ? "frog" : "water";
    useGame.setState({ quests: { ...q, bottleIn: 0, bottleBlue: 0 } });
    sfx.splash();
    live.hint = inside === 5 ? "You poured the water out." : `Bye, ${who}! You let it go.`;
    live.bottleLook = 0.55;
    return;
  }
  // Drink water (small heal) or blue heart (full heal)
  if (inside === 5) {
    useGame.setState({ quests: { ...q, bottleIn: 0 } });
    g.healGrass();
    sfx.heal();
    live.hint = "Ahh. Fresh water.";
    live.bottleLook = 0.9;
    return;
  }
  if (inside === 3 && (q.bottleBlue ?? 0) >= 1) {
    useGame.setState({ quests: { ...q, bottleIn: 0, bottleBlue: 0 } });
    g.healAll();
    sfx.heal();
    sfx.fairy();
    live.hint = "The blue heart fills every heart!";
    live.bottleLook = 1.1;
    return;
  }
  if (inside === 2) live.hint = "A fish. Let it go by the water.";
  else if (inside === 4) live.hint = "A Reviver. If you fall, it brings back every heart.";
  else if (inside === 3) live.hint = "A heart. It saves you when you fall.";
  else if (inside === 6) live.hint = "A butterfly. Let it go by the flowers or the water.";
  else if (inside === 7) live.hint = "A frog. Let it go by the water.";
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
