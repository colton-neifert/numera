// Run 389 GROW: sleeping plants, the living arch at the quiet crack, and the short grow burst.
// Low-poly on purpose (a handful of tubes and leaves, no point lights) so it stays iPad-safe.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { live } from "./live";
import { heightAt, treeSolids } from "./field";
import { useGame } from "../store";
import { autoAssignC } from "../cButtons";
import { grantMagic, hasMagic, knowsSkill, teachSkill } from "../skills";
import { sfx } from "../audio";
import {
  GROW_SITES,
  groveWayOpen,
  growProgress,
  nearestGrowSite,
  siteGrown,
  siteWakeU,
  thicketSolids,
} from "./growRules";

function lerpHex(a: number, b: number, u: number) {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  const r = Math.round(ar + (br - ar) * u);
  const g = Math.round(ag + (bg - ag) * u);
  const bl = Math.round(ab + (bb - ab) * u);
  return (r << 16) | (g << 8) | bl;
}

function StemArch({ u }: { u: number }) {
  const color = "#" + lerpHex(0x6a4a28, 0x2a6a32, u).toString(16).padStart(6, "0");
  const leaf = "#" + lerpHex(0x5a4030, 0x3a8a38, u).toString(16).padStart(6, "0");
  const flower = "#" + lerpHex(0x5a4030, 0xe8c8d8, Math.max(0, u - 0.45) / 0.55).toString(16).padStart(6, "0");
  // Wilted: the top sags; as it wakes the arch lifts and the middle opens.
  const sag = (1 - u) * 1.15;
  const open = 0.7 + u * 0.95;
  const stems = useMemo(() => {
    const out: { x: number; y: number; z: number; rx: number; ry: number; rz: number; h: number; r: number }[] = [];
    for (const side of [-1, 1]) {
      out.push({ x: side * 0.15, y: 1.05, z: 0, rx: 0.08 * side, ry: 0, rz: -0.55 * side, h: 2.3, r: 0.11 });
      out.push({ x: side * open, y: 2.15 - sag * 0.3, z: 0.04 * side, rx: 0.15, ry: 0.2 * side, rz: -1.05 * side, h: 2.05, r: 0.09 });
    }
    out.push({ x: 0, y: 3.05 - sag, z: 0, rx: 0, ry: 0, rz: Math.PI / 2, h: open * 2.15, r: 0.09 });
    return out;
  }, [open, sag]);
  const leaves = u > 0.2
    ? Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        const side = i % 2 ? 1 : -1;
        return {
          x: Math.cos(a) * (0.55 + open * 0.35) * (i < 6 ? 1 : 0.4),
          y: 0.9 + (i % 4) * 0.55 + u * 0.15,
          z: Math.sin(a) * 0.28 + side * 0.08,
          s: 0.18 + (i % 3) * 0.05,
        };
      })
    : [];
  return (
    <group>
      <mesh position={[0, 0.1, 0]} castShadow>
        <cylinderGeometry args={[0.42, 0.55, 0.22, 7]} />
        <meshLambertMaterial color={u > 0.4 ? "#3a6a32" : "#6a4a28"} />
      </mesh>
      {stems.map((s, i) => (
        <mesh key={i} position={[s.x, s.y, s.z]} rotation={[s.rx, s.ry, s.rz]} castShadow>
          <cylinderGeometry args={[s.r * 0.75, s.r, s.h, 6]} />
          <meshLambertMaterial color={color} />
        </mesh>
      ))}
      {leaves.map((L, i) => (
        <mesh key={i} position={[L.x, L.y, L.z]} scale={L.s * (0.35 + u)}>
          <sphereGeometry args={[1, 6, 5]} />
          <meshLambertMaterial color={leaf} />
        </mesh>
      ))}
      {u > 0.55
        ? [0, 1, 2].map((i) => (
            <mesh key={`f${i}`} position={[(i - 1) * 0.55, 2.85 - sag * 0.4, 0.2]}>
              <sphereGeometry args={[0.12 + i * 0.02, 6, 5]} />
              <meshLambertMaterial color={flower} />
            </mesh>
          ))
        : null}
    </group>
  );
}

function StemBloom({ u }: { u: number }) {
  const stem = u > 0.15 ? "#2a6a32" : "#6a4a28";
  const leaf = u > 0.25 ? "#3a8a38" : "#5a4030";
  const bud = u > 0.45 ? "#e8a0c0" : "#6a4a28";
  const h = 0.35 + u * 1.25;
  return (
    <group>
      <mesh position={[0, 0.08, 0]} castShadow>
        <cylinderGeometry args={[0.22, 0.28, 0.16, 7]} />
        <meshLambertMaterial color={stem} />
      </mesh>
      <mesh position={[0, h * 0.5, 0]} castShadow>
        <cylinderGeometry args={[0.045, 0.07, h, 6]} />
        <meshLambertMaterial color={stem} />
      </mesh>
      {[0, 1, 2, 3].map((i) => (
        <mesh
          key={i}
          position={[Math.sin(i * 1.7) * (0.18 + u * 0.22), 0.35 + u * 0.45 + (i % 2) * 0.15, Math.cos(i * 1.7) * (0.18 + u * 0.22)]}
          scale={0.12 + u * 0.16}
        >
          <sphereGeometry args={[1, 6, 5]} />
          <meshLambertMaterial color={leaf} />
        </mesh>
      ))}
      <mesh position={[0, h + 0.12, 0]} scale={0.1 + u * 0.22}>
        <sphereGeometry args={[1, 6, 5]} />
        <meshLambertMaterial color={bud} />
      </mesh>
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
  const ys = useMemo(() => GROW_SITES.map((s) => heightAt(s.x, s.z)), []);
  useEffect(() => () => {
    treeSolids.delete("grow-grove");
  }, []);
  useFrame(() => {
    const q = useGame.getState().quests;
    const u = siteWakeU(GROW_SITES[0]!, q, live.growCast);
    treeSolids.set("grow-grove", thicketSolids(u));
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
      }
      return;
    }
    if ((live.mp ?? 0) < 1 - 1e-6) live.hint = live.hint || "The green meter is still filling.";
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
            {site.kind === "arch" ? <StemArch u={showU} /> : <StemBloom u={showU} />}
          </group>
        );
      })}
      <CastMotes />
    </group>
  );
}
