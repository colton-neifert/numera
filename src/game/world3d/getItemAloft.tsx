import { AloftFlippers } from "./flipperModel";
import { ShinySword, NightfallSword, WizardStaff, GoldCrown } from "./treasureModels";
import { HookModel } from "./hookshot";
import { useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import { AdditiveBlending, Vector3 } from "three";
import { live } from "./live";
import { chestKindOf, CHEST_TIMES } from "./chestFeel";
import { pocketCarry, pocketPose } from "./pocketTuck";
import { HeroSword, FireSword, IceSword, HeroBoom, HeroSling, HeroShield, lamb } from "./heroes";
import { RupeeMesh } from "./actors";
import { LushGem } from "./lush/gems";
import { DragonScaleShield } from "./dragonShield";
import { AloftKite } from "./island/aloftKite";

/**
 * The item held up over the hero's head while `live.getItem` is set (chest loot, heart containers, jewels).
 * The pose raised empty hands before: only the dialog box said what you got.
 */
/** Run 108: the axe, the flute, the compass, a heart and a key fell through to a yellow gem: you could not tell what you got. */
function AloftAxe() {
  return (
    <group position={[0, -0.3, 0]} rotation={[0, 0, 0.12]} scale={1.3}>
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[0.03, 0.036, 0.72, 6]} />
        {lamb("#6a4a28", { kind: "wood" })}
      </mesh>
      <mesh position={[0.1, 0.58, 0]}>
        <boxGeometry args={[0.24, 0.18, 0.05]} />
        {lamb("#8a9098", { kind: "metal" })}
      </mesh>
      {/* the bright cutting edge, flared */}
      <mesh position={[0.24, 0.58, 0]}>
        <boxGeometry args={[0.06, 0.34, 0.035]} />
        {lamb("#d8dde4", { kind: "metal" })}
      </mesh>
      <mesh position={[-0.05, 0.58, 0]}>
        <boxGeometry args={[0.07, 0.1, 0.06]} />
        {lamb("#5a6068", { kind: "metal" })}
      </mesh>
    </group>
  );
}
// NUM-116: the pickup held aloft is the hero's Harp now (was the Reed Flute).
function AloftFlute() {
  return (
    <group rotation={[0, 0.3, -0.1]} scale={1.1}>
      {/* soundboard */}
      <mesh position={[-0.15, 0.02, 0]} rotation={[0, 0, 0.1]} castShadow>
        <boxGeometry args={[0.06, 0.46, 0.08]} />
        {lamb("#9a6432", { kind: "wood" })}
      </mesh>
      {/* curved neck */}
      <mesh position={[-0.005, 0.22, 0]} rotation={[0, 0, -0.25]} castShadow>
        <torusGeometry args={[0.17, 0.024, 7, 22, Math.PI * 0.95]} />
        {lamb("#c08a48", { kind: "wood" })}
      </mesh>
      {/* front pillar + knob */}
      <mesh position={[0.14, 0.02, 0]} rotation={[0, 0, -0.06]} castShadow>
        <cylinderGeometry args={[0.016, 0.02, 0.46, 8]} />
        {lamb("#b07a3c", { kind: "wood" })}
      </mesh>
      <mesh position={[0.14, 0.26, 0]}>
        <sphereGeometry args={[0.028, 8, 6]} />
        {lamb("#e0b060", { kind: "wood" })}
      </mesh>
      {/* base */}
      <mesh position={[-0.005, -0.21, 0]} castShadow>
        <boxGeometry args={[0.31, 0.035, 0.07]} />
        {lamb("#8a5828", { kind: "wood" })}
      </mesh>
      {[-0.085, -0.052, -0.019, 0.014, 0.047, 0.08].map((x, i) => (
        <mesh key={x} position={[x, 0.0, 0.012]}>
          <boxGeometry args={[0.006, 0.36 - (i - 2.5) * 0.02, 0.006]} />
          {lamb("#f4ecd8")}
        </mesh>
      ))}
    </group>
  );
}
function AloftCompass() {
  return (
    <group rotation={[Math.PI / 2 - 0.35, 0, 0]}>
      <mesh>
        <cylinderGeometry args={[0.2, 0.2, 0.06, 12]} />
        {lamb("#d8a830", { kind: "metal" })}
      </mesh>
      <mesh position={[0, 0.032, 0]}>
        <cylinderGeometry args={[0.165, 0.165, 0.01, 12]} />
        {lamb("#f4eedc")}
      </mesh>
      <mesh position={[0, 0.042, -0.07]} rotation={[-Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.035, 0.14, 4]} />
        {lamb("#d02a20", { emissive: "#d02a20", emit: 0.3 })}
      </mesh>
      <mesh position={[0, 0.042, 0.07]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.035, 0.14, 4]} />
        {lamb("#e8e8f0")}
      </mesh>
      <mesh position={[0, 0.22, 0]} rotation={[0, 0, Math.PI / 2]}>
        <torusGeometry args={[0.045, 0.014, 4, 8]} />
        {lamb("#d8a830", { kind: "metal" })}
      </mesh>
    </group>
  );
}
function AloftHeart({ color }: { color: string }) {
  return (
    <group scale={1.1}>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.085, 0.05, 0]}>
          <sphereGeometry args={[0.11, 8, 6]} />
          {lamb(color, { emissive: color, emit: 0.35 })}
        </mesh>
      ))}
      <mesh position={[0, -0.09, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.185, 0.24, 8]} />
        {lamb(color, { emissive: color, emit: 0.35 })}
      </mesh>
    </group>
  );
}
function AloftKey() {
  return (
    <group rotation={[0, 0, 0.3]}>
      <mesh position={[0, 0.16, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.08, 0.025, 5, 10]} />
        {lamb("#c8b060", { kind: "metal" })}
      </mesh>
      <mesh position={[0, -0.06, 0]}>
        <boxGeometry args={[0.04, 0.34, 0.03]} />
        {lamb("#c8b060", { kind: "metal" })}
      </mesh>
      {[-0.17, -0.1].map((y) => (
        <mesh key={y} position={[0.045, y, 0]}>
          <boxGeometry args={[0.06, 0.04, 0.03]} />
          {lamb("#c8b060", { kind: "metal" })}
        </mesh>
      ))}
    </group>
  );
}

