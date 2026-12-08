import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { REST_LEDGES } from "./restLedgeRules";
import { LEDGE_D, LEDGE_W, LEDGE_SLANT } from "./restLedgeRules";
import { lamb } from "./mats";

/** Run 419 REST_LEDGES: one instanced lumpy rock shelf per ledge (a single draw call; iPad-safe). */
/**
 * Run 419 REST_LEDGES natural rock: several lumpy stones merged into one geometry (still one instanced draw call).
 * Local axes: x = along the cliff, +z = out of the rock (toward the hero), y up; the unit box spans -0.5..0.5.
 * - a standable slab on top (slightly uneven, chipped front edge),
 * - lumpy boulders along the front lip and underneath,
 * - stones tucked back into the cliff face at both ends so the shelf blends into the rock.
 */
function shelfGeo() {
  let s = 11;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const parts: THREE.BufferGeometry[] = [];
  const stone = (cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, detail = 1, lump = 0.16) => {
    const g = new THREE.IcosahedronGeometry(0.5, detail).toNonIndexed();
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = 1 + (Math.sin(x * 9.1 + y * 4.3 + z * 6.7 + cx * 13) * 0.5 + Math.sin(x * 3.7 - z * 8.9 + y * 5.1) * 0.5) * lump + (r() - 0.5) * lump * 0.5;
      p.setXYZ(i, x * n * sx + cx, y * n * sy + cy, z * n * sz + cz);
    }
    parts.push(g);
  };
  // Top slab: a flattened, uneven rock the hero stands on. Its top sits at y = +0.5.
  {
    const g = new THREE.BoxGeometry(0.96, 0.34, 0.92, 6, 1, 5).toNonIndexed();
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const top = y > 0;
      x += (r() - 0.5) * 0.05;
      z += (r() - 0.5) * 0.05;
      if (top) y = 0.17 + (r() - 0.5) * 0.05 - Math.max(0, z - 0.3) * 0.12;
      else {
        y -= (r() - 0.2) * 0.06;
        if (z > 0.3) z -= 0.08;
      }
      // round off the front corners
      if (z > 0.3 && Math.abs(x) > 0.36) { x *= 0.9; z *= 0.94; }
      p.setXYZ(i, x, y + 0.33, z);
    }
    parts.push(g);
  }
  // Front-lip boulders: small and low, so the edge is chunky but not a saucer rim.
  stone(-0.3, 0.2, 0.3, 0.34, 0.26, 0.3);
  stone(0.08, 0.18, 0.34, 0.38, 0.24, 0.3);
  stone(0.34, 0.22, 0.28, 0.3, 0.28, 0.28);
  // Lumpy top: low bumps and a raised back lip where the shelf meets the cliff (the walking surface stays level).
  stone(-0.1, 0.5, -0.3, 0.5, 0.2, 0.34, 1, 0.24);
  stone(0.3, 0.5, -0.12, 0.3, 0.14, 0.26, 1, 0.24);
  stone(-0.38, 0.5, 0.05, 0.22, 0.12, 0.24, 1, 0.24);
  // Buttress: big rocks that run DOWN and back into the cliff, so the shelf grows out of the face (no flat underside).
  stone(-0.16, -0.12, -0.02, 0.62, 0.62, 0.62, 1, 0.22);
  stone(0.22, -0.16, -0.08, 0.6, 0.6, 0.6, 1, 0.22);
  stone(-0.05, -0.5, -0.3, 0.8, 0.7, 0.55, 1, 0.24);
  stone(0.3, -0.62, -0.38, 0.55, 0.6, 0.5, 1, 0.24);
  stone(-0.34, -0.66, -0.36, 0.5, 0.55, 0.5, 1, 0.24);
  stone(0.0, -0.95, -0.45, 0.7, 0.6, 0.5, 1, 0.24);
  // Side stones blending into the cliff at both ends.
  stone(-0.5, 0.0, -0.2, 0.3, 0.9, 0.55, 1, 0.22);
  stone(0.52, -0.05, -0.22, 0.28, 0.85, 0.55, 1, 0.22);
  const merged = mergeGeos(parts);
  merged.computeVertexNormals();
  return merged;
}

function mergeGeos(list: THREE.BufferGeometry[]) {
  let total = 0;
  for (const g of list) total += (g.attributes.position as THREE.BufferAttribute).count;
  const pos = new Float32Array(total * 3);
  let o = 0;
  for (const g of list) {
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      pos[o++] = p.getX(i);
      pos[o++] = p.getY(i);
      pos[o++] = p.getZ(i);
    }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  return out;
}

export function RestLedges() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(shelfGeo, []);
  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new THREE.Object3D();
    REST_LEDGES.forEach((L, i) => {
      const ux = -Math.sin(L.yaw);
      const uz = -Math.cos(L.yaw);
      // Box local +z points out of the rock (toward the hero's back). Centre half in, half out.
      const depth = LEDGE_D + 0.6;
      const c = LEDGE_D / 2 - 0.3;
      const th = 0.85; // buttress stones reach below the box, down the face
      o.position.set(L.x - ux * c, L.y - th / 2 - 0.02, L.z - uz * c);
      o.rotation.set(LEDGE_SLANT, L.yaw, (i % 2 ? 1 : -1) * 0.025, "YXZ");
      o.scale.set(LEDGE_W, th, depth);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, []);
  return (
    <instancedMesh ref={ref} args={[geo, undefined, REST_LEDGES.length]} castShadow receiveShadow>
      {lamb("#8d8272", { kind: "stone", flat: true })}
    </instancedMesh>
  );
}
