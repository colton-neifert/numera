// Run 391 DASH: a dry ravine in front of the blue-lit arch, a short motion-streak burst, and the teach/hint hook.
// Low-poly on purpose (broken stone, a deep cut with dark water, a plank after the first burst, a handful of streak cards, no point lights) so it stays iPad-safe.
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
  canTeachDashAt,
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
    const hash = (n: number) => ((n * 17 + 11) % 10) / 10;
    const stone = ["#5c574e", "#6a6358", "#4e4a42", "#736c60", "#58544c"];
    const dark = ["#3d3a34", "#2f2d28", "#454139", "#38342e"];
    const moss = ["#3d4f2e", "#45562f", "#2f4224"];
    type Rock = { x: number; y: number; z: number; rx: number; ry: number; rz: number; sx: number; sy: number; sz: number; color: string };
    const boulders: Rock[] = [];
    const walls: Rock[] = [];
    const vines: { x: number; y: number; z: number; rx: number; ry: number; rz: number; w: number; h: number; color: string }[] = [];
    // Chunky, irregular lip stones — no long straight slab.
    for (const bank of [-1, 1] as const) {
      for (let i = 0; i < 9; i++) {
        const u = (i - 4) / 4.15;
        const j = hash(i + bank * 13);
        const p = alongPoint(GAP_ALONG + bank * (GAP_HALF + 0.04 + j * 0.16), u * GAP_LEN * 0.9);
        boulders.push({
          x: p.x,
          y: rimY + 0.16 + j * 0.14,
          z: p.z,
          rx: 0.18 * (j - 0.4),
          ry: yaw + (j - 0.5) * 0.9 + i * 0.11,
          rz: 0.14 * ((i % 3) - 1),
          sx: 0.7 + j * 0.55,
          sy: 0.32 + (i % 3) * 0.16,
          sz: 0.55 + ((i + 2) % 3) * 0.22,
          color: stone[(i + (bank > 0 ? 2 : 0)) % stone.length],
        });
      }
    }
    // Broken rock faces below the rim (not a solid fence), plus a darker lower course.
    for (const bank of [-1, 1] as const) {
      for (let i = 0; i < 6; i++) {
        const u = (i - 2.5) / 2.7;
        const j = hash(i * 3 + bank * 5);
        const p = alongPoint(GAP_ALONG + bank * (GAP_HALF - 0.22 - j * 0.12), u * GAP_LEN * 0.86);
        walls.push({
          x: p.x,
          y: rimY - 0.95 - j * 0.2,
          z: p.z,
          rx: bank * (0.2 + j * 0.12),
          ry: yaw + (j - 0.5) * 0.25,
          rz: 0.08 * (j - 0.5),
          sx: 2.4 + j * 0.7,
          sy: 1.35 + (i % 2) * 0.25,
          sz: 0.42 + j * 0.18,
          color: dark[(i + 1) % dark.length],
        });
        const low = alongPoint(GAP_ALONG + bank * (GAP_HALF - 0.45 - j * 0.1), u * GAP_LEN * 0.82);
        walls.push({
          x: low.x,
          y: rimY - 2.05,
          z: low.z,
          rx: bank * 0.12,
          ry: yaw + j * 0.15,
          rz: 0,
          sx: 2.2 + j * 0.4,
          sy: 0.9,
          sz: 0.55,
          color: dark[i % dark.length],
        });
      }
      for (let i = 0; i < 4; i++) {
        const u = (i - 1.5) / 2.1;
        const j = hash(i * 7 + bank * 3);
        const p = alongPoint(GAP_ALONG + bank * (GAP_HALF - 0.18), u * GAP_LEN * 0.7);
        vines.push({
          x: p.x,
          y: rimY - 0.85 - j * 0.2,
          z: p.z,
          rx: bank * 0.15,
          ry: yaw,
          rz: (j - 0.5) * 0.2,
          w: 0.28 + j * 0.16,
          h: 1.15 + j * 0.5,
          color: moss[i % moss.length],
        });
      }
    }
    // Ends of the gully, broken into a few rocks instead of one long box.
    for (const s of [-1, 1] as const) {
      for (let i = 0; i < 3; i++) {
        const j = hash(i + s * 8);
        const p = alongPoint(GAP_ALONG + (i - 1) * 1.7, s * (GAP_LEN - 0.05 - j * 0.1));
        walls.push({
          x: p.x,
          y: rimY - 1.1,
          z: p.z,
          rx: 0.1 * (j - 0.4),
          ry: yaw + s * 0.12,
          rz: -s * (0.18 + j * 0.08),
          sx: 0.5 + j * 0.15,
          sy: 2.2,
          sz: 2.3 + j * 0.5,
          color: stone[(i + 3) % stone.length],
        });
      }
      const p = alongPoint(GAP_ALONG, s * (GAP_LEN + 0.4));
      boulders.push({
        x: p.x,
        y: rimY + 0.45,
        z: p.z,
        rx: 0.12,
        ry: yaw + s * 0.35,
        rz: 0.08 * s,
        sx: 1.7,
        sy: 1.15,
        sz: 1.35,
        color: stone[s > 0 ? 0 : 2],
      });
    }
    return { boulders, walls, vines };
  }, [rimY, yaw]);
  return (
    <group>
      {/* Stone bed and a dark-blue pool with a faint glint, readable from above. */}
      <mesh position={[GAP_CENTER.x, floorY + 0.05, GAP_CENTER.z]} rotation={[-Math.PI / 2, 0, yaw]} receiveShadow>
        <planeGeometry args={[width + 0.9, length + 0.9]} />
        <meshLambertMaterial color="#2a2924" />
      </mesh>
      <mesh position={[GAP_CENTER.x, floorY + 0.38, GAP_CENTER.z]} rotation={[-Math.PI / 2, 0, yaw]}>
        <planeGeometry args={[width + 0.35, length + 0.35]} />
        <meshBasicMaterial color="#12344a" transparent opacity={0.92} />
      </mesh>
      <mesh position={[GAP_CENTER.x, floorY + 0.4, GAP_CENTER.z]} rotation={[-Math.PI / 2, 0.08, yaw + 0.35]}>
        <planeGeometry args={[width * 0.45, 0.55]} />
        <meshBasicMaterial color="#7ec8e8" transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh position={[GAP_CENTER.x, floorY + 0.85, GAP_CENTER.z]} rotation={[-Math.PI / 2, 0, yaw]}>
        <planeGeometry args={[width + 0.1, length + 0.1]} />
        <meshBasicMaterial color="#1a3040" transparent opacity={0.32} depthWrite={false} />
      </mesh>
      {bits.walls.map((r, i) => (
        <mesh key={`w${i}`} position={[r.x, r.y, r.z]} rotation={[r.rx, r.ry, r.rz]}>
          <boxGeometry args={[r.sx, r.sy, r.sz]} />
          <meshLambertMaterial color={r.color} flatShading />
        </mesh>
      ))}
      {bits.boulders.map((r, i) => (
        <mesh key={`b${i}`} position={[r.x, r.y, r.z]} rotation={[r.rx, r.ry, r.rz]} castShadow>
          <boxGeometry args={[r.sx, r.sy, r.sz]} />
          <meshLambertMaterial color={r.color} flatShading />
        </mesh>
      ))}
      {bits.vines.map((v, i) => (
        <mesh key={`v${i}`} position={[v.x, v.y, v.z]} rotation={[v.rx, v.ry, v.rz]}>
          <planeGeometry args={[v.w, v.h]} />
          <meshLambertMaterial color={v.color} side={THREE.DoubleSide} transparent opacity={0.88} depthWrite={false} />
        </mesh>
      ))}
      {/* Stone plank only after Dash has opened the way. Long in local Z (across the pit). */}
      {open ? (
        <mesh position={[GAP_CENTER.x, rimY + 0.08, GAP_CENTER.z]} rotation={[0, yaw, 0]}>
          <boxGeometry args={[PLANK_HALF * 2, 0.16, width + 0.9]} />
          <meshLambertMaterial color="#8a8170" flatShading />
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
      // Run 406 TEACH_REACH: teach at the edge, where Dash can be cast right away.
      if (canTeachDashAt(live.x, live.z)) teachDashOnce();
      else live.hint = live.hint || "A wide gap. Walk up to the edge.";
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
