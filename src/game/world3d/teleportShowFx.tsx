/**
 * NUM-148 TELEPORT SHOW visuals: glowing motes and light ribbons, wind-lifted leaves and petals, a rising column of
 * soft light, a dust ring on landing, carved marks that light up under the hero when he leaves from somewhere that is
 * not a pad, and the painted cloud tunnel for the travel part. Everything is instanced or a single mesh, uses no
 * lights and no shadows, and is driven by live.cine each frame (nothing is allocated per frame).
 */
import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "../live";
import { heightAt } from "../field";
import { useDisposable } from "../useDisposable";
import { heroSolid, markLit, tunnelAlpha, smooth, placeColor, nearestWaystoneId, type TpPhase } from "../island/teleportShowRules";
import { padAtArrival } from "../island/teleportPadRules";
import { nearestPad } from "../island/teleportPadRules";

/** Shared with the pads: which pad is glowing and how far the show is. Written by ShortCine. */
export const tpFx = {
  on: false,
  phase: "out" as TpPhase,
  u: 0,
  /** pad lit at departure (if he left from one) */
  fromPad: null as string | null,
  /** pad at the destination */
  toPad: null as string | null,
  fromColor: "#ffe08a",
  toColor: "#ffe08a",
  low: false,
  ox: 0,
  oz: 0,
};

const MOTE_N = 110;
const LEAF_N = 26;
const RIBBON_N = 5;

const hash = (i: number, k: number) => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

