import { useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { heightAt, treeSolids } from "./field";
import { live } from "./live";
import { sfx } from "../audio";
import { FIRE_PIT } from "./village";
import { Flame } from "./actors";

/**
 * Run 451 WOOD_BUNDLE fires (Payton t1291u):
 *  - dropping a Wood Bundle from the backpack (Use on Wood; Backpack sets live.pendingFire) builds a free TEEPEE of
 *    logs, an unlit campfire, in front of the hero (a bundle dropped beside an unlit teepee adds a log layer instead);
 *  - a bundle dropped beside any LIT fire (the village fire pit at night, a camp fire, a lit teepee) makes it bigger;
 *  - an unlit teepee catches when a sword that is on fire hits it: the Fire Sword (live.blade === "fire") lights it with
 *    any slash, and any other sword counts as on fire for ~15 s after it was held in a lit fire for a moment.
 * The teepee is solid (so the blade clangs off it like any trunk). Sessions only: not saved. No new sounds.
 */
export type Teepee = { id: number; x: number; z: number; yaw: number; logs: number; lit: boolean; litAt: number; burn: number; size: number };
export const teepees: Teepee[] = [];
if (typeof window !== "undefined") (window as unknown as { __teepees?: Teepee[] }).__teepees ??= teepees;
export const swordFire = { until: 0, dip: 0, said: false };
let tid = 1;
export const BURN_S = 150; // seconds a lit teepee burns (each extra bundle adds 60)

export function swordIsBurning() {
  return live.blade === "fire" || live.playT < swordFire.until;
}

/** The nearest lit fire the hero could feed or dip a sword in: [x, z, kind]. */
export function nearestLitFire(x: number, z: number, maxD: number): { x: number; z: number; kind: "pit" | "camp" | "teepee"; ref?: Teepee | { x: number; z: number; boost: number } } | null {
  let best: ReturnType<typeof nearestLitFire> = null;
  let bd = maxD;
  if (live.night) {
    const d = Math.hypot(x - FIRE_PIT.x, z - FIRE_PIT.z);
    if (d < bd + 0.6) {
      bd = d;
      best = { x: FIRE_PIT.x, z: FIRE_PIT.z, kind: "pit" };
    }
  }
  for (const f of live.fires) {
    const d = Math.hypot(x - f.x, z - f.z);
    if (d < bd) {
      bd = d;
      best = { x: f.x, z: f.z, kind: "camp", ref: f };
    }
  }
  for (const t of teepees) {
    if (!t.lit) continue;
    const d = Math.hypot(x - t.x, z - t.z);
    if (d < bd) {
      bd = d;
      best = { x: t.x, z: t.z, kind: "teepee", ref: t };
    }
  }
  return best;
}

/** What the hero's dropped bundle does. Returns a line for the hint. */
export function dropBundleHere(x: number, z: number, yaw: number): string {
  const fire = nearestLitFire(x, z, 2.8);
  if (fire) {
    if (fire.kind === "teepee") {
      const t = fire.ref as Teepee;
      t.size = Math.min(4, t.size + 1);
      t.burn += 60;
    } else {
      let f = live.fires.find((q) => Math.hypot(q.x - fire.x, q.z - fire.z) < 2);
      if (!f) {
        f = { x: fire.x, z: fire.z, boost: fire.kind === "pit" ? 0 : 1 };
        live.fires.push(f);
      }
      f.boost = Math.min(fire.kind === "pit" ? 8 : 6, (f.boost ?? 0) + 2);
    }
    return "You put the bundle on the fire. It got bigger!";
  }
  const own = teepees.find((t) => !t.lit && Math.hypot(t.x - x, t.z - z) < 2.4);
  if (own) {
    own.logs = Math.min(10, own.logs + 2);
    return "You added logs to the teepee. Light it with a fire sword!";
  }
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  teepees.push({ id: tid++, x: x + fx * 1.7, z: z + fz * 1.7, yaw: yaw + 0.4 * tid, logs: 7, lit: false, litAt: 0, burn: 0, size: 1 });
  if (teepees.length > 8) teepees.shift();
  return "You built a teepee of logs! Hit it with a fire sword to light it.";
}

function teepeeGeo() {
  const parts: THREE.BufferGeometry[] = [];
  const barkA = new THREE.Color("#6a4526");
  const barkB = new THREE.Color("#58391f");
  const stone = new THREE.Color("#6c675d");
  const ash = new THREE.Color("#2b2420");
  const paint = (g: THREE.BufferGeometry, c: THREE.Color) => {
    const n = g.getAttribute("position").count;
    const arr: number[] = [];
    for (let i = 0; i < n; i++) arr.push(c.r, c.g, c.b);
    g.setAttribute("color", new THREE.Float32BufferAttribute(arr, 3));
    g.deleteAttribute("uv");
    return g.index ? g.toNonIndexed() : g;
  };
  const N = 9;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + (i % 2) * 0.12;
    const baseR = 0.62 + (i % 3) * 0.05;
    const h = 1.28 + (i % 4) * 0.05;
    const lean = Math.atan2(baseR - 0.07, h);
    const g = new THREE.CylinderGeometry(0.045, 0.062, Math.hypot(h, baseR), 5, 1);
    g.rotateZ(lean); // top toward the middle (+x tilts toward -x)
    g.translate(-baseR / 2 + 0.035, h / 2, 0);
    g.rotateY(a);
    parts.push(paint(g, i % 2 ? barkA : barkB));
  }
  // a ring of stones and an ash bed
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const g = new THREE.DodecahedronGeometry(0.12 + (i % 3) * 0.015, 0);
    g.scale(1, 0.62, 0.9);
    g.translate(Math.sin(a) * 0.92, 0.06, Math.cos(a) * 0.92);
    parts.push(paint(g, stone));
  }
  const bed = new THREE.CircleGeometry(0.8, 9);
  bed.rotateX(-Math.PI / 2);
  bed.translate(0, 0.02, 0);
  parts.push(paint(bed, ash));
  const g = mergeGeometries(parts)!;
  g.computeBoundingSphere();
  return g;
}

