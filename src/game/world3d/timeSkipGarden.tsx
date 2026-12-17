/**
 * NUM-59 HERO_TIMESKIP: Oakstead's planting patches and the new villagers after the seven years (rules in ../timeSkip).
 * Stand on a soft soil patch with a seed to plant it; before the skip it is a tiny sprout. After the skip each patch
 * is a big grown plant (apple tree, blossom tree, sunflowers, pumpkins, berry bush) that gives a reward the first time
 * you walk up to it. After the skip new kids and grown-ups live in Oakstead. Mounted inside YearsMark (years.tsx).
 * Plain Lambert meshes + the shared LushTree (iPad-safe).
 */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame } from "../store";
import { sfx } from "../audio";
import { live } from "./live";
import { heightAt, VX, VZ, vPull } from "./field";
import { N64Person, HERO_LOOK } from "./actors";
import { LushTree } from "./lush/trees";
import { PLOTS, PLANT_DWELL, PLOT_R, PLANT_NAME, PLANT_REWARD, GROWN_SCALE, SPROUT_SCALE, NEW_FOLK, canPlant, plotKey, pickKey, plotStage, yearsGone, type PlantKind } from "../timeSkip";

/** The old years-garden spot (years.tsx GARDEN); the patches sit around it. */
export const GARDEN_AT = vPull(VX + 22, VZ - 12);
export const plotAt = (i: number) => ({ x: GARDEN_AT.x + PLOTS[i]!.dx, z: GARDEN_AT.z + PLOTS[i]!.dz });

const M: Record<string, THREE.MeshLambertMaterial> = {};
const lam = (c: string) => (M[c] ??= new THREE.MeshLambertMaterial({ color: c }));

function Sprout() {
  return (
    <group scale={SPROUT_SCALE * 6}>
      <mesh position={[0, 0.12, 0]} material={lam("#4f8a34")}>
        <cylinderGeometry args={[0.012, 0.016, 0.24, 5]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * 0.06, 0.22, 0]} rotation={[0, 0, -s * 0.9]} scale={[1, 0.35, 0.6]} material={lam("#6aae44")}>
          <sphereGeometry args={[0.07, 8, 6]} />
        </mesh>
      ))}
    </group>
  );
}

function Grown({ kind, picked }: { kind: PlantKind; picked: boolean }) {
  const k = GROWN_SCALE[kind];
  if (kind === "apple" || kind === "blossom")
    return (
      <group scale={k}>
        <LushTree kind={kind === "apple" ? "oak" : "blossom"} variant={kind === "apple" ? 1 : 0} scale={0.62} />
        {kind === "apple" && !picked
          ? [
              [0.9, 2.6, 0.4],
              [-0.7, 2.9, 0.6],
              [0.2, 3.2, -0.9],
              [-0.5, 2.4, -0.6],
              [0.8, 3.0, -0.3],
            ].map((p, i) => (
              <mesh key={i} position={p as [number, number, number]} material={lam("#c83a2a")}>
                <sphereGeometry args={[0.11, 8, 6]} />
              </mesh>
            ))
          : null}
      </group>
    );
  if (kind === "berry")
    return (
      <group scale={k}>
        <LushTree kind="bush" variant={2} scale={0.7} />
        {!picked
          ? Array.from({ length: 9 }, (_, i) => (
              <mesh key={i} position={[Math.cos(i * 2.4) * 0.6, 0.5 + (i % 3) * 0.22, Math.sin(i * 2.4) * 0.6]} material={lam("#5a2a6a")}>
                <sphereGeometry args={[0.06, 6, 5]} />
              </mesh>
            ))
          : null}
      </group>
    );
  if (kind === "sunflower")
    return (
      <group scale={k}>
        {[0, 1, 2, 3, 4].map((i) => {
          const a = i * 1.26;
          const r = i === 0 ? 0 : 0.34;
          const h = 1.7 + (i % 3) * 0.25;
          return (
            <group key={i} position={[Math.cos(a) * r, 0, Math.sin(a) * r]} rotation={[0, a, 0]}>
              <mesh position={[0, h / 2, 0]} material={lam("#4d7f2e")}>
                <cylinderGeometry args={[0.025, 0.035, h, 6]} />
              </mesh>
              {[0.4, 0.8].map((y) => (
                <mesh key={y} position={[0.1, h * y, 0]} rotation={[0, 0, -0.8]} scale={[1, 0.25, 0.55]} material={lam("#5c9638")}>
                  <sphereGeometry args={[0.14, 8, 6]} />
                </mesh>
              ))}
              <group position={[0, h, 0.04]} rotation={[-0.35, 0, 0]}>
                <mesh rotation={[Math.PI / 2, 0, 0]} material={lam("#f0b81c")}>
                  <cylinderGeometry args={[0.2, 0.2, 0.03, 14]} />
                </mesh>
                <mesh position={[0, 0, -0.02]} rotation={[Math.PI / 2, 0, 0]} material={lam("#5a3416")}>
                  <cylinderGeometry args={[0.1, 0.1, 0.05, 12]} />
                </mesh>
              </group>
            </group>
          );
        })}
      </group>
    );
  // pumpkin patch
  return (
    <group scale={k}>
      {[
        [0, 0, 0, 0.42],
        [0.7, 0, 0.35, 0.3],
        [-0.55, 0, 0.45, 0.26],
      ].map(([x, , z, r], i) =>
        picked && i === 0 ? null : (
          <group key={i} position={[x!, r! * 0.75, z!]}>
            <mesh scale={[1, 0.75, 1]} material={lam("#e07a1c")}>
              <sphereGeometry args={[r!, 12, 8]} />
            </mesh>
            <mesh position={[0, r! * 0.78, 0]} material={lam("#5a4220")}>
              <cylinderGeometry args={[0.03, 0.04, 0.14, 5]} />
            </mesh>
          </group>
        ),
      )}
      {[0, 1, 2, 3].map((i) => (
        <mesh key={"l" + i} position={[Math.cos(i * 1.7) * 0.55, 0.06, Math.sin(i * 1.7) * 0.55]} scale={[1, 0.18, 1]} material={lam("#4f8a34")}>
          <sphereGeometry args={[0.26, 8, 6]} />
        </mesh>
      ))}
    </group>
  );
}

