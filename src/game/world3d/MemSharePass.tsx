import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { dropUploaded, installMemShare, memShareAudit, memShareOn, memShareStats, shareMaterials } from "./memShare";

/** Run 501 MEM_SHARE: runs the material-sharing and GPU-only-data passes a few seconds after mount, then every 4 s. */
export function MemSharePass() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const gl2 = useRef<WebGL2RenderingContext | null>(null);
  const next = useRef(3);
  useEffect(() => {
    if (!memShareOn) return;
    gl2.current = installMemShare(gl) ?? null;
    if (typeof window !== "undefined") (window as unknown as { __memShareAudit?: unknown }).__memShareAudit = () => memShareAudit(scene, gl2.current);
  }, [gl, scene]);
  useFrame((st) => {
    if (!memShareOn) return;
    const t = st.clock.elapsedTime;
    if (t < next.current) return;
    next.current = t + 4;
    shareMaterials(scene);
    if (gl2.current) dropUploaded(scene, gl2.current);
    if (typeof window !== "undefined") (window as unknown as { __memShare?: unknown }).__memShare = memShareStats();
  });
  return null;
}
