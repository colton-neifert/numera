import { TOWER_GALLERY, townPlanOf } from "./townPlans";

const wood = "#5a3c22", dark = "#3e2816", plaster = "#c9b48e";
type V3 = [number, number, number];
function B({ p, s, c, e }: { p: V3; s: V3; c: string; e?: string }) {
  return (
    <mesh position={p} castShadow receiveShadow>
      <boxGeometry args={s} />
      <meshStandardMaterial color={c} emissive={e ?? "#000000"} emissiveIntensity={e ? 0.8 : 0} />
    </mesh>
  );
}
/** Run 327: the plan-specific furniture/architecture (drawn inside the room's flipped group; boxes live in townPlans.ts). */
export function TownPlanArt({ id }: { id: string }) {
  const plan = townPlanOf(id);
  if (plan === "shop") {
    return (
      <group>
        <B p={[-3.4, 0.55, 1.6]} s={[3.0, 1.1, 0.76]} c={wood} />
        <B p={[-3.4, 1.14, 1.6]} s={[3.2, 0.1, 0.9]} c="#8a6238" />
        <B p={[-1.95, 0.5, 2.45]} s={[0.28, 1.0, 1.9]} c={dark} />
        {[0.9, 1.7, 2.5].map((y) => <B key={y} p={[-4.8, y, 3.4]} s={[0.6, 0.08, 2.2]} c="#7a5632" />)}
        <B p={[-5.1, 1.5, 3.4]} s={[0.1, 2.9, 2.2]} c={dark} />
        {[-0.4, 0.4, 1.0].map((dz, i) => <B key={i} p={[-4.75, 1.05 + (i % 2) * 0.8, 3.4 + dz]} s={[0.3, 0.26, 0.3]} c={["#b05a3a", "#d8b060", "#6a8a4a"][i]!} />)}
        <B p={[-4.2, 1.3, 1.6]} s={[0.5, 0.28, 0.4]} c="#d8b060" />
        <B p={[-3.4, 2.8, 1.0]} s={[2.4, 0.5, 0.06]} c="#a8402e" />
        <B p={[-3.4, 2.5, 1.0]} s={[2.4, 0.1, 0.1]} c={dark} />
      </group>
    );
  }
  if (plan === "tower") {
    const G = TOWER_GALLERY, N = 12, run = (G.sz1 - G.sz0) / N, sw = G.sx1 - G.sx0;
    const steps = Array.from({ length: N }, (_, i) => i);
    const dw = G.dx1 - G.dx0, dd = G.dz1 - G.dz0, cx = (G.dx0 + G.dx1) / 2, cz = (G.dz0 + G.dz1) / 2;
    const slope = Math.atan2(G.H, G.sz1 - G.sz0), len = Math.hypot(G.H, G.sz1 - G.sz0);
    return (
      <group>
        {/* Solid loft base with cupboard fronts, then the plank deck on top. */}
        <B p={[cx, (G.H - 0.1) / 2, cz]} s={[dw, G.H - 0.1, dd]} c={dark} />
        {[-4.6, -3.9, -3.2].map((x) => <B key={x} p={[x, 1.1, G.dz1 + 0.02]} s={[0.62, 1.7, 0.05]} c="#6a4a2a" />)}
        {[-0.1, 0.8].map((z) => <B key={z} p={[G.dx1 + 0.02, 1.1, z]} s={[0.05, 1.7, 0.7]} c="#6a4a2a" />)}
        <B p={[cx, G.H - 0.05, cz]} s={[dw + 0.12, 0.1, dd + 0.12]} c="#8a6238" />
        {/* Stair: stacked solid treads. */}
        {steps.map((i) => {
          const top = (G.H * (i + 1)) / N;
          return <B key={i} p={[(G.sx0 + G.sx1) / 2, top / 2, G.sz1 - (i + 0.5) * run]} s={[sw, top, run]} c={i % 2 ? "#7a5632" : "#8a6238"} />;
        })}
        {/* Stair stringers and banisters. */}
        {[G.sx0 - 0.05, G.sx1 + 0.05].map((x) => (
          <group key={x}>
            <mesh position={[x, G.H / 2 + 0.55, (G.sz0 + G.sz1) / 2]} rotation={[slope, 0, 0]}>
              <boxGeometry args={[0.08, 0.08, len]} />
              <meshStandardMaterial color={dark} />
            </mesh>
            {[0, 4, 8, 12].map((i) => <B key={i} p={[x, (G.H * i) / N + 0.45, G.sz1 - i * run - 0.05]} s={[0.07, 0.9, 0.07]} c={dark} />)}
          </group>
        ))}
        {/* Gallery rails: east, north, and the south edge beside the stair mouth. */}
        {[[G.dx1 - 0.05, cz, 0.06, dd], [cx, G.dz0 + 0.05, dw, 0.06], [(G.dx0 + G.sx0) / 2, G.dz1 - 0.05, G.sx0 - G.dx0, 0.06]].map(([x, z, w, d], i) => (
          <group key={i}>
            <B p={[x!, G.H + 0.95, z!]} s={[w!, 0.08, d!]} c={dark} />
            <B p={[x!, G.H + 0.45, z!]} s={[w!, 0.05, d!]} c={dark} />
            {Array.from({ length: Math.max(2, Math.round(Math.max(w!, d!) / 0.5) + 1) }, (_, k) => {
              const n = Math.max(2, Math.round(Math.max(w!, d!) / 0.5) + 1), t = k / (n - 1), along = w! > d!;
              return <B key={k} p={[along ? x! - w! / 2 + w! * t : x!, G.H + 0.5, along ? z! : z! - d! / 2 + d! * t]} s={[0.07, 1.0, 0.07]} c={dark} />;
            })}
          </group>
        ))}
        {/* A lantern on the gallery and light through the door and the high window. */}
        <B p={[-4.7, G.H + 0.2, -0.3]} s={[0.3, 0.4, 0.3]} c="#ffd890" e="#ffb850" />
        <B p={[-3.5, 2.5, 4.8]} s={[0.9, 1.5, 0.06]} c="#ffd890" e="#ffb850" />
        <B p={[-3.5, 2.5, 4.76]} s={[1.05, 1.65, 0.05]} c={dark} />
        <B p={[2.5, 4.2, -4.8]} s={[0.9, 1.3, 0.06]} c="#bfd8ff" e="#7fa8e0" />
      </group>
    );
  }
  if (plan === "divided") {
    // Run 329: a half-timbered partition (posts, plaster panels, beams, lintel, curtain) and a proper bed, not bare cream blocks.
    const plasterW = "#d9c9a4";
    return (
      <group>
        {/* Panels with a dark post at each end and one mid-panel; sill rail and plate beam */}
        <B p={[-2.8, 0.9, 1.2]} s={[0.14, 1.8, 0.7]} c={plasterW} />
        <B p={[-2.8, 0.9, 3.15]} s={[0.14, 1.8, 0.9]} c={plasterW} />
        {[0.8, 1.65, 2.45, 3.65].map((z) => <B key={z} p={[-2.8, 1.2, z]} s={[0.24, 2.4, 0.12]} c={dark} />)}
        <B p={[-2.8, 2.35, 2.3]} s={[0.28, 0.22, 3.3]} c={dark} />
        <B p={[-2.8, 0.1, 2.3]} s={[0.28, 0.2, 3.3]} c={wood} />
        <B p={[-2.8, 1.8, 1.2]} s={[0.26, 0.1, 0.7]} c={wood} />
        <B p={[-2.8, 1.8, 3.15]} s={[0.26, 0.1, 0.9]} c={wood} />
        {/* Doorway lintel + hanging curtain */}
        <B p={[-2.8, 2.0, 2.05]} s={[0.3, 0.14, 0.9]} c={dark} />
        <B p={[-2.8, 1.88, 1.78]} s={[0.05, 0.3, 0.38]} c="#8a2e2a" />
        <B p={[-2.8, 1.88, 2.32]} s={[0.05, 0.3, 0.38]} c="#8a2e2a" />
        {/* Bed: frame, headboard, footboard, mattress, quilt, pillow, bedside lamp */}
        <B p={[-4.3, 0.3, 2.5]} s={[1.1, 0.3, 2.0]} c={wood} />
        <B p={[-4.3, 0.55, 2.5]} s={[1.0, 0.2, 1.9]} c="#e8e0cc" />
        <B p={[-4.3, 0.68, 2.95]} s={[1.0, 0.1, 1.0]} c="#4a6a98" />
        <B p={[-4.3, 0.72, 2.0]} s={[1.0, 0.1, 0.9]} c="#a8402e" />
        <B p={[-4.3, 0.74, 3.35]} s={[0.7, 0.14, 0.4]} c="#f0e6d0" />
        <B p={[-4.3, 0.9, 3.5]} s={[1.1, 0.9, 0.1]} c={dark} />
        <B p={[-4.3, 0.5, 1.5]} s={[1.1, 0.5, 0.08]} c={dark} />
        <B p={[-4.9, 0.3, 1.2]} s={[0.4, 0.6, 0.4]} c={wood} />
        <B p={[-4.9, 0.72, 1.2]} s={[0.14, 0.24, 0.14]} c="#ffd890" e="#ffb850" />
        <B p={[-5.05, 2.0, 2.4]} s={[0.06, 0.9, 0.8]} c="#ffd890" e="#ffb850" />
      </group>
    );
  }
  return null;
}
