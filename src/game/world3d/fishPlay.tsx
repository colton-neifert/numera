import { useRef } from "react";
import { secretFound, toyCoins } from "./discovery";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { heightAt, TREE_TRUNK, DOCK, POND, pondWetU, pondSurfaceY, mainPondDrained } from "./field";
import { live } from "./live";
import { sfx } from "../audio";
import { useGame } from "../store";
import { revealItem } from "../items";
import { consumeTalk as consumeTalkRaw, consumeTalkOrSpare } from "../input";

function pay(n: number, key: string) {
  if (live.smashed[key]) return;
  live.smashed[key] = true;
  secretFound(key);
  const c = toyCoins(n);
  if (c > 0) revealItem("coin");
  sfx.ok();
}

export function FishPlay() {
  return (
    <group>
      <DockFish />
      <SwimFish />
      <GoldSkull />
    </group>
  );
}

function DockFish() {
  const wait = useRef(0);
  const bite = useRef(false);
  const bob = useRef<THREE.Mesh>(null);
  useFrame((_, dt) => {
    if (live.house) return;
    const onDock = Math.abs(live.x - DOCK.x) < 2.2 && Math.abs(live.z - DOCK.z) < 1.8 && live.grounded && !mainPondDrained();
    const byWater = pondWetU(live.x, live.z) > 0.05 && pondWetU(live.x, live.z) < 0.35;
    const fishing = (onDock || byWater) && live.stillT > 0.8 && (live.holding === "pole" || live.carry === "stick");
    if (fishing && !bite.current) {
      wait.current += dt;
      live.listen = live.listen || "The water is quiet. Wait.";
      if (wait.current > 2.6) {
        bite.current = true;
        sfx.ok();
        live.listen = "A bite. Pull!";
      }
    } else if (!fishing) {
      wait.current = 0;
      bite.current = false;
    }
    if (bite.current && (consumeTalkRaw() || live.slash)) {
      bite.current = false;
      wait.current = 0;
      pay(12, "dockfish");
      live.listen = "A fish. It flopped. Then it was a fish again.";
    }
    if (bob.current) {
      bob.current.visible = fishing || bite.current;
      const wy = pondSurfaceY();
      bob.current.position.set(DOCK.x - 1.9, wy + (bite.current ? 0.12 : 0.02 + Math.sin(live.playT * 3) * 0.03), DOCK.z + 0.8);
    }
  });
  return (
    <mesh ref={bob} visible={false}>
      <sphereGeometry args={[0.06, 6, 5]} />
      <meshLambertMaterial color="#c42828" />
    </mesh>
  );
}

function GoldSkull() {
  const x = TREE_TRUNK.x - 0.8;
  const z = TREE_TRUNK.z - 1.6;
  const y = heightAt(TREE_TRUNK.x, TREE_TRUNK.z) + 3.4;
  const down = useRef(false);
  const g = useRef<THREE.Group>(null);
  const py = useRef(y);
  useFrame((_, dt) => {
    if (live.house) return;
    const boom = live.lastBoom && Math.hypot(live.lastBoom.x - x, live.lastBoom.z - z) < 3.4;
    const roll = live.rolling && Math.hypot(live.x - TREE_TRUNK.x, live.z - TREE_TRUNK.z) < 1.6;
    if ((boom || roll) && !down.current) {
      down.current = true;
      live.listen = "Something fell out of the oak.";
    }
    if (down.current) py.current = Math.max(heightAt(x, z) + 0.2, py.current - dt * 8);
    if (down.current && Math.hypot(live.x - x, live.z - z) < 1.1 && py.current < heightAt(x, z) + 0.5) {
      pay(20, "goldskull");
      live.listen = "A gold skull. Who put that in a tree.";
    }
    if (g.current) {
      g.current.position.set(x, py.current, z);
      g.current.visible = !live.smashed.goldskull;
    }
    if (!down.current && Math.hypot(live.x - TREE_TRUNK.x, live.z - TREE_TRUNK.z) < 2.4)
      live.listen = live.listen || "Something gold in the branches. A bang. Or a roll into the trunk.";
  });
  return (
    <group ref={g} position={[x, y, z]}>
      <mesh>
        <sphereGeometry args={[0.16, 7, 6]} />
        <meshLambertMaterial color="#c9a227" />
      </mesh>
      <mesh position={[-0.05, 0.04, 0.12]}>
        <sphereGeometry args={[0.03, 5, 4]} />
        <meshLambertMaterial color="#1a120c" />
      </mesh>
      <mesh position={[0.05, 0.04, 0.12]}>
        <sphereGeometry args={[0.03, 5, 4]} />
        <meshLambertMaterial color="#1a120c" />
      </mesh>
    </group>
  );
}


/** Run 396 SWIM_FISH: little fish circle in the main pond. Swim up close and the A button says Collect. */
const SWIM_FISH_N = 5;
function SwimFish() {
  const grp = useRef<THREE.Group>(null);
  const fish = useRef(
    Array.from({ length: SWIM_FISH_N }, (_, i) => ({ a: (i / SWIM_FISH_N) * Math.PI * 2, r: 0.28 + (i % 3) * 0.12, w: 0.35 + (i % 2) * 0.15, back: 0, x: 0, z: 0, y: 0 })),
  );
  useFrame((_, dt) => {
    let near = false;
    const wy = pondSurfaceY();
    fish.current.forEach((f, i) => {
      f.a += dt * f.w * (i % 2 ? 1 : -1);
      f.back = Math.max(0, f.back - dt);
      f.x = POND.x + Math.cos(f.a) * POND.r * 1.0 * f.r * 1.4;
      f.z = POND.z + Math.sin(f.a) * POND.r * 0.7 * f.r * 1.4;
      // Run 397: backs breaking the surface (0.45-0.85 m down they were lost under the dark pond water, even from above).
      f.y = wy - 0.06 - (i % 3) * 0.03 + Math.sin(f.a * 3) * 0.03;
      const m = grp.current?.children[i];
      const here = !live.house && !mainPondDrained() && f.back <= 0;
      if (m) {
        m.visible = here;
        m.position.set(f.x, f.y, f.z);
        m.rotation.y = -f.a * (i % 2 ? 1 : -1) + (i % 2 ? Math.PI / 2 : -Math.PI / 2);
      }
      if (!here || !live.swim) return;
      if (Math.hypot(live.x - f.x, live.z - f.z) < 1.5 && Math.abs(live.y + 0.5 - f.y) < 1.8) {
        near = true;
        // Run 397: the hero controller runs first and eats every A press (stamping it as a spare when nothing of its
        // own used it), so the raw press never reached the fish. Take the spare like the other world talk spots.
        if (consumeTalkOrSpare()) {
          f.back = 45;
          useGame.getState().addFish();
          revealItem("fish");
          sfx.splash();
          sfx.ok();
          live.banner = "You caught a Fish!";
          live.bannerMs = 1600;
          near = false;
        }
      }
    });
    live.nearFish = near;
  });
  return (
    <group ref={grp}>
      {fish.current.map((_, i) => (
        <group key={i}>
          <mesh scale={[1.3, 0.75, 0.6]}>
            <sphereGeometry args={[0.22, 8, 6]} />
            <meshLambertMaterial color={i % 2 ? "#e8923a" : "#6aa0b8"} />
          </mesh>
          <mesh position={[-0.32, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
            <coneGeometry args={[0.13, 0.22, 4]} />
            <meshLambertMaterial color="#d8782a" />
          </mesh>
        </group>
      ))}
    </group>
  );
}
