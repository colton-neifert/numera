/**
 * Run 502 RANCH (NUM-58, Kal's plan from Dec 9): the rancher's pen on the Oakstead green and his four runaway hens.
 * Pick a hen up (A / F / touch A), throw it (A again or the throw button) and if it lands inside the pen it stays.
 * All four home: the rancher gives a drink bottle (dialogue act "ranch-reward"). The rancher fills a bottle with
 * milk (2 drinks) and the tea seller fills one with tea. The pen rails are the shared village fence runs
 * (village.tsx allFenceRuns + ranchFenceRuns), so they are drawn and solid like the sheep pen.
 */
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import type * as THREE from "three";
import { live } from "./live";
import { heightAt } from "./field";
import { collideVillage } from "./village";
import { collideHouses } from "./house";
import { makeHen, stepHen, type Hen } from "./henBrain";
import { ChickenModel, henLookFor, HEN_R, HEN_REACH, type HenPose } from "./chickenModel";
import { spawnFeathers } from "./henFeathers";
import { henStruck } from "./henFx";
import { useGame } from "../store";
import { playClip, sfx } from "../audio";
import { LOST_HENS, RANCH, inPen, clampPen, hensHome, emptyBottles } from "./ranchRules";

const henSolid = (x: number, z: number) => {
  let p: { x: number; z: number } | null = collideHouses(x, z, "meadow", true);
  const v = collideVillage(p ? p.x : x, p ? p.z : z);
  if (v) p = v;
  return p;
};
const penSolid = (x: number, z: number) => clampPen(x, z);

type RanchHen = { hen: Hen; home: boolean; fly: boolean; vx: number; vy: number; vz: number; y: number; scool: number };

export function Ranch() {
  const hens = useRef<RanchHen[]>(
    LOST_HENS.map((s, i) => {
      const home = Boolean((useGame.getState().quests?.ranchHens ?? 0) & (1 << i));
      const hx = home ? RANCH.x - 2.4 + i * 1.6 : s.x;
      const hz = home ? RANCH.z + (i % 2 ? 1 : -1) : s.z;
      const h = makeHen(hx, hz, home ? 2.6 : 3.2, i * 5.3 + 11, i);
      if (home) {
        h.homeX = RANCH.x;
        h.homeZ = RANCH.z;
      }
      return { hen: h, home, fly: false, vx: 0, vy: 0, vz: 0, y: 0, scool: 0 };
    }),
  );
  const poses = useMemo<HenPose[]>(() => LOST_HENS.map(() => ({ peck: 0, look: 0, flap: 0, moving: 0 })), []);
  const groups = useRef<(THREE.Group | null)[]>([]);
  useFrame((_, dt0) => {
    const dt = Math.min(0.1, dt0);
    // For the rancher / tea seller lines (dialogue.ts reads live).
    const g = useGame.getState();
    live.ranchEmpty = emptyBottles(g.quests, g.pantry);
    const list = hens.current;
    for (let i = 0; i < list.length; i++) {
      const r = list[i]!;
      const h = r.hen;
      const grp = groups.current[i];
      const id = "ranch" + i;
      const pose = poses[i]!;
      r.scool = Math.max(0, r.scool - dt);
      if (live.carry === "cucco" && live.carryId === id) {
        if (live.henToss) {
          // Throw: a short arc ahead of him (clears the low pen rail).
          const fx = -Math.sin(live.yaw), fz = -Math.cos(live.yaw);
          h.x = live.x + fx * 0.6;
          h.z = live.z + fz * 0.6;
          r.y = live.y + 1.3;
          r.vx = fx * 6.4;
          r.vz = fz * 6.4;
          r.vy = 4.2;
          r.fly = true;
          live.carry = null;
          live.carryId = null;
          live.henToss = 0;
          playClip("hen-cluck", 0.8, { rate: 1.15 });
        } else {
          if (grp) grp.visible = false;
          h.x = live.x;
          h.z = live.z;
          live.chickens[id] = { x: h.x, z: h.z, r: HEN_R };
          continue;
        }
      }
      if (grp) grp.visible = true;
      if (r.fly) {
        r.vy -= 14 * dt;
        h.x += r.vx * dt;
        h.z += r.vz * dt;
        r.y += r.vy * dt;
        pose.flap = 1;
        const gy = heightAt(h.x, h.z);
        if (r.y <= gy) {
          r.fly = false;
          r.y = gy;
          spawnFeathers(h.x, gy + 0.4, h.z, 4);
          if (!r.home && inPen(h.x, h.z)) {
            r.home = true;
            h.homeX = RANCH.x;
            h.homeZ = RANCH.z;
            h.homeR = 2.6;
            const mask = (useGame.getState().quests?.ranchHens ?? 0) | (1 << i);
            useGame.getState().setQuest("ranchHens", mask);
            const n = hensHome(mask);
            sfx.ok();
            live.hint = n >= LOST_HENS.length ? "All the chickens are home! Tell the rancher." : n + " of " + LOST_HENS.length + " chickens home!";
          } else if (!r.home) {
            h.homeX = h.x;
            h.homeZ = h.z;
          } else {
            const c = clampPen(h.x, h.z);
            if (c) {
              h.x = c.x;
              h.z = c.z;
            }
          }
        }
      } else {
        stepHen(h, dt, live.house ? null : { x: live.x, z: live.z, speed: live.groundSpeed, mounted: live.mounted }, r.home ? penSolid : henSolid);
        r.y = heightAt(h.x, h.z) + h.hop;
        pose.flap = h.flap;
      }
      pose.peck = h.peck;
      pose.look = h.look;
      pose.moving = r.fly ? 1 : Math.min(1, h.moving / 1.2);
      if (grp) {
        grp.position.set(h.x, r.y, h.z);
        grp.rotation.y = h.yaw;
      }
      live.chickens[id] = { x: h.x, z: h.z, r: HEN_R };
      const pd = Math.hypot(live.x - h.x, live.z - h.z);
      if (!r.fly && pd < HEN_REACH && !live.carry && !live.mounted && !live.house) {
        live.nearPet = "cucco";
        live.nearPetId = id;
      } else if (live.nearPetId === id) {
        live.nearPet = null;
        live.nearPetId = null;
      }
      if (live.slash && !r.fly && r.scool <= 0 && Math.hypot(live.slash.x - h.x, live.slash.z - h.z) < 1.6) {
        r.scool = 0.35;
        h.hop = 0.5;
        henStruck(id, h.x, h.z);
      }
    }
  });
  return (
    <group>
      {poses.map((p, i) => (
        <group key={i} ref={(g) => { groups.current[i] = g; }}>
          <ChickenModel look={henLookFor(i * 0.9 + 0.4)} pose={p} seed={i * 2.7 + 1} />
        </group>
      ))}
    </group>
  );
}
