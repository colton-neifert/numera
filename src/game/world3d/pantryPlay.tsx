// Run 157 PANTRY (Payton: bananas, flowers and cooked foods for the backpack). Banana plants and sweet-flower
// clumps you pick with F (they grow back), and cook fires (one by the hero's tree, one by Oakstead's fire pit)
// where the Cook panel turns raw food into better food. All small static meshes, mounted only when near.
import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { sfx } from "../audio";
import { useGame } from "../store";
import { heightAt } from "./field";
import { live } from "./live";
import { GRAB_T } from "./grabPose";
import { offerPickup } from "../groundPickup";
import { Near } from "./nearMount";
import { Flame } from "./actors";
import { sparkAt, sparkSpots } from "./fx";
import { FIRE_PIT } from "./village";
import { LushTree } from "./lush/trees";
import { FOREST } from "./forestPocket";
import { RUIN_TOWER } from "./landmarks";
import { HOLLOW_OAK, LOOKOUT } from "./northFields";
import { SLED_GATE } from "./sledHill";
import { BONES } from "./worldEvents";

// Home-wood spots were picked clear of the inner trunks, the great oak, the home tree, both logs and the spawn
// (probe in Run 157: 1.9 m+ clear on every side).
export const BANANAS = [
  { x: FOREST.x - 6.5, z: FOREST.z + 11.5, yaw: 0.4 },
  { x: FOREST.x + 8.5, z: FOREST.z - 11, yaw: 2.1 },
  { x: FIRE_PIT.x - 9.5, z: FIRE_PIT.z + 5.5, yaw: 1.2 },
];
export const FLOWERS = [
  { x: FOREST.x + 2.5, z: FOREST.z + 11.5 },
  { x: FOREST.x + 8.5, z: FOREST.z + 7 },
  { x: FIRE_PIT.x + 6.5, z: FIRE_PIT.z + 6 },
  { x: FIRE_PIT.x - 6.5, z: FIRE_PIT.z + 8.5 },
];
/** Run 157 HEARTFRUIT (Payton): exactly five rare heartfruit bushes in the whole game, one per area, each tucked
 *  out of the way. Hint: a faint pink glow and a sweet smell when you are close. Regrow slowly. */
export const HEARTFRUITS = [
  { x: RUIN_TOWER.x - 3.2, z: RUIN_TOWER.z - 3.4 },
  { x: HOLLOW_OAK.x + 0.4, z: HOLLOW_OAK.z - 3.6 },
  { x: BONES.x - 2.6, z: BONES.z + 2.2 },
  // Tucked between two pines west of the lookout, and in the trees behind the sled gate (probe-picked clearings).
  { x: LOOKOUT.x - 15.2, z: LOOKOUT.z + 4.2 },
  { x: SLED_GATE.x + 3.6, z: SLED_GATE.z + 9.0 },
];
const HEARTFRUIT_REGROW = 900;
export const COOK_FIRES = [
  { x: FOREST.x + 11.5, z: FOREST.z - 0.5, name: "Home cook fire" },
  { x: FIRE_PIT.x - 3.4, z: FIRE_PIT.z - 3.6, name: "Oakstead cook pot" },
];
const BANANA_REGROW = 90;
const FLOWER_REGROW = 60;
const PICK_R = 1.7;
const COOK_R = 2.4;

/** Seconds until each plant / clump is ready again (0 = ready). Not saved: everything is ripe on a fresh load. */
export const pantryState = {
  banana: BANANAS.map(() => 0),
  flower: FLOWERS.map(() => 0),
  heartfruit: HEARTFRUITS.map(() => 0),
  ver: 0,
};

// Run 346: ripe plants twinkle now and then, like every other pickup.
BANANAS.forEach((b, i) => sparkSpots.push({ x: b.x, z: b.z, y: heightAt(b.x, b.z) + 1.9, ready: () => pantryState.banana[i] === 0 }));
FLOWERS.forEach((f, i) => sparkSpots.push({ x: f.x, z: f.z, y: heightAt(f.x, f.z) + 0.55, ready: () => pantryState.flower[i] === 0 }));
HEARTFRUITS.forEach((f, i) => sparkSpots.push({ x: f.x, z: f.z, y: heightAt(f.x, f.z) + 0.9, ready: () => pantryState.heartfruit[i] === 0 }));

