/**
 * NUM-138 (Kal t1897u: "fix the shadow to be like in real life now and not just be a circle under you").
 * The hero's ground shadow used to be GroundBlob: a flat 14-sided dark disc (r 0.5) under his boots.
 * Now his real shape is drawn from the sun's point of view into a small mask, softened, and laid on the ground
 * under him. When the sun's own shadow map already casts his shadow, that real shadow is used instead.
 */
import { useEffect, useMemo, useRef, type RefObject } from "react";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { atmo } from "./lush/atmo";
import { heightAt } from "./field";
import { live } from "./live";

const MASK = 256;
/** Half-size (m) of the square the sun camera sees around the hero. */
const VIEW_HALF = 2.6;
const GLIDE_VIEW_HALF = 3.4;
/** Half-size (m) of the ground patch that shows the shadow. */
const PATCH_HALF = 7;
const SHADOW_LAYER = 9;
const BASE_OPACITY = 0.42;
export const HERO_SHADOW_LIFT = 0.04;
/** Longest shadow per metre of height (about 4.6 m for a 2 m hero). */
export const HERO_SHADOW_MAX_RATIO = 2.3;

function clamp01(x: number) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}
function smooth(a: number, b: number, x: number) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

/** Opacity of the hero's silhouette shadow: full by day on the ground, gone at night and high in the air. */
export function heroCastOpacity(dusk: number, airHeight: number, indoor: boolean): number {
  const air = 1 - smooth(0.2, 10, Math.max(0, airHeight));
  if (indoor) return BASE_OPACITY * 0.55 * air;
  const day = 1 - smooth(0.3, 1, dusk);
  return BASE_OPACITY * day * air;
}

/** Horizontal shadow distance per metre of height, capped when the sun is low. */
export function heroShadowRatio(sunX: number, sunY: number, sunZ: number, indoor = false): number {
  const horizontal = Math.hypot(sunX, sunZ);
  if (horizontal < 1e-6) return 0;
  if (sunY <= 0) return indoor ? 0.25 : HERO_SHADOW_MAX_RATIO;
  const ratio = horizontal / sunY;
  return Math.min(ratio, indoor ? 0.25 : HERO_SHADOW_MAX_RATIO);
}

export type HeroShadowPlacement = { x: number; z: number; dirX: number; dirZ: number; ratio: number };

/** Centre the ground patch between the hero's feet and the tip of his shadow. Writes into a reused object. */
export function heroShadowPlacement(
  out: HeroShadowPlacement,
  bodyX: number,
  bodyZ: number,
  bodyHeight: number,
  sunX: number,
  sunY: number,
  sunZ: number,
  indoor = false,
): HeroShadowPlacement {
  const horizontal = Math.hypot(sunX, sunZ);
  const ratio = heroShadowRatio(sunX, sunY, sunZ, indoor);
  out.dirX = horizontal < 1e-6 ? 0 : -sunX / horizontal;
  out.dirZ = horizontal < 1e-6 ? 0 : -sunZ / horizontal;
  out.ratio = ratio;
  const h = Math.max(0, bodyHeight);
  out.x = bodyX + out.dirX * ratio * h;
  out.z = bodyZ + out.dirZ * ratio * h;
  return out;
}

/** True when the renderer and the sun already cast a real shadow from the hero. */
export function heroHasRealShadow(rendererShadows: boolean, sunVisible: boolean, sunCasts: boolean, heroCasts: boolean): boolean {
  return rendererShadows && sunVisible && sunCasts && heroCasts;
}

const MASK_VERT = [
  "#include <common>",
  "#include <morphtarget_pars_vertex>",
  "#include <skinning_pars_vertex>",
  "void main() {",
  "  #include <skinbase_vertex>",
  "  #include <begin_vertex>",
  "  #include <morphtarget_vertex>",
  "  #include <skinning_vertex>",
  "  vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);",
  "  gl_Position = projectionMatrix * mvPosition;",
  "}",
].join("\n");
const MASK_FRAG = "void main() { gl_FragColor = vec4(1.0); }";

