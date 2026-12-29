import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { playClip, playClipHandle } from "../audio";
import { stormLook } from "./stormState";
import { RainDrops } from "./rainImpact";
import { RainSplats, rainSurfaces } from "./RainSplats";
import { rainOutdoors } from "./rainSurface";

/**
 * Run 493 STORM (NUM-65): dark, wet rainstorms with thunder you can see.
 * - RAIN_LOOK: ~640 wind-slanted blue-grey streaks in ONE instanced draw call, kept around the camera.
 * - STORM_SKY: darker sky and fog tint while it rains, plus a darker wet tint on the terrain.
 * - THUNDER: now and then a brief sky/ambient brightness pop, then the thunder clip 1-3 s later.
 * - RAIN_LOOP: a quiet rain loop while it rains outdoors.
 */
const N = 640;
const BOX = 26; // rain box width/depth around the camera
const TOP = 13;
const FALL = 15; // drop back to the bottom of the box
const WIND_X = 0.5; // Run 494: stronger wind so the slant reads, even from above
const WIND_Z = 0.08;

const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3(1, 1, 1);
// The tail trails behind the falling drop: wind carries rain toward +x and +z.
const STORM_DIR = new THREE.Vector3(-WIND_X, 1, -WIND_Z).normalize();
const _tilt = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), STORM_DIR);
const _stormTint = new THREE.Color("#080b11"); // Run 495: storm background tint
// Run 497 STORM_HORIZON: the far silhouettes are fully fogged, so they show the fog colour. Colour.lerp mixes in
// linear light, so even a 0.92 pull toward near-black left the fog a pale grey (~rgb 60) against the dark slate sky.
// Mix in sRGB instead, toward the storm sky horizon, so fogged far land blends dark into it.
const _stormFog = new THREE.Color("#151b24");
const _fogSRGB = { r: 0, g: 0, b: 0 };
const _stormFogSRGB = _stormFog.getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
const _flashCol = new THREE.Color("#e8eeff");
const _wet = new THREE.Color(0.7, 0.72, 0.78);