if (typeof window !== "undefined") (window as unknown as { __sparkSpots?: () => { x: number; y: number; z: number; ready: boolean }[] }).__sparkSpots = () => sparkSpots.map((s) => ({ x: s.x, y: s.y, z: s.z, ready: s.ready() }));

function say(text: string, ms = 2200) {
  live.banner = text;
  live.bannerMs = ms;
}

/** NUM-80: take the nearby plant (called when the action button is pressed by the ground-pickup prompt). */
function takePantry(pick: "banana" | "flower" | "heartfruit", pi: number) {
  if (pick === "banana") {
    const n = 2;
    useGame.getState().addPantry("banana", n);
    pantryState.banana[pi] = BANANA_REGROW;
    pantryState.ver++;
    const b = BANANAS[pi]!;
    sparkAt(b.x, heightAt(b.x, b.z) + 2.2, b.z, 6);
    sfx.pick();
    live.grabT = GRAB_T;
    say(`${n} bananas! Cook them for more.`);
  } else if (pick === "flower") {
    useGame.getState().addPantry("flower", 1);
    pantryState.flower[pi] = FLOWER_REGROW;
    pantryState.ver++;
    const f = FLOWERS[pi]!;
    sparkAt(f.x, heightAt(f.x, f.z) + 0.4, f.z, 5);
    sfx.pick();
    live.grabT = GRAB_T;
    say("A sweet flower! Brew it into tea on a fire.");
  } else if (pick === "heartfruit") {
    useGame.getState().addPantry("heartfruit", 1);
    pantryState.heartfruit[pi] = HEARTFRUIT_REGROW;
    pantryState.ver++;
    const f = HEARTFRUITS[pi]!;
    sparkAt(f.x, heightAt(f.x, f.z) + 0.9, f.z, 10);
    sfx.pick();
    live.grabT = GRAB_T;
    say("A Heartfruit! So rare. It's in your backpack.", 2800);

  }
}

/** Called from the play loop. `talk` is the F / chip press this frame. */
export function stepPantry(dt: number, talk: boolean) {
  let ch = false;
  for (const k of ["banana", "flower", "heartfruit"] as const) {
    const a = pantryState[k];
    for (let i = 0; i < a.length; i++)
      if (a[i]! > 0) {
        a[i] = Math.max(0, a[i]! - dt);
        if (a[i] === 0) ch = true;
      }
  }
  if (ch) pantryState.ver++;
  const free = !live.house && !live.mounted && !live.swim && live.realm === "surface" && !live.realmWarp;
  let pick: "banana" | "flower" | "heartfruit" | null = null;
  let pi = -1;
  let cook = -1;
  if (free) {
    BANANAS.forEach((b, i) => {
      if (pick || pantryState.banana[i]! > 0) return;
      if (Math.hypot(live.x - b.x, live.z - b.z) < PICK_R + 0.4) {
        pick = "banana";
        pi = i;
      }
    });
    FLOWERS.forEach((f, i) => {
      if (pick || pantryState.flower[i]! > 0) return;
      if (Math.hypot(live.x - f.x, live.z - f.z) < PICK_R) {
        pick = "flower";
        pi = i;
      }
    });
    HEARTFRUITS.forEach((f, i) => {
      if (pantryState.heartfruit[i]! > 0) return;
      const d = Math.hypot(live.x - f.x, live.z - f.z);
      if (!pick && d < PICK_R) {
        pick = "heartfruit";
        pi = i;
      } else if (d < 9 && !live.listen) live.listen = "Something smells sweet nearby.";
    });
    COOK_FIRES.forEach((c, i) => {
      if (cook < 0 && Math.hypot(live.x - c.x, live.z - c.z) < COOK_R) cook = i;
    });
  }
  live.nearPick = pick;
  live.nearCookFire = cook;
  // NUM-80: plants are picked with the action button through the ground-pickup prompt (Xbox A included). The press
  // reaches it as the controller's spare press, so one press picks one thing.
  if (pick && !live.nearNpc) {
    const spots = pick === "banana" ? BANANAS : pick === "flower" ? FLOWERS : HEARTFRUITS;
    const at = spots[pi]!;
    const kind = pick, idx = pi;
    offerPickup({
      key: "pantry-" + kind + "-" + idx,
      x: at.x,
      z: at.z,
      r: kind === "banana" ? PICK_R + 0.4 : PICK_R,
      verb: "Pick",
      name: kind === "banana" ? "Bananas" : kind === "flower" ? "Flower" : "Heartfruit",
      take: () => takePantry(kind, idx),
    });
  }
  if (!talk || live.nearNpc) return;
  if (cook >= 0 && !pick) {
    live.cookOpen = true;
  }
}

