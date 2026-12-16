import { useMemo } from "react";
import * as THREE from "three";
import { heightAt } from "./field";
import { fieldRockMaterial, rockGeo } from "./rockMat";
import { StaticMerge } from "./staticMerge";
import { lamb } from "./mats";
import { HILL_ORIGINS, HILL_SKIRT, HILL_STAIRS, HILL_TERRACES, HILL_WALLS, type HillKind } from "./siteHill";

/**
 * Run 475 SITE_HILLS art: a town hill's terrace rock walls, foot boulders and wooden stairs, in world coordinates.
 * Shapes come from siteHill.ts. Three merged draws (walls, boulders, stairs) per town; nothing live.
 */
function h(i: number, k: number) {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return v - Math.floor(v);
}
const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
// Run 485 ROCK_FACE_ROUND: lumpy boulders instead of box slabs on the bank rock face
const BANK_ROCK = rockGeo(1, 3);

/** Run 479 ROCK_FACE: stacked rock slabs on the steep bank right behind each lower-row cottage (local z about -7.5..-9.5). */
function BankRockFace({ kind }: { kind: HillKind }) {
  const slabs = useMemo(() => {
    const o = HILL_ORIGINS[kind];
    const out: { p: [number, number, number]; s: [number, number, number]; r: number }[] = [];
    let n = 0;
    for (const t of HILL_TERRACES) {
      if (t.kind !== kind || t.row !== 0) continue;
      const top = heightAt(t.x, t.z);
      const xa = t.x0 - 1.2, xb = t.x1 + 1.2;
      for (let x = xa; x < xb - 0.3; x += 1.45) {
        const w = Math.min(1.55, xb - x) * (0.92 + h(n, 21) * 0.12);
        const cx = x + w / 2;
        // Foot of the bank: first spot behind the terrace back where the ground starts to climb.
        let zf = t.z0 - 0.2;
        for (let z = t.z0; z > t.z0 - 3; z -= 0.25) {
          if (heightAt(cx, z) > top + 0.35) { zf = z; break; }
          zf = z;
        }
        const bands = 3;
        for (let b = 0; b < bands; b++) {
          const z = zf - 0.25 - b * 0.62 + (h(n * 3 + b, 22) - 0.5) * 0.18;
          const g = heightAt(cx, z);
          const hh = 0.95 + h(n * 3 + b, 23) * 0.35;
          out.push({ p: [cx + (h(n * 3 + b, 24) - 0.5) * 0.2, g - hh / 2 + 0.55 + b * 0.5, z], s: [w, hh, 0.95 + h(n * 3 + b, 25) * 0.25], r: (h(n * 3 + b, 26) - 0.5) * 0.12 });
        }
        n++;
      }
    }
    return out;
  }, [kind]);
  const mat = fieldRockMaterial("#8a8275");
  return (
    <StaticMerge>
      {slabs.map((q, i) => (
        <mesh key={i} geometry={BANK_ROCK} position={q.p} scale={[q.s[0] * 0.66, q.s[1] * 0.66, q.s[2] * 0.66]} rotation={[q.r * 2, q.r + i * 0.9, q.r * 1.5]} material={mat} castShadow receiveShadow />
      ))}
    </StaticMerge>
  );
}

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
    // Run 476 TERRACE_DRESS: the bare box under each house shows as a brown dirt square. Cover it with a grass
    // apron a little bigger than the house, edged with uneven stone flags, and put small yard props (barrels, a
    // crate, bushes) on the terrace sides, clear of the door and the stairs.
    const aprons: { p: [number, number, number]; s: [number, number, number] }[] = [];
    const flags: { p: [number, number, number]; s: [number, number, number]; r: number; tone: number }[] = [];
    const props: { kind: "barrel" | "crate" | "bush"; p: [number, number, number]; r: number; s: number; tone: number }[] = [];
    for (const ti of idx) {
      const t = HILL_TERRACES[ti]!;
      const top = tops.get(ti)!;
      // Cover the whole terrace top (the bare dirt shows well past the house), inside the wall lip.
      const ax0 = t.x0 + 0.12, ax1 = t.x1 - 0.12, az0 = t.z0 + 0.12, az1 = t.z1 - 0.1;
      const acx = (ax0 + ax1) / 2, acz = (az0 + az1) / 2;
      const ax = (ax1 - ax0) / 2, az = (az1 - az0) / 2;
      aprons.push({ p: [acx, top + 0.7, acz], s: [ax * 2, 0.08, az * 2] });
      let n = 0;
      const flag = (x: number, z: number) => {
        const fw = 0.62 + h(ti * 31 + n, 4) * 0.2;
        flags.push({ p: [x, top + 0.13, z], s: [fw, 0.1, fw * (0.8 + h(ti * 31 + n, 5) * 0.3)], r: (h(ti * 31 + n, 6) - 0.5) * 0.5, tone: n % 3 });
        n++;
      };
      for (let x = acx - ax + 0.3; x <= acx + ax - 0.2; x += 0.78) {
        flag(x, acz - az + 0.3);
        if (Math.abs(x - t.x) > 1.25) flag(x, acz + az - 0.3);
      }
      for (let z = acz - az + 1.05; z < acz + az - 0.4; z += 0.78) {
        flag(acx - ax + 0.3, z);
        flag(acx + ax - 0.3, z);
      }
      // Door path: flags from the doorstep to the top of the stairs.
      for (let z = t.z + t.d / 2 + 0.5; z < t.z1 - 0.2; z += 0.72) flag(t.x, z);
      const spots: [("barrel" | "crate" | "bush"), number, number][] = [
        ["barrel", -(t.w / 2 + 1.0), t.d / 2 - 0.6],
        ["bush", t.w / 2 + 1.0, t.d / 2 - 0.9],
        ["crate", -(t.w / 2 + 0.95), -t.d / 2 + 0.2],
        ["bush", t.w / 2 + 0.95, -t.d / 2 - 0.3],
      ];
      spots.forEach(([kind, dx, dz], k) => {
        const x = t.x + dx;
        const z = t.z + dz;
        if (x < t.x0 + 0.35 || x > t.x1 - 0.35 || z < t.z0 + 0.35 || z > t.z1 - 0.35) return;
        props.push({ kind, p: [x, top, z], r: h(ti * 7 + k, 8) * 6, s: 1.25 + h(ti * 7 + k, 9) * 0.3, tone: (ti + k) % 2 });
      });
    }
    return { walls, rocks, steps, aprons, flags, props };
  }, [kind]);
  const wallMat = fieldRockMaterial("#857e70");
  const rockMat = fieldRockMaterial("#8d867a");
  const wood = lamb("#8a6232", { kind: "wood" });
  const dark = lamb("#5a3d24", { kind: "wood" });
  const grass = lamb("#6f9444", { kind: "grass" });
  const flagMats = [lamb("#9a9284", { kind: "stone" }), lamb("#8b8478", { kind: "stone" }), lamb("#a69d8c", { kind: "stone" })];
  const barrelMat = lamb("#6a4a28", { kind: "wood" });
  const crateMat = lamb("#8a6840", { kind: "wood" });
  const bushMats = [lamb("#4a7a38", { kind: "leaf" }), lamb("#5a8a3c", { kind: "leaf" })];
  return (
    <group>
      <BankRockFace kind={kind} />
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
        {data.aprons.map((a, i) => (
          <mesh key={i} geometry={UNIT_BOX} position={a.p} scale={a.s} receiveShadow>
            {grass}
          </mesh>
        ))}
        {data.flags.map((f, i) => (
          <mesh key={"f" + i} geometry={UNIT_BOX} position={f.p} scale={f.s} rotation={[0, f.r, 0]} receiveShadow>
            {flagMats[f.tone]}
          </mesh>
        ))}
        {data.props.map((q, i) =>
          q.kind === "barrel" ? (
            <mesh key={"p" + i} position={[q.p[0], q.p[1] + 0.33 * q.s, q.p[2]]} scale={q.s} castShadow>
              <cylinderGeometry args={[0.24, 0.27, 0.66, 8]} />
              {barrelMat}
            </mesh>
          ) : q.kind === "crate" ? (
            <mesh key={"p" + i} position={[q.p[0], q.p[1] + 0.21 * q.s, q.p[2]]} scale={q.s} rotation={[0, q.r, 0]} castShadow>
              <boxGeometry args={[0.42, 0.42, 0.42]} />
              {crateMat}
            </mesh>
          ) : (
            <group key={"p" + i} position={q.p} scale={q.s}>
              <mesh position={[0, 0.24, 0]} castShadow>
                <sphereGeometry args={[0.3, 7, 5]} />
                {bushMats[q.tone]}
              </mesh>
              <mesh position={[0.13, 0.4, 0.05]} castShadow>
                <sphereGeometry args={[0.21, 6, 5]} />
                {bushMats[1 - q.tone]}
              </mesh>
            </group>
          ),
        )}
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