const BLUR_VERT = ["varying vec2 vUv;", "void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }"].join("\n");
const BLUR_FRAG = [
  "uniform sampler2D tSrc;",
  "uniform vec2 uDir;",
  "varying vec2 vUv;",
  "void main() {",
  "  float a = texture2D(tSrc, vUv).a * 0.227027;",
  "  a += texture2D(tSrc, vUv + uDir * 1.3846153846).a * 0.3162162162;",
  "  a += texture2D(tSrc, vUv - uDir * 1.3846153846).a * 0.3162162162;",
  "  a += texture2D(tSrc, vUv + uDir * 3.2307692308).a * 0.0702702703;",
  "  a += texture2D(tSrc, vUv - uDir * 3.2307692308).a * 0.0702702703;",
  "  gl_FragColor = vec4(a, a, a, a);",
  "}",
].join("\n");

const GROUND_VERT = [
  "varying vec3 vWorld;",
  "varying vec2 vPatch;",
  "void main() {",
  "  vec4 w = modelMatrix * vec4(position, 1.0);",
  "  vWorld = w.xyz;",
  "  vPatch = position.xy / " + PATCH_HALF.toFixed(1) + ";",
  "  gl_Position = projectionMatrix * viewMatrix * w;",
  "}",
].join("\n");
const GROUND_FRAG = [
  "uniform sampler2D tMask;",
  "uniform mat4 uLightVP;",
  "uniform float uOpacity;",
  "varying vec3 vWorld;",
  "varying vec2 vPatch;",
  "void main() {",
  "  vec4 lp = uLightVP * vec4(vWorld, 1.0);",
  "  vec2 uv = lp.xy / lp.w * 0.5 + 0.5;",
  "  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) discard;",
  "  float a = texture2D(tMask, uv).a;",
  "  vec2 d = abs(vPatch);",
  "  float edge = 1.0 - smoothstep(0.8, 1.0, max(d.x, d.y));",
  "  vec2 m = min(uv, 1.0 - uv);",
  "  edge *= smoothstep(0.0, 0.04, min(m.x, m.y));",
  "  a *= uOpacity * edge;",
  "  if (a < 0.004) discard;",
  "  gl_FragColor = vec4(0.07, 0.055, 0.035, a);",
  "  #include <tonemapping_fragment>",
  "  #include <colorspace_fragment>",
  "}",
].join("\n");

const NO_CHILDREN: THREE.Object3D[] = [];
function noRaycast() {}

type SceneHook = THREE.Scene["onBeforeRender"];
type Registry = {
  previous: SceneHook;
  hook: SceneHook;
  updates: Array<(renderer: THREE.WebGLRenderer) => void>;
  lights: THREE.DirectionalLight[];
  scanLights: (o: THREE.Object3D) => void;
  lightScans: number;
  childCount: number;
};
const registries = new WeakMap<THREE.Scene, Registry>();

/**
 * Run just before the scene is drawn: every movement and animation callback has finished by then, including in
 * story scenes and cutscenes that render earlier in the frame than the main world.
 */
function subscribe(scene: THREE.Scene, update: (renderer: THREE.WebGLRenderer) => void) {
  let reg = registries.get(scene);
  if (!reg) {
    const created: Registry = {
      previous: scene.onBeforeRender,
      hook: scene.onBeforeRender,
      updates: [],
      lights: [],
      scanLights: () => {},
      lightScans: 0,
      childCount: -1,
    };
    created.scanLights = (o) => {
      if ((o as THREE.DirectionalLight).isDirectionalLight) created.lights.push(o as THREE.DirectionalLight);
    };
    created.hook = function (this: THREE.Object3D, renderer: THREE.WebGLRenderer, s: THREE.Scene, camera: THREE.Camera, geometry: THREE.BufferGeometry, material: THREE.Material, group: THREE.Object3D) {
      created.previous.call(this, renderer as never, s as never, camera as never, geometry as never, material as never, group as never);
      for (let i = 0; i < created.updates.length; i++) created.updates[i]!(renderer);
    } as SceneHook;
    scene.onBeforeRender = created.hook;
    registries.set(scene, created);
    reg = created;
  }
  const current = reg;
  current.updates.push(update);
  return {
    reg: current,
    unsubscribe() {
      const i = current.updates.indexOf(update);
      if (i >= 0) current.updates.splice(i, 1);
      if (current.updates.length === 0) {
        if (scene.onBeforeRender === current.hook) scene.onBeforeRender = current.previous;
        registries.delete(scene);
      }
    },
  };
}

