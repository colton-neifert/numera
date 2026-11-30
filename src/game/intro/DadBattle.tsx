import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Humanoid, HERO_LOOK, type HumanLook } from "../world3d/actors";
import { N64Foe } from "../world3d/n64";
import { NPCS } from "../dialogue";
import { loadClip, loopClip, playClip, playTheme, sfx, stopClips } from "../audio";
import { FLIP_DUR, applyFlip } from "../world3d/fangFlip";

/**
 * Run 150 DAD_BATTLE (Payton's sequence): what happened to the hero's dad.
 * Wide battlefield: armored, helmeted soldiers face green Fangs; "Charge!", they run, swords clash all around.
 * The camera closes on the dad, cuts to his eyes; a Fang's sword strikes his side (flash, no blood) and he falls.
 * On his back he sees the Fang climb over him on its knees, pull its fist back and swing: cut to black.
 * Kid-safe, original synth audio only (theme + sfx + the browser's own speech voice for the shout). Skippable.
 */
import { BattleCrowd } from "./battleCrowd";
const END = 22.6;
/** Run 152: wide establishing shots, the fanfare, then the charge (shout at CHARGE), the clash at CHARGE + 4. */
const CHARGE = 7;
const SH = 6; // the close-up beats (push-in, POV, strike, fall) moved 6 s later
const CARDS = [
  "Years ago, when you were a baby, a boy stole the three jewels from under the castle.",
  "The sleeping door woke up. He got dark magic, and the Fangs came.",
  "Your father and the soldiers of Numera rode out to stop them.",
];
const DAD = { x: 0, z: 9 };
const MEET = 1.5; // z where the lines meet

type Soldier = { x: number; z: number; look: HumanLook; helm: string; dad?: boolean; gear: Weapon; delay: number; vmax: number; acc: number };

export function DadBattle({ onDone }: { onDone: () => void }) {
  const [flash, setFlash] = useState(0);
  const [black, setBlack] = useState(false);
  const [card, setCard] = useState(0);
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    stopClips();
    onDone();
  };
  const fighting = card >= CARDS.length;
  // Run 152: 2-3 caption cards first (why and when), each ~4.2 s or a tap; then the battle.
  useEffect(() => {
    void loadClip("war-fanfare");
    void loadClip("army-charge");
    void loadClip("army-roar");
    for (const c of ["battle-bed", "fang-hiss0", "fang-hiss1", "fang-hiss2", "fang-growl0", "fang-growl1", "fang-growl2", "dad-punch", "dad-fall", "dad-slash", "fang-snarl"]) void loadClip(c);
    if (fighting) return;
    const t = window.setTimeout(() => setCard((c) => c + 1), 4200);
    return () => window.clearTimeout(t);
  }, [card, fighting]);
  useEffect(() => {
    if (!fighting) {
      playTheme("none");
      return;
    }
    playTheme("none");
    // Run 359: no music at all; the war-fanfare and battle-bed music clips are not played (roars, hisses and punches stay).

    return () => stopClips();
  }, [fighting]);
  return (
    <div className="absolute inset-0 z-20 bg-black">
      {fighting ? (
      <Canvas
        className="absolute inset-0 h-full w-full"
        camera={{ position: [0, 7, 24], fov: 50, near: 0.05, far: 420 }}
        dpr={[1, 1.4]}
        gl={{ antialias: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: true }}
      >
        <Battle onFlash={setFlash} onBlack={setBlack} onEnd={finish} />
      </Canvas>
      ) : (
        <button type="button" className="absolute inset-0 flex items-center justify-center px-8 text-center" onClick={() => setCard((c) => c + 1)}>
          <p key={card} className="title-rise font-display max-w-2xl text-[1.5rem] leading-snug text-[#f2e6c4] sm:text-3xl">{CARDS[card]}</p>
        </button>
      )}
      <div className="pointer-events-none absolute inset-0 bg-white transition-opacity duration-150" style={{ opacity: flash }} />
      <div className="pointer-events-none absolute inset-0 bg-black" style={{ opacity: black ? 1 : 0 }} />
      <button
        type="button"
        className="absolute right-4 bottom-4 z-40 rounded-full border border-white/30 bg-black/40 px-4 py-2 text-xs tracking-[0.2em] text-white/80 uppercase"
        onClick={finish}
      >
        Skip
      </button>
    </div>
  );
}

function Helmet({ color }: { color: string }) {
  // Run 150 (Payton): covers the head down to eye level, with a nasal bar down the middle ending in a spade point.
  return (
    <group position={[0, 1.5, 0]}>
      <mesh castShadow>
        <sphereGeometry args={[0.3, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6]} />
        <meshLambertMaterial color={color} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, -0.09, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.285, 0.022, 4, 16]} />
        <meshLambertMaterial color="#5a5a60" />
      </mesh>
      <mesh position={[0, -0.16, -0.3]}>
        <boxGeometry args={[0.04, 0.2, 0.03]} />
        <meshLambertMaterial color={color} />
      </mesh>
      <mesh position={[0, -0.28, -0.3]} rotation={[0, 0, Math.PI / 4]}>
        <boxGeometry args={[0.07, 0.07, 0.03]} />
        <meshLambertMaterial color={color} />
      </mesh>
      <mesh position={[0, 0.3, 0]}>
        <boxGeometry args={[0.04, 0.12, 0.24]} />
        <meshLambertMaterial color="#a83030" />
      </mesh>
    </group>
  );
}