export function StormRain() {
  const drops = useMemo(
    () => new RainDrops({
      count: N, box: BOX, height: 14,
      minSpeed: 11, maxSpeed: 16,
      windX: WIND_X, windZ: WIND_Z,
      minLen: 0.55, maxLen: 1.55, hideNear: 6,
    }, rainSurfaces()),
    [],
  );
  const geo = useMemo(() => new THREE.CylinderGeometry(0.02, 0.013, 1, 4, 1, true), []);
  const mat = useMemo(
    () => new THREE.MeshBasicMaterial({ color: "#5f7890", transparent: true, opacity: 0.72, depthWrite: false, fog: false }),
    [],
  );
  const inst = useRef<THREE.InstancedMesh>(null);
  const flash = useRef<THREE.AmbientLight>(null);
  const st = useRef({ nextBolt: 6, flashT: -1, thunderIn: -1, wetK: 0, loop: null as null | { stop(f?: number): void }, loopOn: false, ground: null as THREE.MeshLambertMaterial | null, groundBase: new THREE.Color(1, 1, 1) });

  useFrame(({ scene, camera }, raw) => {
    const dt = Math.min(0.05, raw);
    const s = st.current;
    const on = (live.rainT > 0 || live.raining) && !live.house && !live.dungeon;
    const im = inst.current;
    if (im) im.visible = on;

    // rain loop
    if (on && !s.loopOn) {
      s.loopOn = true;
      s.loop = playClipHandle("rain-loop", 0.28, 1, true);
    } else if (!on && s.loopOn) {
      s.loopOn = false;
      s.loop?.stop(0.8);
      s.loop = null;
    }

    // wet ground tint (terrain is a vertex-coloured Lambert material; darkening its colour darkens the ground)
    if (!s.ground) {
      scene.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!s.ground && m.isMesh && m.userData?.wetGround) {
          const mm = m.material as THREE.MeshLambertMaterial;
          s.ground = mm;
          s.groundBase.copy(mm.color);
        }
      });
    }
    s.wetK += ((on ? 1 : 0) - s.wetK) * Math.min(1, dt * 1.5);
    if (s.ground) s.ground.color.copy(s.groundBase).lerp(_wet, s.wetK);

    // thunder timing
    let flashAmt = 0;
    if (on) {
      s.nextBolt -= dt;
      if (s.nextBolt <= 0) {
        s.nextBolt = 9 + Math.random() * 12;
        s.flashT = 0;
        s.thunderIn = 1 + Math.random() * 2;
      }
      if (s.flashT >= 0) {
        s.flashT += dt;
        const t = s.flashT;
        // two quick pops
        flashAmt = t < 0.08 ? t / 0.08 : t < 0.16 ? 1 - (t - 0.08) / 0.08 : t < 0.24 ? ((t - 0.16) / 0.08) * 0.7 : t < 0.42 ? 0.7 * (1 - (t - 0.24) / 0.18) : 0;
        if (t > 0.42) s.flashT = -1;
      }
      if (s.thunderIn >= 0) {
        s.thunderIn -= dt;
        if (s.thunderIn < 0) playClip("thunder", 0.8, { rate: 0.95 + Math.random() * 0.1 });
      }
    } else {
      s.flashT = -1;
      s.thunderIn = -1;
    }
    if (flash.current) flash.current.intensity = flashAmt * 2.4;
    stormLook.k = s.wetK;
    stormLook.flash = flashAmt;

    // darker sky and fog while raining, brightened by the flash
    const k = s.wetK;
    if (k > 0.001) {
      if (scene.background instanceof THREE.Color) {
        scene.background.lerp(_stormTint, 0.8 * k);
        if (flashAmt > 0) scene.background.lerp(_flashCol, flashAmt * 0.85);
      }
      // Run 495 STORM_DARK: dim sun, ambient and hemisphere (and fill/rim) lights ~40% at full storm.
      // WorldCanvas resets their intensities every frame before this runs, so scaling here does not stack.
      scene.traverse((o) => {
        const l = o as THREE.AmbientLight | THREE.HemisphereLight | THREE.DirectionalLight;
        if (l.isLight && ((l as THREE.AmbientLight).isAmbientLight || (l as THREE.HemisphereLight).isHemisphereLight || (l as THREE.DirectionalLight).isDirectionalLight)) {
          if (l !== flash.current) l.intensity *= 1 - 0.4 * k;
        }
      });
      const fog = scene.fog;
      if (fog instanceof THREE.Fog) {
        const t = Math.min(1, 0.96 * k);
        fog.color.getRGB(_fogSRGB, THREE.SRGBColorSpace);
        fog.color.setRGB(
          _fogSRGB.r + (_stormFogSRGB.r - _fogSRGB.r) * t,
          _fogSRGB.g + (_stormFogSRGB.g - _fogSRGB.g) * t,
          _fogSRGB.b + (_stormFogSRGB.b - _fogSRGB.b) * t,
          THREE.SRGBColorSpace,
        );
        if (flashAmt > 0) fog.color.lerp(_flashCol, flashAmt * 0.7);
        fog.far = fog.far + (Math.min(fog.far, 80) - fog.far) * k;
      }
    }

    if (!on || !im) {
      if (!rainOutdoors()) drops.reset();
      else {
        drops.pool.step(dt);
        if (drops.pool.count === 0) drops.reset();
      }
      return;
    }
    // centred on the hero (in front of the camera), so no streak sits right on the lens and turns into a fat bar
    const cx = live.x, cz = live.z;
    const camx = camera.position.x, camy = camera.position.y, camz = camera.position.z;
    drops.step(dt, cx, cz, camx, camy, camz);
    const arr = im.instanceMatrix.array as Float32Array;
    _q.copy(_tilt);
    for (let i = 0; i < N; i++) {
      const half = drops.len[i]! * 0.5;
      // Store the leading tip; draw the streak upward from it.
      _p.set(drops.x[i]! + STORM_DIR.x * half, drops.y[i]! + STORM_DIR.y * half, drops.z[i]! + STORM_DIR.z * half);
      if (!drops.shown[i]) _s.set(0, 0, 0);
      else _s.set(1, drops.len[i]!, 1);
      _m.compose(_p, _q, _s);
      _m.toArray(arr, i * 16);
    }
    im.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={inst} args={[geo, mat, N]} frustumCulled={false} visible={false} renderOrder={5} />
      <RainSplats pool={drops.pool} />
      <ambientLight ref={flash} intensity={0} color="#dfe8ff" />
    </>
  );
}
