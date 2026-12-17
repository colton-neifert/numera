import * as THREE from "three";
import { useGame } from "../store";
import { heroWearShown } from "../freshStart";
import { useFreshHero } from "./freshHero";
import { GEAR, equippedGear } from "../heroGear";
import { FOE_MAT } from "./compendium/foeMats";
import { weaponModel } from "./soldiers/soldierWeaponModels";

/**
 * Run 503 HERO_GEAR: the gear weapon in the hero's hand (a grabbed enemy weapon or a legendary). It borrows the
 * soldier weapon model (our own art) and sits in the heroBlade group as the "gear" child, so the sword's grip, swing
 * and stowing all apply. Legendaries get a soft additive glow shell in their colour (no lights, iPad-safe).
 */
export function HeldGear() {
  const fresh = useFreshHero();
  const id = useGame((s) => equippedGear(heroWearShown(s, fresh).quests, "melee"));
  const g = id ? GEAR[id] : null;
  if (!g) return null;
  const m = weaponModel(g.model);
  const k = Math.min(1.1, 1.05 / Math.max(0.5, m.len));
  return (
    <group scale={k}>
      <mesh geometry={m.geo} material={FOE_MAT} castShadow />
      {g.glow ? (
        <mesh geometry={m.geo} scale={1.06}>
          <meshBasicMaterial color={g.glow} transparent opacity={0.28} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      ) : null}
    </group>
  );
}
