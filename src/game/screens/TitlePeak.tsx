/**
 * NUM-63 TITLE_PEAK (Kal t1284u-t1295u): the live 3D title opening. The real hero (N64Hero, the same rig as in the
 * game) stands on the island's real highest summit (titlePeak.ts TITLE_PEAK) at a warm painted sunset: left foot up
 * high on a rock, right foot down, sword out, looking out over the forests, the spine's other peaks and the sea far
 * below. The land is the same islandMacro ground the overworld uses, sampled once around the top.
 *
 * iPad budget: one small scene of its own (no world, no shadows, no post passes, no custom shaders). Sky = one
 * painted 2D canvas on a sphere; land = one vertex-coloured Lambert mesh (~13k triangles); trees = two instanced
 * meshes; rocks = one merged mesh; the painterly look = the same PainterlyFinish CSS layers as the Field plus the
 * NUM-67 warm grade colours on the lights. Nothing is built per frame.
 */
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { N64Hero } from "../world3d/actors";
import { FreshHero } from "../world3d/freshHero";
import { live } from "../world3d/live";
import { PainterlyFinish } from "../world3d/PainterlyFinish";
import { PAINT_GRADE } from "../world3d/painterly";
import { SEA_Y } from "../world3d/island/islandShape";
import { TITLE_PEAK, TITLE_VIEW, buildTitleLand, peakRng, titleCamera, titleGround, yawForCompass } from "../world3d/titlePeak";
import { getQuality } from "../quality";

/** Warm painted-sunset palette (the painting's sky, haze and light). */
export const PEAK_SKY = {
  zenith: "#5b5f9e",
  high: "#a7779a",
  mid: "#e7967a",
  low: "#f6b56c",
  horizon: "#ffd796",
  sun: "#fff1c4",
  haze: "#e8a983",
  cloud: "#d98a86",
  cloudLit: "#ffc78a",
  cloudShade: PAINT_GRADE.cloudShadeEve,
  sunLight: "#ffb470",
} as const;

