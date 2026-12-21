import * as THREE from "three";
import { atmo, NIGHT_COOL } from "./lush/atmo";

export type MatKind =
  | "skin"
  | "eye"
  | "hair"
  | "cloth"
  | "leather"
  | "metal"
  | "wood"
  | "bark"
  | "leaf"
  | "grass"
  | "flower"
  | "dirt"
  | "stone"
  | "plaster"
  | "shingle"
  | "scale"
  | "wool"
  | "water"
  | "mountain"
  | "default";

type KindTune = {
  roughness: number;
  metalness: number;
  env: number;
  emit?: number;
  sheen?: number;
};

const TUNE: Record<MatKind, KindTune> = {
  skin: { roughness: 0.68, metalness: 0, env: 0.18 },
  eye: { roughness: 0.16, metalness: 0.12, env: 0.55 },
  hair: { roughness: 0.96, metalness: 0, env: 0 },
  cloth: { roughness: 0.88, metalness: 0, env: 0.12 },
  leather: { roughness: 0.5, metalness: 0.05, env: 0.22 },
  metal: { roughness: 0.26, metalness: 0.78, env: 0.85 },
  wood: { roughness: 0.72, metalness: 0.02, env: 0.2 },
  bark: { roughness: 0.94, metalness: 0, env: 0.08 },
  leaf: { roughness: 0.48, metalness: 0, env: 0.28, emit: 0.14 },
  grass: { roughness: 0.78, metalness: 0, env: 0.14, emit: 0.08 },
  flower: { roughness: 0.55, metalness: 0, env: 0.2 },
  dirt: { roughness: 0.95, metalness: 0, env: 0.06 },
  stone: { roughness: 0.9, metalness: 0.04, env: 0.12 },
  plaster: { roughness: 0.84, metalness: 0, env: 0.14 },
  shingle: { roughness: 0.78, metalness: 0.08, env: 0.16 },
  scale: { roughness: 0.42, metalness: 0.12, env: 0.35 },
  wool: { roughness: 0.96, metalness: 0, env: 0.08 },
  water: { roughness: 0.12, metalness: 0.22, env: 0.9 },
  mountain: { roughness: 0.88, metalness: 0, env: 0.2 },
  default: { roughness: 0.78, metalness: 0, env: 0.14 },
};

let noise: THREE.Texture | null = null;
let grain: THREE.Texture | null = null;
let streak: THREE.Texture | null = null;
let wool: THREE.Texture | null = null;
let nrmSoft: THREE.Texture | null = null;
let nrmRough: THREE.Texture | null = null;
let envCube: THREE.CubeTexture | null = null;

function hash(i: number) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function makeNoise(size: number, scale: number, seed: number, contrast = 1) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let v = 0;
      let amp = 1;
      let freq = scale;
      let tot = 0;
      for (let o = 0; o < 4; o++) {
        const nx = Math.floor((x * freq) / size);
        const ny = Math.floor((y * freq) / size);
        const fx = ((x * freq) / size) % 1;
        const fy = ((y * freq) / size) % 1;
        const i00 = hash(nx * 13 + ny * 47 + seed + o * 19);
        const i10 = hash((nx + 1) * 13 + ny * 47 + seed + o * 19);
        const i01 = hash(nx * 13 + (ny + 1) * 47 + seed + o * 19);
        const i11 = hash((nx + 1) * 13 + (ny + 1) * 47 + seed + o * 19);
        const ux = fx * fx * (3 - 2 * fx);
        const uy = fy * fy * (3 - 2 * fy);
        const a = i00 + (i10 - i00) * ux;
        const b = i01 + (i11 - i01) * ux;
        v += (a + (b - a) * uy) * amp;
        tot += amp;
        amp *= 0.5;
        freq *= 2;
      }
      v = (v / tot - 0.5) * contrast + 0.5;
      v = Math.max(0, Math.min(1, v));
      const n = Math.round(v * 255);
      const i = (y * size + x) * 4;
      d[i] = n;
      d[i + 1] = n;
      d[i + 2] = n;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function makeStreak(size: number) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  const d = img.data;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = 0.42 + hash(Math.floor(x * 0.35) * 17 + Math.floor(y * 3.2) * 9) * 0.35 + hash(x * 0.08 + y * 2.4) * 0.2;
      const n = Math.round(Math.max(0, Math.min(1, v)) * 255);
      const i = (y * size + x) * 4;
      d[i] = n;
      d[i + 1] = n;
      d[i + 2] = n;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return c;
}

