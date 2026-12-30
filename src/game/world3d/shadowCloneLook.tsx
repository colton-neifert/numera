/**
 * NUM-155 PURPLE SHADOW CLONES (Kal, Dec 22: "all the creatures are all different, but they're like, purple, shadowy,
 * with like, they're on fire and it's all purple and it's like, smoky stuff" / "All of them are different, but they all
 * are the same exact color" / "Made by Malverak, he made the clones").
 *
 * Every enemy creature keeps its own shape and its own way of fighting, but shares ONE purple look: a shadowy
 * purple body (its own shading kept as light/dark purple), purple flames licking up over it, a glowing purple rim,
 * and soft purple smoke drifting up around it. Villagers, huntable animals, the hero and Player 2 are not touched,
 * and neither is King Malverak himself.
 */
import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "`react-three/fiber";
import * as THREE from "three";

/** Shared clock for every clone flame (one object, updated by any mounted clone). */
export const CLONE_TIME = { value: 0 };

const VERT_HEAD = "\nvarying vec3 vCloneP;";
const FRAG_HEAD = "\nvarying vec3 vCloneP;\nuniform float uCloneT;";
const VERT_BODY = "\nvCloneP = transformed;";

/** Body recolour: keep the creature's own light and dark, but all in the same purple. Runs on the linear colour. */
const RECOLOR = `
{
  float clL = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
  float clT = pow(clamp(clL, 0.0, 1.0), 0.55);
  vec3 clDark = vec3(0.022, 0.004, 0.060);
  vec3 clMid = vec3(0.30, 0.055, 0.74);
  vec3 clLit = vec3(0.70, 0.34, 1.00);
  vec3 clC = mix(clDark, clMid, smoothstep(0.0, 0.5, clT));
  clC = mix(clC, clLit, smoothstep(0.5, 1.0, clT));
  diffuseColor.rgb = clC;
}`;

/** Purple flames licking upward + a glowing purple rim. */
const FLAME_GLSL = `
{
  vec3 fp = vCloneP;
  float ft = uCloneT;
  float fn = sin(fp.x * 7.0 + ft * 1.7) * 0.5 + sin(fp.z * 6.0 - ft * 1.3 + fp.x * 2.0) * 0.3 + sin((fp.x + fp.z) * 11.0 + ft * 2.6) * 0.2;
  float tongue = sin(fp.y * 8.5 - ft * 5.2 + fn * 3.2) * 0.5 + 0.5;
  float lick = smoothstep(0.5, 0.97, tongue + fn * 0.22);
  float rise = smoothstep(-0.3, 0.7, fp.y);
  float fl = lick * (0.3 + 0.7 * rise);
  vec3 flameCol = mix(vec3(0.55, 0.06, 1.0), vec3(1.0, 0.55, 1.0), smoothstep(0.55, 1.0, tongue));
  float rimC = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 2.0);
`;

const patched = new WeakSet<THREE.Material>();

function isUiOrShadow(o: THREE.Object3D, m: THREE.Material): boolean {
  if ((o as THREE.Sprite).isSprite) return true; // awareness badges
  if ((o as THREE.Line).isLine || (o as THREE.Points).isPoints) return true;
  if (m.depthTest === false) return true; // health bars
  const mesh = o as THREE.Mesh;
  if (mesh.geometry && mesh.geometry.type === "CircleGeometry" && m.transparent) return true; // ground blob
  return false;
}

/** Patch one material in place (callers pass materials owned by the enemy, or clones). */
export function shadowCloneMaterial<T extends THREE.Material>(m: T): T {
  if (patched.has(m)) return m;
  patched.add(m);
  const anyM = m as unknown as { isMeshBasicMaterial?: boolean; isShaderMaterial?: boolean };
  if (anyM.isShaderMaterial) return m;
  const prev = m.onBeforeCompile;
  const prevKey = m.customProgramCacheKey;
  const basic = Boolean(anyM.isMeshBasicMaterial);
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r);
    sh.uniforms.uCloneT = CLONE_TIME;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>" + VERT_HEAD)
      .replace("#include <begin_vertex>", "#include <begin_vertex>" + VERT_BODY);
    let fs = sh.fragmentShader.replace("#include <common>", "#include <common>" + FRAG_HEAD);
    fs = fs.replace("#include <color_fragment>", "#include <color_fragment>\n" + RECOLOR);
    const hasEmis = !basic && fs.includes("#include <emissivemap_fragment>");
    const flame =
      FLAME_GLSL +
      (hasEmis
        ? "  totalEmissiveRadiance += flameCol * fl * 0.7 + vec3(0.62, 0.22, 1.0) * rimC * 0.5;\n}"
        : "  diffuseColor.rgb += flameCol * fl * 0.55 + vec3(0.62, 0.22, 1.0) * rimC * 0.45;\n}");
    if (hasEmis) fs = fs.replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n" + flame);
    else fs = fs.replace("#include <color_fragment>", "#include <color_fragment>\n" + flame);
    sh.fragmentShader = fs;
  };
  m.customProgramCacheKey = () => (prevKey ? prevKey.call(m) : "") + "|num155-shadow-clone";
  m.needsUpdate = true;
  return m;
}

