import { useMemo } from "react";
import * as THREE from "three";
import { heightAt } from "./field";
import { fieldRockMaterial, rockGeo } from "./rockMat";
import { StaticMerge } from "./staticMerge";
import { lamb } from "./mats";
import { HILL_SKIRT, HILL_STAIRS, HILL_TERRACES, HILL_WALLS, type HillKind } from "./siteHill";

/**
 * Run 475 SITE_HILLS art: a town hill's terrace rock walls, foot boulders and wooden stairs, in world coordinates.
 * Shapes come from siteHill.ts. Three merged draws (walls, boulders, stairs) per town; nothing live.
 */
function h(i: number, k: number) {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
}
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);

export function SiteHillArt({ kind }: { kind: HillKind }) {
  const data = useMemo(() => {
    const idx = HILL_TERRACES.map((t, i) => (t.kind === kind ? i : -1)).filter((i) => i >= 0);
    const tops = new Map(idx.map((i) => [i, heightAt(HILL_TERRACES[i]!.x, HILL_TERRACES[i]!.z)]));
    const walls = HILL_WALLS.map((w, i) => ({ w, i }))
      .filter(({ w }) => w.kind === kind)
      .map(({ w, i }) => {
        const top = tops.get(w.ti)! + 0.1 + h(i, 11) * 0.16;
        const bot = Math.min(heightAt(w.x0, w.z1), heightAt(w.x1, w.z1), heightAt(w.x0, w.z0), heightAt(w.x1, w.z0)) - 0.8;
        const y0 = Math.min(bot, top - 0.5);
        const jz = w.front ? (h(i, 12) - 0.5) * 0.22 : 0;
        const jx = w.front ? 0 : (h(i, 13) - 0.5) * 0.18;
        return { p: [(w.x0 + w.x1) / 2 + jx, (top + y0) / 2, (w.z0 + w.z1) / 2 + jz] as [number, number, number], s: [w.x1 - w.x0 + 0.04, top - y0, w.z1 - w.z0] as [number, number, number] };
      });
    const rocks: { p: [number, number, number]; s: [number, number, number]; r: number; v: number }[] = [];
    const steps: { p: [number, number, number]; s: [number, number, number]; dark: boolean }[] = [];
    let n = 0;
    for (const ti of idx) {
      const t = HILL_TERRACES[ti]!;
      const st = HILL_STAIRS[ti]!;
      const top = tops.get(ti)!;
      const foot = HILL_SKIRT + 0.15;
      const put = (x: number, z: number, big: number, sink = 0.38) => {
        const s = big * (0.85 + h(ti * 50 + n, 1) * 0.4);
        rocks.push({ p: [x, heightAt(x, z) - s * sink, z], s: [s * 1.25, s * (0.7 + h(ti * 50 + n, 2) * 0.4), s], r: h(ti * 50 + n, 3) * 6, v: (ti + n) % 6 });
        n++;
      };
      for (let x = t.x0 - foot + 0.7; x <= t.x1 + foot - 0.7; x += 2.1) {
        if (Math.abs(x - st.x) < st.half + 1.1) continue;
        if (h(ti * 50 + n, 9) < 0.4) { n++; continue; }
        put(x, t.z1 + foot + 0.4, 0.8);
      }
      put(st.x - st.half - 0.85, t.z1 + foot + 0.6, 0.9, 0.3);
      put(st.x + st.half + 0.85, t.z1 + foot + 0.6, 0.8, 0.3);
      for (let z = t.z0 + 1.6; z < t.z1; z += 2.8) {
        for (const x of [t.x0 - foot - 0.45, t.x1 + foot + 0.45]) {
          if (heightAt(x, z) > top - 0.8) continue;
          put(x, z, 0.75);
        }
      }
      // Stairs: 8 treads, side posts and rails.
      const N = 8;
      for (let k = 0; k < N; k++) {
        const z = st.zPath - ((k + 0.5) / N) * (st.zPath - st.zTop);
        steps.push({ p: [st.x, heightAt(st.x, z) + 0.05, z], s: [st.half * 2 - 0.1, 0.16, (st.zPath - st.zTop) / N - 0.06], dark: k % 2 === 1 });
      }
      for (const side of [-1, 1]) {
        const x = st.x + side * (st.half + 0.12);
        const y0 = heightAt(x, st.zPath - 0.2);
        const y1 = heightAt(x, st.zTop + 0.2);
        steps.push({ p: [x, y0 + 0.5, st.zPath - 0.2], s: [0.14, 1.0, 0.14], dark: true });
        steps.push({ p: [x, y1 + 0.5, st.zTop + 0.2], s: [0.14, 1.0, 0.14], dark: true });
        const len = Math.hypot(st.zPath - st.zTop - 0.4, y1 - y0);
        const rail = new THREE.Object3D();
        rail.position.set(x, (y0 + y1) / 2 + 0.95, (st.zPath + st.zTop) / 2);
        steps.push({ p: [rail.position.x, rail.position.y, rail.position.z], s: [0.1, 0.1, len], dark: false, r: Math.atan2(y1 - y0, st.zPath - st.zTop - 0.4) } as never);
      }
    }
    return { walls, rocks, steps };
  }, [kind]);
  const wallMat = fieldRockMaterial("#857e70");
  const rockMat = fieldRockMaterial("#8d867a");
  const wood = lamb("#8a6232", { kind: "wood" });
  const dark = lamb("#5a3d24", { kind: "wood" });
  return (
    <group>
      <StaticMerge>
        {data.walls.map((w, i) => (
          <mesh key={i} geometry={UNIT_BOX} position={w.p} scale={w.s} material={wallMat} castShadow receiveShadow />
        ))}
      </StaticMerge>
      <StaticMerge>
        {data.rocks.map((r, i) => (
          <mesh key={i} geometry={rockGeo(1, r.v)} material={rockMat} position={r.p} scale={r.s} rotation={[0, r.r, 0]} castShadow receiveShadow />
        ))}
      </StaticMerge>
      <StaticMerge>
        {data.steps.map((s, i) => (
          <mesh key={i} geometry={UNIT_BOX} position={s.p} scale={s.s} rotation={[(s as { r?: number }).r ?? 0, 0, 0]} castShadow receiveShadow>
            {s.dark ? dark : wood}
          </mesh>
        ))}
      </StaticMerge>
    </group>
  );
}
