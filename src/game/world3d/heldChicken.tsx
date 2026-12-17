/**
 * Run 555 (NUM-95 part 2, Kal): the chicken you carry (F) is shown held up over the hero's head, flapping like mad,
 * squawking now and then and shedding feathers (lots of them while it glides you down a hill).
 */
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { sfx } from "../audio";
import { ChickenModel, henLookFor, type HenPose } from "./chickenModel";
import { spawnFeathers } from "./henFeathers";
import { HELD_HEN_Y, heldHenFeatherGap, heldHenFlap, heldHenSquawkGap } from "./num95a2Rules";

export function HeldChicken() {
  const g = useRef<THREE.Group>(null);
  const pose = useRef<HenPose>({ peck: 0, look: 0, flap: 0, moving: 0 });
  const timers = useRef({ squawk: 0.4, feather: 0.2 });
  const seedRef = useRef(1);
  useFrame(({ clock }, dt0) => {
    const grp = g.current;
    if (!grp) return;
    const on = live.carry === "cucco" && !live.house;
    grp.visible = on;
    if (!on) return;
    const dt = Math.min(dt0, 0.1);
    const t = clock.elapsedTime;
    const gliding = Boolean(live.henGlide);
    const idSeed = live.carryId ? Number(String(live.carryId).replace(/[^0-9.]/g, "")) || 1 : 1;
    seedRef.current = idSeed;
    const y = live.y + HELD_HEN_Y + Math.sin(t * 18) * 0.03;
    grp.position.set(live.x, y, live.z);
    // Hens face +z; the hero faces (-sin yaw, -cos yaw): turn the hen to look the way he looks.
    grp.rotation.set(Math.sin(t * 9) * 0.08, live.yaw + Math.PI, Math.sin(t * 13) * 0.1);
    pose.current.flap = heldHenFlap(t, gliding);
    pose.current.look = Math.sin(t * 7) * 0.7;
    pose.current.peck = 0;
    pose.current.moving = 0;
    const T = timers.current;
    T.squawk -= dt;
    T.feather -= dt;
    if (T.squawk <= 0) {
      T.squawk = heldHenSquawkGap(gliding, Math.random());
      sfx.crow();
    }
    if (T.feather <= 0) {
      T.feather = heldHenFeatherGap(gliding);
      spawnFeathers(live.x, y + 0.2, live.z, gliding ? 2 : 1);
    }
  });
  return (
    <group ref={g} visible={false} name="heldChicken">
      <ChickenModel look={henLookFor(seedRef.current)} pose={pose.current} seed={seedRef.current} />
    </group>
  );
}
