import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { useGame } from "../store";
import { addGear } from "../heroGear";
import { autoEquipIfHandsEmpty, offerPickup } from "../groundPickup";
import { playClip } from "../audio";
import { heightAt } from "./field";
import { live } from "./live";
import { sparkSpots } from "./sparkSpotsRegistry";
import { FOE_MAT } from "./compendium/foeMats";
import { weaponModel } from "./soldiers/soldierWeaponModels";
import { FALLEN_STICKS, FALLEN_STICK_ID, isFallenStickTaken, markFallenStickTaken } from "./fallenSticks96";

/**
 * NUM-96: renders the 2 rare fallen wooden sticks tucked beneath landmark oak trees in the meadow/forest.
 * Pickable via the normal ground pickup prompt and equippable strictly as a melee weapon.
 */
export function FallenSticks() {
  const quests = useGame((s) => s.quests);
  const geo = useMemo(() => weaponModel(FALLEN_STICK_ID).geo, []);

  useFrame(() => {
    const q = useGame.getState().quests ?? {};
    registerSticks();
    for (const s of FALLEN_STICKS) {
      if (isFallenStickTaken(q, s.id)) continue;
      if (Math.hypot(live.x - s.x, live.z - s.z) > 4.5) continue;
      offerPickup({
        key: "fallen_stick_" + s.id,
        x: s.x,
        z: s.z,
        r: 2.35,
        verb: "Pick up",
        name: "Fallen Stick",
        take: () => {
          const cur = { ...(useGame.getState().quests ?? {}) };
          if (isFallenStickTaken(cur, s.id)) return;
          markFallenStickTaken(cur, s.id);
          addGear(cur, FALLEN_STICK_ID, 1);
          useGame.setState({ quests: cur });
          autoEquipIfHandsEmpty(FALLEN_STICK_ID, "melee");
          playClip("loot-pick", 0.85, { rate: 1.05 });
          live.hint = "Found a rare Fallen Stick! Half sword damage — snaps after 6 hits.";
        },
      });
    }
  });

  return (
    <group>
      {FALLEN_STICKS.map((s) => {
        if (isFallenStickTaken(quests, s.id)) return null;
        const y = heightAt(s.x, s.z) + 0.04;
        return (
          <group key={s.id} position={[s.x, y, s.z]} rotation={[Math.PI / 2 - 0.06, s.yaw, 0.14]} scale={1.1}>
            <mesh geometry={geo} material={FOE_MAT} castShadow receiveShadow />
          </group>
        );
      })}
    </group>
  );
}

// NUM-123 (Kal 2026-12-22): fallen sticks twinkle a little now and then until picked up.
let sticksRegistered = false;
function registerSticks() {
  if (sticksRegistered) return;
  sticksRegistered = true;
  for (const s of FALLEN_STICKS)
    sparkSpots.push({ x: s.x, z: s.z, y: heightAt(s.x, s.z) + 0.35, ready: () => !isFallenStickTaken(useGame.getState().quests ?? {}, s.id) });
}
