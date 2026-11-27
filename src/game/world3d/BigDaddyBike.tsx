/** Run 315 BIG_DADDY_BIKE (Payton): the gold-and-black sportbike mesh, call, lean, engine, and night headlight. */
import { useMemo, useRef, useState, type RefObject } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { sfx } from "../audio";
import { duskAmt, live } from "./live";
import { heightAt } from "./field";
import { onBike } from "./bigDaddy";
import { bikeGroundPose, combineBikePitch } from "./bikeRide";
import {
  bikeGeos as G,
  BIKE_BLACK,
  BIKE_GOLD,
  BIKE_GOLD_LT,
  BIKE_CHROME,
  BIKE_STEEL,
  BIKE_TIRE,
  BIKE_GLASS,
  BIKE_SEAT,
  BIKE_FRONT_Z,
  BIKE_REAR_Z,
  BIKE_WHEEL_R,
} from "./bikeGeo";

function Wheel({
  z,
  radius,
  tire,
  rim,
  hub,
  spokes,
  rotor,
  spin,
  mats,
}: {
  z: number;
  radius: number;
  tire: THREE.BufferGeometry;
  rim: THREE.BufferGeometry;
  hub: THREE.BufferGeometry;
  spokes: THREE.BufferGeometry[];
  rotor: THREE.BufferGeometry;
  spin: RefObject<THREE.Group | null>;
  mats: { tire: THREE.Material; gold: THREE.Material; chrome: THREE.Material; steel: THREE.Material };
}) {
  return (
    <group position={[0, radius, z]} rotation={[0, 0, Math.PI / 2]}>
      <group ref={spin}>
        <mesh geometry={tire} material={mats.tire} castShadow />
        <mesh geometry={rim} material={mats.gold} />
        <mesh geometry={hub} material={mats.gold} />
        <mesh geometry={rotor} material={mats.steel} />
        {spokes.map((s, i) => (
          <mesh key={i} geometry={s} material={mats.gold} />
        ))}
      </group>
    </group>
  );
}

function phong(color: string, extra: ConstructorParameters<typeof THREE.MeshPhongMaterial>[0] = {}) {
  return new THREE.MeshPhongMaterial({ color, shininess: 42, specular: "#c8d0dc", ...extra });
}


