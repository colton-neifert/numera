// Brief 20 phase 9g (Payton, approved brief 20 section 7.2, enemies): DRIFT JELLY, a new Reed Crypt foe. Slow
// floating jellyfish, a soft glowing bell with trailing tentacles, bobbing about chest high. They drift toward you;
// touching one zaps a little (a quarter heart, never the last heart; a raised shield bounces it off instead). A sword
// cut or the hookshot pops it into a burst of bubbles (bloodless, 2 rupees once). They come back when you come back.
// iPad: each jelly is 2 small meshes (bell + tentacles, shared geometry and materials); no lights.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { sfx } from "../audio";
import { gentleHurt } from "../relics";
import { useGame } from "../store";
import { payOnce } from "./discovery";
import { puffAt, splashAt } from "./fx";
import { live } from "./live";
import { JELLY, JELLY_HOMES, SWIRL_POOL_ON, jellyStep } from "./swirlPool";

type Jelly = { x: number; z: number; hx: number; hz: number; alive: boolean; cd: number; ph: number; push: number; px: number; pz: number };
const fresh = (): Jelly[] => JELLY_HOMES.map((h, i) => ({ x: h.x, z: h.z, hx: h.x, hz: h.z, alive: true, cd: 0, ph: i * 1.3, push: 0, px: 0, pz: 0 }));
export const jellyStats = { pops: 0, zaps: 0, bounces: 0 };
let jellyRef: Jelly[] = [];
if (typeof window !== "undefined") (window as unknown as { __jellies?: unknown }).__jellies = { jellyStats, list: () => jellyRef };