/** Paint the sunset sky once into an equirect canvas for the sky sphere (top row = straight up). */
function paintSky(sun: { x: number; y: number; z: number }) {
  const W = 2048;
  const H = 1024;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  const grad = g.createLinearGradient(0, 0, 0, H / 2);
  grad.addColorStop(0, PEAK_SKY.zenith);
  grad.addColorStop(0.42, PEAK_SKY.high);
  grad.addColorStop(0.7, PEAK_SKY.mid);
  grad.addColorStop(0.88, PEAK_SKY.low);
  grad.addColorStop(1, PEAK_SKY.horizon);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H / 2);
  // Below the horizon the sky eases from the horizon glow into the haze (no hard band where sky meets the sea).
  const low = g.createLinearGradient(0, H / 2 - 2, 0, H * 0.62);
  low.addColorStop(0, PEAK_SKY.horizon);
  low.addColorStop(1, PEAK_SKY.haze);
  g.fillStyle = low;
  g.fillRect(0, H / 2, W, H / 2);
  // SphereGeometry: u -> direction (-cos 2pi u, sin 2pi u); v (canvas y) -> polar angle from straight up.
  let u = Math.atan2(sun.z, -sun.x) / (Math.PI * 2);
  if (u < 0) u += 1;
  const su = u * W;
  const sv = (0.5 - Math.asin(sun.y) / Math.PI) * H;
  const rnd = peakRng(1263);
  // Painted clouds (gouache puffs): a flat rose-violet underside, a rose body and honey-lit tops toward the sun.
  const rgba = (hex: string, a: number) => {
    const n = parseInt(hex.slice(1), 16);
    return "rgba(" + (n >> 16) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  };
  // Soft-edged lump (radial falloff), squashed to a flat-bottomed puff.
  const blob = (x: number, y: number, r: number, col: string, a: number, flat = 0.5) => {
    g.save();
    g.translate(x, y);
    g.scale(1, flat);
    const rg = g.createRadialGradient(0, 0, 0, 0, 0, r);
    rg.addColorStop(0, rgba(col, a));
    rg.addColorStop(0.62, rgba(col, a * 0.9));
    rg.addColorStop(1, rgba(col, 0));
    g.fillStyle = rg;
    g.beginPath();
    g.arc(0, 0, r, 0, Math.PI * 2);
    g.fill();
    g.restore();
  };
  for (let k = 0; k < 70; k++) {
    const x = rnd() * W;
    const y = H * (0.34 + rnd() * 0.13);
    const near = Math.max(0, 1 - Math.min(Math.abs(x - su), W - Math.abs(x - su)) / (W * 0.25));
    const w = 14 + rnd() * 24;
    const n = 5 + Math.floor(rnd() * 5);
    const lumps: [number, number, number][] = [];
    for (let i = 0; i < n; i++) lumps.push([x + (rnd() - 0.5) * w * 3.2, y - rnd() * w * 0.4, w * (0.35 + rnd() * 0.45)]);
    for (const [px, py, r] of lumps) blob(px, py + r * 0.22, r * 1.08, PEAK_SKY.cloudShade, 0.55, 0.42);
    for (const [px, py, r] of lumps) blob(px, py, r, PEAK_SKY.cloud, 0.85, 0.5);
    for (const [px, py, r] of lumps) blob(px - r * 0.12, py - r * 0.16, r * 0.72, PEAK_SKY.cloudLit, 0.45 + near * 0.45, 0.4);
  }
  // A few long thin brushed streaks low over the horizon.
  for (let k = 0; k < 18; k++) {
    const y = H * (0.43 + rnd() * 0.05);
    const x = rnd() * W;
    g.globalAlpha = 0.25 + rnd() * 0.25;
    g.fillStyle = rnd() < 0.5 ? PEAK_SKY.cloudLit : PEAK_SKY.cloud;
    g.beginPath();
    g.ellipse(x, y, 30 + rnd() * 80, 1.2 + rnd() * 2.2, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A lumpy faceted boulder (unit-ish), flattened on top when flatTop. */
function boulder(seed: number, flatTop: boolean) {
  const g = new THREE.IcosahedronGeometry(1, 1);
  const p = g.attributes.position as THREE.BufferAttribute;
  const rnd = peakRng(seed);
  const cache = new Map<string, number>();
  for (let i = 0; i < p.count; i++) {
    const key = p.getX(i).toFixed(3) + "," + p.getY(i).toFixed(3) + "," + p.getZ(i).toFixed(3);
    let k = cache.get(key);
    if (k === undefined) {
      k = 0.82 + rnd() * 0.32;
      cache.set(key, k);
    }
    let y = p.getY(i) * k;
    if (flatTop && y > 0.55) y = 0.55 + (y - 0.55) * 0.18;
    p.setXYZ(i, p.getX(i) * k, y, p.getZ(i) * k);
  }
  g.deleteAttribute("uv");
  g.deleteAttribute("normal");
  const ng = g.toNonIndexed();
  ng.computeVertexNormals();
  return ng;
}

function tint(g: THREE.BufferGeometry, rgb: [number, number, number], seed: number) {
  const n = g.attributes.position!.count;
  const c = new Float32Array(n * 3);
  const rnd = peakRng(seed);
  for (let i = 0; i < n; i += 3) {
    const v = 0.68 + rnd() * 0.5;
    for (let j = 0; j < 3; j++) {
      c[(i + j) * 3] = rgb[0] * v;
      c[(i + j) * 3 + 1] = rgb[1] * v;
      c[(i + j) * 3 + 2] = rgb[2] * v;
    }
  }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return g;
}

const ROCK_RGB: [number, number, number] = [0.5, 0.35, 0.24];

/** The rocky crown of the summit around his feet (one merged mesh). Tops stay below his boots. */
function cragGeo(ground: (x: number, z: number) => number) {
  const parts: THREE.BufferGeometry[] = [];
  const rnd = peakRng(77);
  for (let i = 0; i < 16; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 1.1 + rnd() * 3.6;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    const s = 0.7 + rnd() * 1.1;
    const g = boulder(100 + i, rnd() < 0.5);
    g.scale(s * (1 + rnd() * 0.6), s * (0.6 + rnd() * 0.5), s * (1 + rnd() * 0.5));
    g.rotateY(rnd() * 6.28);
    const top = Math.min(-0.12, ground(x, z) + s * 0.25);
    g.translate(x, top - s * 0.5, z);
    parts.push(tint(g, ROCK_RGB, 300 + i));
  }
  return mergeGeometries(parts)!;
}

function Land({ low }: { low: boolean }) {
  const land = useMemo(() => buildTitleLand(titleGround, low ? 1500 : 2600), [low]);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(land.pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(land.col, 3));
    g.setIndex(land.idx);
    g.computeVertexNormals();
    return g;
  }, [land]);
  const groundRel = useMemo(() => (x: number, z: number) => titleGround(TITLE_PEAK.x + x, TITLE_PEAK.z + z) - land.top, [land]);
  const crag = useMemo(() => cragGeo(groundRel), [groundRel]);
  const leafy = land.trees.filter((t) => !t.pine);
  const pines = land.trees.filter((t) => t.pine);
  const leafGeo = useMemo(() => {
    const g = new THREE.IcosahedronGeometry(0.5, 0);
    g.scale(1, 1.15, 1);
    g.translate(0, 0.62, 0);
    return g;
  }, []);
  const pineGeo = useMemo(() => {
    const g = new THREE.ConeGeometry(0.34, 1.25, 6);
    g.translate(0, 0.62, 0);
    return g;
  }, []);
  const leafRef = useRef<THREE.InstancedMesh>(null);
  const pineRef = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const c = new THREE.Color();
    const fill = (mesh: THREE.InstancedMesh | null, list: typeof land.trees, a: string, b: string) => {
      if (!mesh) return;
      list.forEach((t, i) => {
        p.set(t.x, t.y - 0.5, t.z);
        s.setScalar(t.s);
        m.compose(p, q, s);
        mesh.setMatrixAt(i, m);
        mesh.setColorAt(i, c.set(a).lerp(new THREE.Color(b), t.shade));
      });
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    };
    fill(leafRef.current, leafy, "#2f5220", "#6f7a22");
    fill(pineRef.current, pines, "#21401b", "#3f5a20");
  }, [land, leafy, pines]);
  return (
    <group>
      <mesh geometry={geo}>
        <meshLambertMaterial vertexColors />
      </mesh>
      <mesh geometry={crag}>
        <meshLambertMaterial vertexColors flatShading />
      </mesh>
      <instancedMesh ref={leafRef} args={[leafGeo, undefined, leafy.length]} frustumCulled={false}>
        <meshLambertMaterial flatShading />
      </instancedMesh>
      <instancedMesh ref={pineRef} args={[pineGeo, undefined, pines.length]} frustumCulled={false}>
        <meshLambertMaterial flatShading />
      </instancedMesh>
      {/* The sea far below (same sea level as the island). */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, SEA_Y - land.top, 0]}>
        <circleGeometry args={[4400, 48]} />
        <meshBasicMaterial color="#ffd191" fog={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

/** The rock under his raised foot: placed under the left boot once the pose has settled. */
function FootRock() {
  const ref = useRef<THREE.Mesh>(null);
  const geo = useMemo(() => {
    const g = boulder(9, true);
    g.scale(0.34, 0.75, 0.3);
    // Flattened top sits at y = 0.495; move it to y = 0 so the group's position is the top of the rock.
    g.translate(0, -0.495, 0);
    return tint(g, [0.46, 0.32, 0.22], 19);
  }, []);
  const { scene } = useThree();
  const frames = useRef(0);
  const v = useRef(new THREE.Vector3());
  useFrame(() => {
    if (frames.current > 40 || !ref.current) return;
    frames.current++;
    const boot = scene.getObjectByName("nhBoot0");
    if (!boot) return;
    boot.getWorldPosition(v.current);
    ref.current.position.set(v.current.x, v.current.y - 0.075, v.current.z);
    ref.current.visible = true;
  });
  return (
    <mesh ref={ref} geometry={geo} visible={false}>
      <meshLambertMaterial vertexColors flatShading />
    </mesh>
  );
}

/** Keep the shared hero state in the summit pose while the title shows (restored on leaving). */
function HeroState() {
  useEffect(() => {
    const keep = { holding: live.holding, hasSword: live.hasSword, hasShield: live.hasShield, itemsAway: live.itemsAway, hat: live.hat, flowerHat: live.flowerHat, blade: live.blade };
    live.titlePose = true;
    return () => {
      live.titlePose = false;
      live.holding = keep.holding;
      live.hasSword = keep.hasSword;
      live.hasShield = keep.hasShield;
      live.itemsAway = keep.itemsAway;
      live.hat = keep.hat;
      live.flowerHat = keep.flowerHat;
      live.blade = keep.blade;
    };
  }, []);
  useFrame(() => {
    live.titlePose = true;
    live.mounted = false;
    live.speed = 0;
    live.rolling = false;
    live.swinging = false;
    live.charging = false;
    live.spinning = false;
    live.ocarina = false;
    live.heldRock = false;
    live.heldWood = false;
    live.getItem = null;
    live.hasSword = true;
    live.hasShield = false;
    live.holding = "sword";
    live.itemsAway = false;
    // NUM-88: plain starting sword, no festival hat / mask from the last file
    live.hat = null;
    live.flowerHat = false;
    live.blade = "steel";
  });
  return null;
}

/** Camera: a slow push-in toward the framing, like the painting's opening. */
function Aim({ onReady }: { onReady?: () => void }) {
  const { camera } = useThree();
  const view = useMemo(() => {
    const top = titleGround(TITLE_PEAK.x, TITLE_PEAK.z);
    return titleCamera((x, z) => titleGround(TITLE_PEAK.x + x, TITLE_PEAK.z + z) - top);
  }, []);
  const t = useRef(0);
  const frames = useRef(0);
  useFrame((_, dt) => {
    t.current += Math.min(0.1, dt);
    const u = Math.min(1, t.current / 16);
    const k = 1 + 0.14 * (1 - (1 - u) * (1 - u) * (1 - u));
    const push = 1.14 / k;
    const { cam, aim } = view;
    camera.position.set(cam.x * push, cam.y + (push - 1) * 0.6, cam.z * push);
    camera.lookAt(aim.x, aim.y, aim.z);
    frames.current++;
    if (frames.current === 4) onReady?.();
  });
  return null;
}

/** A soft round glow texture (drawn once) for the sun and its halo. */
function glowTex(stops: [number, string][]) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [o, col] of stops) rg.addColorStop(o, col);
  g.fillStyle = rg;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The low sun: a bright disc and a wide warm halo, placed along the sun direction just inside the sky. */
