import { townPlanOf } from "./townPlans";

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
    const steps = Array.from({ length: 10 }, (_, i) => i);
    return (
      <group>
        <mesh position={[-3.5, 1.7, 2.6]} castShadow>
          <cylinderGeometry args={[0.5, 0.6, 3.4, 14]} />
          <meshStandardMaterial color="#8d8576" />
        </mesh>
        {steps.map((i) => {
          const a = i * 0.62;
          return <B key={i} p={[-3.5 + Math.cos(a) * 1.0, 0.25 + i * 0.3, 2.6 + Math.sin(a) * 1.0]} s={[0.9, 0.1, 0.34]} c="#7a5632" />;
        })}
        <B p={[-3.5, 3.38, 2.6]} s={[2.6, 0.1, 2.6]} c="#6a4a28" />
        {[-4.8, -2.2].map((x) => <B key={x} p={[x, 3.7, 3.9]} s={[0.08, 0.6, 0.08]} c={dark} />)}
        <B p={[-3.5, 3.95, 3.9]} s={[2.7, 0.08, 0.08]} c={dark} />
        <B p={[-3.5, 2.5, 4.8]} s={[0.9, 1.5, 0.06]} c="#ffd890" e="#ffb850" />
        <B p={[-3.5, 2.5, 4.76]} s={[1.05, 1.65, 0.05]} c={dark} />
        <B p={[2.5, 4.2, -4.8]} s={[0.9, 1.3, 0.06]} c="#bfd8ff" e="#7fa8e0" />
      </group>
    );
  }
  if (plan === "divided") {
    return (
      <group>
        <B p={[-2.8, 1.2, 1.2]} s={[0.22, 2.4, 0.8]} c={plaster} />
        <B p={[-2.8, 1.2, 3.1]} s={[0.22, 2.4, 1.0]} c={plaster} />
        <B p={[-2.8, 2.25, 2.0]} s={[0.26, 0.3, 1.0]} c={wood} />
        <B p={[-4.3, 0.35, 2.5]} s={[1.1, 0.4, 2.0]} c={wood} />
        <B p={[-4.3, 0.62, 2.5]} s={[1.0, 0.18, 1.9]} c="#c9d4e0" />
        <B p={[-4.3, 0.75, 3.1]} s={[0.8, 0.14, 0.4]} c="#f0e6d0" />
        <B p={[-5.05, 2.0, 2.4]} s={[0.06, 0.9, 0.8]} c="#ffd890" e="#ffb850" />
      </group>
    );
  }
  return null;
}