/** Run 139: a soft additive halo (glow you can see in daylight, no light source: iPad-cheap). */
function Halo({ r, color, opacity = 0.35 }: { r: number; color: string; opacity?: number }) {
  return (
    <mesh renderOrder={2}>
      <sphereGeometry args={[r, 12, 8]} />
      <meshBasicMaterial color={color} transparent opacity={opacity} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
/** Run 139: held up, the belt bomb (an icosahedron in dark stone grey) read as a dark grey blob. Now a round navy
 * bomb with a shine, a brass cap, a curled fuse and a flickering spark. */
function AloftBomb() {
  const spark = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const n = spark.current;
    if (!n) return;
    const t = clock.elapsedTime;
    n.scale.setScalar(0.8 + Math.abs(Math.sin(t * 17)) * 0.35 + Math.sin(t * 5.3) * 0.08);
    n.rotation.z = t * 6;
  });
  return (
    <group scale={1.25}>
      <mesh>
        <sphereGeometry args={[0.22, 14, 10]} />
        {lamb("#26408a", { kind: "metal" })}
      </mesh>
      <mesh position={[-0.08, 0.09, 0.15]}>
        <sphereGeometry args={[0.045, 8, 6]} />
        {lamb("#cfe0ff", { emissive: "#cfe0ff", emit: 0.6 })}
      </mesh>
      <mesh position={[0, 0.21, 0]}>
        <cylinderGeometry args={[0.065, 0.075, 0.07, 10]} />
        {lamb("#c9a227", { kind: "metal" })}
      </mesh>
      <mesh position={[0.03, 0.3, 0]} rotation={[0, 0, -0.45]}>
        <cylinderGeometry args={[0.014, 0.014, 0.13, 5]} />
        {lamb("#e8dcc0")}
      </mesh>
      <mesh position={[0.1, 0.37, 0]} rotation={[0, 0, -1.1]}>
        <cylinderGeometry args={[0.014, 0.014, 0.1, 5]} />
        {lamb("#e8dcc0")}
      </mesh>
      <group ref={spark} position={[0.15, 0.4, 0]}>
        <mesh>
          <sphereGeometry args={[0.035, 8, 6]} />
          <meshBasicMaterial color="#fff2a0" toneMapped={false} />
        </mesh>
        {[0, 1, 2, 3].map((k) => (
          <mesh key={k} rotation={[0, 0, (k * Math.PI) / 4]}>
            <boxGeometry args={[0.16, 0.014, 0.014]} />
            <meshBasicMaterial color="#ffb030" toneMapped={false} />
          </mesh>
        ))}
        <Halo r={0.09} color="#ff9a30" opacity={0.45} />
      </group>
    </group>
  );
}
/** Run 139: the lantern fell through to the yellow gem. A brass hand lantern with glowing panes and a warm halo. */
function AloftLantern() {
  return (
    <group scale={1.2}>
      <mesh>
        <boxGeometry args={[0.16, 0.2, 0.16]} />
        {lamb("#ffd060", { emissive: "#ffb830", emit: 1.3 })}
      </mesh>
      {[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([a, b]) => (
        <mesh key={`${a}${b}`} position={[a * 0.085, 0, b * 0.085]}>
          <boxGeometry args={[0.025, 0.24, 0.025]} />
          {lamb("#8a6a2a", { kind: "metal" })}
        </mesh>
      ))}
      <mesh position={[0, -0.125, 0]}>
        <boxGeometry args={[0.21, 0.04, 0.21]} />
        {lamb("#a07a30", { kind: "metal" })}
      </mesh>
      <mesh position={[0, 0.14, 0]}>
        <coneGeometry args={[0.14, 0.09, 4]} />
        {lamb("#a07a30", { kind: "metal" })}
      </mesh>
      <mesh position={[0, 0.23, 0]}>
        <torusGeometry args={[0.05, 0.012, 5, 10]} />
        {lamb("#a07a30", { kind: "metal" })}
      </mesh>
      <Halo r={0.3} color="#ffb040" opacity={0.3} />
    </group>
  );
}
/** Run 254: the Dark Goggles: two round brass rims with glowing green lenses and a leather strap. */
function AloftGoggles() {
  return (
    <group scale={1.3} rotation={[0.25, 0, 0]}>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.1, 0, 0]}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.08, 0.08, 0.06, 12]} />
            {lamb("#a07a30", { kind: "metal" })}
          </mesh>
          <mesh position={[0, 0, 0.032]}>
            <circleGeometry args={[0.064, 12]} />
            {lamb("#3ad8a8", { emissive: "#2ac890", emit: 1.2 })}
          </mesh>
        </group>
      ))}
      <mesh>
        <boxGeometry args={[0.06, 0.025, 0.03]} />
        {lamb("#a07a30", { kind: "metal" })}
      </mesh>
      <mesh position={[0, 0, -0.07]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.17, 0.014, 5, 16, Math.PI]} />
        {lamb("#5a3a22")}
      </mesh>
      <Halo r={0.3} color="#3ad8a8" opacity={0.25} />
    </group>
  );
}
/** Run 254: the Time Freezer: a round brass clock with a blue face, gold hands and a winding knob. */
function AloftFreezer() {
  return (
    <group scale={1.3}>
      <mesh rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.17, 0.17, 0.07, 18]} />
        {lamb("#c9a227", { kind: "metal" })}
      </mesh>
      <mesh position={[0, 0, 0.037]}>
        <circleGeometry args={[0.14, 18]} />
        {lamb("#bfe8ff", { emissive: "#7ac8ff", emit: 0.9 })}
      </mesh>
      <mesh position={[0, 0.04, 0.042]}>
        <boxGeometry args={[0.018, 0.09, 0.01]} />
        {lamb("#5a3a10")}
      </mesh>
      <mesh position={[0.03, 0, 0.042]} rotation={[0, 0, -Math.PI / 2]}>
        <boxGeometry args={[0.016, 0.065, 0.01]} />
        {lamb("#5a3a10")}
      </mesh>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.035, 0.035, 0.05, 8]} />
        {lamb("#c9a227", { kind: "metal" })}
      </mesh>
      <mesh position={[0, 0.25, 0]}>
        <torusGeometry args={[0.04, 0.012, 5, 10]} />
        {lamb("#c9a227", { kind: "metal" })}
      </mesh>
      <Halo r={0.32} color="#7ac8ff" opacity={0.28} />
    </group>
  );
}
/** Run 139: Nana's drink fell through to the gem. A round glass bottle of red drink with a cork. */
function AloftTonic() {
  return (
    <group scale={1.2}>
      <mesh position={[0, -0.04, 0]}>
        <sphereGeometry args={[0.105, 12, 9]} />
        {lamb("#e03048", { emissive: "#c02040", emit: 0.45 })}
      </mesh>
      <mesh position={[0, -0.03, 0]}>
        <sphereGeometry args={[0.13, 12, 9]} />
        <meshBasicMaterial color="#d8f0ff" transparent opacity={0.28} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.13, 0]}>
        <cylinderGeometry args={[0.045, 0.06, 0.1, 10]} />
        <meshBasicMaterial color="#d8f0ff" transparent opacity={0.4} depthWrite={false} />
      </mesh>
      <mesh position={[0, 0.2, 0]}>
        <cylinderGeometry args={[0.04, 0.035, 0.06, 8]} />
        {lamb("#a8784a", { kind: "wood" })}
      </mesh>
      <mesh position={[-0.05, 0.02, 0.1]}>
        <sphereGeometry args={[0.022, 6, 5]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
    </group>
  );
}
/** Run 139: a caught fish fell through to the gem. A silver-blue fish, head up, tail and fins. */
function AloftFish() {
  return (
    <group rotation={[0, 0, Math.PI / 2 - 0.25]} scale={1.2}>
      <mesh scale={[1, 0.42, 0.26]}>
        <sphereGeometry args={[0.2, 12, 8]} />
        {lamb("#7a9cc0", { kind: "metal" })}
      </mesh>
      <mesh position={[0, -0.04, 0]} scale={[0.9, 0.22, 0.24]}>
        <sphereGeometry args={[0.19, 10, 6]} />
        {lamb("#e8eef4")}
      </mesh>
      <mesh position={[-0.24, 0, 0]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.3]}>
        <coneGeometry args={[0.1, 0.14, 6]} />
        {lamb("#5a7aa0")}
      </mesh>
      <mesh position={[0.02, 0.09, 0]} rotation={[0, 0, -0.5]} scale={[1, 1, 0.25]}>
        <coneGeometry args={[0.05, 0.1, 5]} />
        {lamb("#5a7aa0")}
      </mesh>
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[0.13, 0.02, sd * 0.045]}>
          <sphereGeometry args={[0.02, 6, 5]} />
          {lamb("#141414")}
        </mesh>
      ))}
    </group>
  );
}

