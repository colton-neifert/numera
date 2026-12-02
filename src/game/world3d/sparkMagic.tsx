// Run 393 SPARK: a high stone shelf on the pond bank, a Spark-jump burst with gold-cyan trails, and the teach hook.
// Low-poly on purpose (a few stone blocks, vines after the first leap, additive trail cards, no point lights).
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { live } from "./live";
import { heightAt } from "./field";
import { useGame } from "../store";
import { autoAssignC } from "../cButtons";
import { grantMagic, hasMagic, knowsSkill, teachSkill } from "../skills";
import { sfx } from "../audio";
import { addBareDisc } from "./lush/grid";
import {
  FACE_YAW,
  FOOT,
  SHELF,
  SHELF_H,
  SHELF_HALF,
  SPARK_SITE_ID,
  STAIR_HALF,
  isNearSparkSite,
  sparkPath,
  sparkWayOpen,
} from "./sparkRules";

let bareOnce = false;
function keepGrassOff() {
  if (bareOnce) return;
  bareOnce = true;
  addBareDisc(SHELF.x, SHELF.z, 2.6);
  addBareDisc(FOOT.x, FOOT.z, 1.8);
}

function teachSparkOnce() {
  if (knowsSkill("spark")) return;
  if (!hasMagic()) grantMagic();
  teachSkill("spark");
  autoAssignC("spark");
  live.mp = 1;
  live.banner = "You learned Spark jump! When the green meter is full, press ⚡ to leap to a high place.";
  live.bannerMs = 5200;
  sfx.secretFound();
}