function makeWool(size: number) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#c8c0b4";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 90; i++) {
    const x = hash(i * 3.1) * size;
    const y = hash(i * 7.7) * size;
    const r = 6 + hash(i * 11) * 14;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, "rgba(250,246,238,0.85)");
    g.addColorStop(1, "rgba(180,168,150,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

function canvasToTex(c: HTMLCanvasElement, repeat = 2, srgb = false) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.needsUpdate = true;
  return t;
}

function heightToNormal(src: HTMLCanvasElement, strength = 2.4) {
  const size = src.width;
  const ctx = src.getContext("2d")!;
  const srcData = ctx.getImageData(0, 0, size, size).data;
  const out = document.createElement("canvas");
  out.width = out.height = size;
  const octx = out.getContext("2d")!;
  const img = octx.createImageData(size, size);
  const d = img.data;
  const at = (x: number, y: number) => {
    const i = (((y + size) % size) * size + ((x + size) % size)) * 4;
    return srcData[i]! / 255;
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      let nx = -dx;
      let ny = -dy;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;
      const i = (y * size + x) * 4;
      d[i] = Math.round((nx * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  return canvasToTex(out, 2, false);
}

function ensureMaps() {
  if (typeof document === "undefined") return;
  if (noise) return;
  const n = makeNoise(128, 6, 4, 1.15);
  const g = makeNoise(128, 18, 9, 0.7);
  const s = makeStreak(128);
  noise = canvasToTex(n, 3);
  grain = canvasToTex(g, 4);
  streak = canvasToTex(s, 2);
  wool = canvasToTex(makeWool(128), 2, true);
  nrmSoft = heightToNormal(g, 1.3);
  nrmRough = heightToNormal(n, 3.2);
}

function mapsFor(kind: MatKind): {
  map?: THREE.Texture | null;
  roughnessMap?: THREE.Texture | null;
  normalMap?: THREE.Texture | null;
  aoMap?: THREE.Texture | null;
  normalScale?: THREE.Vector2;
} {
  ensureMaps();
  switch (kind) {
    case "skin":
      return { roughnessMap: grain, normalMap: nrmSoft, normalScale: new THREE.Vector2(0.18, 0.18) };
    case "hair":
      return {};
    case "cloth":
      return { roughnessMap: grain, normalMap: nrmSoft, normalScale: new THREE.Vector2(0.22, 0.22) };
    case "leather":
      return { roughnessMap: noise, normalMap: nrmSoft, normalScale: new THREE.Vector2(0.4, 0.4) };
    case "wood":
    case "bark":
      return { roughnessMap: streak, normalMap: nrmRough, aoMap: streak, normalScale: new THREE.Vector2(0.7, 0.85) };
    case "leaf":
    case "grass":
      return { roughnessMap: grain, normalMap: nrmSoft, normalScale: new THREE.Vector2(0.35, 0.35) };
    case "stone":
    case "mountain":
    case "dirt":
      return { roughnessMap: noise, normalMap: nrmRough, aoMap: noise, normalScale: new THREE.Vector2(0.65, 0.65) };
    case "plaster":
      return { roughnessMap: grain, normalMap: nrmSoft, normalScale: new THREE.Vector2(0.28, 0.28) };
    case "shingle":
      return { roughnessMap: noise, normalMap: nrmRough, normalScale: new THREE.Vector2(0.45, 0.45) };
    case "scale":
      return { roughnessMap: noise, normalMap: nrmSoft, normalScale: new THREE.Vector2(0.55, 0.4) };
    case "wool":
      return { map: wool, roughnessMap: noise, normalMap: nrmSoft, normalScale: new THREE.Vector2(0.22, 0.22) };
    case "water":
      return { roughnessMap: grain, normalMap: nrmSoft, normalScale: new THREE.Vector2(0.2, 0.2) };
    case "metal":
      return { roughnessMap: grain, normalMap: nrmSoft, normalScale: new THREE.Vector2(0.12, 0.12) };
    case "eye":
      return {};
    default:
      return { roughnessMap: grain, normalMap: nrmSoft, normalScale: new THREE.Vector2(0.2, 0.2) };
  }
}

export function getStoryEnv() {
  if (envCube) return envCube;
  if (typeof document === "undefined") return null;
  const mk = (top: string, bot: string) => {
    const c = document.createElement("canvas");
    c.width = c.height = 32;
    const g = c.getContext("2d")!;
    const grd = g.createLinearGradient(0, 0, 0, 32);
    grd.addColorStop(0, top);
    grd.addColorStop(0.55, "#e8c090");
    grd.addColorStop(1, bot);
    g.fillStyle = grd;
    g.fillRect(0, 0, 32, 32);
    return c;
  };
  const cube = new THREE.CubeTexture();
  cube.images = [
    mk("#f4d8a8", "#8a6a40"),
    mk("#f0d0a0", "#7a5a38"),
    mk("#fff0d0", "#f0d4a0"),
    mk("#6a5a38", "#4a3a28"),
    mk("#f2d4a4", "#84643c"),
    mk("#efd0a0", "#7e5e3a"),
  ];
  cube.colorSpace = THREE.SRGBColorSpace;
  cube.needsUpdate = true;
  envCube = cube;
  return cube;
}

const rimKey = () => "lush-rim";

/** Fresnel rim tinted by the sun, strongest on the side of the body that faces it. */
function rimPatch(sh: { uniforms: Record<string, { value: unknown }>; fragmentShader: string }) {
  sh.uniforms.uLushSun = { value: atmo.sunDir };
  sh.uniforms.uLushSunCol = { value: atmo.sunColor };
  sh.uniforms.uLushRim = RIM_AMOUNT;
  sh.fragmentShader = sh.fragmentShader
    .replace("#include <common>", "#include <common>\nuniform vec3 uLushSun; uniform vec3 uLushSunCol; uniform float uLushRim;")
    .replace(
      "#include <emissivemap_fragment>",
      `#include <emissivemap_fragment>
      {
        vec3 lushN = normalize(normal);
        vec3 lushV = normalize(vViewPosition);
        float lushF = pow(max(0.0, 1.0 - max(dot(lushN, lushV), 0.0)), 2.4);
        vec3 lushS = normalize((viewMatrix * vec4(uLushSun, 0.0)).xyz);
        float lushSide = smoothstep(-0.35, 0.65, dot(lushN, lushS));
        totalEmissiveRadiance += (uLushSunCol * 0.62 + diffuseColor.rgb * 0.38) * lushF * lushSide * uLushRim;
        // A breath of bounce so shaded sides keep their colour instead of going grey.
        totalEmissiveRadiance += diffuseColor.rgb * 0.05 * uLushRim;
      }`,
    );
}

/** Run 161 HAIR_WIND: shared clock + strength for every hair material (HeroHair ticks it). */
export const HAIR_WIND = { t: { value: 0 }, amt: { value: 1 } };
if (typeof window !== "undefined") (window as unknown as { __hairWind?: unknown }).__hairWind = HAIR_WIND;

/**
 * Hair in the wind. Hair geometry lives in head space (skull centre (0,0.8,0.02), radii ~0.29/0.33/0.28), so a
 * vertex's distance off the skull tells how free it is: roots on the scalp stay put, lock tips stir, and hanging
 * hair (below the ears) swings most. The breeze blows along a fixed world direction turned into the head's frame,
 * with slow gusts and a quick flutter; the phase comes from the character's world position so a crowd never
 * moves in lockstep. Pure vertex math, no extra draw calls.
 */
function hairWindPatch(sh: { uniforms: Record<string, { value: unknown }>; vertexShader: string }) {
  sh.uniforms.uHairT = HAIR_WIND.t;
  sh.uniforms.uHairAmt = HAIR_WIND.amt;
  sh.vertexShader = sh.vertexShader
    .replace("#include <common>", "#include <common>\nuniform float uHairT; uniform float uHairAmt;")
    .replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      {
        vec3 hd = (transformed - vec3(0.0, 0.8, 0.02)) / vec3(0.292, 0.326, 0.278);
        float hFree = smoothstep(1.0, 1.28, length(hd));
        float hHang = 1.0 - smoothstep(0.3, 0.72, transformed.y);
        float hW = (hFree * 0.6 + hHang) * uHairAmt;
        vec3 hOrg = modelMatrix[3].xyz;
        float hPh = hOrg.x * 0.37 + hOrg.z * 0.53;
        float hGust = 0.55 + 0.45 * sin(uHairT * 0.9 + hPh) * sin(uHairT * 0.37 + hPh * 1.7);
        float hFl = sin(uHairT * 6.3 + hPh + transformed.y * 9.0 + transformed.x * 7.0);
        vec3 hWind = normalize(transpose(mat3(modelMatrix)) * vec3(0.8, 0.0, 0.6));
        vec3 hSide = normalize(cross(hWind, vec3(0.0, 1.0, 0.0)) + 1e-4);
        transformed += (hWind * (0.022 * hGust + 0.006 * hFl) + hSide * 0.008 * hFl) * hW
          + vec3(0.0, 0.004 * hFl * hW, 0.0);
      }`,
    );
}

/**
 * Run 161 CLIFF_FILL (Payton: tall BROWN textured cliffs like OoT): the canyon ring and big rock landforms went
 * near-black on the faces turned from the sun, so the field's walls read as a dark band. This adds a warm bounce
 * fill of the surface's own (textured, vertex-coloured) colour, strongest on the shaded side and fading on the
 * sunlit side, scaled by the same day/indoor dial as the rim (RIM_AMOUNT), so nights and caves stay dark.
 */
export function shadeFillPatch(amount = 0.42) {
  return (sh: { uniforms: Record<string, { value: unknown }>; fragmentShader: string }) => {
    sh.uniforms.uFillSun = { value: atmo.sunDir };
    sh.uniforms.uFillAmt = RIM_AMOUNT;
    sh.uniforms.uNightCool = NIGHT_COOL;
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uFillSun; uniform float uFillAmt; uniform float uNightCool;")
      .replace(
        "#include <color_fragment>",
        // Run 310: by moonlight stone loses its warm colour (cliffs read orange-brown at night before). Runs after the
        // rock body, which is inserted directly under the include.
        `#include <color_fragment>
        {
          float lumC = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(lumC) * vec3(0.72, 0.8, 0.98), uNightCool * 0.6);
        }`,
      )
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        {
          vec3 fS = normalize((viewMatrix * vec4(uFillSun, 0.0)).xyz);
          float fShade = 1.0 - smoothstep(-0.15, 0.55, dot(normalize(normal), fS));
          vec3 fC = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))) * vec3(0.6, 0.72, 1.0), uNightCool);
          totalEmissiveRadiance += fC * (0.08 + ${amount.toFixed(3)} * fShade) * uFillAmt;
        }`,
      );
  };
}

