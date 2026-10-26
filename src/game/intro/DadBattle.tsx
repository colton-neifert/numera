import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { Humanoid, HERO_LOOK, type HumanLook } from "../world3d/actors";
import { N64Foe } from "../world3d/n64";
import { NPCS } from "../dialogue";
import { playTheme, sfx } from "../audio";

/**
 * Run 150 DAD_BATTLE (Payton's sequence): what happened to the hero's dad.
 * Wide battlefield: armored, helmeted soldiers face green Fangs; "Charge!", they run, swords clash all around.
 * The camera closes on the dad, cuts to his eyes; a Fang's sword strikes his side (flash, no blood) and he falls.
 * On his back he sees the Fang climb over him on its knees, pull its fist back and swing: cut to black.
 * Kid-safe, original synth audio only (theme + sfx + the browser's own speech voice for the shout). Skippable.
 */
const END = 20.5;
const DAD = { x: 0, z: 9 };
const MEET = 1.5; // z where the lines meet

type Soldier = { x: number; z: number; look: HumanLook; helm: string; dad?: boolean };

function shout() {
  try {
    const ss = window.speechSynthesis;
    if (!ss) return;
    for (const [p, r, d] of [[0.7, 1.05, 0], [0.95, 1.15, 90], [0.55, 0.95, 160]] as const) {
      window.setTimeout(() => {
        const u = new SpeechSynthesisUtterance("Charge!");
        u.pitch = p;
        u.rate = r;
        u.volume = 0.9;
        ss.speak(u);
      }, d);
    }
  } catch {
    /* no voice: the drums carry it */
  }
}