function Trails() {
  const group = useRef<THREE.Group>(null);
  const mats = useRef<(THREE.MeshBasicMaterial | null)[]>([]);
  useFrame(() => {
    const c = live.sparkCast;
    const g = group.current;
    if (!g) return;
    if (!c || c.id !== SPARK_SITE_ID) {
      g.visible = false;
      return;
    }
    g.visible = true;
    const p = sparkPath(c, c.t);
    g.position.set(p.x, p.y + 0.45, p.z);
    g.rotation.set(0, c.yaw, 0);
    const fade = 1 - Math.max(0, (p.u - 0.78) / 0.22);
    mats.current.forEach((m, i) => {
      if (!m) return;
      m.opacity = (0.7 - i * 0.07) * fade;
    });
  });
  return (
    <group ref={group} visible={false}>
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} position={[(i % 2 ? 0.12 : -0.12) * (1 + i * 0.08), -0.15 - i * 0.28, 0.05]} rotation={[0.35, 0, 0.25 * (i - 3)]}>
          <planeGeometry args={[0.16 + i * 0.03, 0.7 + i * 0.1]} />
          <meshBasicMaterial
            ref={(m) => { mats.current[i] = m; }}
            color={i % 2 ? "#ffe27a" : "#9ae8ff"}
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

function Shelf() {
  keepGrassOff();
  const bankY = heightAt(FOOT.x, FOOT.z);
  const topY = bankY + SHELF_H;
  const [open, setOpen] = useState(false);
  useFrame(() => {
    const st = useGame.getState();
    const next = sparkWayOpen(st.quests, st.worldsCleared, live.sparkCast);
    live.sparkClimb = next;
    if (next !== open) setOpen(next);
  });
  const bits = useMemo(() => {
    const stone = ["#6a655c", "#5a564e", "#7a7468", "#4e4b44"];
    const vein = "#c8e8a8";
    return { stone, vein, bankY, topY };
  }, [bankY, topY]);
  return (
    <group>
      {/* Pillar body and a flat top pad. */}
      <mesh position={[SHELF.x, bankY + SHELF_H * 0.48, SHELF.z]} rotation={[0.02, 0.15, -0.03]} castShadow>
        <boxGeometry args={[SHELF_HALF * 1.55, SHELF_H * 0.95, SHELF_HALF * 1.55]} />
        <meshLambertMaterial color={bits.stone[1]} flatShading />
      </mesh>
      <mesh position={[SHELF.x, topY + 0.08, SHELF.z]} rotation={[0, 0.2, 0]} receiveShadow>
        <boxGeometry args={[SHELF_HALF * 2.05, 0.22, SHELF_HALF * 2.05]} />
        <meshLambertMaterial color={bits.stone[0]} flatShading />
      </mesh>
      {/* A few chunky lip stones, not a long slab. */}
      {[[-1.1, -0.9], [1.05, -0.85], [-0.95, 0.95], [1.15, 0.8], [0.1, 1.2]].map(([dx, dz], i) => (
        <mesh key={`lip${i}`} position={[SHELF.x + dx, topY + 0.22, SHELF.z + dz]} rotation={[0.1 * (i - 2), 0.4 * i, 0.08 * (i % 2 ? 1 : -1)]}>
          <boxGeometry args={[0.55 + (i % 3) * 0.15, 0.28 + (i % 2) * 0.1, 0.48 + (i % 3) * 0.1]} />
          <meshLambertMaterial color={bits.stone[i % stoneLen(bits.stone)]} flatShading />
        </mesh>
      ))}
      {/* Quiet gold-teal veins on the faces (no point lights). */}
      {[-1, 1].map((s) => (
        <mesh key={`v${s}`} position={[SHELF.x + s * SHELF_HALF * 0.78, bankY + SHELF_H * 0.55, SHELF.z]} rotation={[0, s * 0.05, s * 0.04]}>
          <planeGeometry args={[0.18, SHELF_H * 0.7]} />
          <meshBasicMaterial color={bits.vein} transparent opacity={open ? 0.7 : 0.28} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      ))}
      {open ? (
        <>
          {/* Vine stair on the east face. */}
          {Array.from({ length: 5 }, (_, i) => {
            const u = i / 4;
            const y = bankY + 0.15 + SHELF_H * u;
            const z = FOOT.z + (SHELF.z - FOOT.z) * u;
            const x = SHELF.x + SHELF_HALF + STAIR_HALF * 0.2;
            return (
              <group key={`st${i}`}>
                <mesh position={[x, y, z]} rotation={[0.05, 0.2, -0.12]}>
                  <boxGeometry args={[1.15, 0.16, 0.7]} />
                  <meshLambertMaterial color="#6e6a60" flatShading />
                </mesh>
                <mesh position={[x - 0.15, y + 0.35, z]} rotation={[0.1, 0.4, 0.3]}>
                  <planeGeometry args={[0.35, 0.85]} />
                  <meshLambertMaterial color="#3d4f2e" side={THREE.DoubleSide} transparent opacity={0.86} depthWrite={false} />
                </mesh>
              </group>
            );
          })}
          {/* Soft woken glow on the pad. */}
          <mesh position={[SHELF.x, topY + 0.22, SHELF.z]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.7, 16]} />
            <meshBasicMaterial color="#d8f0a0" transparent opacity={0.35} depthWrite={false} blending={THREE.AdditiveBlending} />
          </mesh>
        </>
      ) : null}
    </group>
  );
}

function stoneLen(s: string[]) {
  return s.length;
}

export function SparkMagic() {
  const [, bump] = useState(0);
  useFrame(() => {
    if (live.sparkCast) bump((n) => n + 1);
    if (live.house || live.talking || live.cine || live.paused) return;
    if (!isNearSparkSite(live.x, live.z, 9)) return;
    const st = useGame.getState();
    const marshTurn = (st.worldsCleared ?? []).includes("lake") || (st.worldsCleared ?? []).includes("marsh");
    if (!marshTurn) return;
    const open = sparkWayOpen(st.quests, st.worldsCleared, live.sparkCast);
    if (open) {
      live.hint = live.hint || "The swirl is awake. Swim into the middle.";
      return;
    }
    if (!knowsSkill("spark")) {
      teachSparkOnce();
      return;
    }
    if ((live.mp ?? 0) < 1 - 1e-6) live.hint = live.hint || "The green meter is still filling.";
    else live.hint = live.hint || "The shelf is too high to jump. Use Spark jump when the green meter is full.";
  });
  return (
    <group>
      <Shelf />
      <Trails />
    </group>
  );
}