/** Two tusks, one each side of the mouth, pointing up. Position tuned on the N64Foe head (snout forward, -z local). */
function Tusks({ len, curl, spread }: { len: number; curl: number; spread: number }) {
  return (
    <group position={[0, TUSK_Y, TUSK_Z]}>
      {[-1, 1].map((sd) => (
        <mesh key={sd} position={[sd * spread, len / 2, 0]} rotation={[curl * 0.5, 0, -sd * curl]}>
          <coneGeometry args={[0.025, len, 5]} />
          <meshLambertMaterial color="#f4ecd8" />
        </mesh>
      ))}
    </group>
  );
}
const TUSK_Y = 1.1;
const TUSK_Z = -1.0;

type Weapon = "sword" | "sling" | "bow" | "musket" | "knife" | "bomb";
const WEAPONS: Weapon[] = ["sword", "bow", "sling", "musket", "knife", "bomb"];

/** What each soldier holds in the right hand. */
function Gear({ kind, swing }: { kind: Weapon; swing: { current: number } }) {
  if (kind === "sword") return <Blade swing={swing} />;
  const wood = <meshLambertMaterial color="#6a4a2a" />;
  return (
    <group position={[0.34, 1.0, -0.12]}>
      {kind === "bow" ? (
        <mesh rotation={[0, 0, 0]}>
          <torusGeometry args={[0.32, 0.02, 4, 12, Math.PI]} />
          {wood}
        </mesh>
      ) : kind === "sling" ? (
        <mesh position={[0, 0.12, 0]}>
          <boxGeometry args={[0.04, 0.26, 0.04]} />
          {wood}
        </mesh>
      ) : kind === "musket" ? (
        <group rotation={[-1.25, 0, 0]}>
          <mesh position={[0, 0.3, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 0.9, 6]} />
            <meshLambertMaterial color="#3a3a40" />
          </mesh>
          <mesh position={[0, -0.12, 0]}>
            <boxGeometry args={[0.07, 0.3, 0.09]} />
            {wood}
          </mesh>
        </group>
      ) : kind === "knife" ? (
        <mesh position={[0, 0.1, 0]}>
          <boxGeometry args={[0.03, 0.2, 0.01]} />
          <meshLambertMaterial color="#d8dce4" />
        </mesh>
      ) : (
        <mesh>
          <sphereGeometry args={[0.1, 8, 6]} />
          <meshLambertMaterial color="#2a2a40" />
        </mesh>
      )}
    </group>
  );
}

function Cannon() {
  return (
    <group>
      <mesh position={[0, 0.55, 0]} rotation={[-1.35, 0, 0]}>
        <cylinderGeometry args={[0.2, 0.26, 1.6, 10]} />
        <meshLambertMaterial color="#2e2e34" />
      </mesh>
      {[-0.35, 0.35].map((x) => (
        <mesh key={x} position={[x, 0.36, 0.1]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.36, 0.36, 0.08, 10]} />
          <meshLambertMaterial color="#6a4a2a" />
        </mesh>
      ))}
    </group>
  );
}

type Shot = { kind: Weapon | "ball"; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; life: number };
type Puff = { x: number; y: number; z: number; t: number; big: boolean };

function Blade({ swing }: { swing: { current: number } }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (g.current) g.current.rotation.x = -0.6 - Math.max(0, Math.sin(swing.current)) * 1.6;
  });
  return (
    <group ref={g} position={[0.34, 1.0, 0.12]}>
      <mesh position={[0, 0.42, 0]}>
        <boxGeometry args={[0.05, 0.8, 0.02]} />
        <meshLambertMaterial color="#d8dce4" />
      </mesh>
      <mesh position={[0, 0.02, 0]}>
        <boxGeometry args={[0.22, 0.04, 0.05]} />
        <meshLambertMaterial color="#8a6a30" />
      </mesh>
    </group>
  );
}

const _rel = new THREE.Vector3();
const _rest = new THREE.Vector3();
const _cock = new THREE.Vector3();
const _fistL = new THREE.Vector3();
const _fistW = new THREE.Vector3();
const _lens = new THREE.Vector3();
const _S = new THREE.Vector3();
const _E = new THREE.Vector3();
const _F = new THREE.Vector3();
const _pole = new THREE.Vector3();
const _d1 = new THREE.Vector3();
const _d2 = new THREE.Vector3();
const _qa = new THREE.Quaternion();
const DOWN = new THREE.Vector3(0, -1, 0);
/** Two-bone IK in the torso's frame: shoulder group aims its -y at the elbow, the elbow group at the fist. */
function armIK(P: { torso: THREE.Group; shoulder: THREE.Group; elbow: THREE.Group }, fistWorld: THREE.Vector3, a: number, b: number) {
  P.torso.worldToLocal(_F.copy(fistWorld));
  _S.copy(P.shoulder.position);
  const d = Math.min(a + b - 0.001, Math.max(0.05, _F.distanceTo(_S)));
  _d1.subVectors(_F, _S).normalize();
  // Elbow bends out to the side and back (pole), law of cosines for how far.
  const ca = (a * a + d * d - b * b) / (2 * a * d);
  const sa = Math.sqrt(Math.max(0, 1 - ca * ca));
  _pole.set(1, -0.3, -0.6).normalize();
  _pole.sub(_d2.copy(_d1).multiplyScalar(_pole.dot(_d1))).normalize();
  _E.copy(_S).addScaledVector(_d1, ca * a).addScaledVector(_pole, sa * a);
  _d1.subVectors(_E, _S).normalize();
  P.shoulder.quaternion.setFromUnitVectors(DOWN, _d1);
  _d2.subVectors(_F, _E).normalize();
  _d2.applyQuaternion(_qa.copy(P.shoulder.quaternion).invert());
  P.elbow.quaternion.setFromUnitVectors(DOWN, _d2);
}
const _fwd = new THREE.Vector3();
const _right = new THREE.Vector3();