export function BigDaddyBike() {
  const root = useRef<THREE.Group>(null);
  const frontSpin = useRef<THREE.Group>(null);
  const rearSpin = useRef<THREE.Group>(null);
  const beamMesh = useRef<THREE.Mesh>(null);
  const lamp = useRef<THREE.Mesh>(null);
  const spot = useRef<THREE.SpotLight>(null);
  const spotTarget = useRef<THREE.Object3D>(null);
  const yawPrev = useRef<number | null>(null);
  const lean = useRef(0);
  const wheelie = useRef(0);
  const terrainPitch = useRef(0);
  const spinA = useRef(0);

  const mats = useMemo(() => {
    const body = phong("#ffffff", { vertexColors: true, shininess: 52 });
    const black = phong(BIKE_BLACK, { shininess: 60 });
    const gold = phong(BIKE_GOLD, { shininess: 70, specular: "#ffe08a" });
    const goldLt = phong(BIKE_GOLD_LT, { shininess: 80, specular: "#fff3b0" });
    const chrome = phong(BIKE_CHROME, { shininess: 90, specular: "#ffffff" });
    const steel = phong(BIKE_STEEL, { shininess: 50 });
    const tire = new THREE.MeshLambertMaterial({ color: BIKE_TIRE });
    const seat = new THREE.MeshLambertMaterial({ color: BIKE_SEAT });
    const glass = phong(BIKE_GLASS, {
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      shininess: 80,
      specular: "#9ec8e8",
    });
    const lamp = phong("#fff4c4", { emissive: new THREE.Color("#ffe08a"), emissiveIntensity: 0.4, shininess: 80 });
    const beam = new THREE.MeshBasicMaterial({
      color: "#ffe9a8",
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      fog: true,
      toneMapped: false,
    });
    return { body, black, gold, goldLt, chrome, steel, tire, seat, glass, lamp, beam };
  }, []);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    if (live.bikeX == null || live.bikeZ == null || !root.current) {
      sfx.engine?.(false, 0);
      return;
    }

    if (live.house && onBike()) {
      live.mounted = false;
      live.rideKind = "";
      live.mountT = 0;
      sfx.engine?.(false, 0);
    }

    if (live.mounted && live.rideKind === "bike" && !live.house) {
      live.bikeX = live.x;
      live.bikeZ = live.z;
      live.bikeYaw = live.yaw;
      live.bikeCall = false;
    } else if (live.bikeCall && !live.house) {
      const tx = live.x + Math.cos(live.yaw) * 1.85;
      const tz = live.z - Math.sin(live.yaw) * 1.85;
      const dx = tx - live.bikeX;
      const dz = tz - live.bikeZ;
      const d = Math.hypot(dx, dz);
      const step = 18 * dt;
      if (d < 0.35) {
        live.bikeX = tx;
        live.bikeZ = tz;
        live.bikeYaw = live.yaw;
        live.bikeCall = false;
        live.hint = "Big Daddy is here!";
      } else {
        live.bikeX += (dx / d) * Math.min(step, d);
        live.bikeZ += (dz / d) * Math.min(step, d);
        live.bikeYaw = Math.atan2(-dx, -dz);
      }
    }

    const hx = live.bikeX;
    const hz = live.bikeZ;
    const hy = Number.isFinite(heightAt(hx, hz)) ? heightAt(hx, hz) : live.y;
    const yaw = live.bikeYaw;
    let yawRate = 0;
    if (yawPrev.current != null && dt > 0) {
      let d = yaw - yawPrev.current;
      d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
      yawRate = d / dt;
    }
    yawPrev.current = yaw;
    const spd = live.mounted && live.rideKind === "bike" ? Math.abs(live.speed) : live.bikeCall ? 16 : 0;
    const leanT =
      live.mounted && live.rideKind === "bike"
        ? Math.max(-0.22, Math.min(0.22, yawRate * Math.min(1, spd / 8) * 0.07))
        : 0;
    const ease = 1 - Math.exp(-dt * 7);
    lean.current += (leanT - lean.current) * ease;
    if (live.mounted && live.rideKind === "bike") live.horseLean = lean.current;

    // Run 323 BIKE_HILLS: pitch with the slope so both tyres sit on the ground, then add the wheelie.
    const ground = Number.isFinite(hy) ? bikeGroundPose(heightAt, hx, hz, yaw) : { pitch: 0, y: hy, frontY: hy, rearY: hy };
    terrainPitch.current += (ground.pitch - terrainPitch.current) * (1 - Math.exp(-dt * 8));
    // Run 317 BIKE_WHEELIE: front wheel up (pitch about the rear axle), eased in and out.
    const wTarget = live.mounted && live.rideKind === "bike" && live.bikeWheelie > 0 ? 0.52 * Math.min(1, live.bikeWheelie / 0.3, (1.5 - live.bikeWheelie) / 0.25 + 0.01) : 0;
    wheelie.current += (wTarget - wheelie.current) * (1 - Math.exp(-dt * 10));
    if (!(live.mounted && live.rideKind === "bike")) live.bikeWheelie = 0;
    const pitch = combineBikePitch(terrainPitch.current, wheelie.current);
    live.bikePitch = pitch;
    root.current.rotation.order = "YXZ";
    root.current.rotation.set(pitch, yaw, lean.current);
    // Plant the rear axle over the rear contact so the back tyre stays on the slope (and a wheelie still pivots there).
    const axle = new THREE.Vector3(0, BIKE_WHEEL_R.rear, BIKE_REAR_Z);
    const axleMoved = axle.clone().applyEuler(root.current.rotation);
    const rearY = Number.isFinite(ground.rearY) ? ground.rearY : hy;
    const axleY = rearY + BIKE_WHEEL_R.rear * Math.cos(terrainPitch.current);
    root.current.position.set(
      hx + Math.sin(yaw) * BIKE_REAR_Z - axleMoved.x,
      axleY - axleMoved.y,
      hz + Math.cos(yaw) * BIKE_REAR_Z - axleMoved.z,
    );

    const rolling = live.mounted && live.rideKind === "bike" ? live.speed : live.bikeCall ? 16 : 0;
    spinA.current += (rolling / Math.max(0.2, BIKE_WHEEL_R.rear)) * dt;
    if (frontSpin.current) frontSpin.current.rotation.y = spinA.current;
    if (rearSpin.current) rearSpin.current.rotation.y = spinA.current * (BIKE_WHEEL_R.rear / BIKE_WHEEL_R.front);

    const riding = onBike() && !live.paused && !live.house;
    sfx.engine?.(riding, riding ? Math.abs(live.speed) : 0);

    const dark = Math.max(live.night ? 1 : 0, duskAmt());
    const beamOn = dark > 0.2;
    const glow = beamOn ? 0.35 + dark * 2.2 : 0.28;
    const lampMat = mats.lamp;
    if (lampMat.emissiveIntensity != null) lampMat.emissiveIntensity = glow;
    if (beamMesh.current) {
      beamMesh.current.visible = beamOn;
      mats.beam.opacity = beamOn ? 0.08 + dark * 0.2 : 0;
    }
    if (spot.current) {
      const useSpot = beamOn && live.quality !== "low";
      spot.current.visible = useSpot;
      spot.current.intensity = useSpot ? 3.2 + dark * 7.5 : 0;
      // Keep the target in the bike graph so the beam follows yaw, lean, and wheelie pitch.
      if (spotTarget.current) {
        if (spot.current.target !== spotTarget.current) spot.current.target = spotTarget.current;
        spotTarget.current.updateMatrixWorld();
      }
    }
  });

  const wheelMats = { tire: mats.tire, gold: mats.gold, chrome: mats.chrome, steel: mats.steel };

  return (
    <group ref={root}>
      <mesh geometry={G.fairing} material={mats.body} castShadow />
      <mesh geometry={G.belly} material={mats.body} castShadow />
      <mesh geometry={G.tank} material={mats.body} castShadow />
      <mesh geometry={G.seat} material={mats.seat} />
      <mesh geometry={G.screen} material={mats.glass} />
      <mesh geometry={G.stripe} material={mats.goldLt} />
      <mesh geometry={G.engine} material={mats.gold} castShadow />
      <mesh geometry={G.frontFender} material={mats.black} />
      <mesh geometry={G.rearHugger} material={mats.black} />
      <mesh geometry={G.forkL} material={mats.gold} />
      <mesh geometry={G.forkR} material={mats.gold} />
      <mesh geometry={G.swingL} material={mats.steel} />
      <mesh geometry={G.swingR} material={mats.steel} />
      <mesh geometry={G.exhaust} material={mats.chrome} />
      <mesh geometry={G.exhaustTip} material={mats.chrome} position={[0.12, 0.58, 1.12]} rotation={[Math.PI / 2, 0, 0.15]} />
      <mesh geometry={G.bar} material={mats.gold} />
      <mesh geometry={G.gripL} material={mats.black} />
      <mesh geometry={G.gripR} material={mats.black} />
      <mesh geometry={G.pegL} material={mats.steel} />
      <mesh geometry={G.pegR} material={mats.steel} />
      {/* Lathe lamp/beam grow along +Y. -X rotation of π/2 aims them along bike-forward (-Z); +π/2 aimed them out the tail. */}
      <group position={[0, 0.52, -1.02]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh ref={lamp} geometry={G.headlight} material={mats.lamp} />
        <mesh geometry={G.lightRing} material={mats.gold} />
      </group>
      <mesh
        ref={beamMesh}
        geometry={G.beam}
        material={mats.beam}
        position={[0, 0.52, -1.08]}
        rotation={[-Math.PI / 2 - 0.08, 0, 0]}
        visible={false}
        frustumCulled={false}
      />
      <group position={[0, 0.54, -1.05]}>
        <spotLight
          ref={spot}
          color="#ffe6b0"
          intensity={0}
          distance={26}
          angle={0.4}
          penumbra={0.62}
          decay={1.8}
          castShadow={false}
        />
        <object3D ref={spotTarget} position={[0, -0.55, -8]} />
      </group>
      <Wheel
        z={BIKE_FRONT_Z}
        radius={BIKE_WHEEL_R.front}
        tire={G.frontTire}
        rim={G.frontRim}
        hub={G.frontHub}
        spokes={G.frontSpokes}
        rotor={G.frontRotor}
        spin={frontSpin}
        mats={wheelMats}
      />
      <Wheel
        z={BIKE_REAR_Z}
        radius={BIKE_WHEEL_R.rear}
        tire={G.rearTire}
        rim={G.rearRim}
        hub={G.rearHub}
        spokes={G.rearSpokes}
        rotor={G.rearRotor}
        spin={rearSpin}
        mats={wheelMats}
      />
    </group>
  );
}

export function BikeNear() {
  const [on, setOn] = useState(() => live.bikeX != null && live.bikeZ != null);
  useFrame(() => {
    const v = live.bikeX != null && live.bikeZ != null;
    if (v !== on) setOn(v);
  });
  return on ? <BigDaddyBike /> : null;
}