const cloneOf = new WeakMap<THREE.Material, THREE.Material>();
function ownedClone(m: THREE.Material): THREE.Material {
  let c = cloneOf.get(m);
  if (!c) {
    c = shadowCloneMaterial(m.clone());
    cloneOf.set(m, c);
  }
  return c;
}

/**
 * Recolour every mesh under root. own = the materials belong to this enemy alone, so patch them in place
 * (code that recolours them later, like char / hit flash, keeps working). Otherwise swap in a cached clone so
 * shared materials (villagers, hero gear, sticks) never change.
 */
export function applyShadowClone(root: THREE.Object3D, own = false) {
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.material || o.userData.num155Smoke) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    if (mats.some((m) => isUiOrShadow(o, m))) return;
    if (own) {
      for (const m of mats) shadowCloneMaterial(m);
    } else {
      const out = mats.map((m) => (patched.has(m) ? m : ownedClone(m)));
      mesh.material = Array.isArray(mesh.material) ? out : out[0]!;
    }
  });
}

let smokeTex: THREE.Texture | null = null;
function getSmokeTex(): THREE.Texture {
  if (smokeTex) return smokeTex;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  grd.addColorStop(0, "rgba(255,255,255,0.95)");
  grd.addColorStop(0.45, "rgba(255,255,255,0.45)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  smokeTex = new THREE.CanvasTexture(c);
  return smokeTex;
}

const SMOKE_N = 7;
const SMOKE_COLS = ["#8a3cff", "#a85cff", "#6a22d8", "#b070ff"];

/** Soft purple smoke puffs that drift up around the creature and fade, then start again at its feet. */
export function ShadowSmoke({ radius = 0.55, height = 1.6 }: { radius?: number; height?: number }) {
  const refs = useRef<(THREE.Sprite | null)[]>([]);
  const seeds = useMemo(
    () => Array.from({ length: SMOKE_N }, (_, i) => ({ a: (i / SMOKE_N) * Math.PI * 2 + i * 0.7, ph: (i * 0.37) % 1, sp: 0.32 + ((i * 53) % 7) / 28, r: 0.75 + ((i * 31) % 5) / 10 })),
    [],
  );
  const mats = useMemo(
    () => seeds.map((_, i) => new THREE.SpriteMaterial({ map: getSmokeTex(), color: SMOKE_COLS[i % SMOKE_COLS.length], transparent: true, opacity: 0.5, depthWrite: false, fog: true })),
    [seeds],
  );
  useEffect(() => () => mats.forEach((m) => m.dispose()), [mats]);
  useFrame(({ clock }) => {
    CLONE_TIME.value = clock.elapsedTime;
    const t = clock.elapsedTime;
    for (let i = 0; i < SMOKE_N; i++) {
      const s = refs.current[i];
      if (!s) continue;
      const sd = seeds[i]!;
      const u = (t * sd.sp + sd.ph) % 1; // 0 at the feet, 1 at the top
      const a = sd.a + t * 0.6 + u * 1.2;
      const rr = radius * sd.r * (0.9 + u * 0.5);
      s.position.set(Math.cos(a) * rr, 0.1 + u * height, Math.sin(a) * rr);
      mats[i]!.opacity = 0.55 * Math.sin(Math.PI * u);
      const sc = radius * (0.55 + u * 0.9);
      s.scale.set(sc, sc, 1);
    }
  });
  return (
    <group userData={{ num155Smoke: true }}>
      {seeds.map((_, i) => (
        <sprite key={i} ref={(o) => { refs.current[i] = o; }} material={mats[i]} userData={{ num155Smoke: true }} renderOrder={3} />
      ))}
    </group>
  );
}

/**
 * Wrap an enemy: recolours it to the shared purple shadow-clone look and adds purple smoke.
 * enabled=false leaves it alone (King Malverak).
 */
export function ShadowClone({ children, own = false, enabled = true, radius = 0.55, height = 1.6, smoke = true }: { children: ReactNode; own?: boolean; enabled?: boolean; radius?: number; height?: number; smoke?: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const tick = useRef(0);
  useFrame(({ clock }) => {
    CLONE_TIME.value = clock.elapsedTime;
    if (!enabled) return;
    // re-check now and then: parts and materials can swap (flash materials, weapons drawn later)
    if (tick.current++ % 10 !== 0) return;
    if (ref.current) applyShadowClone(ref.current, own);
  });
  if (!enabled) return <>{children}</>;
  return (
    <group ref={ref}>
      {children}
      {smoke ? <ShadowSmoke radius={radius} height={height} /> : null}
    </group>
  );
}
