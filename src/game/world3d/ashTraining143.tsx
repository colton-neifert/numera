/**
 * NUM-143 (Kal t1906u-t1908u): Ash's training hall.
 *  - the three training posts are rounded stuffed training dummies: plump burlap sack body and head, stuffed arms,
 *    cloth patches and dark stitches; each wobbles when hit;
 *  - every hit puffs little feathers out and plays a soft, cartoony padded thump with a feather rustle
 *    (dummy-feather-143.mp3, mixed from the game's own leather-hit and blanket clips; no ElevenLabs);
 *  - Ash himself trains in the hall: he moves between the dummies and strikes them with a sword and shield,
 *    in a cool dark outfit with gold trim, a red headband with trailing tails and a short red shoulder cape.
 * The hall song (music-house) is untouched.
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { playClip } from "../audio";
import { LushBrows, LushMouth, LushSkull, SoftEyes } from "./lush/face";
import { EYE_PRESETS } from "./people/facePresets";

export const ASH_DUMMIES = [
  { x: -3.2, z: -2.4 },
  { x: 0, z: -3.1 },
  { x: 3.2, z: -2.4 },
] as const;

export const dummyHit143 = ASH_DUMMIES.map(() => ({ t: -10, n: 0, dx: 0, dz: -1 }));
export const dummyStats143 = { playerHits: 0, ashHits: 0, feathers: 0 };

type Feather = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; spin: number; ph: number; tint: number };
const NF = 48;
const feathers: Feather[] = Array.from({ length: NF }, () => ({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, spin: 0, ph: 0, tint: 0 }));
let fNext = 0;

function puffFeathers(x: number, y: number, z: number, dx: number, dz: number, n: number) {
  for (let i = 0; i < n; i++) {
    const f = feathers[fNext]!;
    fNext = (fNext + 1) % NF;
    const a = Math.random() * Math.PI * 2;
    f.x = x + (Math.random() - 0.5) * 0.2;
    f.y = y + (Math.random() - 0.5) * 0.25;
    f.z = z + (Math.random() - 0.5) * 0.2;
    f.vx = dx * (0.8 + Math.random() * 0.9) + Math.cos(a) * 0.7;
    f.vz = dz * (0.8 + Math.random() * 0.9) + Math.sin(a) * 0.7;
    f.vy = 0.9 + Math.random() * 1.1;
    f.max = f.life = 1.3 + Math.random() * 0.7;
    f.spin = (Math.random() - 0.5) * 9;
    f.ph = Math.random() * 6;
    f.tint = Math.random();
    dummyStats143.feathers++;
  }
}

let lastSnd = -10;
/** A dummy at hall-local (lx, lz) was struck from direction (dx, dz) (away from the striker). */
export function hitDummy143(i: number, hut: { x: number; z: number }, dx: number, dz: number, byAsh: boolean) {
  const h = dummyHit143[i]!;
  h.t = live.playT;
  h.n++;
  const hitLength = Math.hypot(dx, dz) || 1;
  h.dx = dx / hitLength;
  h.dz = dz / hitLength;
  if (byAsh) dummyStats143.ashHits++;
  else dummyStats143.playerHits++;
  const d = ASH_DUMMIES[i]!;
  const L = Math.hypot(dx, dz) || 1;
  puffFeathers(hut.x + d.x - (dx / L) * 0.3, 1.35, hut.z + d.z - (dz / L) * 0.3, dx / L, dz / L, byAsh ? 5 : 7);
  if (live.playT - lastSnd > 0.08) {
    lastSnd = live.playT;
    playClip("dummy-feather-143", byAsh ? 0.38 : 0.6, { rate: 0.92 + Math.random() * 0.16 });
  }
}

