import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { HAIR_WIND, lamb as matLamb } from "./mats";
import { hairGeos, heroCapGeo, heroLab, scalpAt, type HairStyle } from "./hairLocks";
import { SoftHair } from "./people/softHair";

/**
 * NUM-45 Run 547 CUSTOMIZER: the hero hair shapes (HeroHair locks + the customizer's 3D styles), split out of
 * heroes.tsx so the new hero rig (people/heroProposal.tsx) can wear them without importing heroes.tsx / staticMerge.
 * heroes.tsx re-exports everything here, so existing imports keep working.
 */

const HERO_CAP_GEO = heroCapGeo();
const GOLD = "#c9a227";

function lamb(
  color: string,
  opts?: { kind?: import("./mats").MatKind; emissive?: string; emit?: number; map?: THREE.Texture | null; side?: THREE.Side; flat?: boolean; wind?: boolean },
) {
  return matLamb(color, { ...opts, rim: true });
}

function shade(hex: string, amt: number) {
  const c = new THREE.Color(hex);
  if (amt >= 0) c.lerp(new THREE.Color("#ffffff"), amt);
  else c.lerp(new THREE.Color("#1a100c"), -amt);
  return `#${c.getHexString()}`;
}

/** The hero's skull is stretched a touch taller than villagers'; hair and hats must wear the same fit. */
const HERO_HAIR_VOL: [number, number, number] = [0.96, 1.02, 0.98]; // Run 177 HERO_BODY: with HEAD_K 0.62
const HERO_HEAD_SCALE: [number, number, number] = [0.96, 0.92, 0.94]; // Run 177 HERO_BODY

export function HeroPartedHair({ color, hero }: { color: string; hero?: boolean }) {
  return <HeroHair color={color} style="parted" hero={hero} />;
}

const HAIR_STYLES: Record<string, HairStyle> = {
  wavy: "wavy",
  messy: "messy",
  parted: "parted",
  long: "long",
  pony: "pony",
  ponytail: "pony",
  braid: "braid",
  swept: "parted",
};

/**
 * Chunky low-poly locks laid on the skull (see hairLocks.ts): crown whorl, side and nape tiers, sideburns, and
 * a swept fringe that stops above the brows. One merged mesh per shade, cached per style, so a crowd of
 * villagers costs five draw calls a head.
 */
export function HeroHair({ color, style, hero, under }: { color: string; style?: string; hero?: boolean; under?: boolean }) {
  const base: HairStyle = HAIR_STYLES[style ?? "wavy"] ?? "wavy";
  // Run 147: the hero's "parted" look is Payton's Link-style center part (villagers keep the side part).
  const id: HairStyle = hero && base === "parted" && style !== "swept" ? "center" : base;
  const g = hairGeos(id, under);
  // Run 161 HAIR_WIND: every mounted head ticks the one shared hair clock (cheap: a float write).
  useFrame(({ clock }) => {
    HAIR_WIND.t.value = clock.elapsedTime;
  });
  const cols = useMemo(() => {
    // Highlights go warm (sunlit), never toward white, so brown hair does not turn grey.
    const lit = new THREE.Color(color).lerp(new THREE.Color(hero ? "#e8c470" : "#e0a860"), 0.24); // Run 147z7: hero highlight golden, not orange
    return { scalp: shade(color, -0.36), dark: shade(color, -0.24), mid: shade(color, -0.1), base: color, lit: `#${lit.getHexString()}` };
  }, [color]);
  const tieAt = useMemo(() => {
    if (id === "pony") return scalpAt(180, 30).toArray();
    if (id === "braid") return scalpAt(180, -4).toArray();
    return null;
  }, [id]);
  return (
    <group scale={hero ? HERO_HEAD_SCALE : undefined}>
      {/* Run 147n: the hero's hair has the ref's volume - grown about the skull centre (0, 0.8, 0.02). */}
      <group position={id === "center" ? [0, 0.8 * (1 - HERO_HAIR_VOL[1]), 0.02 * (1 - HERO_HAIR_VOL[2])] : undefined} scale={id === "center" ? HERO_HAIR_VOL : undefined}>
      <mesh geometry={g.scalp}>{lamb(cols.scalp, { kind: "hair", flat: true })}</mesh>
      {(["dark", "mid", "base", "lit"] as const).map((k) => (
        <mesh key={k} geometry={g[k]} castShadow>
          {id === "center" && hero
            ? lamb(cols[k], { kind: "hair", flat: true, emissive: "#dcb860", emit: 0.07 }) /* Run 147z7: a soft golden self-light so the shaded back reads golden like the ref, not orange */
            : lamb(cols[k], { kind: "hair", flat: true })}
        </mesh>
      ))}
      {id === "center" && hero && !under && !heroLab.noCap ? (
        // Run 147t: the hero's green cap (ref), over the custom hair rather than swapping it for the villager set.
        <mesh geometry={HERO_CAP_GEO} castShadow>
          {lamb("#3f8a3a", { kind: "cloth", flat: true, side: THREE.DoubleSide })}
        </mesh>
      ) : null}
      {tieAt ? (
        <mesh position={[tieAt[0], tieAt[1] - 0.02, tieAt[2] + 0.03]} rotation={[0.5, 0, 0]} castShadow>
          <cylinderGeometry args={[0.05, 0.05, 0.05, 6]} />
          {lamb(id === "braid" ? GOLD : "#a8323a", { kind: id === "braid" ? "metal" : "cloth", flat: true })}
        </mesh>
      ) : null}
      {id === "braid"
        ? [0, 1, 2, 3].map((k) => (
            <mesh key={k} position={[0, (tieAt?.[1] ?? 0.78) - 0.1 - k * 0.085, (tieAt?.[2] ?? 0.32) + 0.05 + k * 0.006]} rotation={[0.1, 0, k % 2 ? 0.5 : -0.5]} castShadow>
              <boxGeometry args={[0.09 - k * 0.008, 0.08, 0.07]} />
              {lamb(k % 2 ? shade(color, -0.1) : color, { kind: "hair", flat: true })}
            </mesh>
          ))
        : null}
      </group>
    </group>
  );
}

