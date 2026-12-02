// Run 389 GROW: sleeping plants, the living arch at the quiet crack, and the short grow burst.
// Low-poly on purpose (a handful of tubes and leaves, no point lights) so it stays iPad-safe.
import { useFrame } from "@react-three/fiber";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { live } from "./live";
import { heightAt, treeSolids } from "./field";
import { useGame } from "../store";
import { autoAssignC } from "../cButtons";
import { grantMagic, hasMagic, knowsSkill, teachSkill } from "../skills";
import { sfx } from "../audio";
import { setExtraLadders } from "./climb";
import { lamb } from "./mats";
import {
  GROW_SITES,
  GROW_WALL_THICK,
  archCrossBars,
  archLeafSpots,
  archTrunks,
  archVinePoints,
  groveWayOpen,
  growProgress,
  growWallBoxes,
  growWallClimbable,
  growWallLadders,
  nearestGrowSite,
  siteGrown,
  siteWakeU,
  thicketSolids,
  wallVineH,
} from "./growRules";

function lerpHex(a: number, b: number, u: number) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  const r = Math.round(ar + (br - ar) * u);
  const g = Math.round(ag + (bg - ag) * u);
  const bl = Math.round(ab + (bb - ab) * u);
  return (r << 16) | (g << 8) | bl;
}

function VineSeg({
  a,
  b,
  r,
  color,
}: {
  a: { x: number; y: number; z: number };
  b: { x: number; y: number; z: number };
  r: number;
  color: string;
}) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const h = Math.hypot(dx, dy, dz) || 0.01;
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize());
  return (
    <mesh position={[(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2]} quaternion={quat} castShadow>
      <cylinderGeometry args={[r * 0.75, r, h, 6]} />
      <meshLambertMaterial color={color} />
    </mesh>
  );
}

function StemArch({ u }: { u: number }) {
  const color = "#" + lerpHex(0x6a4a28, 0x2a6a32, u).toString(16).padStart(6, "0");
  const leaf = "#" + lerpHex(0x5a4030, 0x3a8a38, u).toString(16).padStart(6, "0");
  const flower = "#" + lerpHex(0x5a4030, 0xe8c8d8, Math.max(0, u - 0.45) / 0.55).toString(16).padStart(6, "0");
  const pts = archVinePoints(u, 9);
  const trunks = archTrunks(u);
  const bars = archCrossBars(u);
  const spots = archLeafSpots(u);
  return (
    <group>
      <mesh position={[0, 0.1, 0]} castShadow>
        <cylinderGeometry args={[0.48, 0.62, 0.2, 7]} />
        <meshLambertMaterial color={u > 0.4 ? "#3a6a32" : "#6a4a28"} />
      </mesh>
      {trunks.map((s, i) => (
        <mesh key={`t${i}`} position={[s.x, s.y, s.z]} rotation={[0, 0, s.rz]} castShadow>
          <cylinderGeometry args={[s.r * 0.72, s.r, s.h, 6]} />
          <meshLambertMaterial color={color} />
        </mesh>
      ))}
      {pts.slice(0, -1).map((a, i) => (
        <VineSeg key={`v${i}`} a={a} b={pts[i + 1]!} r={0.075} color={color} />
      ))}
      {bars.map((s, i) => (
        <mesh key={`c${i}`} position={[s.x, s.y, s.z]} rotation={[0, 0, s.rz]} castShadow>
          <cylinderGeometry args={[s.r * 0.8, s.r, s.h, 6]} />
          <meshLambertMaterial color={color} />
        </mesh>
      ))}
      {spots.map((L, i) => (
        <mesh
          key={`s${i}`}
          position={[L.x, L.y, L.z]}
          rotation={L.kind === "leaf" ? [0.4, i * 0.7, 0.25] : [0, 0, 0]}
          scale={L.kind === "leaf" ? [L.s * 1.35, L.s * 0.45, L.s] : [L.s, L.s, L.s]}
        >
          <sphereGeometry args={[1, 6, 5]} />
          <meshLambertMaterial color={L.kind === "leaf" ? leaf : flower} />
        </mesh>
      ))}
    </group>
  );
}