function burlapTexture() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#d9c39a";
  g.fillRect(0, 0, 512, 256);
  // woven sack grain
  for (let i = 0; i < 512; i += 4) {
    g.fillStyle = i % 8 ? "rgba(120,90,50,0.10)" : "rgba(255,245,220,0.12)";
    g.fillRect(i, 0, 2, 256);
  }
  for (let j = 0; j < 256; j += 4) {
    g.fillStyle = j % 8 ? "rgba(120,90,50,0.10)" : "rgba(255,245,220,0.12)";
    g.fillRect(0, j, 512, 2);
  }
  const patch = (x: number, y: number, w: number, h: number, col: string, rot: number) => {
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.fillStyle = col;
    g.fillRect(-w / 2, -h / 2, w, h);
    g.strokeStyle = "rgba(70,45,25,0.55)";
    g.lineWidth = 2;
    g.strokeRect(-w / 2, -h / 2, w, h);
    // stitches round the patch edge
    g.strokeStyle = "#4a2f1a";
    g.lineWidth = 2.2;
    g.setLineDash([5, 5]);
    g.strokeRect(-w / 2 + 5, -h / 2 + 5, w - 10, h - 10);
    g.restore();
  };
  patch(110, 120, 70, 58, "#b5543a", 0.15);
  patch(330, 150, 62, 66, "#5d7a4a", -0.2);
  patch(440, 80, 54, 46, "#4f6d8c", 0.3);
  patch(230, 60, 50, 44, "#c9a24a", -0.1);
  // long seam stitches down the sack
  g.strokeStyle = "#4a2f1a";
  g.lineWidth = 2.4;
  g.setLineDash([7, 6]);
  for (const x of [20, 262]) {
    g.beginPath();
    g.moveTo(x, 0);
    g.lineTo(x + 6, 256);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function Dummy({ i }: { i: number }) {
  const tilt = useRef<THREE.Group>(null);
  const squash = useRef<THREE.Group>(null);
  useFrame(() => {
    const h = dummyHit143[i]!;
    const dt = live.playT - h.t;
    const k = dt < 1.2 ? Math.exp(-dt * 4.5) * Math.sin(dt * 22) : 0;
    if (tilt.current) {
      // Lean away from both Ash and the hero, independently of which way the dummy faces.
      tilt.current.rotation.x = k * 0.22 * h.dz;
      tilt.current.rotation.z = -k * 0.22 * h.dx;
    }
    if (squash.current) {
      const s = dt < 0.25 ? Math.sin((dt / 0.25) * Math.PI) * 0.12 : 0;
      squash.current.scale.set(1 + s, 1 - s * 0.6, 1 + s);
    }
  });
  return (
    <group ref={tilt} name={`ash-dummy-${i}`}>
      {/* wooden post and little base */}
      <mesh position={[0, 0.42, 0]} castShadow>
        <cylinderGeometry args={[0.07, 0.09, 0.84, 8]} />
        <meshStandardMaterial color="#5a3d24" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.04, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.34, 0.38, 0.08, 12]} />
        <meshStandardMaterial color="#4a3220" roughness={0.9} />
      </mesh>
      <group rotation={[0, Math.PI, 0]}>
      <group ref={squash}>
        {/* plump stuffed body */}
        <mesh position={[0, 1.12, 0]} scale={[0.42, 0.5, 0.37]} castShadow>
          <sphereGeometry args={[1, 20, 16]} />
          <meshStandardMaterial map={burlap()} roughness={0.95} />
        </mesh>
        {/* stuffed arms out to the sides, slightly drooping */}
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 0.36, 1.3, 0]} rotation={[0, 0, s * -1.25]}>
            <mesh position={[0, 0.2, 0]} scale={[0.13, 0.27, 0.13]} castShadow>
              <sphereGeometry args={[1, 14, 10]} />
              <meshStandardMaterial map={burlap()} roughness={0.95} />
            </mesh>
            {/* tie at the shoulder */}
            <mesh position={[0, 0.0, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[0.1, 0.025, 6, 12]} />
              <meshStandardMaterial color="#6b4423" roughness={1} />
            </mesh>
          </group>
        ))}
        {/* rope belt cinched round the middle */}
        <mesh position={[0, 0.98, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.9, 1]}>
          <torusGeometry args={[0.37, 0.035, 6, 22]} />
          <meshStandardMaterial color="#7a5230" roughness={1} />
        </mesh>
        {/* neck tie */}
        <mesh position={[0, 1.56, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.15, 0.035, 6, 14]} />
          <meshStandardMaterial color="#6b4423" roughness={1} />
        </mesh>
        {/* round stuffed head */}
        <mesh position={[0, 1.8, 0]} scale={[0.29, 0.3, 0.28]} castShadow>
          <sphereGeometry args={[1, 20, 16]} />
          <meshStandardMaterial map={burlap()} roughness={0.95} />
        </mesh>
        {/* stitched smile and button eyes */}
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.1, 1.85, -0.265]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.035, 0.035, 0.02, 10]} />
            <meshStandardMaterial color="#2e2016" roughness={0.8} />
          </mesh>
        ))}
        {/* grumpy but funny stitched frown; the upper half ring curves down at both ends */}
        <mesh name="dummy-mouth-143" position={[0, 1.65, -0.28]}>
          <torusGeometry args={[0.08, 0.009, 5, 12, Math.PI]} />
          <meshStandardMaterial color="#4a2f1a" />
        </mesh>
        {[-1.05, -0.52, 0, 0.52, 1.05].map((a) => {
          const x = Math.sin(a) * 0.08;
          const y = 1.65 + Math.cos(a) * 0.08;
          const nx = x / 0.29, ny = (y - 1.8) / 0.3;
          const z = -0.28 * Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny)) - 0.009;
          return (
            <mesh key={a} name="dummy-mouth-stitch-143" position={[x, y, z]} rotation={[0, -Math.asin(nx), -a]}>
              <boxGeometry args={[0.011, 0.042, 0.014]} />
              <meshStandardMaterial color="#4a2f1a" />
            </mesh>
          );
        })}
        {/* two short stitched brows, sloping down toward the middle */}
        {[-1, 1].map((sd) => (
          <group key={sd} position={[sd * 0.1, 1.905, -0.258]} rotation={[0.3, -sd * 0.35, sd * 0.38]}>
            <mesh>
              <boxGeometry args={[0.085, 0.014, 0.014]} />
              <meshStandardMaterial color="#4a2f1a" />
            </mesh>
            {[-1, 1].map((st) => (
              <mesh key={st} position={[st * 0.022, 0, 0]}>
                <boxGeometry args={[0.009, 0.032, 0.014]} />
                <meshStandardMaterial color="#4a2f1a" />
              </mesh>
            ))}
          </group>
        ))}
      </group>
      </group>
    </group>
  );
}