export function BoyHair({ color }: { color: string }) {
  return <HeroHair color={color} style="wavy" />;
}

export function GirlHair({ color, hero }: { color: string; hero?: boolean }) {
  return <HeroHair color={color} style="long" hero={hero} />;
}

/** Run 547: one braid hanging from a tie point (head space), chunky alternating plaits with a ribbon. */
function HangBraid({ color, at, side, len = 5, ribbon = "#c45c58" }: { color: string; at: [number, number, number]; side: number; len?: number; ribbon?: string }) {
  return (
    <group position={at}>
      <mesh castShadow>
        <sphereGeometry args={[0.062, 10, 8]} />
        {lamb(shade(color, -0.04), { kind: "hair" })}
      </mesh>
      {Array.from({ length: len }, (_, k) => (
        <mesh key={k} position={[side * k * 0.012, -0.07 - k * 0.075, 0.01 * k]} rotation={[0, 0, (k % 2 ? 0.45 : -0.45) * side]} scale={[1, 1.25, 0.9]} castShadow>
          <sphereGeometry args={[0.05 - k * 0.0045, 9, 7]} />
          {lamb(k % 2 ? shade(color, -0.12) : color, { kind: "hair" })}
        </mesh>
      ))}
      <mesh position={[side * len * 0.012, -0.07 - len * 0.075 + 0.02, 0.01 * len]} castShadow>
        <torusGeometry args={[0.028, 0.012, 6, 12]} />
        {lamb(ribbon, { kind: "cloth" })}
      </mesh>
      <mesh position={[side * (len + 0.6) * 0.012, -0.07 - (len + 0.6) * 0.075, 0.01 * len]} scale={[0.8, 1.3, 0.8]} castShadow>
        <coneGeometry args={[0.03, 0.07, 8]} />
        {lamb(shade(color, 0.06), { kind: "hair" })}
      </mesh>
    </group>
  );
}

let BOB_GEO: THREE.BufferGeometry | null = null;
/** Run 547: a rounded chin-length bob shell (open at the face, curling in at the ends), head space. */
function bobGeo() {
  if (BOB_GEO) return BOB_GEO;
  // Face looks down -Z: leave a ~120° window at the front (phi measured from +X toward -Z in three's sphere).
  const g = new THREE.SphereGeometry(0.34, 30, 18, Math.PI * 1.5 + 0.95, Math.PI * 2 - 1.9, 0, Math.PI * 0.74);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // tuck the lower rim inward so the ends curl under like a bob
    const low = Math.max(0, -y / 0.34);
    const k = 1 - low * low * 0.22;
    p.setXYZ(i, x * k * 1.02, y * 1.02, z * k);
  }
  g.computeVertexNormals();
  BOB_GEO = g;
  return g;
}