/** Run 139: the belt pole (an 18 mm tube) vanished behind his head. A stout rod with a cork grip, a reel and a
 * red-and-white float on the line. */
function AloftPole() {
  return (
    <group rotation={[0, 0, -0.35]} position={[0, -0.15, 0]}>
      <mesh position={[0, 0.25, 0]}>
        <cylinderGeometry args={[0.018, 0.03, 0.9, 6]} />
        {lamb("#8a5a2a", { kind: "wood" })}
      </mesh>
      <mesh position={[0, -0.14, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 0.2, 8]} />
        {lamb("#c8a070", { kind: "wood" })}
      </mesh>
      <mesh position={[0.045, -0.02, 0]} rotation={[0, Math.PI / 2, 0]}>
        <cylinderGeometry args={[0.05, 0.05, 0.035, 10]} />
        {lamb("#9aa0a8", { kind: "metal" })}
      </mesh>
      <mesh position={[0.1, 0.42, 0]} rotation={[0, 0, 0.35]}>
        <cylinderGeometry args={[0.004, 0.004, 0.5, 3]} />
        <meshBasicMaterial color="#f4f4f4" />
      </mesh>
      <mesh position={[0.17, 0.22, 0]}>
        <sphereGeometry args={[0.04, 8, 6]} />
        {lamb("#e02a2a")}
      </mesh>
      <mesh position={[0.17, 0.18, 0]}>
        <sphereGeometry args={[0.032, 8, 6]} />
        {lamb("#f4f4f4")}
      </mesh>
    </group>
  );
}

