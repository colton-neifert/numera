// Run 391 DASH: a dry ravine in front of the blue-lit arch, a short motion-streak burst, and the teach/hint hook.
// Low-poly on purpose (one trench, two lips, a plank, a handful of streak cards, no point lights) so it stays iPad-safe.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { live } from "./live";
import { heightAt } from "./field";
import { useGame } from "../store";
import { autoAssignC } from "../cButtons";
import { grantMagic, hasMagic, knowsSkill, teachSkill } from "../skills";
import { sfx } from "../audio";
import {
  DASH_SITE_ID,
  GAP_ALONG,
  GAP_CENTER,
  GAP_HALF,
  GAP_LEN,
  LAKE_ARCH_YAW,
  PLANK_HALF,
  alongPoint,
  dashPath,
  dashWayOpen,
  isNearDashSite,
} from "./dashRules";

function teachDashOnce() {
  if (knowsSkill("dash")) return;
  if (!hasMagic()) grantMagic();
  teachSkill("dash");
  autoAssignC("dash");
  live.mp = 1;
  live.banner = "You learned Dash! When the green meter is full, press 💨 to burst across a gap.";
  live.bannerMs = 5200;
  sfx.secretFound();
}

function Streaks() {
  const group = useRef<THREE.Group>(null);
  const mats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  useFrame(() => {
    const c = live.dashCast;
    const g = group.current;
    if (!g) return;
    if (!c || c.id !== DASH_SITE_ID) {
      g.visible = false;
      return;
    }
    g.visible = true;
    const p = dashPath(c, c.t);
    const dx = c.toX - c.fromX;
    const dz = c.toZ - c.fromZ;
    const len = Math.hypot(dx, dz) || 1;
    const ux = dx / len;
    const uz = dz / len;
    g.position.set(p.x, c.y + p.hop + 0.7, p.z);
    g.rotation.set(0, Math.atan2(ux, uz), 0);
    const fade = 1 - Math.max(0, (p.u - 0.75) / 0.25);
    mats.current.forEach((m, i) => {
      if (!m) return;
      m.opacity = (0.55 - i * 0.08) * fade;
    });
  });
  return (
    <group ref={group} visible={false}>
      {Array.from({ length: 5 }, (_, i) => (
        <mesh key={i} position={[0, 0.05 * (i % 2), -0.45 - i * 0.38]} rotation={[0.15, 0, 0.4 * (i - 2)]}>
          <planeGeometry args={[0.18 + i * 0.04, 0.85 + i * 0.12]} />
          <meshBasicMaterial
            ref={(m) => { mats.current[i] = m; }}
            color={i % 2 ? "#e8f4ff" : "#9ad8ff"}
            transparent
            depthWrite={false}
            blending={THREE.AdditiveBlending}
            side={THREE.DoubleSide}
            opacity={0}
          />
        </mesh>
      ))}
    </group>
  );
}

function Ravine() {
  const y = heightAt(GAP_CENTER.x, GAP_CENTER.z);
  const yaw = LAKE_ARCH_YAW;
  const width = GAP_HALF * 2;
  const length = GAP_LEN * 2;
  const [open, setOpen] = useState(false);
  useFrame(() => {
    const st = useGame.getState();
    const next = dashWayOpen(st.quests, st.worldsCleared, live.dashCast);
    if (next !== open) setOpen(next);
  });
  const lip = useMemo(() => {
    const near = alongPoint(GAP_ALONG + GAP_HALF + 0.18);
    const far = alongPoint(GAP_ALONG - GAP_HALF - 0.18);
    return { near, far };
  }, []);
  return (
    <group>
      {/* Trench floor, slightly below the Field. */}
      <mesh position={[GAP_CENTER.x, y - 1.35, GAP_CENTER.z]} rotation={[-Math.PI / 2, 0, yaw]} receiveShadow>
        <planeGeometry args={[width + 0.4, length + 0.4]} />
        <meshLambertMaterial color="#2a1c12" />
      </mesh>
      {/* Opaque pit lid at grass height so the hole reads from the Field (the terrain grass would otherwise fill it). */}
      <mesh position={[GAP_CENTER.x, y + 0.04, GAP_CENTER.z]} rotation={[-Math.PI / 2, 0, yaw]}>
        <planeGeometry args={[width - 0.15, length - 0.2]} />
        <meshBasicMaterial color="#0c0a08" />
      </mesh>
      {/* Inner walls. */}
      {[-1, 1].map((s) => {
        const p = alongPoint(GAP_ALONG + s * GAP_HALF, 0);
        return (
          <mesh key={s} position={[p.x, y - 0.55, p.z]} rotation={[s * 0.12, yaw, 0]}>
            <boxGeometry args={[0.45, 1.3, length]} />
            <meshLambertMaterial color="#4a3a28" flatShading />
          </mesh>
        );
      })}
      {/* Stone lips on both banks. */}
      {[lip.near, lip.far].map((p, i) => (
        <mesh key={i} position={[p.x, y + 0.08, p.z]} rotation={[0, yaw, 0]}>
          <boxGeometry args={[0.9, 0.22, length * 0.92]} />
          <meshLambertMaterial color="#6a5a44" flatShading />
        </mesh>
      ))}
      {/* End rocks so the gully reads as a cut, not a floating slot. */}
      {[-1, 1].map((s) => {
        const p = alongPoint(GAP_ALONG, s * (GAP_LEN + 0.4));
        return (
          <mesh key={`e${s}`} position={[p.x, y + 0.45, p.z]} rotation={[0.15, yaw + s * 0.4, 0.1]} castShadow>
            <boxGeometry args={[2.4, 1.3, 1.6]} />
            <meshLambertMaterial color="#5a4a38" flatShading />
          </mesh>
        );
      })}
      {/* Stone plank once Dash has opened the way. */}
      {open ? (
        <mesh position={[GAP_CENTER.x, y + 0.06, GAP_CENTER.z]} rotation={[0, yaw, 0]}>
          <boxGeometry args={[width + 0.3, 0.16, PLANK_HALF * 2]} />
          <meshLambertMaterial color="#8a7a62" flatShading />
        </mesh>
      ) : null}
    </group>
  );
}

export function DashMagic() {
  const [, bump] = useState(0);
  useFrame(() => {
    if (live.dashCast) bump((n) => n + 1);
    if (live.house || live.talking || live.cine || live.paused) return;
    if (!isNearDashSite(live.x, live.z, 8.5)) return;
    const st = useGame.getState();
    // Only teach / hint once Blue Lake's turn has come (cavern cleared, or already finished).
    const lakeTurn = (st.worldsCleared ?? []).includes("cavern") || (st.worldsCleared ?? []).includes("lake");
    if (!lakeTurn) return;
    const open = dashWayOpen(st.quests, st.worldsCleared, live.dashCast);
    if (open) {
      live.hint = live.hint || "The way is open. Walk in.";
      return;
    }
    if (!knowsSkill("dash")) {
      teachDashOnce();
      return;
    }
    if ((live.mp ?? 0) < 1 - 1e-6) live.hint = live.hint || "The green meter is still filling.";
    else live.hint = live.hint || "The way is too far to jump. Use Dash when the green meter is full.";
  });
  return (
    <group>
      <Ravine />
      <Streaks />
    </group>
  );
}