function PlotMesh({ i }: { i: number }) {
  const stage = useGame((s) => plotStage(s.quests, i));
  const p = plotAt(i);
  const y = heightAt(p.x, p.z);
  const kind = PLOTS[i]!.kind;
  return (
    <group position={[p.x, y, p.z]}>
      {stage === "empty" || stage === "sprout" ? (
        <mesh position={[0, 0.02, 0]} material={lam(stage === "empty" ? "#5a3e26" : "#4a3220")} receiveShadow>
          <cylinderGeometry args={[0.62, 0.7, 0.06, 18]} />
        </mesh>
      ) : null}
      {stage === "sprout" ? <Sprout /> : null}
      {stage === "grown" || stage === "picked" ? <Grown kind={kind} picked={stage === "picked"} /> : null}
    </group>
  );
}

export function TimeSkipGarden() {
  const dwell = useRef(0);
  const cool = useRef(0);
  const yearsOn = useGame((s) => yearsGone(s.quests));
  useFrame((_, dt) => {
    if (live.house) return;
    cool.current = Math.max(0, cool.current - dt);
    const g = useGame.getState();
    let onPlot = -1;
    for (let i = 0; i < PLOTS.length; i++) {
      const p = plotAt(i);
      const d = Math.hypot(live.x - p.x, live.z - p.z);
      const stage = plotStage(g.quests, i);
      if (stage === "grown" && d < PLOT_R + 1.1 && cool.current <= 0) {
        const r = PLANT_REWARD[PLOTS[i]!.kind];
        g.setQuest(pickKey(i), 1);
        for (let n = 0; n < r.apples; n++) g.addApple();
        if (r.coins) g.addCoins(r.coins);
        if (r.heal) g.healAll();
        live.hint = r.say;
        sfx.chime();
        cool.current = 1.2;
      }
      if (d < PLOT_R) onPlot = i;
    }
    if (onPlot < 0) {
      dwell.current = 0;
    } else {
      const seeds = g.seeds ?? 0;
      if (canPlant(g.quests, onPlot, seeds)) {
        live.listen = live.listen || "Soft soil. Stand still here to plant a seed.";
        dwell.current += Math.abs(live.speed) < 1 ? dt : 0;
        if (dwell.current >= PLANT_DWELL && cool.current <= 0) {
          dwell.current = 0;
          cool.current = 1;
          useGame.setState({ seeds: Math.max(0, seeds - 1) });
          g.setQuest(plotKey(onPlot), 1);
          live.hint = "You planted the " + PLANT_NAME[PLOTS[onPlot]!.kind] + ". It's just a tiny sprout for now.";
          sfx.ok();
        }
      } else if (plotStage(g.quests, onPlot) === "empty" && !yearsGone(g.quests)) {
        live.listen = live.listen || "Soft soil. Bring a seed to plant here. Cut grass to find seeds.";
      } else if (plotStage(g.quests, onPlot) === "sprout") {
        live.listen = live.listen || "Your little sprout. It needs a long, long time to grow.";
      }
    }
    if (yearsGone(g.quests)) {
      for (const f of NEW_FOLK) {
        const at = vPull(VX + f.dx, VZ + f.dz);
        if (Math.hypot(live.x - at.x, live.z - at.z) < 2.4) live.listen = live.listen || f.say;
      }
    }
  });
  return (
    <group>
      {PLOTS.map((p) => (
        <PlotMesh key={p.id} i={p.id} />
      ))}
      {yearsOn
        ? NEW_FOLK.map((f) => {
            const at = vPull(VX + f.dx, VZ + f.dz);
            return <N64Person key={f.id} look={{ ...HERO_LOOK, ...f.look, pants: f.look.pants ?? HERO_LOOK.pants }} x={at.x} z={at.z} seed={f.id.length * 7} facing={f.facing} kid={f.kid} stay />;
          })
        : null}
    </group>
  );
}