function Battle({ onFlash, onBlack, onEnd }: { onFlash: (v: number) => void; onBlack: (v: boolean) => void; onEnd: () => void }) {
  const { camera } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const t0 = useRef(0);
  const ended = useRef(false);
  const said = useRef(false);
  const clashAt = useRef(0);
  const hitDone = useRef(false);
  const fellDone = useRef(false);
  const lungeDone = useRef(false);
  const punchDone = useRef(false);
  const pov = useRef<PovRig | null>(null);
  const blackDone = useRef(false);
  const look = useRef(new THREE.Vector3());
  const gait = useRef(false);
  const swing = useRef(0);
  const runRef = useRef(0);
  const bed = useRef<{ stop: (f?: number) => void } | null>(null);
  const voiceAt = useRef(0);
  const shake = useRef(0);
  const sGait = useRef(Array.from({ length: 16 }, () => ({ current: false })));
  const tRef = useRef(0);

  const soldiers = useMemo<Soldier[]>(() => {
    const folk = NPCS.filter((n) => n.look && !n.kid).map((n) => n.look!);
    const helms = ["#9aa0a8", "#8a9098", "#b0a890", "#7a8088"];
    const out: Soldier[] = [{ x: DAD.x, z: DAD.z, look: { ...HERO_LOOK, hair: "#7a5a2a", tunic: "#4a5a6a", kit: "guard", mustache: true, mouth: "frown", brows: "mad" }, helm: "#c0c4cc", dad: true, gear: "sword", delay: 0.1, vmax: 6.2, acc: 7 }];
    // Run 158 (Payton: "a mushy pile", most of the crowd were filler blobs): no filler crowd any more. Every figure on
    // screen is a real rigged character: the dad plus eight soldiers in two clear ranks (3 m apart side to side,
    // 2.4 m front to back, the back rank in the gaps), so nobody overlaps and every helmet and weapon reads.
    for (let i = 0; i < 8; i++) {
      const row = i < 4 ? 0 : 1;
      const x = row === 0 ? [-6, -3, 3, 6][i]! : [-4.5, -1.5, 1.5, 4.5][i - 4]!;
      const f = folk[i % Math.max(1, folk.length)] ?? HERO_LOOK;
      out.push({ x, z: DAD.z + row * 2.4, look: { ...f, kit: "guard", tunic: ["#4a5a6a", "#5a4a3a", "#3a4a5a", "#6a5a4a"][i % 4]!, prop: undefined, mouth: "frown", brows: "mad" }, helm: helms[i % 4]!, gear: WEAPONS[(i + 1) % WEAPONS.length]!, delay: ((i * 37) % 11) / 30, vmax: 5.2 + ((i * 53) % 13) / 5, acc: 5 + ((i * 29) % 7) * 0.7 });
    }
    return out;
  }, []);
  const fangs = useMemo(
    () =>
      // Run 158: nine real Fangs facing the soldiers, the same two-rank spacing (no filler crowd behind).
      Array.from({ length: 9 }, (_, i) => {
        // Run 150 (Payton): seeded variety: build, shade of green, tusk shape, speed, and some backflip.
        const r = (k: number) => Math.abs(Math.sin((i + 3) * 12.9898 + k * 78.233)) % 1;
        const build = r(1) < 0.33 ? "skinny" : r(1) < 0.66 ? "short" : "big";
        const scale: [number, number, number] = build === "skinny" ? [0.82, 1.08, 0.86] : build === "short" ? [1.0, 0.8, 1.0] : [1.25, 1.18, 1.22];
        return {
          x: i < 5 ? (i - 2) * 3 : [-4.5, -1.5, 1.5, 4.5][i - 5]!,
          z: -9 - (i < 5 ? 0 : 2.6),
          row: i < 5 ? 0 : 1,
          seed: i + 3,
          // Run 154: lizards and gray wolves mixed in the close-up line too.
          wolf: r(9) < 0.33,
          kind: r(9) < 0.33 ? "grayfang" : ["greenfangsword", "greenfangsword2", "greenfangsword3"][Math.floor(r(2) * 3)]!,
          delay: r(10) * 0.4,
          vmax: 5.5 + r(11) * 3.2,
          acc: 5 + r(12) * 4,
          scale,
          speed: 0.7 + r(3) * 0.7,
          flip: r(4) < 0.35 ? 0.5 + r(5) * 1.6 : -1,
          tusk: { len: 0.07 + r(6) * 0.08, curl: r(7) * 0.5, spread: 0.06 + r(8) * 0.04 },
        };
      }),
    [],
  );
  const sRefs = useRef<(THREE.Group | null)[]>([]);
  const fRefs = useRef<(THREE.Group | null)[]>([]);
  const striker = useRef<THREE.Group>(null);
  const shots = useRef<Shot[]>([]);
  const puffs = useRef<Puff[]>([]);
  const shotMeshes = useRef<(THREE.Mesh | null)[]>([]);
  const puffMeshes = useRef<(THREE.Mesh | null)[]>([]);
  const fireAt = useRef<number[]>([]);
  const cannonAt = useRef(0);
  const CANNON = { x: -9.5, z: DAD.z + 2.5 };

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const w = window as Window & { __dadT?: number };
    t0.current = w.__dadT != null ? w.__dadT : t0.current + dt;
    const t = t0.current;
    if (t > END && !ended.current) {
      ended.current = true;
      onEnd();
      return;
    }
    // Charge at 2.4 s; lines meet ~6.5 s.
    // Run 152: ONE big army "CHARGE!" (an original recorded crowd shout, no speech engine), then the roar.
    if (t > CHARGE - 0.35 && !said.current) {
      said.current = true;
      // Run 154 (Payton): ONE long, huge, blurry "CHAAAW" from thousands (ElevenLabs takes layered, detuned,
      // offset, low-passed and reverbed: army-charge.mp3, ~4 s), very loud; then the melee bed under the theme.
      // Run 158 (Payton: "story has NOISE"): was 1.7 (clipping loud); now sits under the music.
      playClip("army-charge", 0.8);
      window.setTimeout(() => playTheme("battle"), 1800);
    }
    const run = THREE.MathUtils.clamp((t - CHARGE) / 4, 0, 1);
    runRef.current = run;
    tRef.current = t - CHARGE;
    swing.current = t > CHARGE + 3 ? t * 7 : 0;
    // Run 154 (Payton): the melee bed (dense clashing + far hisses/growls) runs under everything until the POV.
    // battle-bed music loop removed (no music)
    if (bed.current && t > 11 + SH + 1.1) {
      bed.current.stop(0.6);
      bed.current = null;
    }
    if (t > CHARGE + 2.6 && t < 11 + SH && t - clashAt.current > 0.7 + Math.random() * 0.6) {
      clashAt.current = t;
      sfx.material("metal", Math.random() < 0.5);
    }
    // Positional Fang voices: a nearby Fang hisses (lizard) or growls (wolf), panned and faded by where it is.
    if (t > CHARGE + 0.6 && t < 11 + SH && t > voiceAt.current) {
      voiceAt.current = t + 0.35 + Math.random() * 0.55;
      const i = Math.floor(Math.random() * fangs.length);
      const g = fRefs.current[i];
      if (g) {
        _rel.copy(g.position).sub(cam.position);
        const dist = _rel.length();
        cam.getWorldDirection(_fwd);
        _right.crossVectors(_fwd, cam.up).normalize();
        const pan = THREE.MathUtils.clamp(_rel.dot(_right) / Math.max(1, dist), -1, 1);
        const wolf = fangs[i]!.wolf;
        const n = Math.floor(Math.random() * 3);
        playClip(wolf ? `fang-growl${n}` : `fang-hiss${n}`, Math.min(1, 6 / (2 + dist)) * 0.9, { pan, rate: 0.85 + Math.random() * 0.3 });
      }
    }
    // Close-up actors: each sets off on its own beat, accelerates to its own speed (no walking in place), and
    // stops at its own spot in the melee; the gait runs only while it is actually moving.
    const go = (z0: number, z1: number, delay: number, vmax: number, acc: number) => {
      const tc = t - CHARGE - delay;
      if (tc <= 0) return { z: z0, moving: false };
      const D = Math.abs(z1 - z0);
      const ta = vmax / acc;
      const d = Math.min(D, tc < ta ? 0.5 * acc * tc * tc : 0.5 * acc * ta * ta + vmax * (tc - ta));
      return { z: z0 + Math.sign(z1 - z0) * d, moving: d < D - 0.05 };
    };
    sRefs.current.forEach((g, i) => {
      const s = soldiers[i];
      if (!g || !s) return;
      const target = MEET + 0.9 + (s.z - DAD.z) * 0.92;
      const m = go(s.z, target, s.dad ? 0.1 : s.delay, s.vmax, s.acc);
      sGait.current[i]!.current = m.moving;
      const fighting = !m.moving && t > CHARGE + 1;
      g.position.set(s.x + (fighting ? Math.sin(t * 5 + i) * 0.12 : 0), 0, m.z + (fighting ? Math.max(0, Math.sin(t * 7 + i * 1.3)) * -0.18 : 0));
      g.rotation.set(0, 0, 0);
      g.visible = !(s.dad && t > 11 + SH);
    });
    const u0 = t - SH;
    fRefs.current.forEach((g, i) => {
      const f = fangs[i];
      if (!g || !f) return;
      const m = go(f.z, MEET - 0.9 - f.row * 2.2, f.delay, f.vmax, f.acc);
      const fighting = !m.moving && t > CHARGE + 1;
      g.rotation.set(0, Math.PI, 0);
      g.scale.set(1, 1, 1);
      g.visible = u0 < 12.05; // after the strike only the two attackers are near him
      // Run 158 (Payton: "a green spiky creature edge cuts in on the right"): nothing may fill the lens edge. A Fang
      // closer than 3.2 m to the camera (the push-in to the dad passes the front line) steps out of shot.
      if (g.visible && Math.hypot(g.position.x - cam.position.x, g.position.z - cam.position.z) < 3.2) g.visible = false;
      g.position.set(f.x + (fighting ? Math.cos(t * 5 + i) * 0.12 : 0), 0, m.z);
      if (f.flip > 0) {
        const fu = (t - CHARGE - f.flip) / FLIP_DUR;
        if (fu > 0 && fu < 1) applyFlip(g, fu, Math.PI, 1.9, 0.85, 1);
      }
    });
    const dadZ = go(DAD.z, MEET + 0.9, 0.1, soldiers[0]!.vmax, soldiers[0]!.acc).z;

    // Run 150 (Payton): mixed weapons used in the charge, plus a cannon. Bloodless: hits are puffs of smoke.
    if (t > CHARGE && t < 11 + SH) {
      soldiers.forEach((s, i) => {
        if (s.gear === "sword" || s.dad) return;
        const g = sRefs.current[i];
        if (!g) return;
        const every = s.gear === "musket" ? 2.2 : s.gear === "bomb" ? 2.6 : 1.4;
        if (t - (fireAt.current[i] ?? CHARGE + (i % 5) * 0.3) < every) return;
        fireAt.current[i] = t;
        const f = fangs[(i * 5) % fangs.length]!;
        const fz = THREE.MathUtils.lerp(f.z, MEET - 0.9, run);
        const sx = g.position.x + 0.3, sy = 1.3, sz = g.position.z - 0.3;
        const fly = s.gear === "bomb" ? 1.1 : s.gear === "musket" ? 0.25 : 0.6;
        const vy = s.gear === "bomb" || s.gear === "sling" ? (0.6 - sy) / fly + 4.9 * fly : (0.9 - sy) / fly + 4.9 * fly * 0.2;
        shots.current.push({ kind: s.gear, x: sx, y: sy, z: sz, vx: (f.x - sx) / fly, vy, vz: (fz - sz) / fly, t: 0, life: fly });
        if (s.gear === "bow") sfx.arrow();
        else if (s.gear === "musket") { sfx.thud(); puffs.current.push({ x: sx, y: sy, z: sz - 0.5, t: 0, big: false }); }
        else if (s.gear === "bomb") sfx.fuse();
        else sfx.throw();
      });
      if (t - cannonAt.current > 1.8 && t > CHARGE + 0.6) {
        cannonAt.current = t;
        sfx.thud();
        const f = fangs[Math.floor(t * 7) % fangs.length]!;
        const fz = THREE.MathUtils.lerp(f.z, MEET - 0.9, run);
        const fly = 1.3;
        puffs.current.push({ x: CANNON.x, y: 1.0, z: CANNON.z - 1.0, t: 0, big: false });
        shots.current.push({ kind: "ball", x: CANNON.x, y: 1.0, z: CANNON.z - 0.9, vx: (f.x - CANNON.x) / fly, vy: (0.4 - 1.0) / fly + 4.9 * fly, vz: (fz - CANNON.z) / fly, t: 0, life: fly });
      }
    }
    for (const p of shots.current) {
      p.t += dt;
      p.x += p.vx * dt;
      p.z += p.vz * dt;
      p.vy -= (p.kind === "bomb" || p.kind === "ball" || p.kind === "sling" ? 9.8 : 9.8 * 0.2) * dt;
      p.y += p.vy * dt;
      if (p.t >= p.life) {
        const big = p.kind === "bomb" || p.kind === "ball";
        puffs.current.push({ x: p.x, y: Math.max(0.4, p.y), z: p.z, t: 0, big });
        if (big) sfx.smash();
      }
    }
    shots.current = shots.current.filter((p) => p.t < p.life);
    for (const p of puffs.current) p.t += dt;
    puffs.current = puffs.current.filter((p) => p.t < 0.9);
    shotMeshes.current.forEach((m, i) => {
      if (!m) return;
      const p = shots.current[i];
      m.visible = Boolean(p);
      if (!p) return;
      m.position.set(p.x, p.y, p.z);
      const sc = p.kind === "ball" ? 2.2 : p.kind === "bomb" ? 1.6 : p.kind === "musket" ? 0.5 : 1;
      m.scale.set(p.kind === "bow" || p.kind === "knife" ? 0.4 : sc, p.kind === "bow" || p.kind === "knife" ? 0.4 : sc, p.kind === "bow" ? 4 : p.kind === "knife" ? 1.6 : sc);
      m.lookAt(p.x + p.vx, p.y + p.vy, p.z + p.vz);
      if (p.kind === "knife") m.rotateX(p.t * 20);
      (m.material as THREE.MeshLambertMaterial).color.set(p.kind === "bow" ? "#8a6a40" : p.kind === "knife" ? "#d8dce4" : p.kind === "sling" ? "#8a8070" : "#24242c");
    });
    puffMeshes.current.forEach((m, i) => {
      if (!m) return;
      const p = puffs.current[i];
      m.visible = Boolean(p);
      if (!p) return;
      const k = p.t / 0.9;
      m.position.set(p.x, p.y + k * 0.6, p.z);
      m.scale.setScalar((p.big ? 1.6 : 0.6) * (0.4 + k));
      (m.material as THREE.MeshLambertMaterial).opacity = 0.8 * (1 - k);
    });

    const u = t - SH;
    // Run 154 (Payton): the ending is punchy. A Fang rushes in and strikes fast (hit + jolt), the dad drops hard
    // (thud), a Fang lunges over him with a snarl, winds up for real (elbow bent, fist cocked) and punches straight
    // into the lens (impact, shake) and we cut to black.
    const STRIKE = 12.05;
    const LAND = 12.47;
    const LUNGE = 12.85;
    const WIND = 13.25;
    const PUNCH = 14.05;
    const HIT = 14.17;
    if (striker.current) {
      striker.current.visible = u > 11 && u < LAND + 0.3;
      const k = THREE.MathUtils.clamp((u - 11.2) / 0.6, 0, 1);
      striker.current.position.set(DAD.x + 0.5, 0, dadZ - 5.5 + k * k * 4.2);
      striker.current.rotation.set(u > STRIKE - 0.25 && u < STRIKE + 0.1 ? -0.35 : 0, Math.PI - 0.4, 0);
    }
    if (!hitDone.current && u > STRIKE) {
      hitDone.current = true;
      playClip("dad-slash", 1.2);
      sfx.hit();
      shake.current = 0.22;
      onFlash(0.8);
      window.setTimeout(() => onFlash(0), 110);
    }
    if (!fellDone.current && u > LAND) {
      fellDone.current = true;
      playClip("dad-fall", 1.3);
      shake.current = 0.16;
    }
    if (!lungeDone.current && u > LUNGE) {
      lungeDone.current = true;
      playClip("fang-snarl", 1.25);
    }
    if (!punchDone.current && u > HIT) {
      punchDone.current = true;
      playClip("dad-punch", 1.5);
      sfx.thud();
      shake.current = 0.35;
    }
    if (pov.current) {
      const P = pov.current;
      P.root.visible = u > LUNGE && u < HIT + 0.12;
      // Lunge in fast from off to the side, then lean over him.
      const l = THREE.MathUtils.clamp((u - LUNGE) / 0.34, 0, 1);
      const le = 1 - (1 - l) * (1 - l);
      const w = THREE.MathUtils.clamp((u - WIND) / (PUNCH - WIND), 0, 1);
      const we = w * w * (3 - 2 * w);
      const p = THREE.MathUtils.clamp((u - PUNCH) / (HIT - PUNCH), 0, 1);
      const pe = p * p;
      // Root kneels ~1.9 m in front of the lens, facing it; the punch throws the whole body in.
      // The punch lines the shoulder up with the lens so the fist comes straight at it.
      P.root.position.set(DAD.x + 0.3 + (1 - le) * 1.6 - pe * 0.28, 0, dadZ - 2.25 + le * 0.2 + pe * 1.35);
      P.root.rotation.set(0, (1 - le) * -0.7 + we * 0.3 * (1 - pe), 0);
      P.torso.rotation.x = 0.35 + le * 0.15 - we * 0.12 + pe * 0.45; // leans in (toward the lens)
      // Wind-up / punch by two-bone IK on the fist: rest by the hip -> cocked beside the head (elbow out and back,
      // fist in view) -> straight into the lens.
      P.root.updateMatrixWorld(true);
      _rest.set(0.5, 0.75, 0.25);
      _cock.set(0.8, 1.8, 0.02);
      _fistL.copy(_rest).lerp(_cock, we);
      P.root.localToWorld(_fistW.copy(_fistL));
      _lens.set(DAD.x + 0.39, 0.42, dadZ - 0.3);
      _fistW.lerp(_lens, pe);
      armIK(P, _fistW, 0.48, 0.6);
      P.head.rotation.x = -0.15 + we * 0.1;
      P.jaw.rotation.x = 0.15 + Math.max(0, Math.sin((u - LUNGE) * 9)) * 0.25 * (1 - we);
    }
    if (!blackDone.current && u > HIT + 0.07) {
      blackDone.current = true;
      onBlack(true);
    }

    // Camera. Run 152 (Payton): wide establishing shots first (both armies to the horizon), then the charge,
    // then the clash; only after that the push in to the dad. No early face shot.
    if (t < 4) {
      // High aerial sweep across the two armies facing each other.
      const k = t / 4;
      // Run 158: framed on the two real ranks (there is no army to the horizon any more).
      cam.position.set(THREE.MathUtils.lerp(-20, 20, k), 15 - k * 3, 26 - k * 3);
      look.current.set(THREE.MathUtils.lerp(-3, 3, k), 0.6, 0);
    } else if (t < CHARGE) {
      // Low and wide behind the soldiers: their backs, and the Fang line across the field.
      const k = (t - 4) / (CHARGE - 4);
      cam.position.set(-4 + k * 3, 3.6 + k * 0.6, 21 - k * 3);
      look.current.set(0, 1.2, -8);
    } else if (t < CHARGE + 4) {
      // The charge, side-on and wide, tracking the run.
      const k = (t - CHARGE) / 4;
      cam.position.set(22 - k * 4, 4.5 - k * 1, dadZ + 2 - k * 4);
      look.current.set(0, 1.2, THREE.MathUtils.lerp(dadZ - 4, MEET, k));
    } else if (t < 15) {
      // The clash, wide and a little above.
      const k = (t - CHARGE - 4) / (15 - CHARGE - 4);
      cam.position.set(THREE.MathUtils.lerp(18, 12, k), THREE.MathUtils.lerp(8, 6, k), THREE.MathUtils.lerp(dadZ - 2, dadZ + 7, k));
      look.current.set(0, 1.2, MEET);
    } else if (u < 11) {
      // Only now: push in to the dad.
      const k = THREE.MathUtils.smoothstep(t, 15, 11 + SH);
      // Run 158 (Payton: camera "jammed into the crowd", a Fang cut off at the edge): the push-in ends on a three-quarter
      // view from the soldiers' side, a little above head height, so the dad is framed whole with the Fang line beyond him.
      cam.position.set(THREE.MathUtils.lerp(12, DAD.x + 3.4, k), THREE.MathUtils.lerp(6, 2.5, k), THREE.MathUtils.lerp(dadZ + 7, dadZ + 3.2, k));
      look.current.set(DAD.x, 1.3, dadZ - 0.8);
    } else if (u < STRIKE) {
      // His eyes: the Fang rushes in.
      cam.position.set(DAD.x, 1.55, dadZ);
      look.current.set(DAD.x + 0.2, 1.3, dadZ - 4);
    } else if (u < LAND) {
      // A quick, heavy fall: accelerating down, tipping back to the sky.
      const k = THREE.MathUtils.clamp((u - STRIKE) / (LAND - STRIKE), 0, 1);
      const e = k * k;
      cam.position.set(DAD.x + e * 0.4, THREE.MathUtils.lerp(1.55, 0.25, e), dadZ);
      look.current.set(DAD.x + 0.2 + e * 0.1, THREE.MathUtils.lerp(1.3, 1.9, e), dadZ - THREE.MathUtils.lerp(4, 2.6, e));
    } else {
      cam.position.set(DAD.x + 0.4, 0.25, dadZ);
      look.current.set(DAD.x + 0.3, 1.75, dadZ - 2.6);
    }
    cam.up.set(u > STRIKE && u < LAND + 0.2 ? Math.sin((u - STRIKE) * 3.2) * 0.35 : 0, 1, 0).normalize();
    // Jolts: hit, landing and the punch.
    if (shake.current > 0.002) {
      cam.position.x += (Math.random() - 0.5) * shake.current;
      cam.position.y += (Math.random() - 0.5) * shake.current;
      look.current.x += (Math.random() - 0.5) * shake.current * 2;
      look.current.y += (Math.random() - 0.5) * shake.current * 2;
      shake.current *= Math.exp(-dt * 11);
    }
    cam.lookAt(look.current);
  });

  return (
    <>
      <color attach="background" args={["#8a96a8"]} />
      <fog attach="fog" args={["#8a96a8", 30, 190]} />
      <ambientLight intensity={0.6} />
      <hemisphereLight args={["#d8dce8", "#4a5a30", 0.6]} />
      <directionalLight position={[-10, 16, 8]} intensity={1.0} color="#ffe8c8" />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[900, 900]} />
        <meshLambertMaterial color="#6a7a42" />
      </mesh>
      {Array.from({ length: 20 }, (_, i) => (
        <mesh key={i} position={[((i * 37) % 60) - 30, 0.02, ((i * 53) % 40) - 20]} rotation={[-Math.PI / 2, 0, i]}>
          <circleGeometry args={[1.4 + (i % 3), 7]} />
          <meshLambertMaterial color="#7a6a48" />
        </mesh>
      ))}
      {soldiers.map((s, i) => (
        <group key={i} ref={(el) => { sRefs.current[i] = el; }} position={[s.x, 0, s.z]}>
          <Humanoid look={s.look} gait={sGait.current[i]!} />
          <Helmet color={s.helm} />
          <Gear kind={s.gear} swing={swing} />
        </group>
      ))}
      {fangs.map((f, i) => (
        <group key={i} ref={(el) => { fRefs.current[i] = el; }} position={[f.x, 0, f.z]}>
          <group scale={f.scale}>
            <N64Foe kind={f.kind} seed={f.seed} pose="chase" world="field" />
            <Tusks {...f.tusk} />
          </group>
        </group>
      ))}
      {/* Run 175 BIG_BATTLE: two whole armies behind and beside the close-up ranks (instanced, 2 draw calls). */}
      <BattleCrowd clock={t0} charge={CHARGE} hideAfter={12.05 + SH} />
      <group position={[-9.5, 0, 11.5]}>
        <Cannon />
      </group>
      <group position={[-10.4, 0, 12.2]}>
        <Humanoid look={{ ...HERO_LOOK, hair: "#3a2a1a", tunic: "#4a5a6a", kit: "guard", mouth: "frown", brows: "mad" }} />
        <Helmet color="#9aa0a8" />
      </group>
      {Array.from({ length: 40 }, (_, i) => (
        <mesh key={`s${i}`} ref={(el) => { shotMeshes.current[i] = el; }} visible={false}>
          <boxGeometry args={[0.08, 0.08, 0.08]} />
          <meshLambertMaterial color="#24242c" />
        </mesh>
      ))}
      {Array.from({ length: 30 }, (_, i) => (
        <mesh key={`p${i}`} ref={(el) => { puffMeshes.current[i] = el; }} visible={false}>
          <sphereGeometry args={[0.5, 7, 5]} />
          <meshLambertMaterial color="#e8e4dc" transparent opacity={0.8} depthWrite={false} />
        </mesh>
      ))}
      <group ref={striker} visible={false}>
        <N64Foe kind="greenfangsword" seed={9} pose="swipe" world="field" />
        <Tusks len={0.13} curl={0.2} spread={0.08} />
      </group>
      <PovFang rig={pov} />
    </>
  );
}