const mat = (c: string) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });

/** NUM-11 (Kal): the little village gets no weird banana plant. Its banana spot grows a normal leafy village
 *  tree instead, with the banana bunch hanging from a low branch (still picked the same way). */
export const VILLAGE_BANANA = 2;

function BananaPlant({ x, z, yaw, i }: { x: number; z: number; yaw: number; i: number }) {
  const y = heightAt(x, z);
  const bunch = useRef<THREE.Group>(null);
  const m = useMemo(() => ({ trunk: mat("#7a6a3a"), leaf: mat("#4f8a3a"), leaf2: mat("#3f7430"), fruit: mat("#f0cc3a"), stem: mat("#5a4a22") }), []);
  useFrame(() => {
    if (bunch.current) bunch.current.visible = pantryState.banana[i] === 0;
  });
  const leaves = [0, 1.25, 2.5, 3.75, 5.0];
  if (i === VILLAGE_BANANA) {
    return (
      <group position={[x, y, z]} rotation={[0, yaw, 0]} name="villageBananaTree">
        <LushTree kind="oak" variant={3} position={[0, -0.1, 0]} scale={1.0} />
        <group ref={bunch} position={[0.62, 2.15, 0.18]}>
          <mesh position={[0, 0.34, 0]} material={m.stem}>
            <cylinderGeometry args={[0.035, 0.035, 0.62, 5]} />
          </mesh>
          {[0, 1, 2, 3, 4].map((k) => (
            <mesh key={k} position={[Math.cos(k * 1.26) * 0.14, -0.05 - (k % 2) * 0.12, Math.sin(k * 1.26) * 0.14]} rotation={[0.5 * Math.sin(k * 1.26), 0, 0.5 * Math.cos(k * 1.26) + 0.3]} material={m.fruit} castShadow>
              <capsuleGeometry args={[0.06, 0.32, 2, 5]} />
            </mesh>
          ))}
        </group>
      </group>
    );
  }
  return (
    <group position={[x, y, z]} rotation={[0, yaw, 0]}>
      <mesh position={[0, 1.3, 0]} material={m.trunk} castShadow>
        <cylinderGeometry args={[0.16, 0.24, 2.6, 7]} />
      </mesh>
      {leaves.map((a, k) => (
        <group key={k} position={[0, 2.55, 0]} rotation={[0, a, 0]}>
          <mesh position={[0, 0.25, 0.95]} rotation={[-0.55 - (k % 2) * 0.25, 0, 0]} material={k % 2 ? m.leaf2 : m.leaf} castShadow>
            <boxGeometry args={[0.7, 0.04, 2.0]} />
          </mesh>
        </group>
      ))}
      <group ref={bunch} position={[0.32, 2.05, 0]}>
        <mesh position={[0, 0.3, 0]} material={m.stem}>
          <cylinderGeometry args={[0.04, 0.04, 0.5, 5]} />
        </mesh>
        {[0, 1, 2, 3, 4].map((k) => (
          <mesh key={k} position={[Math.cos(k * 1.26) * 0.14, -0.05 - (k % 2) * 0.12, Math.sin(k * 1.26) * 0.14]} rotation={[0.5 * Math.sin(k * 1.26), 0, 0.5 * Math.cos(k * 1.26) + 0.3]} material={m.fruit} castShadow>
            <capsuleGeometry args={[0.06, 0.32, 2, 5]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

function FlowerClump({ x, z, i }: { x: number; z: number; i: number }) {
  const y = heightAt(x, z);
  const g = useRef<THREE.Group>(null);
  const m = useMemo(() => ({ stem: mat("#3d6a32"), petal: new THREE.MeshLambertMaterial({ color: "#ff9ccc", emissive: "#6a2040", flatShading: true }), mid: new THREE.MeshLambertMaterial({ color: "#ffe066", emissive: "#5a4000", flatShading: true }) }), []);
  useFrame(() => {
    if (g.current) g.current.visible = pantryState.flower[i] === 0;
  });
  const spots = [
    [0, 0, 0.5],
    [0.28, 0.2, 0.38],
    [-0.22, 0.25, 0.42],
    [0.1, -0.3, 0.34],
  ] as const;
  return (
    <group ref={g} position={[x, y, z]} scale={1.45}>
      {spots.map(([dx, dz, h], k) => (
        <group key={k} position={[dx, 0, dz]}>
          <mesh position={[0, h / 2, 0]} material={m.stem}>
            <cylinderGeometry args={[0.02, 0.025, h, 4]} />
          </mesh>
          <mesh position={[0, h, 0]} material={m.petal} castShadow>
            <dodecahedronGeometry args={[0.11, 0]} />
          </mesh>
          <mesh position={[0, h + 0.07, 0]} material={m.mid}>
            <dodecahedronGeometry args={[0.05, 0]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function HeartfruitBush({ x, z, i }: { x: number; z: number; i: number }) {
  const y = heightAt(x, z);
  const fruit = useRef<THREE.Group>(null);
  const m = useMemo(
    () => ({
      leaf: mat("#2f6a34"),
      leaf2: mat("#3d7e3a"),
      stem: mat("#4a3a20"),
      fruit: new THREE.MeshPhongMaterial({ color: "#d8183e", emissive: "#5a0818", shininess: 90, specular: "#ffd0da", flatShading: true }),
      shine: new THREE.MeshBasicMaterial({ color: "#ffe0e8" }),
      glow: new THREE.MeshBasicMaterial({ color: "#ff7a9a", transparent: true, opacity: 0.16, depthWrite: false }),
    }),
    [],
  );
  useFrame(({ clock }) => {
    if (!fruit.current) return;
    fruit.current.visible = pantryState.heartfruit[i] === 0;
    const t = clock.elapsedTime;
    fruit.current.position.y = 0.95 + Math.sin(t * 1.4 + i) * 0.015;
    fruit.current.scale.setScalar(1 + Math.sin(t * 2.2 + i) * 0.025);
  });
  return (
    <group position={[x, y, z]}>
      {[0, 1.3, 2.6, 3.9, 5.2].map((a, k) => (
        <mesh key={k} position={[Math.sin(a) * 0.32, 0.38 + (k % 2) * 0.12, Math.cos(a) * 0.32]} rotation={[0.3 * Math.cos(a), a, 0.3 * Math.sin(a)]} material={k % 2 ? m.leaf2 : m.leaf} castShadow>
          <dodecahedronGeometry args={[0.32, 0]} />
        </mesh>
      ))}
      <mesh position={[0, 0.78, 0]} material={m.stem}>
        <cylinderGeometry args={[0.02, 0.03, 0.3, 4]} />
      </mesh>
      <group ref={fruit} position={[0, 0.95, 0]}>
        {/* Plump heart-ish fruit: two lobes over a rounded point, glossy with a highlight and a soft glow. */}
        <mesh position={[-0.07, 0.04, 0]} material={m.fruit} castShadow>
          <icosahedronGeometry args={[0.13, 1]} />
        </mesh>
        <mesh position={[0.07, 0.04, 0]} material={m.fruit} castShadow>
          <icosahedronGeometry args={[0.13, 1]} />
        </mesh>
        <mesh position={[0, -0.07, 0]} rotation={[Math.PI, 0, 0]} material={m.fruit}>
          <coneGeometry args={[0.15, 0.18, 7]} />
        </mesh>
        <mesh position={[-0.09, 0.1, 0.1]} material={m.shine}>
          <icosahedronGeometry args={[0.028, 0]} />
        </mesh>
        <mesh position={[0, 0.17, 0]} rotation={[0, 0, 0.5]} material={m.leaf2}>
          <boxGeometry args={[0.16, 0.02, 0.07]} />
        </mesh>
        <mesh material={m.glow}>
          <sphereGeometry args={[0.34, 10, 8]} />
        </mesh>
      </group>
    </group>
  );
}

function CookFire({ x, z }: { x: number; z: number }) {
  const y = heightAt(x, z);
  const m = useMemo(() => ({ rock: mat("#5e584c"), wood: mat("#4a3020"), pot: mat("#2a2a2e"), soup: mat("#b8743a") }), []);
  return (
    <group position={[x, y, z]}>
      {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => (
        <mesh key={k} position={[Math.sin(k * 0.785) * 0.55, 0.08, Math.cos(k * 0.785) * 0.55]} material={m.rock} castShadow>
          <dodecahedronGeometry args={[0.13, 0]} />
        </mesh>
      ))}
      {[0, 2.1, 4.2].map((a, k) => (
        <mesh key={`l${k}`} position={[Math.sin(a) * 0.7, 0.7, Math.cos(a) * 0.7]} rotation={[Math.cos(a) * -0.38, 0, Math.sin(a) * 0.38]} material={m.wood} castShadow>
          <cylinderGeometry args={[0.035, 0.04, 1.5, 5]} />
        </mesh>
      ))}
      <mesh position={[0, 0.62, 0]} material={m.pot} castShadow>
        <sphereGeometry args={[0.3, 8, 6, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65]} />
      </mesh>
      <mesh position={[0, 0.7, 0]} rotation={[-Math.PI / 2, 0, 0]} material={m.soup}>
        <circleGeometry args={[0.26, 10]} />
      </mesh>
      <group position={[0, 0.05, 0]}>
        <Flame scale={0.6} />
      </group>
    </group>
  );
}

/** The home wood's Isolate hides meshes far from the wood, and a just-mounted mesh still sits at the origin for a
 *  frame, so mark ours as kept (they are only mounted when near anyway). */
function Keep({ children }: { children: ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useLayoutEffect(() => {
    // Children mount in the same commit, so one pass on mount marks them all.
    g.current?.traverse((o) => {
      o.userData.forestKeep = true;
    });
  }, []);
  return <group ref={g}>{children}</group>;
}

export function PantryWorld() {
  return (
    <>
      {BANANAS.map((b, i) => (
        <Near key={`b${i}`} x={b.x} z={b.z} r={46}>
          <Keep>
            <BananaPlant {...b} i={i} />
          </Keep>
        </Near>
      ))}
      {FLOWERS.map((f, i) => (
        <Near key={`f${i}`} x={f.x} z={f.z} r={34}>
          <Keep>
            <FlowerClump {...f} i={i} />
          </Keep>
        </Near>
      ))}
      {HEARTFRUITS.map((f, i) => (
        <Near key={`h${i}`} x={f.x} z={f.z} r={40}>
          <Keep>
            <HeartfruitBush {...f} i={i} />
          </Keep>
        </Near>
      ))}
      {COOK_FIRES.map((c, i) => (
        <Near key={`c${i}`} x={c.x} z={c.z} r={46}>
          <Keep>
            <CookFire x={c.x} z={c.z} />
          </Keep>
        </Near>
      ))}
    </>
  );
}