function softDot() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.35, "rgba(255,255,255,0.75)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const TUNNEL_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const TUNNEL_FRAG = /* glsl */ `
varying vec2 vUv;
uniform float uT;
uniform float uA;
uniform vec3 uFrom;
uniform vec3 uTo;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1 + 3.1) * 0.3 + noise(p * 4.3 + 7.7) * 0.15; }
void main() {
  vec2 p = vUv - 0.5;
  p.x *= 1.6;
  float r = length(p);
  float ang = atan(p.y, p.x);
  // painted clouds: three parallax layers rushing outward from the middle
  float c1 = fbm(vec2(ang * 1.6, r * 2.2 - uT * 0.9));
  float c2 = fbm(vec2(ang * 2.7 + 4.0, r * 3.6 - uT * 1.7));
  float c3 = fbm(vec2(ang * 4.1 + 9.0, r * 5.5 - uT * 2.8));
  float clouds = c1 * 0.5 + c2 * 0.32 + c3 * 0.18;
  vec3 sky = mix(uFrom, uTo, smoothstep(0.0, 1.0, uT * 0.35));
  vec3 deep = mix(sky * 0.45, vec3(0.36, 0.52, 0.78), 0.45);
  vec3 col = mix(deep, vec3(1.0, 0.98, 0.93), smoothstep(0.38, 0.78, clouds));
  // soft painted bands of land far below, sliding past slowly
  float land = smoothstep(0.62, 0.2, vUv.y + 0.08 * sin(vUv.x * 6.0 + uT * 1.3));
  col = mix(col, mix(sky * 0.6, vec3(0.42, 0.55, 0.36), 0.5), land * 0.55);
  // the light streak racing ahead, with a soft tail
  float sx = mix(-0.55, 0.62, smoothstep(0.0, 1.0, uT * 0.45));
  float sy = 0.04 * sin(uT * 2.0);
  vec2 q = p - vec2(sx, sy);
  float head = exp(-dot(q * vec2(1.0, 2.2), q * vec2(1.0, 2.2)) * 90.0);
  float tailX = max(0.0, sx - p.x);
  float tail = exp(-tailX * 3.2) * exp(-pow((p.y - sy) * 16.0, 2.0)) * step(p.x, sx);
  vec3 streak = mix(sky, vec3(1.0), 0.55);
  col += streak * (head * 1.1 + tail * 0.55);
  // gentle round vignette so the edges stay soft
  col *= 1.0 - smoothstep(0.55, 1.05, r) * 0.35;
  gl_FragColor = vec4(col, uA);
}
`;

export function TeleportShowFx() {
  const { camera } = useThree();
  const motes = useRef<THREE.InstancedMesh>(null);
  const leaves = useRef<THREE.InstancedMesh>(null);
  const ribbons = useRef<THREE.Group>(null);
  const column = useRef<THREE.Mesh>(null);
  const dust = useRef<THREE.Mesh>(null);
  const marks = useRef<THREE.InstancedMesh>(null);
  const tunnel = useRef<THREE.Mesh>(null);
  const dot = useDisposable(() => softDot(), []);
  const moteGeo = useDisposable(() => new THREE.PlaneGeometry(1, 1), []);
  const leafGeo = useDisposable(() => new THREE.CircleGeometry(0.5, 5), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  const tunnelMat = useDisposable(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: TUNNEL_VERT,
        fragmentShader: TUNNEL_FRAG,
        uniforms: { uT: { value: 0 }, uA: { value: 0 }, uFrom: { value: new THREE.Color("#ffe08a") }, uTo: { value: new THREE.Color("#ffe08a") } },
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    [],
  );
  const ribbonMats = useDisposable(
    () => Array.from({ length: RIBBON_N }, () => new THREE.MeshBasicMaterial({ color: "#fff", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })),
    [],
  );

  useFrame((state) => {
    const c = live.cine;
    const on = Boolean(c && c.kind === "teleport" && tpFx.on);
    const phase = tpFx.phase;
    const u = tpFx.u;
    const gy = heightAt(live.x, live.z);
    const baseY = gy + 0.22;
    const low = tpFx.low;
    const color = phase === "out" ? tpFx.fromColor : tpFx.toColor;
    col.set(color);

    // ---- cloud tunnel (travel) ----
    const tm = tunnel.current;
    if (tm) {
      const a = on && phase === "travel" ? tunnelAlpha(phase, u) : 0;
      tm.visible = a > 0.005;
      tunnelMat.uniforms.uA.value = a * 0.96;
      tunnelMat.uniforms.uT.value = u * 2.4;
      (tunnelMat.uniforms.uFrom.value as THREE.Color).set(tpFx.fromColor);
      (tunnelMat.uniforms.uTo.value as THREE.Color).set(tpFx.toColor);
    }

    // ---- motes ----
    const mm = motes.current;
    if (mm) {
      let show = false;
      const n = low ? Math.floor(MOTE_N * 0.45) : MOTE_N;
      mm.count = n;
      if (on && (phase === "out" || phase === "in" || phase === "travel")) {
        const solid = heroSolid(phase, u);
        for (let i = 0; i < n; i++) {
          const a0 = hash(i, 1) * Math.PI * 2;
          const rr = 0.25 + hash(i, 2) * 0.55;
          const hgt = hash(i, 3) * 1.7;
          let x = live.x, y = baseY, z = live.z, s = 0;
          if (phase === "out") {
            const d = smooth((u - 0.42) / 0.58); // dissolve progress
            const lift = d * d * (7 + hash(i, 4) * 6);
            const spread = rr * (1 - d * 0.6) + d * 0.3 * hash(i, 5);
            const swirl = a0 + d * 3.0 + hash(i, 6);
            x += Math.cos(swirl) * spread;
            z += Math.sin(swirl) * spread;
            y += hgt * (1 - d * 0.5) + lift + (live.cineLift || 0) * (1 - d);
            s = d > 0 ? (0.12 + hash(i, 7) * 0.16) * Math.min(1, d * 4) * (1 - smooth((d - 0.85) / 0.15) * 0.6) : 0;
            show = show || s > 0;
          } else if (phase === "travel") {
            s = 0;
          } else {
            // in: streak drops from high above, then motes gather into the hero
            const drop = smooth(u / 0.32);
            const gather = smooth((u - 0.28) / 0.4);
            const top = 16 * (1 - drop);
            const swirl = a0 + (1 - gather) * 4;
            const spread = rr * (1.6 - gather * 1.2);
            x += Math.cos(swirl) * spread * (1 - gather * 0.3);
            z += Math.sin(swirl) * spread * (1 - gather * 0.3);
            y += top + hgt * (1 - gather) + 0.9 * gather * (hgt / 1.7) ;
            const fade = 1 - smooth((u - 0.62) / 0.25);
            s = (0.12 + hash(i, 7) * 0.16) * fade;
            show = show || s > 0;
          }
          void solid;
          dummy.position.set(x, y, z);
          dummy.quaternion.copy(camera.quaternion);
          dummy.scale.setScalar(Math.max(0.0001, s));
          dummy.updateMatrix();
          mm.setMatrixAt(i, dummy.matrix);
          mm.setColorAt(i, i % 4 === 0 ? col.clone().lerp(new THREE.Color("#ffffff"), 0.6) : col);
        }
      }
      mm.visible = show;
      mm.instanceMatrix.needsUpdate = true;
      if (mm.instanceColor) mm.instanceColor.needsUpdate = true;
    }

    // ---- light ribbons: thin curved strips spiralling up ----
    const rg = ribbons.current;
    if (rg) {
      let show = false;
      rg.children.forEach((ch, k) => {
        const m = ch as THREE.Mesh;
        const mat = m.material as THREE.MeshBasicMaterial;
        let a = 0;
        if (on && phase === "out" && u > 0.45) {
          const d = smooth((u - 0.45) / 0.55);
          a = Math.sin(Math.min(1, d * 1.2) * Math.PI) * 0.75;
          m.position.set(live.x, baseY + d * (5 + k * 1.2), live.z);
          m.rotation.y = k * 1.3 + d * 4;
          m.scale.set(1 - d * 0.4, 0.6 + d * 2.2, 1 - d * 0.4);
        } else if (on && phase === "in" && u < 0.6) {
          const d = smooth(u / 0.6);
          a = Math.sin(d * Math.PI) * 0.7;
          m.position.set(live.x, baseY + (1 - d) * 9, live.z);
          m.rotation.y = k * 1.3 - d * 4;
          m.scale.set(1, 1.8 - d, 1);
        }
        mat.opacity = low ? a * 0.7 : a;
        mat.color.copy(col).lerp(new THREE.Color("#ffffff"), 0.35);
        m.visible = a > 0.01;
        show = show || m.visible;
      });
      rg.visible = show;
    }

    // ---- leaves and petals lifted by the wind ----
    const lm = leaves.current;
    if (lm) {
      let show = false;
      const n = low ? 12 : LEAF_N;
      lm.count = n;
      if (on && (phase === "out" || (phase === "in" && u < 0.7))) {
        const w = phase === "out" ? smooth(u / 0.7) : 1 - smooth(u / 0.7);
        for (let i = 0; i < n; i++) {
          const a0 = hash(i, 11) * Math.PI * 2;
          const spin = a0 + w * (3 + hash(i, 12) * 3) * (phase === "out" ? 1 : -1);
          const rad = 0.8 + hash(i, 13) * 1.6 + w * 0.4;
          const y = baseY + 0.05 + w * (1.2 + hash(i, 14) * 2.2) + Math.sin(state.clock.elapsedTime * 3 + i) * 0.08;
          dummy.position.set(live.x + Math.cos(spin) * rad, y, live.z + Math.sin(spin) * rad);
          dummy.rotation.set(spin * 2, spin, spin * 1.3);
          dummy.scale.set(0.16 + hash(i, 15) * 0.1, 0.09 + hash(i, 16) * 0.06, 1);
          dummy.updateMatrix();
          lm.setMatrixAt(i, dummy.matrix);
          const petal = i % 3 === 0;
          lm.setColorAt(i, new THREE.Color(petal ? "#f6b8cf" : "#8fbf4a").lerp(col, 0.15));
          show = w > 0.03;
        }
      }
      lm.visible = show;
      lm.instanceMatrix.needsUpdate = true;
      if (lm.instanceColor) lm.instanceColor.needsUpdate = true;
    }

    // ---- soft column of light rising from the pad ----
    const cm = column.current;
    if (cm) {
      let a = 0;
      if (on && phase === "out") a = smooth(u / 0.35) * (1 - smooth((u - 0.85) / 0.15)) * 0.32;
      if (on && phase === "in") a = (1 - smooth(u / 0.6)) * 0.34;
      if (on && phase === "launch") a = 0.25 * (1 - smooth(u));
      cm.visible = a > 0.01;
      cm.position.set(live.x, baseY + 3, live.z);
      (cm.material as THREE.MeshBasicMaterial).opacity = a;
      (cm.material as THREE.MeshBasicMaterial).color.copy(col);
    }

    // ---- dust ring and bent grass on landing ----
    const dm = dust.current;
    if (dm) {
      let a = 0;
      let s = 1;
      if (on && phase === "in" && u > 0.3) {
        const d = smooth((u - 0.3) / 0.6);
        s = 0.6 + d * 2.6;
        a = (1 - d) * 0.55;
      }
      dm.visible = a > 0.01;
      dm.position.set(live.x, heightAt(live.x, live.z) + 0.27, live.z);
      dm.scale.set(s, s, 1);
      (dm.material as THREE.MeshBasicMaterial).opacity = a;
    }

    // ---- carved marks under the hero when he leaves from somewhere that is not a pad ----
    const mk = marks.current;
    if (mk) {
      const need = on && phase === "out" && !tpFx.fromPad;
      mk.visible = need;
      if (need) {
        const oy = heightAt(tpFx.ox, tpFx.oz);
        const n = 8;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          dummy.position.set(tpFx.ox + Math.sin(a) * 1.0, oy + 0.06, tpFx.oz + Math.cos(a) * 1.0);
          dummy.rotation.set(-Math.PI / 2, 0, -a);
          dummy.scale.set(0.22, 0.34, 1);
          dummy.updateMatrix();
          mk.setMatrixAt(i, dummy.matrix);
          const lit = markLit(i, n, phase, u);
          mk.setColorAt(i, new THREE.Color(tpFx.fromColor).multiplyScalar(0.25 + lit * 1.4));
        }
        mk.instanceMatrix.needsUpdate = true;
        if (mk.instanceColor) mk.instanceColor.needsUpdate = true;
      }
    }
  });

  return (
    <group>
      <instancedMesh ref={motes} args={[moteGeo, undefined, MOTE_N]} frustumCulled={false} visible={false}>
        <meshBasicMaterial map={dot} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={leaves} args={[leafGeo, undefined, LEAF_N]} frustumCulled={false} visible={false}>
        <meshBasicMaterial side={THREE.DoubleSide} toneMapped={false} />
      </instancedMesh>
      <group ref={ribbons} visible={false}>
        {ribbonMats.map((m, k) => (
          <mesh key={k} material={m} frustumCulled={false}>
            <torusGeometry args={[0.75, 0.035, 4, 28, Math.PI * 1.3]} />
          </mesh>
        ))}
      </group>
      <mesh ref={column} visible={false} frustumCulled={false}>
        <cylinderGeometry args={[0.9, 1.25, 6, 18, 1, true]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <mesh ref={dust} visible={false} rotation={[-Math.PI / 2, 0, 0]} frustumCulled={false}>
        <ringGeometry args={[0.75, 1.05, 36]} />
        <meshBasicMaterial color="#e9dcc0" transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
      <instancedMesh ref={marks} args={[undefined, undefined, 8]} frustumCulled={false} visible={false}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial transparent opacity={0.9} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </instancedMesh>
      <mesh ref={tunnel} visible={false} frustumCulled={false} renderOrder={900} material={tunnelMat}>
        <planeGeometry args={[2, 2]} />
      </mesh>
    </group>
  );
}

export function beginTpFx(ox: number, oz: number, tx: number, tz: number) {
  tpFx.on = true;
  tpFx.ox = ox;
  tpFx.oz = oz;
  tpFx.low = live.quality === "low";
  const from = nearestPad(ox, oz, 3.2);
  tpFx.fromPad = from ? from.id : null;
  const to = padAtArrival(tx, tz);
  tpFx.toPad = to ? to.id : null;
  tpFx.fromColor = placeColor(from ? from.id : nearestWaystoneId(ox, oz));
  tpFx.toColor = placeColor(to ? to.id : nearestWaystoneId(tx, tz));
}

export function endTpFx() {
  tpFx.on = false;
}