type PovRig = { root: THREE.Group; torso: THREE.Group; head: THREE.Group; jaw: THREE.Group; shoulder: THREE.Group; elbow: THREE.Group };

/**
 * Run 154 (Payton): the last Fang is a real body in frame: a kneeling green lizard, faces the lens; scaly torso,
 * head with snout, teeth and eyes; the punching arm is shoulder -> upper arm -> elbow -> forearm -> a clearly closed
 * fist (palm, four knuckles, folded fingers, thumb across) with curved claws, all scaled for a monster.
 */
function PovFang({ rig }: { rig: { current: PovRig | null } }) {
  const root = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const jaw = useRef<THREE.Group>(null);
  const shoulder = useRef<THREE.Group>(null);
  const elbow = useRef<THREE.Group>(null);
  useEffect(() => {
    if (root.current && torso.current && head.current && jaw.current && shoulder.current && elbow.current)
      rig.current = { root: root.current, torso: torso.current, head: head.current, jaw: jaw.current, shoulder: shoulder.current, elbow: elbow.current };
  }, [rig]);
  const scale = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const g = c.getContext("2d")!;
    g.fillStyle = "#3e6a34";
    g.fillRect(0, 0, 64, 64);
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 8; x++) {
        g.fillStyle = (x + y) % 3 === 0 ? "#2e5528" : (x * 7 + y) % 4 === 0 ? "#5a8a44" : "#46763a";
        g.beginPath();
        g.arc(x * 8 + (y % 2) * 4, y * 8, 4.2, 0, Math.PI);
        g.fill();
      }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(3, 3);
    return new THREE.MeshLambertMaterial({ map: t });
  }, []);
  const dark = useMemo(() => new THREE.MeshLambertMaterial({ color: "#2a4a24" }), []);
  const belly = useMemo(() => new THREE.MeshLambertMaterial({ color: "#9ab868" }), []);
  const bone = useMemo(() => new THREE.MeshLambertMaterial({ color: "#efe6cc" }), []);
  const eye = useMemo(() => new THREE.MeshBasicMaterial({ color: "#f0d030" }), []);
  return (
    <group ref={root} visible={false}>
      {/* Kneeling legs */}
      {[-0.22, 0.22].map((x) => (
        <mesh key={x} position={[x, 0.25, -0.1]} rotation={[1.2, 0, 0]} material={scale}>
          <capsuleGeometry args={[0.13, 0.45, 3, 8]} />
        </mesh>
      ))}
      <group ref={torso} position={[0, 0.55, 0]}>
        <mesh position={[0, 0.45, 0]} material={scale}>
          <capsuleGeometry args={[0.3, 0.55, 4, 10]} />
        </mesh>
        <mesh position={[0, 0.48, 0.24]} scale={[0.8, 1, 0.4]} material={belly}>
          <sphereGeometry args={[0.28, 10, 8]} />
        </mesh>
        {/* Left arm braced down at his chest */}
        <group position={[-0.36, 0.78, 0.05]} rotation={[-0.9, 0, -0.25]}>
          <mesh position={[0, -0.25, 0]} material={scale}>
            <capsuleGeometry args={[0.09, 0.38, 3, 8]} />
          </mesh>
        </group>
        <group ref={head} position={[0, 1.0, 0.08]}>
          <mesh material={scale} scale={[1, 0.85, 1.1]}>
            <sphereGeometry args={[0.2, 12, 10]} />
          </mesh>
          <mesh position={[0, -0.02, 0.22]} material={scale} scale={[0.75, 0.55, 1]}>
            <boxGeometry args={[0.26, 0.2, 0.3]} />
          </mesh>
          <group ref={jaw} position={[0, -0.1, 0.12]}>
            <mesh position={[0, -0.02, 0.12]} material={dark} scale={[0.7, 0.35, 1]}>
              <boxGeometry args={[0.24, 0.12, 0.26]} />
            </mesh>
            {[-0.06, -0.02, 0.02, 0.06].map((x) => (
              <mesh key={x} position={[x, 0.03, 0.22]} rotation={[0, 0, Math.PI]} material={bone}>
                <coneGeometry args={[0.012, 0.05, 4]} />
              </mesh>
            ))}
          </group>
          {[-0.09, 0.09].map((x) => (
            <mesh key={x} position={[x, 0.06, 0.15]} material={eye}>
              <sphereGeometry args={[0.035, 8, 6]} />
            </mesh>
          ))}
          {[-0.07, 0.07].map((x) => (
            <mesh key={x} position={[x, -0.05, 0.34]} rotation={[0.5, 0, x * 3]} material={bone}>
              <coneGeometry args={[0.018, 0.09, 5]} />
            </mesh>
          ))}
          {[0, 1, 2].map((i) => (
            <mesh key={i} position={[0, 0.17 - i * 0.02, -0.02 - i * 0.1]} rotation={[-0.4, 0, 0]} material={dark}>
              <coneGeometry args={[0.04, 0.14, 4]} />
            </mesh>
          ))}
        </group>
        {/* The punching arm */}
        <group ref={shoulder} position={[0.38, 0.8, 0.02]}>
          <mesh scale={[1.1, 1, 1.1]} material={scale}>
            <sphereGeometry args={[0.14, 10, 8]} />
          </mesh>
          <mesh position={[0, -0.24, 0]} material={scale}>
            <capsuleGeometry args={[0.11, 0.34, 3, 10]} />
          </mesh>
          <group ref={elbow} position={[0, -0.48, 0]}>
            <mesh material={scale}>
              <sphereGeometry args={[0.1, 8, 6]} />
            </mesh>
            <mesh position={[0, -0.22, 0]} material={scale}>
              <capsuleGeometry args={[0.095, 0.32, 3, 10]} />
            </mesh>
            {/* Closed, clawed, scaly fist at the wrist; knuckles face down the arm (toward what it hits). */}
            <group position={[0, -0.5, 0]}>
              <mesh material={scale} scale={[1, 1, 0.8]}>
                <boxGeometry args={[0.24, 0.2, 0.2]} />
              </mesh>
              {[-0.09, -0.03, 0.03, 0.09].map((x, i) => (
                <group key={x} position={[x, -0.1, 0.01]}>
                  <mesh material={scale}>
                    <boxGeometry args={[0.055, 0.075, 0.17]} />
                  </mesh>
                  <mesh position={[0, -0.03, 0.08]} material={scale}>
                    <boxGeometry args={[0.05, 0.1, 0.06]} />
                  </mesh>
                  <mesh position={[0, 0.0, 0.13 + (i % 2) * 0.01]} rotation={[0.9, 0, 0]} material={bone}>
                    <coneGeometry args={[0.018, 0.1, 5]} />
                  </mesh>
                </group>
              ))}
              <mesh position={[-0.12, -0.03, 0.08]} rotation={[0, 0, 0.9]} material={scale}>
                <capsuleGeometry args={[0.035, 0.12, 2, 6]} />
              </mesh>
              <mesh position={[-0.05, -0.08, 0.12]} rotation={[1.1, 0, 0.6]} material={bone}>
                <coneGeometry args={[0.016, 0.08, 5]} />
              </mesh>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
