// Run 391 DASH: a dry ravine in front of the blue-lit arch, a short motion-streak burst, and the teach/hint hook.
// Low-poly on purpose (rocky walls, a deep cut, a plank after the first burst, a handful of streak cards, no point lights) so it stays iPad-safe.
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
  NEAR_PAD,
  PIT_DEPTH,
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
  const rimY = heightAt(NEAR_PAD.x, NEAR_PAD.z);
  const yaw = LAKE_ARCH_YAW;
  const width = GAP_HALF * 2;
  const length = GAP_LEN * 2;
  const floorY = rimY - PIT_DEPTH;
  const [open, setOpen] = useState(false);
  useFrame(() => {
    const st = useGame.getState();
    const next = dashWayOpen(st.quests, st.worldsCleared, live.dashCast);
    live.dashPlank = next;
    if (next !== open) setOpen(next);
  });
  const bits = useMemo(() => {
    const lips = ([-1, 1] as const).map((bank) => alongPoint(GAP_ALONG + bank * (GAP_HALF + 0.12), 0));
    const crumbs: { x: number; y: number; z: number; rx: number; ry: number; rz: number; sx: number; sy: number; sz: number }[] = [];
    for (const bank of [-1, 1] as const) {
      for (let i = 0; i < 7; i++) {
        const tSide = (i - 3) / 3.2;
        const jitter = ((i * 17 + bank * 9 + 5) % 7) / 7;
        const p = alongPoint(GAP_ALONG + bank * (GAP_HALF + 0.08 + jitter * 0.18), tSide * GAP_LEN * 0.88);
        crumbs.push({
          x: p.x,
          y: rimY + 0.1 + jitter * 0.08,
          z: p.z,
          rx: 0.12 * (jitter - 0.4),
          ry: yaw + (jitter - 0.5) * 0.7,
          rz: 0.1 * (i % 3 - 1),
          sx: 0.55 + jitter * 0.4,
          sy: 0.18 + (i % 3) * 0.08,
          sz: 0.4 + ((i + 2) % 3) * 0.12,
        });
      }
    }
    return { lips, crumbs };
  }, [rimY, yaw]);
  return (
    <group>
      {/* Deep floor and a dark pool so the cut reads as a real drop. */}
      <mesh position={[GAP_CENTER.x, floorY + 0.04, GAP_CENTER.z]} rotation={[-Math.PI / 2, 0, yaw]} receiveShadow>
        <planeGeometry args={[width + 0.8, length + 0.8]} />
        <meshLambertMaterial color="#1a120c" />
      </mesh>
      <mesh position={[GAP_CENTER.x, floorY + 0.3, GAP_CENTER.z]} rotation={[-Math.PI / 2, 0, yaw]}>
        <planeGeometry args={[width + 0.5, length + 0.5]} />
        <meshBasicMaterial color="#102018" transparent opacity={0.84} />
      </mesh>
      <mesh position={[GAP_CENTER.x, floorY + 0.75, GAP_CENTER.z]} rotation={[-Math.PI / 2, 0, yaw]}>
        <planeGeometry args={[width + 0.2, length + 0.2]} />
        <meshBasicMaterial color="#1c1814" transparent opacity={0.4} depthWrite={false} />
      </mesh>
      {/* Near and far rock walls. After yaw, local +X runs along the gully, local +Z across the jump. */}
      {([-1, 1] as const).map((s) => {
        const p = alongPoint(GAP_ALONG + s * GAP_HALF, 0);
        return (
          <group key={`w${s}`} position={[p.x, rimY, p.z]} rotation={[0, yaw, 0]}>
            <mesh position={[0, -1.15, s * -0.14]} rotation={[s * 0.22, 0, 0]}>
              <boxGeometry args={[length + 0.2, 2.5, 0.58]} />
              <meshLambertMaterial color="#5a4634" flatShading />
            </mesh>
            <mesh position={[0, -2.15, s * -0.3]} rotation={[s * 0.1, 0, 0]}>
              <boxGeometry args={[length * 0.96, 1.1, 0.72]} />
              <meshLambertMaterial color="#3d2c1e" flatShading />
            </mesh>
          </group>
        );
      })}
      {/* Long-side walls at the ends of the gully. */}
      {([-1, 1] as const).map((s) => {
        const p = alongPoint(GAP_ALONG, s * GAP_LEN);
        return (
          <group key={`s${s}`} position={[p.x, rimY, p.z]} rotation={[0, yaw, 0]}>
            <mesh position={[s * -0.12, -1.2, 0]} rotation={[0, 0, -s * 0.22]}>
              <boxGeometry args={[0.58, 2.6, width + 0.3]} />
              <meshLambertMaterial color="#4e3c2c" flatShading />
            </mesh>
          </group>
        );
      })}
      {/* Thin crumbly lip along each bank — long in local X, short in local Z, so it is not a path across. */}
      {bits.lips.map((p, i) => (
        <mesh key={`lip${i}`} position={[p.x, rimY + 0.1, p.z]} rotation={[0, yaw, 0]}>
          <boxGeometry args={[length * 0.94, 0.22, 0.62]} />
          <meshLambertMaterial color="#6c5a44" flatShading />
        </mesh>
      ))}
      {bits.crumbs.map((c, i) => (
        <mesh key={`c${i}`} position={[c.x, c.y, c.z]} rotation={[c.rx, c.ry, c.rz]}>
          <boxGeometry args={[c.sx, c.sy, c.sz]} />
          <meshLambertMaterial color={i % 2 ? "#5e4c3a" : "#6a5642"} flatShading />
        </mesh>
      ))}
      {/* End rocks so the gully reads as a cut, not a floating slot. */}
      {([-1, 1] as const).map((s) => {
        const p = alongPoint(GAP_ALONG, s * (GAP_LEN + 0.35));
        return (
          <mesh key={`e${s}`} position={[p.x, rimY + 0.5, p.z]} rotation={[0.15, yaw + s * 0.4, 0.1]} castShadow>
            <boxGeometry args={[2.2, 1.4, 1.5]} />
            <meshLambertMaterial color="#5a4a38" flatShading />
          </mesh>
        );
      })}
      {/* Stone plank only after Dash has opened the way. Long in local Z (across the pit). */}
      {open ? (
        <mesh position={[GAP_CENTER.x, rimY + 0.08, GAP_CENTER.z]} rotation={[0, yaw, 0]}>
          <boxGeometry args={[PLANK_HALF * 2, 0.16, width + 0.9]} />
          <meshLambertMaterial color="#9a8460" flatShading />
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
