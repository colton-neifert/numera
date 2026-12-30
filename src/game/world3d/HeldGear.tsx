import { useMemo } from "react";
import * as THREE from "three";
import { useGame } from "../store";
import { heroWearShown } from "../freshStart";
import { useFreshHero } from "./freshHero";
import { useHeroLookCtx } from "./heroLookCtx";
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
  const ctx = useHeroLookCtx();
  const p1Id = useGame((s) => equippedGear(heroWearShown(s, fresh).quests, "melee"));
  const id = ctx?.questsOverride !== undefined ? equippedGear(ctx.questsOverride, "melee") : p1Id;
  const g = id ? GEAR[id] : null;
  const heldModel = g ? weaponModel(g.model) : null;
  const weaponInfo = useMemo(() => {
    if (!g || !heldModel) return {};
    const scale = g.id === "giant_glowing_sword" ? 1.06 : Math.min(1.1, 1.05 / Math.max(0.5, heldModel.len));
    return { heldWeapon: { id: g.id, type: g.type, tip: scale * heldModel.len } };
  }, [g, heldModel]);
  if (!g) return null;
  const m = weaponModel(g.model);
  // NUM-97: Giant Glowing Sword stays noticeably larger than standard swords with a radiant double-layer golden aura.
  const isGiant = g.id === "giant_glowing_sword";
  const k = isGiant ? 1.06 : Math.min(1.1, 1.05 / Math.max(0.5, m.len));
  return (
    // NUM-107: soldier weapon models run up +Y from the grip, but the hero's own swords (steel, fire, ice, shiny,
    // nightfall) run down -Y from the grip inside heroBlade. Turn the held gear half a turn about X so its blade
    // points the same way as the steel sword (forward/down, never backward) and its grip stays in the fist at the
    // origin. HeldGear only renders the hand-held melee gear, so bows, shields and back-sheathed gear are untouched.
    <group scale={k} rotation={[Math.PI, 0, 0]} userData={weaponInfo}>
      <mesh geometry={m.geo} material={FOE_MAT} castShadow />
      {g.glow ? (
        <mesh geometry={m.geo} scale={isGiant ? 1.08 : 1.06}>
          <meshBasicMaterial color={g.glow} transparent opacity={isGiant ? 0.36 : 0.28} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      ) : null}
      {isGiant ? (
        <mesh geometry={m.geo} scale={1.16}>
          <meshBasicMaterial color="#fff3a0" transparent opacity={0.18} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      ) : null}
    </group>
  );
}