function Model({ id }: { id: string }) {
  switch (id) {
    case "sword": return <group rotation={[Math.PI, 0, 0]} position={[0, -0.3, 0]}><HeroSword /></group>;
    case "fire": return <group rotation={[Math.PI, 0, 0]} position={[0, -0.3, 0]}><FireSword /></group>;
    case "ice": return <group rotation={[Math.PI, 0, 0]} position={[0, -0.3, 0]}><IceSword /></group>;
    case "boom": return <HeroBoom scale={0.6} />;
    case "bombs": return <AloftBomb />;
    case "lantern": return <AloftLantern />;
    case "flippers": return <AloftFlippers />;
    case "goggles": return <AloftGoggles />;
    case "freeze": return <AloftFreezer />;
    case "tonic": return <AloftTonic />;
    case "fish": return <AloftFish />;
    case "pole": return <AloftPole />;
    case "sling": return <HeroSling />;
    case "shield": return <HeroShield />;
    case "dragonShield": return <DragonScaleShield />;
    case "kite": return <AloftKite />;
    case "coin": return <RupeeMesh />;
    case "emerald": return <LushGem color="#e07a28" />;
    case "ruby": return <LushGem color="#c42828" />;
    case "sapphire": return <LushGem color="#2356e0" />;
    case "axe": return <AloftAxe />;
    case "ocarina": return <AloftFlute />;
    case "compass": return <AloftCompass />;
    case "hook": return <HookModel scale={2.2} />;
    case "key": return <AloftKey />;
    case "heart": return <AloftHeart color="#ff3a5a" />;
    case "container": return <AloftHeart color="#ffc23a" />;
    case "shiny": return <group rotation={[Math.PI, 0, 0]} scale={1.4}><ShinySword /></group>;
    case "nightfall": return <group rotation={[Math.PI, 0, 0]} scale={1.2}><NightfallSword /></group>;
    case "staff": return <group position={[0, -0.6, 0]} scale={0.85}><WizardStaff /></group>;
    case "crown": return <group scale={2}><GoldCrown /></group>;
    case "treasure": return <LushGem color="#3ab05a" />;
    default: return <LushGem color="#e8c040" />;
  }
}