function bellGeo() {
  // a domed bell with a frilled rim
  const g = new THREE.SphereGeometry(0.5, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const p = g.getAttribute("position");
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(x, z);
    const rim = y < 0.12 ? 1 + 0.06 * Math.sin(a * 10) : 1;
    p.setXYZ(i, x * rim, y * 0.85, z * rim);
  }
  g.computeVertexNormals();
  return g;
}
function tentacleGeo() {
  const parts: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * Math.PI * 2;
    const r = k === 0 ? 0 : 0.28;
    const len = k === 0 ? 0.9 : 0.55 + (k % 3) * 0.15;
    const t = new THREE.CylinderGeometry(k === 0 ? 0.06 : 0.025, 0.008, len, 5);
    t.translate(Math.sin(a) * r, -len / 2 - 0.02, Math.cos(a) * r);
    parts.push(t.index ? t.toNonIndexed() : t);
  }
  const pos: number[] = [];
  for (const q of parts) pos.push(...(q.getAttribute("position").array as Float32Array));
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export function DriftJellies() {
  const geo = useMemo(() => ({ bell: bellGeo(), tent: tentacleGeo() }), []);
  const mats = useMemo(
    () => ({
      bell: new THREE.MeshBasicMaterial({ color: "#a8e4f0", transparent: true, opacity: 0.62, depthWrite: false, toneMapped: false }),
      core: new THREE.MeshBasicMaterial({ color: "#f0a8d8", transparent: true, opacity: 0.85, toneMapped: false }),
      tent: new THREE.MeshBasicMaterial({ color: "#c8b0f0", transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false }),
    }),
    [],
  );
  const js = useRef<Jelly[]>(fresh());
  const groups = useRef<(THREE.Group | null)[]>([]);
  const tents = useRef<(THREE.Mesh | null)[]>([]);
  const away = useRef<boolean[]>(JELLY_HOMES.map(() => true));
  const told = useRef({ seen: false, zap: -1e9 });
  jellyRef = js.current;
  useFrame(({ clock }, raw) => {
    if (!SWIRL_POOL_ON) return;
    const dt = Math.min(0.05, raw);
    const t = clock.elapsedTime;
    const gs = useGame.getState();
    const h = live.hook;
    js.current.forEach((j, i) => {
      const g = groups.current[i];
      const near = Math.abs(live.z - j.hz) < 40;
      // back again when you come back (a beaten one stays gone while you're still nearby)
      if (!near) {
        if (!away.current[i]) Object.assign(j, fresh()[i]);
        away.current[i] = true;
      } else away.current[i] = false;
      if (g) g.visible = j.alive && near;
      if (!j.alive || !near) return;
      j.cd = Math.max(0, j.cd - dt);
      if (j.push > 0) {
        j.push -= dt;
        j.x += j.px * dt;
        j.z += j.pz * dt;
      } else {
        const n = jellyStep(j, live.x, live.z, dt);
        j.x = n.x;
        j.z = n.z;
      }
      const dx = live.x - j.x;
      const dz = live.z - j.z;
      const d = Math.hypot(dx, dz);
      if (d < 9 && !told.current.seen) {
        told.current.seen = true;
        live.hint = "Drift Jelly! Don't touch it. Pop it with your sword.";
      }
      // pop: a sword cut, or the hookshot's tip
      const cut = live.swinging && live.swingU > 0.3 && live.swingU < 0.72 && d < 2.2;
      let hooked = false;
      if (h && h.phase === "out") {
        const len = Math.hypot(h.x - live.x, h.z - live.z) || 1;
        const tx = live.x + ((h.x - live.x) / len) * h.tip;
        const tz = live.z + ((h.z - live.z) / len) * h.tip;
        hooked = Math.hypot(tx - j.x, tz - j.z) < 0.8;
        if (hooked) h.phase = "back";
      }
      if (cut || hooked) {
        j.alive = false;
        jellyStats.pops++;
        sfx.splash();
        puffAt(j.x, j.z, JELLY.hover, true);
        splashAt(j.x, j.z, JELLY.hover - 0.4, false);
        payOnce(`reed:jelly${i}`, 2);
        return;
      }
      // touch: a zap (or a bounce off a raised shield facing it)
      if (d < JELLY.touch && j.cd <= 0) {
        j.cd = 1.4;
        const facing = Math.cos(Math.atan2(-dx, -dz) - Math.atan2(-Math.sin(live.yaw), -Math.cos(live.yaw)));
        j.push = 0.6;
        j.px = (-dx / (d || 1)) * 3;
        j.pz = (-dz / (d || 1)) * 3;
        if (live.shieldUp && facing > 0.3) {
          jellyStats.bounces++;
          sfx.block();
        } else if (live.heroFlash < 0.2 && !live.god) {
          jellyStats.zaps++;
          const hp = gentleHurt(gs.hp, JELLY.zap);
          if (hp !== gs.hp) useGame.setState({ hp });
          live.heroFlash = 0.6;
          live.spark = Math.max(live.spark, 0.7);
          sfx.ouch();
          live.knock = { vx: (dx / (d || 1)) * 6, vz: (dz / (d || 1)) * 6, t: 0.2 };
          if (live.playT - told.current.zap > 10) {
            told.current.zap = live.playT;
            live.hint = "Bzzt! Drift Jellies zap. Pop them from a sword's length away.";
          }
        }
      }
      if (g) {
        const bob = Math.sin(t * 1.6 + j.ph) * 0.18;
        const pulse = 1 + Math.sin(t * 3.2 + j.ph) * 0.08;
        g.position.set(j.x, JELLY.hover + bob, j.z);
        g.scale.set(pulse, 2 - pulse, pulse);
        g.rotation.y = t * 0.3 + j.ph;
      }
      const tm = tents.current[i];
      if (tm) tm.rotation.x = Math.sin(t * 2.1 + j.ph) * 0.15;
    });
  }, -1);
  if (!SWIRL_POOL_ON) return null;
  return (
    <group>
      {js.current.map((_, i) => (
        <group key={i} ref={(el) => { groups.current[i] = el; }} visible={false}>
          <mesh geometry={geo.bell} material={mats.bell} />
          <mesh position={[0, 0.12, 0]} material={mats.core}>
            <sphereGeometry args={[0.16, 10, 8]} />
          </mesh>
          <mesh ref={(el) => { tents.current[i] = el; }} geometry={geo.tent} material={mats.tent} />
        </group>
      ))}
    </group>
  );
}