export function TeepeeFx() {
  const [rev, setRev] = useState(0);
  const sig = useRef("");
  const geo = useMemo(() => teepeeGeo(), []);
  const matOff = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []);
  const matOn = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true, color: new THREE.Color(0.55, 0.42, 0.36) }), []);
  const swordFlame = useRef<THREE.Group>(null);

  useFrame((_, dtRaw) => {
    if (live.paused) return;
    const dt = Math.min(dtRaw, 0.05);
    // 1. a bundle dropped from the backpack
    if (live.pendingFire) {
      live.pendingFire = false;
      if (!live.house) live.hint = dropBundleHere(live.x, live.z, live.yaw);
    }
    // 2. the sword catches fire when held in a lit fire for a moment
    const holding = live.holding === "sword" && live.hasSword && !live.house;
    const lit = holding ? nearestLitFire(live.x, live.z, 1.7) : null;
    if (lit) {
      swordFire.dip += dt;
      if (swordFire.dip > 0.7) {
        // NUM-136: play the ignition once, only at the moment the blade catches (not while it is already burning).
        const catching = !swordIsBurning();
        if (live.playT >= swordFire.until) {
          live.hint = "Your sword caught fire!";
        }
        if (catching) sfx.fireLight();
        swordFire.until = live.playT + 15;
      }
    } else swordFire.dip = Math.max(0, swordFire.dip - dt);
    // 3. light / burn the teepees
    const burning = holding && swordIsBurning();
    for (let i = teepees.length - 1; i >= 0; i--) {
      const t = teepees[i]!;
      if (!t.lit) {
        if (burning && live.slash && Math.hypot(live.slash.x - t.x, live.slash.z - t.z) < (live.slash.r ?? 0) + 0.4 && Math.hypot(live.x - t.x, live.z - t.z) < 3.4) {
          t.lit = true;
          sfx.fireLight(); // NUM-136: the teepee catches fire
          t.litAt = live.playT;
          t.burn = BURN_S;
          live.hint = "The teepee caught fire!";
        }
      } else {
        t.burn -= dt;
        if (t.burn <= 0) teepees.splice(i, 1);
      }
    }
    // 4. a bigger village / camp fire settles back down, slowly
    for (const f of live.fires) {
      const base = Math.hypot(f.x - FIRE_PIT.x, f.z - FIRE_PIT.z) < 2 ? 0 : 1;
      if ((f.boost ?? 0) > base) f.boost = Math.max(base, f.boost - dt / 25);
    }
    // 5. solids + re-render when the set changes
    const s = teepees.map((t) => `${t.id}${t.lit ? "L" : "u"}${t.size}${t.logs}`).join(",") + (burning ? "S" : "");
    if (s !== sig.current) {
      sig.current = s;
      treeSolids.set("teepees", teepees.map((t) => ({ x: t.x, z: t.z, r: 0.5 })));
      setRev((r) => r + 1);
    }
    const sf = swordFlame.current;
    if (sf) {
      sf.visible = burning && live.blade !== "fire";
      if (sf.visible) {
        const fx = -Math.sin(live.yaw);
        const fz = -Math.cos(live.yaw);
        if (live.slash && live.swinging) sf.position.set(live.x + fx * 1.0, live.y + 1.35, live.z + fz * 1.0);
        else sf.position.set(live.x + fx * 0.55 + fz * -0.3, live.y + 1.5, live.z + fz * 0.55 + fx * 0.3);
      }
    }
  });
  void rev;
  return (
    <group>
      {teepees.map((t) => (
        <group key={t.id} position={[t.x, heightAt(t.x, t.z), t.z]} rotation={[0, t.yaw, 0]}>
          <mesh geometry={geo} material={t.lit ? matOn : matOff} castShadow={false} scale={[1 + (t.size - 1) * 0.08, 1, 1 + (t.size - 1) * 0.08]} />
          {t.lit ? (
            <group position={[0, 0.1, 0]}>
              <Flame scale={0.9 + t.size * 0.26} light={false} floor />
            </group>
          ) : null}
        </group>
      ))}
      <group ref={swordFlame} visible={false}>
        <Flame scale={0.34} light={false} floor={false} />
      </group>
    </group>
  );
}
