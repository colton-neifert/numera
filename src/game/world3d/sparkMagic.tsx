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
  canTeachSparkAt,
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
      m.opacity = (0.85 - i * 0.07) * fade;
    });
  });
  return (
    <group ref={group} visible={false}>
      {Array.from({ length: 7 }, (_, i) => (
        <mesh key={i} position={[(i % 2 ? 0.14 : -0.14) * (1 + i * 0.08), -0.2 - i * 0.36, 0.05]} rotation={[0.35, 0, 0.25 * (i - 3)]}>
          <planeGeometry args={[0.2 + i * 0.04, 0.95 + i * 0.14]} />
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
    const stone = ["#5c574e", "#6a6358", "#4e4a42", "#736c60", "#58544c"];
    const moss = ["#3d4f2e", "#45562f", "#2f4224"];
    const vein = "#c8e8a8";
    return { stone, moss, vein, bankY, topY };
  }, [bankY, topY]);
  return (
    <group>
      {/* Stacked, irregular grey-brown boulders — a rock outcrop on the bank, not one crate. */}
      {[
        { y: 0.42, dx: 0.06, dz: -0.1, sx: 2.55, sy: 1.05, sz: 2.7, rx: 0.04, ry: 0.22, rz: -0.03, c: 3 },
        { y: 1.15, dx: -0.14, dz: 0.12, sx: 2.7, sy: 1.1, sz: 2.45, rx: -0.05, ry: -0.28, rz: 0.04, c: 2 },
        { y: 1.95, dx: 0.1, dz: -0.06, sx: 2.4, sy: 1.0, sz: 2.65, rx: 0.03, ry: 0.35, rz: -0.02, c: 1 },
        { y: 2.62, dx: -0.05, dz: 0.1, sx: 2.55, sy: 0.88, sz: 2.35, rx: 0.02, ry: -0.16, rz: 0.03, c: 0 },
        { y: 3.22, dx: 0.02, dz: 0.0, sx: 3.05, sy: 0.38, sz: 3.1, rx: 0.0, ry: 0.2, rz: 0.0, c: 0 },
      ].map((r, i) => (
        <mesh key={`core${i}`} position={[SHELF.x + r.dx, bankY + r.y, SHELF.z + r.dz]} rotation={[r.rx, r.ry, r.rz]} castShadow receiveShadow>
          <boxGeometry args={[r.sx, r.sy, r.sz]} />
          <meshLambertMaterial color={bits.stone[r.c]} flatShading />
        </mesh>
      ))}
      {/* Shoulder stones so the sides are chunky, not a flat wall. */}
      {[
        { dx: -1.45, y: 0.7, dz: 0.35, sx: 0.95, sy: 0.85, sz: 1.15, rx: 0.15, ry: 0.7, rz: -0.1, c: 4 },
        { dx: 1.5, y: 0.85, dz: -0.4, sx: 1.05, sy: 0.95, sz: 0.9, rx: -0.1, ry: -0.5, rz: 0.12, c: 2 },
        { dx: -0.2, y: 1.35, dz: 1.5, sx: 1.2, sy: 0.8, sz: 0.85, rx: 0.08, ry: 0.4, rz: 0.06, c: 0 },
        { dx: 0.35, y: 1.1, dz: -1.45, sx: 1.1, sy: 0.75, sz: 0.95, rx: -0.12, ry: -0.3, rz: -0.08, c: 3 },
        { dx: 1.35, y: 1.85, dz: 0.7, sx: 0.85, sy: 0.7, sz: 1.0, rx: 0.2, ry: 0.9, rz: 0.05, c: 1 },
        { dx: -1.3, y: 2.05, dz: -0.65, sx: 0.9, sy: 0.65, sz: 0.8, rx: -0.08, ry: 0.55, rz: -0.1, c: 4 },
      ].map((r, i) => (
        <mesh key={`sh${i}`} position={[SHELF.x + r.dx, bankY + r.y, SHELF.z + r.dz]} rotation={[r.rx, r.ry, r.rz]} castShadow>
          <boxGeometry args={[r.sx, r.sy, r.sz]} />
          <meshLambertMaterial color={bits.stone[r.c]} flatShading />
        </mesh>
      ))}
      {/* Lip stones on the pad, not a long slab. */}
      {[[-1.15, -0.95], [1.1, -0.8], [-1.0, 1.0], [1.2, 0.85], [0.05, 1.25], [-0.15, -1.2]].map(([dx, dz], i) => (
        <mesh key={`lip${i}`} position={[SHELF.x + dx, topY + 0.22, SHELF.z + dz]} rotation={[0.1 * (i - 2), 0.45 * i, 0.08 * (i % 2 ? 1 : -1)]}>
          <boxGeometry args={[0.58 + (i % 3) * 0.16, 0.3 + (i % 2) * 0.1, 0.5 + (i % 3) * 0.1]} />
          <meshLambertMaterial color={bits.stone[i % stoneLen(bits.stone)]} flatShading />
        </mesh>
      ))}
      {/* A little moss on the faces. */}
      {[
        { dx: -1.15, y: 1.7, dz: 0.2, w: 0.55, h: 1.15, ry: Math.PI / 2, rz: 0.12 },
        { dx: 1.2, y: 1.4, dz: -0.15, w: 0.48, h: 1.0, ry: -Math.PI / 2, rz: -0.08 },
        { dx: 0.2, y: 2.1, dz: 1.2, w: 0.6, h: 0.9, ry: 0, rz: 0.05 },
        { dx: -0.35, y: 0.95, dz: -1.25, w: 0.7, h: 0.85, ry: Math.PI, rz: -0.1 },
      ].map((v, i) => (
        <mesh key={`moss${i}`} position={[SHELF.x + v.dx, bankY + v.y, SHELF.z + v.dz]} rotation={[0.08, v.ry, v.rz]}>
          <planeGeometry args={[v.w, v.h]} />
          <meshLambertMaterial color={bits.moss[i % bits.moss.length]} side={THREE.DoubleSide} transparent opacity={0.88} depthWrite={false} />
        </mesh>
      ))}
      {/* Quiet gold-teal veins on the faces (no point lights). */}
      {[-1, 1].map((s) => (
        <mesh key={`v${s}`} position={[SHELF.x + s * 1.25, bankY + SHELF_H * 0.55, SHELF.z + s * 0.15]} rotation={[0, s * 1.45, s * 0.04]}>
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
      // Run 406 TEACH_REACH: teach at the shelf foot, where Spark jump can be cast right away.
      if (canTeachSparkAt(live.x, live.z)) teachSparkOnce();
      else live.hint = live.hint || "A high shelf. Walk up to the foot of it.";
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