let burlapTex: THREE.CanvasTexture | null = null;
function burlap() {
  if (!burlapTex) burlapTex = burlapTexture();
  return burlapTex;
}

function FeatherPuff() {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const tmp = useMemo(() => new THREE.Object3D(), []);
  const geo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.quadraticCurveTo(0.045, 0.05, 0.02, 0.15);
    s.quadraticCurveTo(0, 0.18, -0.02, 0.15);
    s.quadraticCurveTo(-0.045, 0.05, 0, 0);
    const g = new THREE.ShapeGeometry(s, 6);
    return g;
  }, []);
  const col = useMemo(() => new THREE.Color(), []);
  useFrame((_, dt0) => {
    const m = mesh.current;
    if (!m) return;
    const dt = Math.min(dt0, 0.05);
    for (let i = 0; i < NF; i++) {
      const f = feathers[i]!;
      if (f.life > 0) {
        f.life -= dt;
        f.vy -= 2.2 * dt;
        if (f.vy < -0.55) f.vy = -0.55; // feathers float down slowly
        f.vx *= 1 - 1.6 * dt;
        f.vz *= 1 - 1.6 * dt;
        f.ph += dt * 7;
        f.x += (f.vx + Math.sin(f.ph) * 0.35) * dt;
        f.y += f.vy * dt;
        f.z += (f.vz + Math.cos(f.ph * 0.8) * 0.3) * dt;
        if (f.y < 0.03) f.life = 0;
      }
      const on = f.life > 0;
      const fade = on ? Math.min(1, f.life / 0.35) : 0;
      tmp.position.set(f.x, on ? f.y : -99, f.z);
      tmp.rotation.set(Math.sin(f.ph) * 1.2, f.ph * 0.6, f.spin * f.ph * 0.3);
      tmp.scale.setScalar(on ? 1.25 * fade : 0);
      tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix);
      col.setHSL(0.1, 0.25, 0.86 + f.tint * 0.1);
      m.setColorAt(i, col);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[geo, undefined, NF]} frustumCulled={false} name="dummy-feathers-143">
      <meshStandardMaterial side={THREE.DoubleSide} roughness={1} />
    </instancedMesh>
  );
}

