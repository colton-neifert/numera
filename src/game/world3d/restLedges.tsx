import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { REST_LEDGES } from "./restLedgeRules";
import { LEDGE_D, LEDGE_W, LEDGE_SLANT } from "./restLedgeRules";
import { lamb } from "./mats";

/** Run 419 REST_LEDGES: one instanced lumpy rock shelf per ledge (a single draw call; iPad-safe). */
function shelfGeo() {
  const g = new THREE.BoxGeometry(1, 1, 1, 5, 2, 3);
  const p = g.attributes.position as THREE.BufferAttribute;
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647) - 0.5;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const top = y > 0.4;
    // Rounded, chipped front corners; the underside tapers back into the rock.
    x += r() * 0.06;
    z += r() * (top ? 0.05 : 0.1);
    if (!top) {
      x *= 0.86;
      z = z * 0.7 - 0.12;
      y += r() * 0.12;
    } else y += r() * 0.035;
    if (z > 0.35 && Math.abs(x) > 0.38) x *= 0.9;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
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
      const th = 0.85;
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
      {lamb("#857a6b", { kind: "stone" })}
    </instancedMesh>
  );
}
