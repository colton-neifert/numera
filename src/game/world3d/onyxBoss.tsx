/**
 * Run 253: ONYX, the Far Tower's final boss (Payton: huge shadow dragon, black with a purple glow, dark fire,
 * flies and swoops, deep rumbly roar; bloodless). Reuses the Run 217 Onyx model and the Field cine's DarkFire.
 * Same fight rules as every temple warden (FoeBody in WorldCanvas); this file is only body, name and tip.
 * Foes face -z; Onyx is built facing +z, so it is turned round. He hovers; the hit box stays at his chest.
 * Poses: tell/hiss/yell = rears up, wings wide, jaws open, dark fire (a swoop is coming); swipe = dives low and
 * forward; sit/lean = lands to catch his breath (wings folded, low: hit him now); guard = wings wrap; hurt = flinch.
 */
import { useEffect, useMemo, useRef, type MutableRefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { FangPose, FighterAct } from "./n64";
import { Onyx, type OnyxPose } from "./onyx";
import { DarkFire, softTex } from "./onyxFieldCine";
import { playOnyxRoar } from "./onyxCineAudio";

export const ONYX_BOSS_NAME = "Onyx, the Shadow Dragon";
export const ONYX_BOSS_TIP =
  "It's Onyx! When he rears up, spreads his wings and breathes dark fire, he's about to swoop. Jump aside, then hit him when he lands to rest. Pip believes in you!";
/** Model scale inside the warden's 1.55 outer scale (about 7 m nose to tail). */
export const ONYX_BOSS_SCALE = 0.78;
/** Hover height of his chest above the floor while flying (m, before the outer scale). */
export const ONYX_BOSS_HOVER = 2.3;

export function OnyxBoss({ poseRef, act, seed = 0 }: { poseRef?: MutableRefObject<FangPose>; act?: FighterAct; seed?: number }) {
  const lift = useRef<THREE.Group>(null);
  const flap = useRef(0.5);
  const jaw = useRef(0);
  const oPose = useRef<OnyxPose>("fly");
  const mouth = useRef<THREE.Group | null>(null);
  const fire = useRef(0);
  const undo = useRef<THREE.Group>(null);
  const haloMat = useRef<THREE.SpriteMaterial>(null);
  const halo = useMemo(() => softTex(), []);
  useEffect(() => () => halo.dispose(), [halo]);
  const feel = useRef({ t: seed * 1.3, rise: 0, dive: 0, land: 0, wrap: 0, shake: 0, roared: false });

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const f = feel.current;
    const now = poseRef?.current ?? "walk";
    const warn = now === "tell" || now === "hiss" || now === "yell";
    const tired = now === "sit" || now === "lean";
    const ease = (v: number, to: number, k: number) => v + (to - v) * Math.min(1, dt * k);
    f.rise = ease(f.rise, warn ? 1 : 0, 6);
    f.dive = ease(f.dive, now === "swipe" ? 1 : 0, 10);
    f.land = ease(f.land, tired ? 1 : 0, 4);
    f.wrap = ease(f.wrap, now === "guard" ? 1 : 0, 6);
    f.shake = act === "hurt" ? 1 : ease(f.shake, 0, 8);
    // Slow big flaps (Payton's dragon rule); faster while rearing up, folded when he lands.
    f.t += dt * (1.6 + f.rise * 1.4 + f.dive * 0.8);
    const beat = 0.5 + 0.5 * Math.sin(f.t);
    flap.current = (1 - f.land) * (1 - f.wrap * 0.7) * (0.25 + beat * 0.75) + f.rise * 0.2;
    jaw.current = Math.max(f.rise, f.dive * 0.5);
    oPose.current = f.land > 0.6 ? "perch" : "fly";
    fire.current = f.rise > 0.55 ? (f.rise - 0.55) / 0.45 : 0;
    if (warn && !f.roared) {
      f.roared = true;
      playOnyxRoar();
    } else if (!warn && f.rise < 0.2) f.roared = false;
    // DarkFire places its flames in world space; cancel the foe's own transform so they land where the mouth is.
    const u = undo.current;
    if (u?.parent) {
      u.parent.updateWorldMatrix(true, false);
      u.matrix.copy(u.parent.matrixWorld).invert();
      u.matrixWorldNeedsUpdate = true;
    }
    // A soft purple haze behind him so the black dragon reads against the dark tower (no real light: iPad).
    if (haloMat.current) haloMat.current.opacity = 0.32 + f.rise * 0.3 - f.land * 0.12 + Math.sin(f.t * 0.7) * 0.04;
    if (lift.current) {
      const hover = ONYX_BOSS_HOVER + Math.sin(f.t * 0.5) * 0.12;
      lift.current.position.y = hover * (1 - f.land) + f.rise * 0.9 - f.dive * 1.1 + 0.25 * f.land + Math.sin(f.t * 30) * 0.03 * f.shake;
      lift.current.position.z = f.dive * 0.9;
      lift.current.rotation.x = -f.rise * 0.32 + f.dive * 0.28;
      lift.current.rotation.z = Math.sin(f.t * 26) * 0.05 * f.shake;
    }
  });

  return (
    <group rotation={[0, Math.PI, 0]}>
      <group ref={lift}>
        {/* chest over the foe's middle: the model's chest sits ~1 unit behind its origin's head end */}
        <sprite scale={[9, 6, 1]} position={[0, 0.6, -0.4]} renderOrder={-1} userData={{ noCull: true, noCamHit: true, noCamFade: true }}>
          <spriteMaterial ref={haloMat} map={halo} color="#8a50ff" transparent opacity={0.32} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} fog={false} />
        </sprite>
        <group position={[0, 0, -0.6]}>
          <Onyx glow="purple" scale={ONYX_BOSS_SCALE} mouthRef={mouth} flapRef={flap} jawRef={jaw} poseRef={oPose} />
        </group>
      </group>
      <group ref={undo} matrixAutoUpdate={false}>
        <DarkFire fireRef={fire} origin={mouth} />
      </group>
    </group>
  );
}