/** Ash training: walks up to a dummy, takes a stance, strikes it a few times, then moves to the next. */
function AshTrainer({ hut }: { hut: { x: number; z: number } }) {
  useEffect(() => () => {
    // hall closed: drop the indoor spot; the outdoor Ash writes his own spot again while he is drawn
    delete live.npcPos.ash;
  }, []);
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const rArm = useRef<THREE.Group>(null);
  const rFore = useRef<THREE.Group>(null);
  const lArm = useRef<THREE.Group>(null);
  const lFore = useRef<THREE.Group>(null);
  const lLeg = useRef<THREE.Group>(null);
  const rLeg = useRef<THREE.Group>(null);
  const cape = useRef<THREE.Group>(null);
  const tails = useRef<THREE.Group>(null);
  const st = useRef({ x: 1.5, z: -1.3, yaw: Math.PI, target: 1, phase: "strike" as "walk" | "strike", t: 0, hits: 0, lastSwing: -1, walk: 0, side: 0, blocked: 0, moving: false });
  useFrame((state, dt0) => {
    const dt = Math.min(dt0, 0.05);
    const s = st.current;
    const T = state.clock.elapsedTime;
    s.t += dt;
    const d = ASH_DUMMIES[s.target]!;
    // stand a stride in front of the dummy (toward the room, +z)
    const gx = d.x + (s.target === 0 ? 0.35 : s.target === 2 ? -0.35 : 0.1);
    const gz = d.z + 1.25;
    let swing = 0; // 0 guard .. 1 full strike
    let windup = 0;
    s.moving = false;
    if (s.phase === "walk") {
      const dx = gx - s.x, dz = gz - s.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.08) {
        s.phase = "strike";
        s.t = 0;
        s.hits = 0;
        s.side = 0;
        s.blocked = 0;
      } else {
        const step = Math.min(dist, 2.2 * dt);
        const hx = live.x - hut.x, hz = live.z - hut.z;
        // Never move closer to an obstacle that is already within reach.
        const clear = (x: number, z: number) => {
          // Keep Ash on the open side of the hall, in front of the dummies.
          if (Math.abs(x) > 8.3 || Math.abs(z) > 7.5 || (z < -2.1 && z < s.z)) return false;
          for (const dm of ASH_DUMMIES) {
            const next = Math.hypot(x - dm.x, z - dm.z);
            if (next < 0.95 && next < Math.hypot(s.x - dm.x, s.z - dm.z)) return false;
          }
          const next = Math.hypot(x - hx, z - hz);
          return !(next < 0.9 && next < Math.hypot(s.x - hx, s.z - hz));
        };
        const ux = dx / dist, uz = dz / dist;
        const rx = hx - s.x, rz = hz - s.z;
        const along = rx * ux + rz * uz;
        const across = -rx * uz + rz * ux;
        const heroAhead = along > -0.1 && along < dist + 0.9 && along < 2.2 && Math.abs(across) < 0.9;
        let mx = ux, mz = uz;
        if (heroAhead) {
          // Walk around the hero, preferring the open side of the room.
          if (!s.side) s.side = ux >= 0 ? 1 : -1;
          mx = ux * 0.45 - uz * s.side;
          mz = uz * 0.45 + ux * s.side;
          const hd = Math.hypot(rx, rz) || 1;
          if (hd < 1.2) {
            mx -= (rx / hd) * 0.8;
            mz -= (rz / hd) * 0.8;
          }
          const len = Math.hypot(mx, mz) || 1;
          mx /= len; mz /= len;
        } else {
          s.side = 0;
        }
        let chosen = false;
        const side = s.side || 1;
        for (const turn of [0, 0.5 * side, -0.5 * side, 1.1 * side, -1.1 * side, 1.57 * side, -1.57 * side]) {
          const cx = mx * Math.cos(turn) - mz * Math.sin(turn);
          const cz = mx * Math.sin(turn) + mz * Math.cos(turn);
          const look = Math.min(Math.max(dist, step), Math.max(step, 0.35));
          if (!clear(s.x + cx * step, s.z + cz * step)) continue;
          if (dist > 0.35 && !clear(s.x + cx * look, s.z + cz * look)) continue;
          mx = cx; mz = cz; chosen = true;
          break;
        }
        if (chosen) {
          s.x += mx * step;
          s.z += mz * step;
          s.walk += dt * 9;
          s.moving = true;
          const want = Math.atan2(-mx, -mz);
          s.yaw += Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw)) * Math.min(1, dt * 8);
        }
        // If the hero is occupying the training spot or Ash cannot get past, try another dummy.
        if (!chosen || Math.hypot(gx - hx, gz - hz) < 0.9) s.blocked += dt;
        else s.blocked = 0;
        if (s.blocked > 2) {
          for (let n = 1; n <= 2; n++) {
            const next = (s.target + n) % 3;
            const nd = ASH_DUMMIES[next]!;
            const nx = nd.x + (next === 0 ? 0.35 : next === 2 ? -0.35 : 0.1);
            if (Math.hypot(nx - hx, nd.z + 1.25 - hz) >= 0.9) { s.target = next; break; }
          }
          s.blocked = 0;
          s.side = 0;
        }
      }
    } else {
      const want = Math.atan2(-(d.x - s.x), -(d.z - s.z));
      s.yaw += Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw)) * Math.min(1, dt * 8);
      // strike cycle: 0.95 s; wind up 0-0.35, cut 0.35-0.55 (contact ~0.5), recover
      const cyc = 0.95;
      const u = (s.t % cyc) / cyc;
      const idx = Math.floor(s.t / cyc);
      if (u < 0.35) windup = u / 0.35;
      else if (u < 0.55) {
        windup = 1 - (u - 0.35) / 0.2;
        swing = (u - 0.35) / 0.2;
      } else swing = Math.max(0, 1 - (u - 0.55) / 0.3);
      if (u >= 0.5 && idx !== s.lastSwing && s.t > 0.3) {
        s.lastSwing = idx;
        s.hits++;
        hitDummy143(s.target, hut, d.x - s.x, d.z - s.z, true);
      }
      if (s.hits >= 3 && u > 0.9) {
        s.phase = "walk";
        s.t = 0;
        s.lastSwing = -1;
        s.target = (s.target + 1 + (Math.random() < 0.3 ? 1 : 0)) % 3;
      }
    }
    // Ash can be talked to in the hall: publish his moving world position for the Talk prompt.
    if (live.house === "ash") live.npcPos.ash = { x: hut.x + s.x, z: hut.z + s.z, yaw: s.yaw };
    const walking = s.phase === "walk" && s.moving;
    if (root.current) {
      root.current.position.set(s.x, walking ? Math.abs(Math.sin(s.walk)) * 0.04 : 0, s.z);
      root.current.rotation.y = s.yaw;
    }
    const bob = Math.sin(T * 2.2) * 0.012;
    if (body.current) body.current.position.y = bob - swing * 0.06;
    // torso twists into the cut
    if (torso.current) {
      torso.current.rotation.y = windup * 0.55 - swing * 0.6;
      torso.current.rotation.x = 0.06 + swing * 0.18;
    }
    // sword arm: raised back over the shoulder on wind-up, sweeps down and across on the strike
    if (rArm.current) {
      if (walking) rArm.current.rotation.set(-0.9 + Math.sin(s.walk) * 0.2, 0, -0.25);
      else rArm.current.rotation.set(-0.9 - windup * 1.5 + swing * 0.9, -windup * 0.5 + swing * 0.9, -0.25 - windup * 0.5 + swing * 0.3);
    }
    if (rFore.current) rFore.current.rotation.x = walking ? -0.5 : -0.6 - windup * 0.9 + swing * 0.5;
    // shield arm stays up in guard
    if (lArm.current) lArm.current.rotation.set(walking ? -0.3 - Math.sin(s.walk) * 0.25 : -0.85 + swing * 0.15, 0, 0.35);
    if (lFore.current) lFore.current.rotation.x = -1.1;
    const lw = walking ? Math.sin(s.walk) * 0.55 : 0;
    if (lLeg.current) lLeg.current.rotation.x = lw - (walking ? 0 : 0.18);
    if (rLeg.current) rLeg.current.rotation.x = -lw + (walking ? 0 : 0.12);
    if (cape.current) cape.current.rotation.x = -0.08 - Math.sin(T * 3.1) * 0.025 - swing * 0.12 - (walking ? 0.08 : 0);
    if (tails.current) tails.current.rotation.x = 0.3 + Math.sin(T * 4.3) * 0.12 + swing * 0.6 + (walking ? 0.35 : 0);
  });
  const skin = "#c9926a";
  const cloth = "#1f2a3a";
  const gold = "#d9b24a";
  const red = "#a8262a";
  return (
    <group ref={root} name="ash-trainer-143" position={[1.5, 0, -1.3]}>
      <group ref={body}>
        {/* legs */}
        {([[-1, lLeg], [1, rLeg]] as const).map(([sd, ref]) => (
          <group key={sd} ref={ref} position={[sd * 0.12, 0.86, 0]} rotation={[0, 0, sd * -0.06]}>
            <mesh position={[0, -0.22, 0]} castShadow>
              <capsuleGeometry args={[0.085, 0.3, 4, 10]} />
              <meshStandardMaterial color="#2b2b33" roughness={0.9} />
            </mesh>
            <mesh position={[0, -0.62, 0]} castShadow>
              <capsuleGeometry args={[0.075, 0.26, 4, 10]} />
              <meshStandardMaterial color="#3a2a20" roughness={0.9} />
            </mesh>
            <mesh position={[0, -0.82, -0.05]} castShadow>
              <boxGeometry args={[0.15, 0.1, 0.26]} />
              <meshStandardMaterial color="#1a1410" roughness={0.7} />
            </mesh>
          </group>
        ))}
        <group ref={torso}>
          {/* tunic */}
          <mesh position={[0, 1.12, 0]} scale={[1, 1, 0.78]} castShadow>
            <capsuleGeometry args={[0.21, 0.3, 4, 14]} />
            <meshStandardMaterial color={cloth} roughness={0.85} />
          </mesh>
          {/* gold chest trim and belt */}
          <mesh position={[0, 1.2, -0.16]}>
            <boxGeometry args={[0.05, 0.42, 0.02]} />
            <meshStandardMaterial color={gold} metalness={0.5} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.9, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.8, 1]}>
            <torusGeometry args={[0.215, 0.035, 6, 18]} />
            <meshStandardMaterial color="#5a3a22" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.9, -0.18]}>
            <boxGeometry args={[0.07, 0.07, 0.025]} />
            <meshStandardMaterial color={gold} metalness={0.6} roughness={0.35} />
          </mesh>
          {/* short shoulder cape, hanging down his back (+z) */}
          <group ref={cape} name="ash-cape-143" position={[0, 1.43, 0.06]}>
            <mesh position={[0, -0.2, 0.04]} scale={[1, 1, 0.65]} castShadow>
              <cylinderGeometry args={[0.23, 0.29, 0.4, 12, 1, true, -Math.PI * 0.4, Math.PI * 0.8]} />
              <meshStandardMaterial color={red} side={THREE.DoubleSide} roughness={0.9} />
            </mesh>
          </group>
          {/* shoulder guards */}
          {[-1, 1].map((sd) => (
            <mesh key={sd} position={[sd * 0.26, 1.4, 0]} scale={[1.1, 0.7, 1]} castShadow>
              <sphereGeometry args={[0.11, 12, 8]} />
              <meshStandardMaterial color="#3b4a63" roughness={0.6} metalness={0.2} />
            </mesh>
          ))}
          {/* shared head and face parts used by the game's other people */}
          <group position={[0, 1.6, -0.005]} scale={0.57}>
            <group position={[0, -0.805, -0.035]}>
              <LushSkull skin={skin} nose="round" human />
              <SoftEyes color="#3d6a38" wide={0.78} preset={EYE_PRESETS.keen} skin={skin} />
              {/* hero-style brows slope inward; lowered to sit just above Ash's eyes */}
              <group position={[0, -0.075, -0.038]}>
                <LushBrows kind="brave" hero color="#2a2018" eyeTop={0.03} />
              </group>
              <LushMouth kind="smirk" skin={skin} />
            </group>
          </group>
          {/* hair */}
          <mesh position={[0, 1.655, 0.025]} scale={[1.04, 0.88, 1.04]} rotation={[0.55, 0, 0]} castShadow>
            <sphereGeometry args={[0.175, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
            <meshStandardMaterial color="#2a2018" roughness={1} />
          </mesh>
          {/* red headband with trailing tails */}
          <mesh position={[0, 1.715, 0]} rotation={[Math.PI / 2, 0, 0]} scale={[1, 0.96, 1]}>
            <torusGeometry args={[0.151, 0.022, 6, 20]} />
            <meshStandardMaterial color={red} roughness={0.9} />
          </mesh>
          <group ref={tails} position={[0, 1.715, 0.145]}>
            {[-1, 1].map((sd) => (
              <mesh key={sd} position={[sd * 0.035, -0.16, 0.06]} rotation={[0.25, 0, sd * 0.15]} castShadow>
                <boxGeometry args={[0.045, 0.34, 0.012]} />
                <meshStandardMaterial color={red} side={THREE.DoubleSide} roughness={0.9} />
              </mesh>
            ))}
          </group>
          {/* right arm with sword */}
          <group ref={rArm} position={[0.27, 1.38, 0]}>
            <mesh position={[0, -0.14, 0]} castShadow>
              <capsuleGeometry args={[0.065, 0.18, 4, 8]} />
              <meshStandardMaterial color={cloth} roughness={0.85} />
            </mesh>
            <group ref={rFore} position={[0, -0.28, 0]}>
              <mesh position={[0, -0.12, 0]} castShadow>
                <capsuleGeometry args={[0.055, 0.16, 4, 8]} />
                <meshStandardMaterial color="#3a2a20" roughness={0.8} />
              </mesh>
              <mesh position={[0, -0.25, 0]}>
                <sphereGeometry args={[0.06, 10, 8]} />
                <meshStandardMaterial color={skin} roughness={0.8} />
              </mesh>
              <group position={[0, -0.27, -0.02]} rotation={[-Math.PI / 2 + 0.25, 0, 0]}>
                <mesh position={[0, 0.0, 0]}>
                  <cylinderGeometry args={[0.02, 0.022, 0.16, 8]} />
                  <meshStandardMaterial color="#3a2418" />
                </mesh>
                <mesh position={[0, 0.09, 0]}>
                  <boxGeometry args={[0.2, 0.035, 0.05]} />
                  <meshStandardMaterial color={gold} metalness={0.6} roughness={0.35} />
                </mesh>
                <mesh position={[0, 0.5, 0]} castShadow>
                  <boxGeometry args={[0.06, 0.8, 0.016]} />
                  <meshStandardMaterial color="#d8dde3" metalness={0.7} roughness={0.3} />
                </mesh>
                <mesh position={[0, 0.93, 0]} rotation={[0, Math.PI / 4, 0]}>
                  <coneGeometry args={[0.042, 0.1, 4]} />
                  <meshStandardMaterial color="#d8dde3" metalness={0.7} roughness={0.3} />
                </mesh>
              </group>
            </group>
          </group>
          {/* left arm with round shield */}
          <group ref={lArm} position={[-0.27, 1.38, 0]}>
            <mesh position={[0, -0.14, 0]} castShadow>
              <capsuleGeometry args={[0.065, 0.18, 4, 8]} />
              <meshStandardMaterial color={cloth} roughness={0.85} />
            </mesh>
            <group ref={lFore} position={[0, -0.28, 0]}>
              <mesh position={[0, -0.12, 0]} castShadow>
                <capsuleGeometry args={[0.055, 0.16, 4, 8]} />
                <meshStandardMaterial color="#3a2a20" roughness={0.8} />
              </mesh>
              <mesh position={[0, -0.25, 0]}>
                <sphereGeometry args={[0.06, 10, 8]} />
                <meshStandardMaterial color={skin} roughness={0.8} />
              </mesh>
              <group position={[-0.06, -0.16, -0.08]} rotation={[Math.PI / 2, 0, 0]}>
                <mesh castShadow>
                  <cylinderGeometry args={[0.24, 0.24, 0.04, 18]} />
                  <meshStandardMaterial color="#6a4a2a" roughness={0.8} />
                </mesh>
                <mesh position={[0, -0.025, 0]}>
                  <torusGeometry args={[0.22, 0.022, 6, 20]} />
                  <meshStandardMaterial color={gold} metalness={0.5} roughness={0.4} />
                </mesh>
                <mesh position={[0, -0.03, 0]} rotation={[Math.PI / 2, 0, 0]}>
                  <sphereGeometry args={[0.06, 10, 8]} />
                  <meshStandardMaterial color="#8a8a92" metalness={0.6} roughness={0.35} />
                </mesh>
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}

/** Mounted inside Ash's hall group (hall-local coordinates). hut is the hall's world position. */
export function AshTraining143({ hut, y }: { hut: { x: number; z: number }; y: number }) {
  const prevSlash = useRef<object | null>(null);
  const wasSlash = useRef(false);
  const lastHit = useRef(ASH_DUMMIES.map(() => -10));
  useFrame(() => {
    if (live.house !== "ash") {
      wasSlash.current = false;
      return;
    }
    const slash = live.slash;
    // one hit per swing: count only the frame a swing's slash first appears (slash objects are re-made every frame)
    const fresh = Boolean(slash) && !wasSlash.current;
    wasSlash.current = Boolean(slash);
    prevSlash.current = slash;
    if (!slash || !fresh) return;
    ASH_DUMMIES.forEach((d, i) => {
      const wx = hut.x + d.x;
      const wz = hut.z + d.z;
      const reach = Math.max(1.35, (slash.r ?? 1.2) * 0.6 + 0.3);
      if (Math.hypot(slash.x - wx, slash.z - wz) < reach && live.playT - lastHit.current[i]! > 0.25) {
        lastHit.current[i] = live.playT;
        // The slash centre is in front of the hero and can be past the dummy; use the hero's own position.
        hitDummy143(i, { x: hut.x, z: hut.z }, wx - live.x, wz - live.z, false);
      }
    });
  });
  return (
    <group name="ash-training-143">
      {ASH_DUMMIES.map((_, i) => (
        <group key={i} position={[ASH_DUMMIES[i]!.x, 0, ASH_DUMMIES[i]!.z]}>
          <Dummy i={i} />
        </group>
      ))}
      <AshTrainer hut={hut} />
      <group position={[-hut.x, 0, -hut.z]}>
        <FeatherPuff />
      </group>
    </group>
  );
}
