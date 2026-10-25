import { useEffect } from "react";
import { useThree } from "@react-three/fiber";
import { live } from "./live";

/**
 * Run 151 (Payton: "jumpy"): compile every overworld shader up front instead of the first time each thing comes
 * into view. Walking the main route used to compile ~55-200 shader programs on the way (each one a frame hitch on an
 * iPad). three's compile() visits every object, hidden ones included, with the scene's current lights; the light
 * budget (lightBudget.tsx) keeps that light set constant, so the warmed programs stay valid as you walk.
 * Runs twice: shortly after the world mounts, and again once late-mounting content (hidden lands, near sets) is in.
 */
const AT = [900, 6000];

export function ShaderWarm() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    let dead = false;
    const timers = AT.map((ms) =>
      window.setTimeout(() => {
        if (dead || live.house) return;
        const t0 = performance.now();
        const before = gl.info.programs?.length ?? 0;
        // Run 148 WARM_SAFE: compile() only. compileAsync() did the same compile and then polled every material's
        // program from a timer; a material disposed meanwhile (house entry, warp, a StaticMerge rebuild) threw
        // "reading 'isReady'" inside three's timer, out of reach of .catch. The compile is the warm-up; the wait isn't needed.
        try {
          gl.compile(scene, camera);
        } catch {
          return;
        }
        if (import.meta.env.DEV)
          (window as unknown as Record<string, unknown>).__shaderWarm = { ms: Math.round(performance.now() - t0), before, after: gl.info.programs?.length ?? 0 };
      }, ms),
    );
    return () => {
      dead = true;
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [gl, scene, camera]);
  return null;
}