/** Shared dial for the rim strength; DayNight lowers it at night and indoors. */
export const RIM_AMOUNT = { value: 0.85 };


export function lamb(
  color: string,
  opts?: {
    kind?: MatKind;
    emissive?: string;
    emit?: number;
    map?: THREE.Texture | null;
    transparent?: boolean;
    opacity?: number;
    side?: THREE.Side;
    vertexColors?: boolean;
    flat?: boolean;
    /** Characters: warm rim from the low sun plus a soft wrap, the key-art "lit from behind" look. */
    rim?: boolean;
    /** Run 161: hair locks stir in the wind (vertex sway weighted by distance off the scalp and hang). */
    wind?: boolean;
  },
) {
  const kind = opts?.kind ?? "default";
  const t = TUNE[kind];
  ensureMaps();
  const emitCol = opts?.emissive ?? (t.emit ? color : "#000000");
  const emitAmt = opts?.emit ?? t.emit ?? 0;
  const shiny = kind === "metal" || kind === "water" || kind === "eye";
  const common = {
    color,
    map: opts?.map ?? (kind === "wool" ? wool : null),
    emissive: emitCol,
    emissiveIntensity: emitAmt,
    transparent: opts?.transparent ?? kind === "water",
    opacity: opts?.opacity ?? (kind === "water" ? 0.78 : 1),
    side: opts?.side ?? (kind === "leaf" ? THREE.DoubleSide : THREE.FrontSide),
    vertexColors: opts?.vertexColors ?? false,
    fog: true,
    depthWrite: opts?.transparent ? false : kind !== "water",
  };
  const rim = opts?.wind
    ? {
        onBeforeCompile: (sh: Parameters<typeof rimPatch>[0] & { vertexShader: string }) => {
          if (opts?.rim) rimPatch(sh);
          hairWindPatch(sh);
        },
        customProgramCacheKey: () => (opts?.rim ? "lush-rim-hairwind" : "lush-hairwind"),
      }
    : opts?.rim
      ? { onBeforeCompile: rimPatch, customProgramCacheKey: rimKey }
      : null;
  if (shiny) {
    return (
      <meshPhongMaterial
        {...common}
        {...rim}
        specular={kind === "water" ? "#9ec8e8" : kind === "eye" ? "#ffffff" : "#c8d0dc"}
        shininess={kind === "water" ? 64 : kind === "eye" ? 90 : 36}
        flatShading={false}
      />
    );
  }
  return (
    <meshLambertMaterial {...common} {...rim} flatShading={opts?.flat ?? false} />
  );
}

