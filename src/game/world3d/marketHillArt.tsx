import { useMemo } from "react";
import * as THREE from "three";
import { heightAt } from "./field";
import { fieldRockMaterial, rockGeo } from "./rockMat";
import { StaticMerge } from "./staticMerge";
import { lamb } from "./mats";
import { MARKET, MARKET_FLOOR } from "./marketShape";
import { MKT_GEOM, MKT_HOUSES, MKT_WALLS, mktLocal } from "./marketHill";

/**
 * Run 477 MARKET_HILL art: rock walls on each terrace front and side, foot boulders, wooden stairs from the square,
 * stone flags, and crates / barrels round the square. Three merged draws; nothing live.
 */
function h(i: number, k: number) {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
}
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const F = MARKET_FLOOR;

export function MarketHillArt() {
  const data = useMemo(() => {
    const walls: { p: [number, number, number]; s: [number, number, number]; ry: number }[] = [];
    MKT_WALLS.forEach((w, k) => {
      const hs = MKT_HOUSES[w.i]!;
      const top = F + hs.rise + 0.1 + h(k, 3) * 0.14;
      const uc = (w.u0 + w.u1) / 2, vc = (w.v0 + w.v1) / 2;
      const [lx, lz] = mktLocal(w.i, uc, vc);
      // bottom: lowest ground just outside the wall
      let bot = top;
      for (const [uu, vv] of [[w.u0 - 0.6, vc], [w.u1 + 0.6, vc], [uc, w.v0 - 0.6], [uc, w.v1 + 0.6]] as [number, number][]) {
        const [ax, az] = mktLocal(w.i, uu, vv);
        bot = Math.min(bot, heightAt(MARKET.x + ax, MARKET.z + az));
      }
      bot = Math.min(bot - 0.6, top - 0.5);
      walls.push({ p: [MARKET.x + lx, (top + bot) / 2, MARKET.z + lz], s: [w.v1 - w.v0, top - bot, w.u1 - w.u0], ry: hs.a });
    });
    const rocks: { p: [number, number, number]; s: [number, number, number]; r: number; v: number }[] = [];
    const steps: { p: [number, number, number]; s: [number, number, number]; ry: number; rx: number; dark: boolean }[] = [];
    const flags: { p: [number, number, number]; s: [number, number, number]; ry: number; tone: number }[] = [];
    MKT_HOUSES.forEach((hs) => {
      const G = MKT_GEOM;
      // foot boulders beside the stair and along the wall foot
      for (const v of [-hs.w / 2 - 0.4, hs.w / 2 + 0.4, -G.STAIR_HALF - 0.9, G.STAIR_HALF + 0.9]) {
        const [lx, lz] = mktLocal(hs.i, G.FRONT_R + G.SKIRT + 0.55, v);
        const x = MARKET.x + lx, z = MARKET.z + lz;
        const s = 0.7 + h(hs.i * 9 + Math.round(v * 3), 2) * 0.35;
        rocks.push({ p: [x, heightAt(x, z) - s * 0.35, z], s: [s * 1.2, s * 0.8, s], r: h(hs.i, Math.round(v)) * 6, v: hs.i % 6 });
      }
      // stairs
      const N = Math.max(4, Math.round(hs.rise / 0.3));
      const u0 = G.PLAZA - 0.4, u1 = G.FRONT_R;
      for (let k = 0; k < N; k++) {
        const u = u0 + ((k + 0.5) / N) * (u1 - u0);
        const [lx, lz] = mktLocal(hs.i, u, 0);
        const x = MARKET.x + lx, z = MARKET.z + lz;
        steps.push({ p: [x, heightAt(x, z) + 0.05, z], s: [G.STAIR_HALF * 2 - 0.1, 0.14, (u1 - u0) / N - 0.05], ry: hs.a, rx: 0, dark: k % 2 === 1 });
      }
      const yTop = F + hs.rise;
      for (const side of [-1, 1]) {
        const v = side * (G.STAIR_HALF + 0.12);
        const [ax, az] = mktLocal(hs.i, u0, v);
        const [bx, bz] = mktLocal(hs.i, u1, v);
        steps.push({ p: [MARKET.x + ax, F + 0.5, MARKET.z + az], s: [0.14, 1.0, 0.14], ry: hs.a, rx: 0, dark: true });
        steps.push({ p: [MARKET.x + bx, yTop + 0.5, MARKET.z + bz], s: [0.14, 1.0, 0.14], ry: hs.a, rx: 0, dark: true });
        const len = Math.hypot(u1 - u0, yTop - F);
        const [mx, mz] = mktLocal(hs.i, (u0 + u1) / 2, v);
        steps.push({ p: [MARKET.x + mx, (F + yTop) / 2 + 0.95, MARKET.z + mz], s: [0.1, 0.1, len], ry: hs.a, rx: -Math.atan2(yTop - F, u1 - u0), dark: false });
      }
      // stone flags from the stair top to the door
      const rc = Math.hypot(hs.lx, hs.lz);
      for (let u = G.FRONT_R + 0.35; u < rc - hs.d / 2 - 0.2; u += 0.7) {
        const [lx, lz] = mktLocal(hs.i, u, 0);
        flags.push({ p: [MARKET.x + lx, F + hs.rise + 0.05, MARKET.z + lz], s: [0.8, 0.08, 0.55], ry: hs.a, tone: hs.i % 3 });
      }
    });
    // crates and barrels round the square, between the stairs
    const props: { p: [number, number, number]; r: number; barrel: boolean }[] = [];
    for (let k = 0; k < 12; k++) {
      const a = ((k * 30 + 5) * Math.PI) / 180;
      const rr = 15.6;
      const x = MARKET.x + Math.sin(a) * rr, z = MARKET.z + Math.cos(a) * rr;
      if (Math.abs(Math.sin(a)) < 0.25) continue;
      props.push({ p: [x, heightAt(x, z), z], r: a, barrel: k % 2 === 0 });
    }
    return { walls, rocks, steps, flags, props };
  }, []);
  const wallMat = fieldRockMaterial("#857e70");
  const rockMat = fieldRockMaterial("#8d867a");
  const wood = lamb("#8a6232", { kind: "wood" });
  const dark = lamb("#5a3d24", { kind: "wood" });
  const flagMats = [lamb("#9a9284", { kind: "stone" }), lamb("#8b8478", { kind: "stone" }), lamb("#a69d8c", { kind: "stone" })];
  const barrelMat = lamb("#6a4a28", { kind: "wood" });
  const crateMat = lamb("#8a6840", { kind: "wood" });
  return (
    <group>
      <StaticMerge>
        {data.walls.map((w, i) => (
          <mesh key={i} geometry={UNIT_BOX} position={w.p} scale={w.s} rotation={[0, w.ry, 0]} material={wallMat} castShadow receiveShadow />
        ))}
      </StaticMerge>
      <StaticMerge>
        {data.rocks.map((r, i) => (
          <mesh key={i} geometry={rockGeo(1, r.v)} material={rockMat} position={r.p} scale={r.s} rotation={[0, r.r, 0]} castShadow receiveShadow />
        ))}
        {data.flags.map((f, i) => (
          <mesh key={"f" + i} geometry={UNIT_BOX} position={f.p} scale={f.s} rotation={[0, f.ry, 0]} receiveShadow>
            {flagMats[f.tone]}
          </mesh>
        ))}
      </StaticMerge>
      <StaticMerge>
        {data.steps.map((s, i) => (
          <mesh key={i} geometry={UNIT_BOX} position={s.p} scale={s.s} rotation={[s.rx, s.ry, 0]} castShadow receiveShadow>
            {s.dark ? dark : wood}
          </mesh>
        ))}
        {data.props.map((q, i) =>
          q.barrel ? (
            <group key={"q" + i} position={q.p}>
              <mesh position={[0, 0.36, 0]} castShadow>
                <cylinderGeometry args={[0.3, 0.33, 0.72, 8]} />
                {barrelMat}
              </mesh>
              <mesh position={[0.62, 0.24, 0.1]} rotation={[0, q.r, 0]} castShadow>
                <boxGeometry args={[0.46, 0.46, 0.46]} />
                {crateMat}
              </mesh>
            </group>
          ) : (
            <group key={"q" + i} position={q.p} rotation={[0, q.r, 0]}>
              <mesh position={[0, 0.26, 0]} castShadow>
                <boxGeometry args={[0.52, 0.52, 0.52]} />
                {crateMat}
              </mesh>
              <mesh position={[0.1, 0.72, 0.05]} rotation={[0, 0.4, 0]} castShadow>
                <boxGeometry args={[0.4, 0.4, 0.4]} />
                {crateMat}
              </mesh>
            </group>
          ),
        )}
      </StaticMerge>
    </group>
  );
}
