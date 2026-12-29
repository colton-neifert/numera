import * as THREE from "three";
import { atmo } from "./lush/atmo";
import { createLookWet, faceShine, type LookWet } from "./characterWetState";

type Lit = THREE.MeshLambertMaterial | THREE.MeshPhongMaterial | THREE.MeshStandardMaterial | THREE.MeshToonMaterial;
type Kind = "cloth" | "hair" | "face";
type Region = "upper" | "legs" | "thigh" | "face";

export const DRIP_HAIR = 0;
export const DRIP_SLEEVE = 1;
export const DRIP_CLOTH = 2;
export const DRIP_LEGS = 3;

export type DripAnchor = {
  mesh: THREE.Mesh;
  local: THREE.Vector3;
  kind: number;
};

type Variant = {
  original: Lit;
  wet: Lit;
  kind: Kind;
  region: Region;
};

type Binding = {
  mesh: THREE.Mesh;
  variant: Variant;
  seen: number;
};

const owned = new WeakSet<THREE.Material>();

export function visibleUnder(o: THREE.Object3D, root: THREE.Object3D | null = null): boolean {
  let c: THREE.Object3D | null = o;
  while (c) {
    if (!c.visible) return false;
    if (c === root) return true;
    c = c.parent;
  }
  return root === null;
}

function attachedTo(o: THREE.Object3D, root: THREE.Object3D) {
  let c: THREE.Object3D | null = o;
  while (c) {
    if (c === root) return true;
    c = c.parent;
  }
  return false;
}

function materialKind(m: THREE.Material, key: string): Kind | null {
  const l = m as Lit & Partial<Pick<THREE.MeshLambertMaterial, "isMeshLambertMaterial">> &
    Partial<Pick<THREE.MeshPhongMaterial, "isMeshPhongMaterial">> &
    Partial<Pick<THREE.MeshStandardMaterial, "isMeshStandardMaterial">> &
    Partial<Pick<THREE.MeshToonMaterial, "isMeshToonMaterial">>;
  if (!(l.isMeshLambertMaterial || l.isMeshPhongMaterial || l.isMeshStandardMaterial || l.isMeshToonMaterial)) return null;
  if (m.transparent || !m.depthWrite || !m.colorWrite) return null;
  if (/eye|iris|brow|mouth|glow|metal|mt\b/i.test(key) || /eye|brow|mouth|blade|shield/i.test(m.name)) return null;
  if (/hair/i.test(key + " " + m.name)) return "hair";
  if (/skin/i.test(key + " " + m.name)) return "face";
  if (l.isMeshPhongMaterial || l.isMeshStandardMaterial) return null;
  return "cloth";
}

export class CharacterWetLook {
  readonly state: LookWet = createLookWet();
  readonly uniforms = {
    uCwWet: { value: new THREE.Vector4() },
    uCwSun: { value: atmo.sunDir },
    uCwSunCol: { value: atmo.sunColor },
    uCwHead: { value: new THREE.Vector3() },
    uCwForward: { value: new THREE.Vector3(0, 0, -1) },
    uCwUp: { value: new THREE.Vector3(0, 1, 0) },
  };
  readonly anchors: DripAnchor[] = [];
  head: THREE.Object3D | null = null;
  body: THREE.Object3D;
  private bindings: Binding[] = [];
  private byMesh = new Map<THREE.Mesh, Binding>();
  private variants: Variant[] = [];
  private applied = false;
  private scanId = 0;
  private scanning: THREE.Object3D | null = null;

  readonly root: THREE.Object3D;
  readonly hero: boolean;

  constructor(root: THREE.Object3D, hero: boolean) {
    this.root = root;
    this.hero = hero;
    this.body = root;
    if (!hero) this.head = root.getObjectByName("folk2") ?? null;
  }