function visibleInScene(o: THREE.Object3D | null, scene: THREE.Scene) {
  let q = o;
  while (q) {
    if (!q.visible) return false;
    if (q === scene) return true;
    q = q.parent;
  }
  return false;
}

export function HeroCastShadow({ blob }: { blob: RefObject<THREE.Group | null> }) {
  const { scene } = useThree();
  const patch = useRef<THREE.Mesh>(null);

  const res = useMemo(() => {
    const opt = { depthBuffer: true, stencilBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    const mask = new THREE.WebGLRenderTarget(MASK, MASK, opt);
    const blur = new THREE.WebGLRenderTarget(MASK, MASK, opt);
    const maskMat = new THREE.ShaderMaterial({
      vertexShader: MASK_VERT,
      fragmentShader: MASK_FRAG,
      side: THREE.DoubleSide,
      blending: THREE.NoBlending,
    });
    const blurMat = new THREE.ShaderMaterial({
      vertexShader: BLUR_VERT,
      fragmentShader: BLUR_FRAG,
      uniforms: { tSrc: { value: null as THREE.Texture | null }, uDir: { value: new THREE.Vector2() } },
      depthTest: false,
      depthWrite: false,
      blending: THREE.NoBlending,
    });
    const groundMat = new THREE.ShaderMaterial({
      vertexShader: GROUND_VERT,
      fragmentShader: GROUND_FRAG,
      uniforms: {
        tMask: { value: mask.texture as THREE.Texture },
        uLightVP: { value: new THREE.Matrix4() },
        uOpacity: { value: BASE_OPACITY },
      },
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    });
    const lightCam = new THREE.OrthographicCamera(-VIEW_HALF, VIEW_HALF, VIEW_HALF, -VIEW_HALF, 0.1, 40);
    lightCam.layers.set(SHADOW_LAYER);
    // A separate scene with no background: only the hero's selected meshes are lent to it during the mask pass.
    const maskScene = new THREE.Scene();
    maskScene.background = null;
    maskScene.matrixWorldAutoUpdate = false;
    maskScene.overrideMaterial = maskMat;
    const quadScene = new THREE.Scene();
    const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blurMat);
    quad.frustumCulled = false;
    quadScene.add(quad);
    return { mask, blur, maskMat, blurMat, groundMat, lightCam, maskScene, quadScene, quadCam, quad };
  }, []);

  useEffect(() => {
    const tmp = {
      feet: new THREE.Vector3(),
      anchor: new THREE.Vector3(),
      sun: new THREE.Vector3(),
      light: new THREE.Vector3(),
      lightTarget: new THREE.Vector3(),
      centre: new THREE.Vector3(),
      casters: [] as THREE.Mesh[],
      savedMask: [] as number[],
      savedCull: [] as boolean[],
      savedChildren: [] as THREE.Object3D[][],
      clear: new THREE.Color(),
      viewport: new THREE.Vector4(),
      scissor: new THREE.Vector4(),
      placement: { x: 0, z: 0, dirX: 0, dirZ: 0, ratio: 0 } as HeroShadowPlacement,
      torso: null as THREE.Object3D | null,
      heroCasts: false,
      heroRoot: null as THREE.Object3D | null,
      blob: null as THREE.Object3D | null,
      draped: false,
      x: 0,
      z: 0,
      y: 0,
      onTerrain: false,
    };

    const collect = (o: THREE.Object3D) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || o.userData.heroShadowPatch) return;
      let q: THREE.Object3D | null = o;
      while (q && q !== tmp.heroRoot?.parent) {
        if (!q.visible || q === tmp.blob) return;
        q = q.parent;
      }
      if (m.castShadow) tmp.heroCasts = true;
      const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.Material | undefined;
      if (!mat || !mat.visible) return;
      if (mat.transparent && (mat.opacity < 0.5 || mat.blending === THREE.AdditiveBlending)) return;
      if (mat.colorWrite === false) return;
      tmp.casters.push(m);
    };

    const update = (gl: THREE.WebGLRenderer) => {
      const b = blob.current;
      const p = patch.current;
      if (!b || !p) return;
      const heroRoot = b.parent;
      if (!heroRoot) return;
      p.visible = false;
      if (!b.visible || !visibleInScene(heroRoot, scene)) return;

      const place = heroRoot.parent?.parent ?? heroRoot;
      place.getWorldPosition(tmp.feet);
      b.getWorldPosition(tmp.anchor);

      tmp.casters.length = 0;
      tmp.heroCasts = false;
      tmp.heroRoot = heroRoot;
      tmp.blob = b;
      heroRoot.traverse(collect);
      const casters = tmp.casters;
      if (casters.length === 0) return;

      // Find the sun without rescanning the whole world every frame.
      const lights = reg.lights;
      let stale = reg.lightScans === 0;
      if (!stale && reg.childCount !== scene.children.length) {
        reg.childCount = scene.children.length;
        // New top-level lights are usually direct children of the scene.
        for (let i = 0; i < scene.children.length; i++) {
          const c = scene.children[i]! as THREE.DirectionalLight;
          if (c.isDirectionalLight && !lights.includes(c)) lights.push(c);
        }
      }
      for (let i = 0; i < lights.length && !stale; i++) {
        let q: THREE.Object3D | null = lights[i]!;
        while (q && q !== scene) q = q.parent;
        if (!q) stale = true;
      }
      if (stale || (lights.length === 0 && reg.lightScans < 1)) {
        lights.length = 0;
        scene.traverse(reg.scanLights);
        reg.childCount = scene.children.length;
        reg.lightScans++;
      }

      let sunVisible = false;
      let sunCasts = false;
      if (gl.shadowMap.enabled && tmp.heroCasts) {
        for (let i = 0; i < lights.length; i++) {
          const l = lights[i]!;
          if (!l.castShadow || l.intensity <= 0 || !visibleInScene(l, scene)) continue;
          // Only the key light, which points the same way as the sun.
          l.getWorldPosition(tmp.light);
          l.target.getWorldPosition(tmp.lightTarget);
          tmp.light.sub(tmp.lightTarget).normalize();
          if (tmp.light.dot(atmo.sunDir) < 0.98) continue;
          sunVisible = true;
          sunCasts = true;
          break;
        }
      }
      if (heroHasRealShadow(gl.shadowMap.enabled, sunVisible, sunCasts, tmp.heroCasts)) {
        casters.length = 0;
        return;
      }

      const fx = tmp.anchor.x;
      const fz = tmp.anchor.z;
      const terrainY = heightAt(fx, fz);
      // The old blob group is pinned on the ground, also indoors and on bridges.
      let groundY = tmp.anchor.y;
      const airborne = !live.grounded || Boolean(live.hop);
      if (airborne && !live.mounted && !live.swim && !live.house && !live.climbing) groundY = tmp.anchor.y - 0.03;
      else if (!live.house && !live.dungeon && Math.abs(tmp.feet.y - terrainY) < 0.35) groundY = terrainY;
      let onTerrain = Math.abs(groundY - terrainY) < 0.35;
      if (live.house || live.dungeon) onTerrain = false;
      if (onTerrain) groundY = terrainY;
      const airH = live.mounted || live.swim || live.wildRide >= 0 ? 0 : Math.max(0, tmp.feet.y - groundY);

      const indoor = Boolean(live.house || live.dungeon || live.cave);
      let op = heroCastOpacity(atmo.dusk, airH, indoor);
      if (live.swim) op *= 0.45;
      if (place.userData.heroRoot) op *= clamp01(live.cineHeroAlpha ?? 1);
      if (op < 0.004) {
        casters.length = 0;
        return;
      }

      if (!tmp.torso || tmp.torso.parent === null) tmp.torso = heroRoot.getObjectByName("heroTorso") ?? null;
      if (tmp.torso && tmp.torso.parent) {
        tmp.torso.getWorldPosition(tmp.centre);
        tmp.centre.y += 0.3;
      } else {
        tmp.centre.set(tmp.feet.x, tmp.feet.y + 0.95, tmp.feet.z);
      }
      const gliding = live.gliding && !indoor;
      if (gliding) tmp.centre.y += 0.45;

      tmp.sun.copy(atmo.sunDir);
      if (tmp.sun.lengthSq() < 1e-6) tmp.sun.set(0.3, 0.8, 0.5);
      tmp.sun.normalize();
      const bodyHeight = Math.max(0, tmp.centre.y - groundY);
      const placement = heroShadowPlacement(
        tmp.placement,
        tmp.centre.x,
        tmp.centre.z,
        bodyHeight,
        tmp.sun.x,
        tmp.sun.y,
        tmp.sun.z,
        indoor,
      );
      const horizontal = Math.hypot(tmp.sun.x, tmp.sun.z);
      if (horizontal > 1e-6) {
        tmp.sun.set(-placement.dirX * placement.ratio, 1, -placement.dirZ * placement.ratio).normalize();
      } else {
        tmp.sun.set(0, 1, 0);
      }

      // Lift the whole patch: every vertex is HERO_SHADOW_LIFT above the surface beneath it.
      const cx = placement.x;
      const cz = placement.z;
      p.position.set(cx, groundY + HERO_SHADOW_LIFT, cz);
      p.rotation.set(-Math.PI / 2, 0, 0);
      p.updateMatrixWorld(true);
      if (!tmp.draped || tmp.x !== cx || tmp.z !== cz || tmp.y !== groundY || tmp.onTerrain !== onTerrain) {
        const pos = p.geometry.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          // rotation.x = -90deg: local (x, y) -> world (x, -y)
          const wx = cx + pos.getX(i);
          const wz = cz - pos.getY(i);
          pos.setZ(i, onTerrain ? heightAt(wx, wz) - groundY : 0);
        }
        pos.needsUpdate = true;
        tmp.draped = true;
        tmp.x = cx;
        tmp.z = cz;
        tmp.y = groundY;
        tmp.onTerrain = onTerrain;
      }

      const lc = res.lightCam;
      const half = gliding ? GLIDE_VIEW_HALF : VIEW_HALF;
      if (lc.top !== half) {
        lc.left = -half;
        lc.right = half;
        lc.top = half;
        lc.bottom = -half;
        lc.updateProjectionMatrix();
      }
      lc.position.copy(tmp.centre).addScaledVector(tmp.sun, 12);
      lc.up.set(0, 1, 0);
      if (Math.abs(tmp.sun.y) > 0.98) lc.up.set(0, 0, 1);
      lc.lookAt(tmp.centre);
      lc.updateMatrixWorld(true);
      lc.matrixWorldInverse.copy(lc.matrixWorld).invert();

      const prevRT = gl.getRenderTarget();
      const prevFace = gl.getActiveCubeFace();
      const prevMip = gl.getActiveMipmapLevel();
      const prevAutoClear = gl.autoClear;
      const prevOverride = scene.overrideMaterial;
      const prevShadowAuto = gl.shadowMap.autoUpdate;
      const prevShadowNeeded = gl.shadowMap.needsUpdate;
      const prevScissorTest = gl.getScissorTest();
      gl.getViewport(tmp.viewport);
      gl.getScissor(tmp.scissor);
      gl.getClearColor(tmp.clear);
      const prevAlpha = gl.getClearAlpha();

      try {
        for (let i = 0; i < casters.length; i++) {
          const m = casters[i]!;
          tmp.savedMask[i] = m.layers.mask;
          tmp.savedCull[i] = m.frustumCulled;
          tmp.savedChildren[i] = m.children;
          m.layers.set(SHADOW_LAYER);
          m.frustumCulled = false;
          // Draw this mesh alone; each visible child mesh is in the list itself.
          m.children = NO_CHILDREN;
          res.maskScene.children.push(m);
        }

        gl.shadowMap.autoUpdate = false;
        gl.shadowMap.needsUpdate = false;
        gl.setRenderTarget(res.mask);
        gl.setClearColor(0x000000, 0);
        gl.autoClear = true;
        gl.clear(true, true, false);
        gl.render(res.maskScene, lc);

        const softness = indoor ? 4.2 : 2.2 + 2.4 * smooth(0.2, 6, airH);
        const texel = softness / MASK;
        res.blurMat.uniforms.tSrc!.value = res.mask.texture;
        res.blurMat.uniforms.uDir!.value.set(texel, 0);
        gl.setRenderTarget(res.blur);
        gl.render(res.quadScene, res.quadCam);
        res.blurMat.uniforms.tSrc!.value = res.blur.texture;
        res.blurMat.uniforms.uDir!.value.set(0, texel);
        gl.setRenderTarget(res.mask);
        gl.render(res.quadScene, res.quadCam);
      } finally {
        for (let i = 0; i < res.maskScene.children.length; i++) {
          const m = casters[i]!;
          m.layers.mask = tmp.savedMask[i]!;
          m.frustumCulled = tmp.savedCull[i]!;
          m.children = tmp.savedChildren[i]!;
          }
        res.maskScene.children.length = 0;
        tmp.savedChildren.length = 0;
        casters.length = 0;
        gl.setRenderTarget(prevRT, prevFace, prevMip);
        gl.setClearColor(tmp.clear, prevAlpha);
        gl.autoClear = prevAutoClear;
        scene.overrideMaterial = prevOverride;
        gl.shadowMap.autoUpdate = prevShadowAuto;
        gl.shadowMap.needsUpdate = prevShadowNeeded;
        // Render targets hold their own viewport; restoring the canvas one is only needed for the canvas.
        if (prevRT === null) {
          gl.setViewport(tmp.viewport);
          gl.setScissor(tmp.scissor);
          gl.setScissorTest(prevScissorTest);
        }
      }

      (res.groundMat.uniforms.uLightVP!.value as THREE.Matrix4).multiplyMatrices(lc.projectionMatrix, lc.matrixWorldInverse);
      res.groundMat.uniforms.uOpacity!.value = op;
      p.visible = true;
    };

    const subscription = subscribe(scene, update);
    const reg = subscription.reg;
    // The callback only runs later, after reg has been assigned.
    return () => {
      subscription.unsubscribe();
      tmp.torso = null;
      tmp.heroRoot = null;
      tmp.blob = null;
      if (patch.current) patch.current.visible = false;
    };
  }, [blob, res, scene]);

  useEffect(
    () => () => {
      res.mask.dispose();
      res.blur.dispose();
      res.maskMat.dispose();
      res.blurMat.dispose();
      res.groundMat.dispose();
      res.quad.geometry.dispose();
    },
    [res],
  );

  return (
    <mesh
      ref={patch}
      visible={false}
      frustumCulled={false}
      renderOrder={-1}
      material={res.groundMat}
      raycast={noRaycast}
      userData={{ heroShadowPatch: true, noCull: true }}
    >
      <planeGeometry args={[PATCH_HALF * 2, PATCH_HALF * 2, 28, 28]} />
    </mesh>
  );
}