export function GroundBlob({ radius = 0.42, opacity = 0.3, y = 0.03 }: { radius?: number; opacity?: number; y?: number }) {
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, y, 0]} renderOrder={-1}>
      <circleGeometry args={[radius, 14]} />
      <meshBasicMaterial color="#1a140c" transparent opacity={opacity} depthWrite={false} />
    </mesh>
  );
}

/** Chunky repeating field pattern. Vertex color supplies the green or the dirt. */
export function ootFieldTex() {
  const c = document.createElement("canvas");
  c.width = c.height = 32;
  const g = c.getContext("2d");
  if (!g) return null;
  g.fillStyle = "#cfcfcf";
  g.fillRect(0, 0, 32, 32);
  const blot = (x: number, y: number, w: number, h: number, col: string) => {
    g.fillStyle = col;
    g.fillRect(x, y, w, h);
  };
  blot(1, 2, 7, 5, "#8e8e8e");
  blot(12, 6, 8, 4, "#f0f0f0");
  blot(22, 16, 8, 7, "#9a9a9a");
  blot(4, 18, 6, 7, "#f4f4f4");
  blot(16, 1, 5, 4, "#b4b4b4");
  blot(7, 11, 4, 3, "#7a7a7a");
  blot(24, 4, 5, 3, "#e4e4e4");
  blot(14, 22, 6, 5, "#a8a8a8");
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
