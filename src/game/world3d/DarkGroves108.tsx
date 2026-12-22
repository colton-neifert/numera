/**
 * NUM-108: tall dark-green groves + glowing fireflies (ambient and catchable) in the woods.
 * iPad-safe: the tall trees are the shared instanced lush pines (LushPines, deep-green tint, stretched tall);
 * all fireflies are two THREE.Points draws (ambient yellow-green, collectible golden) with the soft dot sprite.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { treeSolids, heightAt } from "./field";
import { live } from "./live";
import { softDot } from "./softDot";
import { LushPines, treeTop, PINE_VARIANTS, type PineSpot } from "./lush/trees";
import { offerPickup } from "../groundPickup";
import { useGame } from "../store";
import { sfx } from "../audio";
import {
  WOOD_DISCS,
  tallGroveTrees,
  makeGroveFireflies,
  stepGroveFireflies,
  fireflyCatchable,
  FIREFLY_GROVE_CAP,
  type GroveFireflies108,
} from "./darkGroves108";
import { GRAB_T } from "./grabPose";

/** Existing woods get fireflies too (a few each), so every wood feels alive. */
const FIREFLY_WOODS = WOOD_DISCS.map((d) => ({ id: d.id, name: d.id, x: d.x, z: d.z, r: d.r }));

let groves: GroveFireflies108[] | null = null;
export function fireflyGroves(): GroveFireflies108[] {
  if (!groves) groves = FIREFLY_WOODS.map((g, i) => makeGroveFireflies(g, i));
  return groves;
}

function TallGroves() {
  const spots = useMemo<PineSpot[]>(() => tallGroveTrees().map((t) => ({ x: t.x, y: t.y, z: t.z, s: t.s, sy: t.sy, ry: t.ry, tint: t.tint })), []);
  useEffect(() => {
    // NUM-135: tall grove pines get their drawn height, so the climb goes up to the top.
    treeSolids.set(
      "tallGroves108",
      tallGroveTrees().map((t, i) => ({ x: t.x, z: t.z, r: t.r, pine: true, h: treeTop("pine", (i * 7 + 3) % PINE_VARIANTS) * t.sy + (t.y - heightAt(t.x, t.z)) })),
    );
    return () => void treeSolids.delete("tallGroves108");
  }, []);
  return (
    <group name="tallDarkGroves108">
      <LushPines spots={spots} name="tallGroves108" castShadow={false} />
    </group>
  );
}

const MAX_PTS = 160;

function Fireflies() {
  const amb = useRef<THREE.Points>(null);
  const gold = useRef<THREE.Points>(null);
  const geoA = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAX_PTS * 3), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(MAX_PTS * 3), 3));
    g.setDrawRange(0, 0);
    return g;
  }, []);
  const geoG = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(MAX_PTS * 3), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(MAX_PTS * 3), 3));
    g.setDrawRange(0, 0);
    return g;
  }, []);
  useEffect(() => () => {
    geoA.dispose();
    geoG.dispose();
  }, [geoA, geoG]);

  useFrame((_, rawDt) => {
    const dt = Math.min(0.05, Math.max(0, rawDt));
    if (live.house || live.dungeon) return;
    const hero = { x: live.x, y: live.y, z: live.z };
    const all = fireflyGroves();
    const pa = geoA.getAttribute("position") as THREE.BufferAttribute;
    const ca = geoA.getAttribute("color") as THREE.BufferAttribute;
    const pg = geoG.getAttribute("position") as THREE.BufferAttribute;
    const cg = geoG.getAttribute("color") as THREE.BufferAttribute;
    let na = 0, ng = 0;
    let best: { G: GroveFireflies108; id: number; x: number; z: number; d: number } | null = null;
    for (const G of all) {
      const gd = Math.hypot(hero.x - (G.flies[0]?.hx ?? 0), hero.z - (G.flies[0]?.hz ?? 0));
      void gd;
      // touching / jumping into a collectible firefly catches it
      const touch = G.flies.some((f) => f.collectible && Math.hypot(f.x - hero.x, f.z - hero.z) < 1.15 && fireflyCatchable(f, hero));
      const caught = stepGroveFireflies(G, dt, hero, false, touch);
      for (const _id of caught) giveFirefly();
      for (const f of G.flies) {
        if (f.collectible && G.taken < FIREFLY_GROVE_CAP && fireflyCatchable(f, hero) && G.active > 0.3) {
          const d = Math.hypot(f.x - hero.x, f.z - hero.z);
          if (!best || d < best.d) best = { G, id: f.id, x: f.x, z: f.z, d };
        }
        if (Math.hypot(f.x - hero.x, f.z - hero.z) > 140) continue;
        const blink = 0.35 + 0.65 * Math.max(0, Math.sin(f.phase * (f.collectible ? 4.2 : 2.6) + f.id));
        const k = f.glow * blink;
        if (k < 0.03) continue;
        if (f.collectible) {
          if (ng >= MAX_PTS) continue;
          pg.setXYZ(ng, f.x, f.y, f.z);
          const sp = 0.8 + 0.2 * Math.sin(f.phase * 9 + f.id);
          cg.setXYZ(ng, 1.0 * k * sp, 0.82 * k * sp, 0.28 * k);
          ng++;
        } else {
          if (na >= MAX_PTS) continue;
          pa.setXYZ(na, f.x, f.y, f.z);
          ca.setXYZ(na, 0.72 * k, 0.95 * k, 0.32 * k);
          na++;
        }
      }
    }
    pa.needsUpdate = true;
    ca.needsUpdate = true;
    pg.needsUpdate = true;
    cg.needsUpdate = true;
    geoA.setDrawRange(0, na);
    geoG.setDrawRange(0, ng);
    if (best && !live.mounted && !live.swim) {
      const b = best;
      offerPickup({
        key: "firefly108-" + b.id,
        x: b.x,
        z: b.z,
        r: 2.3,
        verb: "Catch",
        name: "Firefly",
        take: () => {
          const f = b.G.flies.find((q) => q.id === b.id);
          if (!f || !fireflyCatchable(f, { x: live.x, y: live.y, z: live.z }) || b.G.taken >= FIREFLY_GROVE_CAP) return;
          f.state = "caught";
          f.back = 150;
          b.G.taken++;
          if (b.G.taken >= FIREFLY_GROVE_CAP) b.G.refill = 150;
          giveFirefly();
        },
      });
    }
  });

  const map = softDot() ?? undefined;
  return (
    <group name="woodsFireflies108">
      <points ref={amb} geometry={geoA} frustumCulled={false}>
        <pointsMaterial map={map} vertexColors size={0.34} sizeAttenuation transparent opacity={0.9} depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
      <points ref={gold} geometry={geoG} frustumCulled={false}>
        <pointsMaterial map={map} vertexColors size={0.52} sizeAttenuation transparent opacity={1} depthWrite={false} blending={THREE.AdditiveBlending} />
      </points>
    </group>
  );
}

/** Caught firefly -> Backpack Materials (saved, sold to traders), "+1 Firefly" banner, grab pose. */
export function giveFirefly() {
  useGame.getState().addPart("firefly", 1);
  live.banner = "+1 Firefly";
  live.bannerMs = 1800;
  live.grabT = GRAB_T;
  try {
    sfx.pick();
  } catch {
    /* audio optional */
  }
}

export function DarkGroves108() {
  return (
    <>
      <TallGroves />
      <Fireflies />
    </>
  );
}