const PK_HAND = new Vector3();
let pkMount: THREE.Object3D | null = null;
/** The hero's right-hand mount (Player 2's rig is skipped via userData.p2 / parent chain names). */
function pkHandMount(n: THREE.Object3D): THREE.Object3D | null {
  if (pkMount && pkMount.parent) return pkMount;
  pkMount = null;
  let root: THREE.Object3D = n;
  while (root.parent) root = root.parent;
  root.traverse((o) => {
    if (pkMount || o.name !== "nhHandMount") return;
    for (let q: THREE.Object3D | null = o; q; q = q.parent) if ((q.userData as { p2?: boolean }).p2) return;
    pkMount = o;
  });
  return pkMount;
}

export function GetItemAloft() {
  const g = useRef<THREE.Group>(null);
  // Swords model blade-down from the grip; flipped so the blade points at the sky.
  const [id, setId] = useState<string | null>(null);
  useFrame(({ clock }) => {
    const cur = (live.getItem as string | null) || null;
    if (cur !== id) setId(cur);
    const n = g.current;
    if (!n) return;
    // NUM-124 POCKET (Payton): a big-chest find is held up in front of him, carried down to his right hip and tucked
    // into his pocket (then hidden). Other finds and the jewel ceremony stay held over his head.
    const pkBig =
      Boolean(cur) && !live.ceremony && Boolean(live.chestOpen) && chestKindOf(live.chestOpen) === "big";
    const pkT = pkBig ? Math.max(0, live.chestOpen!.t - CHEST_TIMES.big.reveal) : 0;
    const pk = pkBig ? pocketPose(pkT) : null;
    n.visible = Boolean(cur) && !(pk && pk.tucked >= 1);
    if (!cur) return;
    if (pk) {
      const c = pocketCarry(pkT);
      const fx = -Math.sin(live.yaw);
      const fz = -Math.cos(live.yaw);
      const rx = Math.cos(live.yaw);
      const rz = -Math.sin(live.yaw);
      // in front of the chest -> front of the right hip
      const fwd = 0.4 - 0.2 * c;
      const side = 0.17 * c;
      const up = 1.22 - 0.5 * c;
      // The overhead-sized find would cover his arm and torso in the hand; show it at a hand-sized 0.5.
      const shrink = 0.5 * (1 - 0.55 * pk.tucked);
      n.scale.setScalar(Math.max(0.01, shrink));
      // NUM-124: ride in the right hand (nhHandMount, hero only) so the hand visibly carries the find down;
      // while it is tucked, slide from the hand into the front of the right hip (the pocket).
      const hand = pkHandMount(n);
      if (hand) {
        hand.getWorldPosition(PK_HAND);
        if (n.parent) n.parent.worldToLocal(PK_HAND);
        const k = pk.tucked;
        const hipX = live.x + fx * 0.2 + rx * 0.17;
        const hipZ = live.z + fz * 0.2 + rz * 0.17;
        const hipY = live.y + 0.98; // belt / pocket height (0.72 sat down on the thigh)
        n.position.set(
          PK_HAND.x + (hipX - PK_HAND.x) * k,
          PK_HAND.y + (hipY - PK_HAND.y) * k,
          PK_HAND.z + (hipZ - PK_HAND.z) * k,
        );
        n.rotation.y = clock.elapsedTime * 1.2 * (1 - c);
        return;
      }
      n.position.set(live.x + fx * fwd + rx * side, live.y + up + Math.sin(clock.elapsedTime * 3) * 0.02 * (1 - c), live.z + fz * fwd + rz * side);
      n.rotation.y = clock.elapsedTime * 1.2 * (1 - c);
      return;
    }
    n.scale.setScalar(1);
    const fx = -Math.sin(live.yaw) * 0.08;
    const fz = -Math.cos(live.yaw) * 0.08;
    // Run 139: 1.95 m (was 1.72, inside the top of his big head: a held-up bottle or pole hid behind it).
    // Run 148 JEWEL_LIFT: in the jewel ceremony the jewel at 1.95 m sat inside his hair (measured: centre 2.0 m up, not
    // a pixel showing); raised clear over the hair there. Other finds keep 1.95 m, held in the raised hand.
    const up = live.ceremony ? 2.72 : 1.95;
    n.position.set(live.x + fx, live.y + up + Math.sin(clock.elapsedTime * 3) * 0.03, live.z + fz);
    n.rotation.y = clock.elapsedTime * 1.2;
  });
  return <group ref={g} visible={false}>{id ? <Model id={id} /> : null}</group>;
}