  refresh() {
    this.scanId++;
    if (this.hero) {
      const body = this.root.getObjectByName("nhRoot") ?? this.root;
      if (body !== this.body) {
        this.restore();
        this.bindings.length = 0;
        this.byMesh.clear();
        this.anchors.length = 0;
      }
      this.body = body;
      this.head = body.getObjectByName("nhHeadMount")?.parent ?? body.getObjectByName("heroHead") ?? this.head;
    }
    this.scanning = this.body;
    this.traverse(this.body);
    this.scanning = null;
    for (let i = this.bindings.length - 1; i >= 0; i--) {
      const b = this.bindings[i]!;
      if (b.seen === this.scanId) continue;
      if (b.mesh.material === b.variant.wet) b.mesh.material = b.variant.original;
      this.byMesh.delete(b.mesh);
      const last = this.bindings.pop()!;
      if (i < this.bindings.length) this.bindings[i] = last;
    }
  }

  private traverse(o: THREE.Object3D) {
    if (o.userData.characterWetFx) return;
    const name = o.name;
    if (
      name === "nhHandMount" || name === "nhBowMount" || name === "nhChestMount" ||
      name === "nhHeadMount" || name === "heroBlade" || name === "heroShieldUp"
    ) return;
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && !(o as THREE.Sprite).isSprite && !Array.isArray(mesh.material) && mesh.material) this.bind(mesh);
    for (let i = 0; i < o.children.length; i++) this.traverse(o.children[i]!);
  }

  private bind(mesh: THREE.Mesh) {
    const old = this.byMesh.get(mesh);
    const current = mesh.material as Lit;
    if (old && (current === old.variant.wet || current === old.variant.original)) {
      old.seen = this.scanId;
      return;
    }
    if (old) {
      // A cutscene fade temporarily owns the mesh. Keep the binding until it restores it.
      if (current.transparent) {
        old.seen = this.scanId;
        return;
      }
      const idx = this.bindings.indexOf(old);
      if (idx >= 0) this.bindings.splice(idx, 1);
      this.byMesh.delete(mesh);
    }
    if (owned.has(current)) return;
    const custom = Object.prototype.hasOwnProperty.call(current, "customProgramCacheKey");
    const key = custom ? current.customProgramCacheKey() : "";
    // Only the known stylized character materials; leave effects and props alone.
    if (!custom) return;
    const kind = materialKind(current, key);
    if (!kind) return;

    let region: Region = "upper";
    let drip = kind === "hair" ? DRIP_HAIR : DRIP_CLOTH;
    let underHead = false;
    let sleeve = false;
    let c: THREE.Object3D | null = mesh;
    while (c) {
      if (c === this.head) underHead = true;
      const n = c.name;
      if (n === "nhFore0" || n === "nhFore1" || n === "nhArm0" || n === "nhArm1") sleeve = true;
      if (n === "nhShin0" || n === "nhShin1" || n === "nhBoot0" || n === "nhBoot1" || n === "npcLegL" || n === "npcLegR") {
        region = "legs";
      } else if ((n === "nhLeg0" || n === "nhLeg1") && region === "upper") region = "thigh";
      if (c === this.body) break;
      c = c.parent;
    }
    if (kind === "face") {
      if (!underHead) return;
      region = "face";
    }
    if (!this.hero && kind !== "face") {
      // Villagers show the sweaty / wet face. Their clothes also darken slightly in rain,
      // using the same independent per-villager material.
    }

    let variant: Variant | undefined;
    for (let i = 0; i < this.variants.length; i++) {
      const v = this.variants[i]!;
      if (v.original === current && v.region === region && v.kind === kind) {
        variant = v;
        break;
      }
    }
    if (!variant) {
      variant = this.makeVariant(current, kind, region, key);
      this.variants.push(variant);
    }
    const b: Binding = { mesh, variant, seen: this.scanId };
    this.bindings.push(b);
    this.byMesh.set(mesh, b);
    if (this.applied) mesh.material = variant.wet;

    if (this.hero && kind !== "face") {
      if (region === "legs") drip = DRIP_LEGS;
      else if (region === "thigh") return; // shins and boots already drip for the legs
      else if (sleeve && kind === "cloth") drip = DRIP_SLEEVE;
      const g = mesh.geometry;
      if (!g) return;
      if (!g.boundingBox) g.computeBoundingBox();
      const box = g.boundingBox;
      if (!box || box.isEmpty()) return;
      // Two points along the lower edge of each part, on opposite sides.
      for (let j = 0; j < 2; j++) {
        const side = j === 0 ? -1 : 1;
        const x = (box.min.x + box.max.x) * 0.5 + side * (box.max.x - box.min.x) * 0.43;
        const z = (box.min.z + box.max.z) * 0.5;
        const y = box.min.y + (box.max.y - box.min.y) * 0.12;
        this.anchors.push({ mesh, local: new THREE.Vector3(x, y, z), kind: drip });
      }
    }
  }

  private makeVariant(original: Lit, kind: Kind, region: Region, key: string): Variant {
    const wet = original.clone() as Lit;
    owned.add(wet);
    const previous = original.onBeforeCompile;
    const u = this.uniforms;
    const legs = region === "legs";
    const thigh = region === "thigh";
    const folk = !this.hero && this.root.userData.folkRig === true;
    wet.onBeforeCompile = (shader, renderer) => {
      previous.call(wet, shader, renderer);
      Object.assign(shader.uniforms, u);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vCwWorld;\nvarying vec3 vCwLocal;")
        .replace(
          "#include <project_vertex>",
          "#include <project_vertex>\nvCwWorld = (inverse(viewMatrix) * vec4(mvPosition.xyz, 1.0)).xyz;\nvCwLocal = position;",
        );
      let wetExpr = "uCwWet.x";
      if (legs) wetExpr = "uCwWet.y";
      else if (thigh) wetExpr = "mix(uCwWet.y, uCwWet.x, smoothstep(0.48, 0.68, vCwLocal.y))";
      else if (folk) wetExpr = "mix(uCwWet.y, uCwWet.x, smoothstep(0.42, 0.62, vCwLocal.y))";

      const effect = kind === "face"
        ? `
        {
          vec3 cwN = normalize(normal);
          vec3 cwV = normalize(vViewPosition);
          vec3 cwL = normalize((viewMatrix * vec4(uCwSun, 0.0)).xyz);
          vec3 cwF = normalize((viewMatrix * vec4(uCwForward, 0.0)).xyz);
          vec3 cwU = normalize((viewMatrix * vec4(uCwUp, 0.0)).xyz);
          vec3 cwRel = vCwWorld - uCwHead;
          float cwFront = smoothstep(-0.1, 0.65, dot(cwN, cwF));
          // A broad, soft highlight plus a smaller glint on the forehead.
          vec3 cwH = normalize(cwV + cwU * 0.65 + normalize(cross(cwU, cwV) + vec3(0.0001)) * -0.28);
          vec3 cwH2 = normalize(cwL + cwV + vec3(0.0001));
          float cwSoft = pow(max(dot(cwN, cwH), 0.0), 7.0);
          float cwGlint = pow(max(dot(cwN, cwH2), 0.0), 18.0);
          float cwRim = pow(1.0 - max(dot(cwN, cwV), 0.0), 3.0) * 0.18;
          float cwFace = cwFront * (0.035 + length(cwRel) * 0.0);
          vec3 cwTint = mix(vec3(1.0, 0.94, 0.86), uCwSunCol, 0.18);
          totalEmissiveRadiance += cwTint * uCwWet.z * cwFront *
            (0.025 + cwSoft * 0.25 + cwGlint * 0.16 + cwRim);
          totalEmissiveRadiance += diffuseColor.rgb * cwFace * uCwWet.z;
        }`
        : `
        {
          vec3 cwN = normalize(normal);
          vec3 cwV = normalize(vViewPosition);
          vec3 cwL = normalize((viewMatrix * vec4(uCwSun, 0.0)).xyz);
          vec3 cwU = normalize((viewMatrix * vec4(uCwUp, 0.0)).xyz);
          vec3 cwH = normalize(cwV + cwU * 0.55 + normalize(cross(cwU, cwV) + vec3(0.0001)) * -0.35);
          vec3 cwH2 = normalize(cwL + cwV + vec3(0.0001));
          float cwW = ${wetExpr};
          float cwSpec = pow(max(dot(cwN, cwH), 0.0), 5.0);
          float cwSpec2 = pow(max(dot(cwN, cwH2), 0.0), 7.0);
          float cwRim = pow(1.0 - max(dot(cwN, cwV), 0.0), 3.5);
          // Keep wet highlights broad and tinted by the material so cloth and hair stay soft.
          vec3 cwSheen = diffuseColor.rgb * ${kind === "hair" ? "1.25" : "0.85"} + vec3(0.012, 0.014, 0.016);
          totalEmissiveRadiance += cwW * (cwSheen *
            (cwSpec * ${kind === "hair" ? "0.65" : "0.55"} + cwSpec2 * 0.30) +
            (diffuseColor.rgb * 0.18 + vec3(0.004, 0.005, 0.006)) * cwRim);
        }`;
      shader.fragmentShader = shader.fragmentShader
        .replace(
          "#include <common>",
          `#include <common>
          varying vec3 vCwWorld;
          varying vec3 vCwLocal;
          uniform vec4 uCwWet;
          uniform vec3 uCwSun;
          uniform vec3 uCwSunCol;
          uniform vec3 uCwHead;
          uniform vec3 uCwForward;
          uniform vec3 uCwUp;`,
        )
        .replace(
          "#include <color_fragment>",
          kind === "face"
            ? "#include <color_fragment>"
            : `#include <color_fragment>
            diffuseColor.rgb *= 1.0 - ${kind === "hair" ? "0.30" : "0.27"} * (${wetExpr});`,
        )
        .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n" + effect);
    };
    const cacheKey = key + "|character-wet-v1|" + kind + "|" + region + (folk ? "|folk" : "");
    wet.customProgramCacheKey = () => cacheKey;
    wet.needsUpdate = true;
    return { original, wet, kind, region };
  }

  update(fading = false) {
    const s = this.state;
    const active = s.body > 0.001 || s.legs > 0.001 || s.sweat > 0.001;
    // Villagers are included for their faces; only activate when their face needs it.
    const use = this.hero ? active : faceShine(s) > 0.001;
    this.uniforms.uCwWet.value.set(s.body, s.legs, faceShine(s), 0);
    if (use && this.head) {
      const e = this.head.matrixWorld.elements;
      this.uniforms.uCwHead.value.set(e[12]!, e[13]!, e[14]!);
      this.uniforms.uCwForward.value.set(-e[8]!, -e[9]!, -e[10]!).normalize();
      this.uniforms.uCwUp.value.set(e[4]!, e[5]!, e[6]!).normalize();
    }
    if (fading) return;
    for (let i = 0; i < this.bindings.length; i++) {
      const b = this.bindings[i]!;
      const v = b.variant;
      if (use) {
        if (b.mesh.material === v.original) b.mesh.material = v.wet;
        // Follow any recolouring of the original material without writing back to it.
        if (v.original.color && v.wet.color && !v.original.color.equals(v.wet.color)) v.wet.color.copy(v.original.color);
        if (v.wet.map !== v.original.map) {
          const recompile = Boolean(v.wet.map) !== Boolean(v.original.map);
          v.wet.map = v.original.map;
          if (recompile) v.wet.needsUpdate = true;
        }
      } else if (b.mesh.material === v.wet) {
        b.mesh.material = v.original;
      }
    }
    this.applied = use;
  }

  restore() {
    for (let i = 0; i < this.bindings.length; i++) {
      const b = this.bindings[i]!;
      if (b.mesh.material === b.variant.wet) b.mesh.material = b.variant.original;
    }
    this.applied = false;
  }

  isAttached(root: THREE.Object3D) {
    return attachedTo(this.root, root);
  }

  dispose() {
    this.restore();
    for (const v of this.variants) v.wet.dispose();
    this.variants.length = 0;
    this.bindings.length = 0;
    this.byMesh.clear();
    this.anchors.length = 0;
  }
}