function Sun() {
  const view = useMemo(() => titleCamera(() => 0), []);
  const disc = useMemo(() => glowTex([[0, "rgba(255,250,228,1)"], [0.42, "rgba(255,240,190,1)"], [0.55, "rgba(255,214,140,0.55)"], [1, "rgba(255,190,120,0)"]]), []);
  const halo = useMemo(() => glowTex([[0, "rgba(255,232,170,1)"], [0.2, "rgba(255,206,130,0.6)"], [0.55, "rgba(255,176,110,0.2)"], [1, "rgba(255,160,100,0)"]]), []);
  useEffect(() => () => (disc.dispose(), halo.dispose()), [disc, halo]);
  const s = view.sun;
  const R = 4200;
  return (
    <group position={[s.x * R, s.y * R, s.z * R]}>
      <sprite scale={[2600, 2600, 1]} renderOrder={0}>
        <spriteMaterial map={halo} fog={false} depthWrite={false} transparent toneMapped={false} />
      </sprite>
      <sprite scale={[520, 520, 1]} renderOrder={0}>
        <spriteMaterial map={disc} fog={false} depthWrite={false} transparent toneMapped={false} />
      </sprite>
    </group>
  );
}

function Sky() {
  const view = useMemo(() => titleCamera(() => 0), []);
  const tex = useMemo(() => paintSky(view.sun), [view]);
  useEffect(() => () => tex.dispose(), [tex]);
  return (
    <mesh renderOrder={-1}>
      <sphereGeometry args={[4600, 48, 24]} />
      <meshBasicMaterial map={tex} side={THREE.BackSide} fog={false} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

function Lights() {
  const view = useMemo(() => titleCamera(() => 0), []);
  const s = view.sun;
  return (
    <>
      <hemisphereLight args={[PAINT_GRADE.sky, PAINT_GRADE.gnd, 0.95]} />
      <ambientLight intensity={0.28} color="#ffd9b8" />
      <directionalLight position={[s.x * 100, Math.max(0.12, s.y) * 100, s.z * 100]} intensity={2.6} color={PEAK_SKY.sunLight} />
      {/* Warm bounce on his front from the camera side (the painting lights his face and shirt). */}
      <directionalLight position={[view.cam.x * 10, 8, view.cam.z * 10]} intensity={1.15} color="#ffd6a8" />
    </>
  );
}

/** The whole live title scene (canvas + painted finish). onReady fires once the first frames are drawn. */
export function TitlePeakScene({ onReady }: { onReady?: () => void }) {
  const low = getQuality() !== "high";
  return (
    <div className="absolute inset-0" data-testid="peak-live">
      <Canvas
        className="absolute inset-0"
        camera={{ fov: TITLE_VIEW.fov, near: 0.15, far: 6000, position: [4, 1, 1] }}
        dpr={low ? [1, 1.25] : [1, 1.75]}
        gl={{ antialias: !low, alpha: false, powerPreference: "default", preserveDrawingBuffer: false }}
      >
        <color attach="background" args={[PEAK_SKY.haze]} />
        <fog attach="fog" args={[PEAK_SKY.haze, 700, 4600]} />
        <Sky />
        <Sun />
        <Lights />
        <Land low={low} />
        <group rotation={[0, yawForCompass(TITLE_VIEW.hero), 0]}>
          {/* NUM-88: the title always shows the clean starting outfit, never the last file's outfits, goggles or masks.
              NUM-93 (Kal t1504u): and always the player's own hero look (preview = plain look) with the normal sword */}
          <FreshHero value={true}>
            <N64Hero preview />
          </FreshHero>
        </group>
        <FootRock />
        <HeroState />
        <Aim onReady={onReady} />
      </Canvas>
      <PainterlyFinish tier={low ? "low" : "high"} dungeon={false} />
      {/* NUM-93 TITLE_STORYBOOK (Kal t1504u): a warm golden storybook wash with a soft umber edge and a fine brush grain. */}
      <div aria-hidden data-testid="title-storybook-wash" className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(ellipse at 50% 38%, rgba(255,228,168,0.22) 0%, rgba(255,198,130,0.1) 46%, rgba(86,48,18,0.34) 100%)", mixBlendMode: "soft-light" }} />
      <div aria-hidden data-testid="title-brush-grain" className="pointer-events-none absolute inset-0" style={{ backgroundImage: "repeating-linear-gradient(118deg, rgba(255,238,205,0.06) 0 2px, rgba(110,70,30,0.05) 2px 5px), repeating-linear-gradient(28deg, rgba(255,250,235,0.04) 0 3px, rgba(90,60,30,0.035) 3px 7px)", mixBlendMode: "overlay" }} />
    </div>
  );
}