function StemBloom({ u }: { u: number }) {
  const stem = u > 0.15 ? "#2a6a32" : "#6a4a28";
  const leaf = u > 0.25 ? "#3a8a38" : "#5a4030";
  const bud = u > 0.45 ? "#e8a0c0" : "#6a4a28";
  const h = 0.55 + u * 1.45;
  return (
    <group>
      <mesh position={[0, 0.16, 0]} castShadow>
        <sphereGeometry args={[0.28 + u * 0.06, 7, 6]} />
        <meshLambertMaterial color={stem} />
      </mesh>
      {[0, 1, 2].map((i) => (
        <mesh key={`st${i}`} position={[Math.sin(i * 2.1) * 0.08, h * (0.42 + i * 0.04), Math.cos(i * 2.1) * 0.08]} rotation={[0.12 * (i - 1), 0, 0.16 * (i - 1)]} castShadow>
          <cylinderGeometry args={[0.035, 0.07, h * (0.85 - i * 0.08), 6]} />
          <meshLambertMaterial color={stem} />
        </mesh>
      ))}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh
          key={`lf${i}`}
          position={[Math.sin(i * 1.15) * (0.22 + u * 0.28), 0.45 + u * 0.7 + (i % 3) * 0.16, Math.cos(i * 1.15) * (0.22 + u * 0.28)]}
          rotation={[0.5, i, 0.2]}
          scale={[0.16 + u * 0.12, 0.07 + u * 0.05, 0.12 + u * 0.1]}
        >
          <sphereGeometry args={[1, 6, 5]} />
          <meshLambertMaterial color={leaf} />
        </mesh>
      ))}
      <mesh position={[0, h + 0.08, 0]} scale={0.14 + u * 0.2}>
        <sphereGeometry args={[1, 6, 5]} />
        <meshLambertMaterial color={bud} />
      </mesh>
      {u > 0.5
        ? [-0.12, 0.12].map((x, i) => (
            <mesh key={`b${i}`} position={[x, h + 0.02, 0.08]} scale={0.1 + u * 0.1}>
              <sphereGeometry args={[1, 6, 5]} />
              <meshLambertMaterial color={bud} />
            </mesh>
          ))
        : null}
    </group>
  );
}

function CastMotes() {
  const g = useRef<THREE.Group>(null);
  const mats = useRef<THREE.MeshBasicMaterial[]>([]);
  useFrame(({ clock }) => {
    const c = live.growCast;
    if (!g.current) return;
    g.current.visible = Boolean(c);
    if (!c) return;
    const u = growProgress(c.t);
    const fade = c.t > 1.2 ? Math.max(0, 1 - (c.t - 1.2) / 0.4) : 1;
    g.current.position.set(c.x, c.y + 0.4 + u * 0.6, c.z);
    const t = clock.elapsedTime;
    g.current.children.forEach((ch, i) => {
      const a = t * 2.2 + i * 0.9;
      ch.position.set(Math.cos(a) * (0.4 + u * 0.7), (i % 5) * 0.22 + Math.sin(t * 3 + i) * 0.12, Math.sin(a) * (0.4 + u * 0.7));
    });
    for (const m of mats.current) m.opacity = 0.85 * fade;
  });
  return (
    <group ref={g} visible={false}>
      {Array.from({ length: 10 }, (_, i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.07 + (i % 3) * 0.02, 6, 5]} />
          <meshBasicMaterial
            ref={(m) => {
              if (m) mats.current[i] = m;
            }}
            color={i % 2 ? "#b8f06a" : "#e8f0a0"}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
      ))}
    </group>
  );
}


/** Wilted stubs at the foot, then a long vine that races up the wall as Grow wakes it. */
function GrowWallVine({ u, h }: { u: number; h: number }) {
  const reach = wallVineH(u, h);
  const stem = u > 0.1 ? "#2d6e34" : "#6a4a28";
  const leaf = u > 0.16 ? "#3d9240" : "#5a4030";
  const leaf2 = u > 0.16 ? "#2a6a30" : "#4a3828";
  const lanes = [-1.15, -0.62, -0.08, 0.48, 1.05];
  const stubs = [-1.2, -0.6, 0, 0.55, 1.15];
  return (
    <group position={[0, 0, GROW_WALL_THICK + 0.14]}>
      {stubs.map((x, i) => (
        <mesh key={`st${i}`} position={[x * 0.9, 0.28, 0.02]} rotation={[0.18, 0, (i - 2) * 0.14]} castShadow>
          <cylinderGeometry args={[0.04, 0.06, 0.58 + (i % 2) * 0.18, 5]} />
          <meshLambertMaterial color={u > 0.12 ? stem : "#6a4a28"} />
        </mesh>
      ))}
      {u > 0.03
        ? lanes.map((x, i) => {
            const hh = Math.max(0.25, reach * (0.88 + (i % 3) * 0.06));
            const lean = (i - 2) * 0.05;
            return (
              <group key={`vn${i}`}>
                <mesh position={[x, hh * 0.5, 0.05 + (i % 2) * 0.03]} rotation={[0.06, 0, lean]} castShadow>
                  <cylinderGeometry args={[0.055, 0.1, hh, 6]} />
                  <meshLambertMaterial color={stem} />
                </mesh>
                {u > 0.1
                  ? [0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84, 0.94].filter((t) => t * hh < reach - 0.1).map((t, k) => (
                      <mesh
                        key={`lf${i}-${k}`}
                        position={[x + Math.sin(i * 1.7 + k) * 0.22, t * hh, 0.1 + (k % 2) * 0.06]}
                        rotation={[0.55, i * 1.1 + k * 0.7, 0.3]}
                        scale={[0.32 + (k % 3) * 0.08, 0.11, 0.22 + (k % 2) * 0.06]}
                      >
                        <sphereGeometry args={[1, 6, 5]} />
                        <meshLambertMaterial color={k % 2 ? leaf : leaf2} />
                      </mesh>
                    ))
                  : null}
              </group>
            );
          })
        : null}
    </group>
  );
}