export function DadBattle({ onDone }: { onDone: () => void }) {
  const [flash, setFlash] = useState(0);
  const [black, setBlack] = useState(false);
  const [cap, setCap] = useState(true);
  const done = useRef(false);
  const finish = () => {
    if (done.current) return;
    done.current = true;
    try {
      window.speechSynthesis?.cancel();
    } catch {
      /* ignore */
    }
    onDone();
  };
  useEffect(() => {
    playTheme("battle");
    const t = window.setTimeout(() => setCap(false), 5200);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <div className="absolute inset-0 z-20 bg-black">
      <Canvas
        className="absolute inset-0 h-full w-full"
        camera={{ position: [0, 7, 24], fov: 50, near: 0.05, far: 260 }}
        dpr={[1, 1.4]}
        gl={{ antialias: true, alpha: false, powerPreference: "high-performance", preserveDrawingBuffer: true }}
      >
        <Battle onFlash={setFlash} onBlack={setBlack} onEnd={finish} />
      </Canvas>
      <div className="pointer-events-none absolute inset-0 bg-white transition-opacity duration-150" style={{ opacity: flash }} />
      <div className="pointer-events-none absolute inset-0 bg-black" style={{ opacity: black ? 1 : 0 }} />
      <div className={`pointer-events-none absolute inset-x-0 bottom-[11%] z-30 px-6 text-center transition-opacity duration-700 ${cap ? "opacity-100" : "opacity-0"}`}>
        <p className="text-[11px] tracking-[0.38em] text-[#e8d48a] uppercase">Your father</p>
        <p className="font-display mt-3 text-[1.65rem] leading-snug text-white sm:text-4xl">Your father fought the Fangs.</p>
      </div>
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
  return (
    <group position={[0, 1.62, 0]}>
      <mesh castShadow>
        <sphereGeometry args={[0.27, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshLambertMaterial color={color} />
      </mesh>
      <mesh position={[0, 0.0, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.27, 0.025, 4, 14]} />
        <meshLambertMaterial color="#5a5a60" />
      </mesh>
      <mesh position={[0, 0.27, 0]}>
        <boxGeometry args={[0.04, 0.12, 0.22]} />
        <meshLambertMaterial color="#a83030" />
      </mesh>
    </group>
  );
}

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

function Battle({ onFlash, onBlack, onEnd }: { onFlash: (v: number) => void; onBlack: (v: boolean) => void; onEnd: () => void }) {
  const { camera } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const t0 = useRef(0);
  const ended = useRef(false);
  const said = useRef(false);
  const clashAt = useRef(0);
  const hitDone = useRef(false);
  const blackDone = useRef(false);
  const look = useRef(new THREE.Vector3());
  const gait = useRef(false);
  const swing = useRef(0);

  const soldiers = useMemo<Soldier[]>(() => {
    const folk = NPCS.filter((n) => n.look && !n.kid).map((n) => n.look!);
    const helms = ["#9aa0a8", "#8a9098", "#b0a890", "#7a8088"];
    const out: Soldier[] = [{ x: DAD.x, z: DAD.z, look: { ...HERO_LOOK, hair: "#7a5a2a", tunic: "#4a5a6a", kit: "guard", mustache: true, mouth: "frown", brows: "mad" }, helm: "#c0c4cc", dad: true }];
    for (let i = 0; i < 13; i++) {
      const row = Math.floor(i / 5);
      const x = ((i % 5) - 2) * 2.6 + (row % 2) * 1.3 + (i === 2 ? 1.3 : 0);
      if (Math.abs(x - DAD.x) < 1 && row === 0) continue;
      const f = folk[i % Math.max(1, folk.length)] ?? HERO_LOOK;
      out.push({ x, z: DAD.z + 0.6 + row * 2.4 + (i % 3) * 0.4, look: { ...f, kit: "guard", tunic: ["#4a5a6a", "#5a4a3a", "#3a4a5a", "#6a5a4a"][i % 4]!, prop: undefined, mouth: "frown", brows: "mad" }, helm: helms[i % 4]! });
    }
    return out;
  }, []);
  const fangs = useMemo(() => Array.from({ length: 12 }, (_, i) => ({ x: ((i % 6) - 2.5) * 2.7 + (i % 2) * 0.6, z: -9 - Math.floor(i / 6) * 2.6, seed: i + 3 })), []);
  const sRefs = useRef<(THREE.Group | null)[]>([]);
  const fRefs = useRef<(THREE.Group | null)[]>([]);
  const striker = useRef<THREE.Group>(null);
  const kneeler = useRef<THREE.Group>(null);
  const fist = useRef<THREE.Group>(null);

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
    if (t > 2.2 && !said.current) {
      said.current = true;
      shout();
    }
    const run = THREE.MathUtils.clamp((t - 2.6) / 4, 0, 1);
    gait.current = t > 2.6 && t < 7.2;
    swing.current = t > 6.6 ? t * 7 : 0;
    if (t > 6.6 && t < 11 && t - clashAt.current > 0.42) {
      clashAt.current = t;
      sfx.material("metal", Math.random() < 0.5);
    }
    sRefs.current.forEach((g, i) => {
      const s = soldiers[i];
      if (!g || !s) return;
      const target = MEET + 0.9 + (s.z - DAD.z) * 0.35;
      g.position.set(s.x + (t > 6.6 ? Math.sin(t * 5 + i) * 0.12 : 0), 0, THREE.MathUtils.lerp(s.z, target, run));
      g.rotation.y = 0;
      g.visible = !(s.dad && t > 11);
    });
    fRefs.current.forEach((g, i) => {
      const f = fangs[i];
      if (!g || !f) return;
      g.rotation.y = Math.PI;
      g.position.set(f.x + (t > 6.6 ? Math.cos(t * 5 + i) * 0.12 : 0), 0, THREE.MathUtils.lerp(f.z, MEET - 0.9 - Math.floor(i / 6) * 1.2, run));
    });
    const dadZ = THREE.MathUtils.lerp(DAD.z, MEET + 0.9, run);

    // POV fangs.
    if (striker.current) {
      striker.current.visible = t > 11 && t < 13.6;
      const k = THREE.MathUtils.clamp((t - 11) / 1.6, 0, 1);
      striker.current.position.set(DAD.x + 0.5, 0, dadZ - 4.2 + k * 2.4);
      striker.current.rotation.y = Math.PI - 0.4;
    }
    if (!hitDone.current && t > 12.7) {
      hitDone.current = true;
      sfx.material("metal", true);
      sfx.hit();
      onFlash(0.85);
      window.setTimeout(() => onFlash(0), 140);
    }
    if (kneeler.current) {
      kneeler.current.visible = t > 14.2;
      const k = THREE.MathUtils.clamp((t - 14.2) / 1.6, 0, 1);
      kneeler.current.position.set(DAD.x + 0.1, -0.35, dadZ - 2.9 + k * 0.5);
      kneeler.current.rotation.set(-0.3 * k, Math.PI, 0, "YXZ");
    }
    if (fist.current) {
      fist.current.visible = t > 15.2 && t < 19.2;
      // Pull back (16-17.4), then swing at the eye (17.8-18.6).
      const back = THREE.MathUtils.clamp((t - 16) / 1.4, 0, 1);
      const hit = THREE.MathUtils.clamp((t - 17.8) / 0.75, 0, 1);
      fist.current.position.set(DAD.x + 0.55 - hit * 0.15, 1.05 + back * 0.35 - hit * 0.95, dadZ - 1.5 - back * 0.35 + hit * 1.35);
      fist.current.scale.setScalar(1 + hit * 0.6);
    }
    if (!blackDone.current && t > 18.55) {
      blackDone.current = true;
      sfx.thud();
      onBlack(true);
    }

    // Camera.
    if (t < 3) {
      cam.position.set(Math.sin(t * 0.2) * 3, 8.5 - t * 0.6, 26);
      look.current.set(0, 1, -2);
    } else if (t < 8) {
      const k = (t - 3) / 5;
      cam.position.set(6 - k * 2, 3.2, dadZ + 8 - k * 3);
      look.current.set(0, 1.2, MEET);
    } else if (t < 11) {
      const k = THREE.MathUtils.smoothstep(t, 8, 11);
      cam.position.set(THREE.MathUtils.lerp(5, DAD.x + 1.1, k), THREE.MathUtils.lerp(3.2, 1.75, k), THREE.MathUtils.lerp(dadZ + 2, dadZ - 1.5, k));
      look.current.set(DAD.x, 1.5, dadZ);
    } else if (t < 12.8) {
      // His eyes.
      cam.position.set(DAD.x, 1.55, dadZ);
      look.current.set(DAD.x - 0.3, 1.3, dadZ - 4);
    } else if (t < 14.2) {
      // Falling: tip over to the right and drop to the ground, ending face-up.
      const k = THREE.MathUtils.smoothstep(t, 12.8, 14.2);
      cam.position.set(DAD.x + k * 0.4, THREE.MathUtils.lerp(1.55, 0.25, k), dadZ);
      look.current.set(DAD.x - 0.3 + k * 0.5, THREE.MathUtils.lerp(1.3, 1.9, k), dadZ - THREE.MathUtils.lerp(4, 2.6, k));
    } else {
      cam.position.set(DAD.x + 0.4, 0.25, dadZ);
      look.current.set(DAD.x + 0.2, 1.9, dadZ - 2.6);
    }
    cam.up.set(t > 12.8 && t < 14.2 ? Math.sin((t - 12.8) * 1.6) * 0.4 : 0, 1, 0).normalize();
    cam.lookAt(look.current);
  });

  return (
    <>
      <color attach="background" args={["#8a96a8"]} />
      <fog attach="fog" args={["#8a96a8", 18, 70]} />
      <ambientLight intensity={0.6} />
      <hemisphereLight args={["#d8dce8", "#4a5a30", 0.6]} />
      <directionalLight position={[-10, 16, 8]} intensity={1.0} color="#ffe8c8" />
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[200, 200]} />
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
          <Humanoid look={s.look} gait={gait} />
          <Helmet color={s.helm} />
          <Blade swing={swing} />
        </group>
      ))}
      {fangs.map((f, i) => (
        <group key={i} ref={(el) => { fRefs.current[i] = el; }} position={[f.x, 0, f.z]}>
          <N64Foe kind="greenfangsword" seed={f.seed} pose="chase" world="field" />
        </group>
      ))}
      <group ref={striker} visible={false}>
        <N64Foe kind="greenfangsword" seed={9} pose="swipe" world="field" />
      </group>
      <group ref={kneeler} visible={false}>
        <N64Foe kind="greenfang" seed={11} pose="lean" world="field" />
      </group>
      <group ref={fist} visible={false}>
        <mesh>
          <sphereGeometry args={[0.16, 10, 8]} />
          <meshLambertMaterial color="#3e7a3a" />
        </mesh>
        {[-0.07, 0, 0.07].map((x) => (
          <mesh key={x} position={[x, 0.06, -0.12]}>
            <sphereGeometry args={[0.055, 6, 5]} />
            <meshLambertMaterial color="#203a1c" />
          </mesh>
        ))}
      </group>
    </>
  );
}