/** Run 547: little round curls over the crown and sides (head space). */
const CURLS: [number, number, number, number][] = (() => {
  const out: [number, number, number, number][] = [];
  const rings: [number, number, number][] = [[78, 1, 0.07], [56, 9, 0.072], [34, 12, 0.068], [14, 14, 0.062]];
  for (const [el, n, r] of rings) {
    for (let i = 0; i < n; i++) {
      const az = (i / n) * 360 + el;
      // keep the forehead clear below the fringe line
      const front = Math.cos(((az - 0) * Math.PI) / 180);
      if (el < 40 && front > 0.55) continue;
      const v = scalpAt(az, el);
      // Run 547: push each curl out along the skull normal so the curls sit outside the hair cap and read as curls.
      const dx = v.x - 0, dy = v.y - 0.8, dz = v.z - 0.02;
      const dl = Math.hypot(dx, dy, dz) || 1;
      const push = r * 0.62;
      out.push([v.x + (dx / dl) * push, v.y + (dy / dl) * push, v.z + (dz / dl) * push, r]);
    }
  }
  return out;
})();

/**
 * NUM-45 Run 547 CUSTOMIZER: the hero's picked hair as a real 3D shape. The official styles (hero spikes "parted",
 * braid, long, pony, wavy, messy) are the same sculpted locks as before; the new styles are built on top:
 *  swept   side-parted locks (no centre part)
 *  curly   short shell + a crown of round curls
 *  crop    a close sculpted crop
 *  lowpony wavy top tied low at the nape with a short tail
 *  twins   wavy top with two plaited braids behind the ears
 *  bob     wavy fringe inside a rounded chin-length bob
 */
export function HeroStyleHair({ color, style, under }: { color: string; style: string; under?: boolean }) {
  const nape = useMemo(() => scalpAt(180, -6).toArray() as [number, number, number], []);
  const lEar = useMemo(() => scalpAt(122, -2).toArray() as [number, number, number], []);
  const rEar = useMemo(() => scalpAt(238, -2).toArray() as [number, number, number], []);
  if (style === "crop" || style === "curly") {
    return (
      <group scale={HERO_HEAD_SCALE}>
        <SoftHair color={color} kind={style === "crop" ? "short" : "curly"} under={Boolean(under)} hiOverride />
        {style === "curly" && !under
          ? CURLS.map(([x, y, z, r], i) => (
              <mesh key={i} position={[x, y, z]} castShadow>
                <sphereGeometry args={[r, 10, 8]} />
                {lamb(i % 3 ? color : shade(color, i % 2 ? 0.1 : -0.12), { kind: "hair" })}
              </mesh>
            ))
          : null}
      </group>
    );
  }
  if (style === "lowpony" || style === "twins" || style === "bob") {
    return (
      <group>
        <HeroHair color={color} style="wavy" hero under={under} />
        {under ? null : (
          <group scale={HERO_HEAD_SCALE}>
            {style === "lowpony" ? (
              <group position={nape}>
                <mesh position={[0, 0, 0.02]} rotation={[0.4, 0, 0]} castShadow>
                  <cylinderGeometry args={[0.04, 0.04, 0.045, 8]} />
                  {lamb("#6a3a22", { kind: "cloth" })}
                </mesh>
                <mesh position={[0, -0.14, 0.07]} rotation={[-0.25, 0, 0]} scale={[1, 1, 0.8]} castShadow>
                  <capsuleGeometry args={[0.05, 0.18, 6, 10]} />
                  {lamb(color, { kind: "hair" })}
                </mesh>
                <mesh position={[0, -0.3, 0.1]} rotation={[-0.3, 0, 0]} castShadow>
                  <coneGeometry args={[0.045, 0.12, 9]} />
                  {lamb(shade(color, -0.1), { kind: "hair" })}
                </mesh>
              </group>
            ) : style === "twins" ? (
              <>
                <HangBraid color={color} at={[lEar[0], lEar[1] - 0.02, lEar[2] + 0.03]} side={1} />
                <HangBraid color={color} at={[rEar[0], rEar[1] - 0.02, rEar[2] + 0.03]} side={-1} />
              </>
            ) : (
              <mesh geometry={bobGeo()} position={[0, 0.82, 0.03]} castShadow>
                {lamb(color, { kind: "hair", side: THREE.DoubleSide })}
              </mesh>
            )}
          </group>
        )}
      </group>
    );
  }
  return <HeroHair color={color} style={style} hero under={under} />;
}