function GrowWall({ u, half, h }: { u: number; half: number; h: number }) {
  const boxes = growWallBoxes();
  return (
    <group>
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <boxGeometry args={[half * 2.12, 0.55, 0.95]} />
        {lamb("#8a8070", { kind: "stone" })}
      </mesh>
      <mesh position={[0, h * 0.48, 0]} castShadow receiveShadow>
        <boxGeometry args={[half * 2.02, h * 0.92, 0.78]} />
        {lamb("#a89880", { kind: "stone" })}
      </mesh>
      <mesh position={[0, h - 0.22, 0]} castShadow receiveShadow>
        <boxGeometry args={[half * 2.14, 0.48, 1.2]} />
        {lamb("#b4a890", { kind: "stone" })}
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={`p${s}`} position={[s * (half - 0.16), h * 0.5, 0]} castShadow>
          <boxGeometry args={[0.38, h + 0.12, 1.02]} />
          {lamb("#7a7064", { kind: "stone" })}
        </mesh>
      ))}
      {/* End rocks, not a second wall: keep them short and close to the posts so the face stays readable. */}
      {boxes.slice(1).map((b, i) => (
        <mesh key={`sh${i}`} position={[b.along * 0.96, 1.15, 0.15]} castShadow receiveShadow rotation={[0.08, i * 0.4, 0.05]}>
          <boxGeometry args={[1.6, 2.3, 1.4]} />
          {lamb(i ? "#8a8074" : "#7e766c", { kind: "stone" })}
        </mesh>
      ))}
      <GrowWallVine u={u} h={h} />
    </group>
  );
}

function teachGrowOnce() {
  if (knowsSkill("grow")) return;
  if (!hasMagic()) grantMagic();
  teachSkill("grow");
  autoAssignC("grow");
  live.mp = 1;
  live.banner = "You learned Grow! When the green meter is full, press 🌱 near a sleeping plant.";
  live.bannerMs = 5200;
  sfx.secretFound();
}

export function GrowMagic() {
  const quests = useGame((s) => s.quests);
  const [, bump] = useState(0);
  const wallOn = useRef(false);
  const ys = GROW_SITES.map((s) => heightAt(s.x, s.z));
  useEffect(() => () => {
    treeSolids.delete("grow-grove");
    setExtraLadders("grow-wall", []);
  }, []);
  useFrame(() => {
    const q = useGame.getState().quests;
    const u = siteWakeU(GROW_SITES[0]!, q, live.growCast);
    treeSolids.set("grow-grove", thicketSolids(u));
    const climbOn = growWallClimbable(q, live.growCast);
    if (climbOn !== wallOn.current) {
      wallOn.current = climbOn;
      setExtraLadders("grow-wall", climbOn ? growWallLadders() : []);
    }
    if (live.growCast) bump((n) => n + 1);
    if (live.house || live.talking || live.cine || live.paused) return;
    const near = nearestGrowSite(live.x, live.z, 5.2);
    if (!near) return;
    const woke = siteGrown(q, near.id) || (live.growCast?.id === near.id && growProgress(live.growCast.t) >= 1);
    if (!knowsSkill("grow") && !woke) {
      teachGrowOnce();
      return;
    }
    if (woke) {
      if (near.id === "grove-arch" && groveWayOpen(q, live.growCast)) {
        live.hint = live.hint || "The way is open.";
      } else if (near.kind === "wall") {
        live.hint = live.hint || "The vine is thick enough to climb.";
      }
      return;
    }
    if ((live.mp ?? 0) < 1 - 1e-6) live.hint = live.hint || "The green meter is still filling.";
    else if (near.kind === "wall") live.hint = live.hint || "A tall wall. Use Grow when the green meter is full.";
    else live.hint = live.hint || "A sleeping plant. Use Grow when the green meter is full.";
  });
  return (
    <group>
      {GROW_SITES.map((site, i) => {
        const u = siteWakeU(site, quests, live.growCast);
        const wilted = u < 0.04;
        // Keep a slumped plant visible even at 0 so the sleeping thicket reads before the first cast.
        const showU = wilted ? 0 : u;
        return (
          <group key={site.id} position={[site.x, ys[i] ?? 0, site.z]} rotation={[0, site.yaw, 0]}>
            {site.kind === "arch" ? <StemArch u={showU} /> : site.kind === "wall" ? <GrowWall u={showU} half={site.half} h={site.h} /> : <StemBloom u={showU} />}
          </group>
        );
      })}
      <CastMotes />
    </group>
  );
}
