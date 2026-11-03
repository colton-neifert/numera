/**
 * Run 177 COMPENDIUM: the field foes from Payton's Enemy Compendium (docs/enemy-compendium.md), batch 1+.
 * One system for all of them: pure brains (foeBrain.ts) stepped here, one shared material, merged per-part geometry,
 * only foes within ACTIVE_R of the hero are simulated and drawn (iPad: ~3-7 draw calls each, ~6 near you at once).
 * Bloodless: a defeat is a dust / leaf / ash / frost / sparkle poof with a drop. They come back after a while once
 * you are far away (like re-entering an OoT field).
 */
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { useGame, shieldFacing } from "../../store";
import { sfx } from "../../audio";
import { live } from "../live";
import { heightAt, standingInWater } from "../field";
import { puffAt, sparkAt } from "../fx";
import { SPAWNS, SPECIES, type SpeciesId } from "./foeDefs";
import { makeFoe, rollDrop, stepFoe, type Foe, type HeroIn, type Solid } from "./foeBrain";
import { FOE_FLASH, FOE_MAT, modelFor } from "./foeModels";

const ACTIVE_R = 64;
const RESPAWN_S = 90;

export const compendiumStats = { defeated: {} as Record<string, number>, hurt: 0, blocked: 0, glance: 0, struck: 0 };

type Live = { foe: Foe; gone: number; flash: number; told: boolean };

function shotHits(f: Foe, r: number) {
  const list = live.arrows;
  for (let i = 0; i < list.length; i++) {
    const a = list[i]!;
    const gy = heightAt(f.x, f.z);
    if (Math.hypot(a.x - f.x, a.z - f.z) < r + 0.25 && Math.abs(a.y - (gy + f.y + 0.6)) < 1.0) {
      list.splice(i, 1);
      return true;
    }
  }
  return false;
}

/** Per-species pose: writes rotations/positions on the named part groups. */
function pose(sp: SpeciesId, f: Foe, parts: Record<string, THREE.Group>, root: THREE.Group) {
  const c = f.clock;
  const st = f.st;
  const age = f.age;
  const P = (n: string) => parts[n]!;
  root.rotation.x = 0;
  root.rotation.z = 0;
  if (st === "defeat") {
    const u = Math.min(1, age / 0.6);
    root.scale.setScalar(SPECIES[sp].scale * (1 - u * 0.65));
  } else root.scale.setScalar(SPECIES[sp].scale);
  switch (sp) {
    case "tuskrump": {
      const body = P("body"), head = P("head");
      const legs = [P("legFL"), P("legFR"), P("legBL"), P("legBR")];
      let gait = 0, amp = 0, bob = 0, headX = 0, pitch = 0, roll = 0;
      if (st === "idle") { headX = 0.35 + Math.sin(c * 1.3) * 0.25; bob = Math.sin(c * 2) * 0.015; }
      if (st === "move") { gait = c * 9; amp = 0.45; bob = Math.abs(Math.sin(c * 9)) * 0.05; headX = 0.1; }
      if (st === "windup") { headX = 0.45; pitch = -0.08; legs[1]!.rotation.x = Math.sin(age * 22) * 0.7; } // paw the ground
      if (st === "attack") { gait = c * 17; amp = 0.95; bob = Math.abs(Math.sin(c * 17)) * 0.12; headX = 0.5; pitch = 0.12; }
      if (st === "recover") { pitch = -0.15; headX = -0.1; }
      if (st === "stun") { roll = Math.sin(c * 6) * 0.18; headX = Math.sin(c * 4) * 0.3; pitch = 0.05; }
      if (st === "hit") { roll = Math.sin(age * 40) * 0.2; pitch = -0.2; }
      if (st === "defeat") { roll = Math.min(1.5, age * 3.2); }
      for (let i = 0; i < 4; i++) {
        const ph = i === 0 || i === 3 ? 0 : Math.PI;
        if (!(st === "windup" && i === 1)) legs[i]!.rotation.x = Math.sin(gait + ph) * amp + (st === "recover" ? (i < 2 ? -0.5 : 0.4) : 0);
      }
      body.position.y = 0.86 + bob;
      body.rotation.set(pitch, 0, roll);
      head.rotation.set(headX, st === "stun" ? Math.sin(c * 5) * 0.3 : Math.sin(c * 0.7) * 0.15, 0);
      break;
    }
    case "flitwing":
    case "frostwing":
    case "cinderwing":
    case "rookbeak":
    case "needlewasp":
    case "lanternwisp":
    case "buzzbee": {
      const body = P("body"), wl = P("wingL"), wr = P("wingR");
      let flap = Math.sin(c * 15) * 0.9, spread = 0, pitch = 0, spin = 0;
      if (st === "idle") flap = Math.sin(c * 10) * 0.75;
      if (st === "windup") { flap = -0.5; spread = 0.3; pitch = -0.5; }
      if (st === "attack") { flap = 0.95; pitch = 0.6; } // wings swept up, nose down: the swoop
      if (st === "recover") flap = Math.sin(c * 20) * 1.0;
      if (st === "hit") spin = age * 18;
      if (st === "defeat") { spin = age * 14; flap = 1.1; pitch = 1.2; }
      wr.rotation.set(0, -spread, flap);
      wl.rotation.set(0, spread, -flap);
      body.rotation.set(pitch, spin, 0);
      if (sp === "buzzbee") { const b = Math.sin(c * 46) * 0.6; wr.rotation.set(0, -0.2, b); wl.rotation.set(0, 0.2, -b); if (st === "attack") body.rotation.x = 0.8; }
      if (sp === "lanternwisp") { wr.rotation.set(-0.3 + Math.sin(c * 2) * 0.2, 0, flap * 0.25); wl.rotation.set(-0.5 + Math.sin(c * 2 + 1) * 0.2, 0, -flap * 0.25); body.rotation.z = Math.sin(c * 1.3) * 0.12; } // drifting, lantern swinging
      if (sp === "needlewasp") { const b = Math.sin(c * 42) * 0.55; wr.rotation.set(0, -0.2, b); wl.rotation.set(0, 0.2, -b); if (st === "attack") body.rotation.x = 1.0; } // buzzing, stinger-first dive
      if (sp === "rookbeak") { wr.rotation.z *= 0.7; wl.rotation.z *= 0.7; if (st === "idle" || st === "move") body.rotation.z = Math.sin(c * 0.9) * 0.25; } // big slow wingbeats, banking glide
      body.position.y = Math.sin(c * (sp === "rookbeak" ? 7 : 15)) * 0.05;
      break;
    }
    case "grubgob":
    case "maskedgob": {
      const body = P("body"), head = P("head"), al = P("armL"), ar = P("armR"), ll = P("legL"), lr = P("legR");
      let walk = 0, amp = 0, lean = 0.14, roll = 0, club = -0.25, headY = 0, headX = 0;
      if (st === "idle") { headY = Math.sin(c * 0.8) * 0.6; club = -0.6 + Math.sin(c * 1.5) * 0.05; }
      if (st === "move") { walk = c * 7; amp = 0.55; roll = Math.sin(c * 7) * 0.1; club = -0.4; }
      if (st === "windup") { club = -2.7 * Math.min(1, age / 0.4); lean = -0.2; headX = -0.2; }
      if (st === "attack") { club = -2.7 + Math.min(1, age / 0.12) * 3.6; lean = 0.32; }
      if (st === "recover") { club = 0.9; lean = 0.35; headX = 0.25 + Math.sin(c * 6) * 0.05; }
      if (st === "stun") { roll = Math.sin(c * 5) * 0.2; headY = Math.sin(c * 8) * 0.5; club = 0.3; lean = -0.1; }
      if (st === "hit") { lean = -0.35; roll = Math.sin(age * 30) * 0.15; }
      if (st === "defeat") { lean = -Math.min(1.45, age * 3); club = 0.5; }
      ll.rotation.x = Math.sin(walk) * amp;
      lr.rotation.x = -Math.sin(walk) * amp;
      al.rotation.set(-Math.sin(walk) * amp * 0.6, 0, -0.25);
      ar.rotation.set(club, 0, 0.15);
      body.rotation.set(lean, 0, roll);
      body.position.y = 0.42 + Math.abs(Math.sin(walk)) * 0.05 + (st === "idle" ? Math.sin(c * 2.2) * 0.01 : 0);
      head.rotation.set(headX, headY, 0);
      break;
    }
    case "snapvine": {
      const stem = P("stem"), ju = P("jawU"), jl = P("jawL");
      let bend = Math.sin(c * 1.4) * 0.12, stretch = 1, open = 0.25 + Math.sin(c * 2.2) * 0.15, twist = Math.sin(c * 0.9) * 0.3;
      if (st === "windup") { bend = -0.55 * Math.min(1, age / 0.4); open = 0.8; twist = 0; }
      if (st === "attack") { bend = 1.05; stretch = 1.5; open = age < 0.1 ? 0.9 : 0.02; twist = 0; }
      if (st === "recover") { bend = 1.15 - Math.min(0.6, age * 0.6); stretch = 1.35 - Math.min(0.35, age * 0.4); open = 0.45; twist = Math.sin(c * 3) * 0.1; }
      if (st === "stun") { bend = 0.8; stretch = 1.2; open = 0.6; twist = Math.sin(c * 7) * 0.3; }
      if (st === "hit") { bend = -0.3; twist = Math.sin(age * 35) * 0.4; open = 0.7; }
      if (st === "defeat") { bend = Math.min(1.5, age * 2.5); open = 0.9; stretch = 1 - Math.min(0.5, age); }
      stem.rotation.set(bend, twist, 0);
      stem.scale.set(1, stretch, 1);
      ju.rotation.x = -open * 0.9;
      jl.rotation.x = open * 0.5;
      ju.scale.set(1, 1 / stretch, 1);
      jl.scale.set(1, 1 / stretch, 1);
      break;
    }
    case "stingtail": {
      const body = P("body"), tail = P("tail"), cl = P("clawL"), cr = P("clawR"), legs = P("legs");
      let tailX = Math.sin(c * 1.5) * 0.08, pinch = Math.sin(c * 3) * 0.15, raise = 0, pitch = 0, roll = 0, scuttle = 0;
      if (st === "move") { scuttle = Math.sin(c * 16) * 0.12; raise = 0.1; }
      if (st === "windup") { const u = Math.min(1, age / 0.5); tailX = -0.45 * u; raise = 0.35 * u; pinch = 0.5; pitch = -0.08 * u; }
      if (st === "attack") { tailX = 0.95 * Math.min(1, age / 0.08); pitch = 0.12; pinch = 0.6; }
      if (st === "recover") { tailX = 0.85 - Math.min(0.6, age * 0.8); pitch = 0.1; pinch = -0.2; } // stinger stuck forward: the opening
      if (st === "stun") { roll = Math.sin(c * 6) * 0.2; tailX = 0.6; pinch = -0.3; }
      if (st === "hit") { roll = Math.sin(age * 40) * 0.15; tailX = -0.2; }
      if (st === "defeat") { roll = Math.min(Math.PI * 0.9, age * 5); tailX = 0.4; }
      tail.rotation.x = tailX;
      cl.rotation.set(-raise, 0.25 + pinch, 0);
      cr.rotation.set(-raise, -0.25 - pinch, 0);
      legs.rotation.y = scuttle;
      body.rotation.set(pitch, 0, roll);
      body.position.y = 0.34 + Math.abs(scuttle) * 0.2;
      break;
    }
    case "gritant": {
      const body = P("body"), head = P("head"), ll = P("legsL"), lr = P("legsR");
      let skit = 0, pitch = 0, headX = Math.sin(c * 2.5) * 0.1, roll = 0;
      if (st === "move") skit = Math.sin(c * 20) * 0.22;
      if (st === "windup") { pitch = -0.35 * Math.min(1, age / 0.4); headX = -0.3; }
      if (st === "attack") { pitch = 0.3; headX = 0.4; }
      if (st === "recover") { pitch = 0.12; headX = 0.2; }
      if (st === "stun" || st === "hit") roll = Math.sin(c * 30) * 0.2;
      if (st === "defeat") roll = Math.min(Math.PI, age * 6);
      ll.rotation.y = skit;
      lr.rotation.y = -skit;
      body.rotation.set(pitch, 0, roll);
      body.position.y = 0.5 + Math.abs(skit) * 0.15;
      head.rotation.x = headX;
      break;
    }
    case "shellbug":
    case "ironback": {
      const body = P("body"), shell = P("shell"), ll = P("legsL"), lr = P("legsR");
      let skit = 0, pitch = 0, roll = 0, lift = 0, wig = 0;
      if (st === "move") skit = Math.sin(c * 16) * 0.2;
      if (st === "windup") { pitch = 0.15; skit = Math.sin(age * 30) * 0.15; }
      if (st === "attack") { skit = Math.sin(c * 30) * 0.3; pitch = 0.1; lift = 0.25; }
      if (st === "stun") { roll = Math.PI * Math.min(1, age * 5); wig = Math.sin(c * 18) * 0.35; } // flipped on its back, legs kicking
      if (st === "recover") pitch = -0.1;
      if (st === "hit") roll = Math.sin(age * 40) * 0.2;
      if (st === "defeat") { roll = Math.PI; wig = Math.sin(c * 25) * 0.4 * (1 - Math.min(1, age * 1.5)); }
      ll.rotation.set(wig, skit, 0);
      lr.rotation.set(-wig, -skit, 0);
      shell.rotation.x = -lift;
      body.rotation.set(pitch, 0, roll);
      body.position.y = (sp === "ironback" ? 0.42 : 0.38) + (roll > 1 ? 0.12 : 0);
      break;
    }
    case "webskitter":
    case "broodweaver":
    case "hangspinner": {
      const body = P("body"), ll = P("legsL"), lr = P("legsR");
      const big = sp === "broodweaver";
      const hang = sp === "hangspinner";
      let crouch = Math.sin(c * 3) * 0.02, splay = 0, skit = 0, roll = 0, flip = 0;
      if (st === "move") skit = Math.sin(c * (big ? 14 : 18)) * (big ? 0.14 : 0.18);
      if (st === "windup") { crouch = -0.2 * Math.min(1, age / 0.3); splay = 0.2; }
      if (st === "attack") splay = -0.35; // legs reach forward for the pounce
      if (st === "recover") {
        const u = Math.min(1, age / 0.25);
        crouch = -0.22 * (1 - u); splay = 0.25 * (1 - u);
        if (hang) flip = Math.PI * (1 - u * 0.15); // soft belly up after the drop
      }
      if (st === "stun") { flip = hang ? Math.PI : Math.sin(age * 30) * 0.25; roll = hang ? 0 : Math.sin(age * 30) * 0.25; }
      if (st === "hit") roll = Math.sin(age * 30) * 0.25;
      if (st === "defeat") { flip = Math.PI * Math.min(1, age * 3); splay = -0.6; }
      ll.rotation.set(0, skit, -splay);
      lr.rotation.set(0, -skit, splay);
      body.position.y = (big ? 0.72 : hang ? 0.65 : 0.6) + crouch + (flip > 1 ? 0.15 : 0);
      body.rotation.set(flip, 0, roll);
      break;
    }
    case "hisslet":
    case "ropesnap":
    case "coilcrusher": {
      const s0 = P("seg0"), s1 = P("seg1"), s2 = P("seg2"), s3 = P("seg3"), head = P("head");
      const s4 = parts["seg4"];
      const giant = sp === "coilcrusher";
      const sp2 = st === "attack" && sp === "ropesnap" ? 16 : st === "move" ? (giant ? 5 : 7) : 2.2;
      const amp = st === "move" || (st === "attack" && sp === "ropesnap") ? (giant ? 0.35 : 0.45) : (giant ? 0.22 : 0.18);
      let rear = 0, lunge = 0, roll = 0, jaw = 0;
      const dart = sp === "ropesnap";
      if (st === "windup") rear = Math.min(1, age / 0.35) * (dart ? 0.6 : giant ? 1.15 : 1);
      if (st === "attack" && !dart) { rear = 0.4; lunge = Math.min(1, age / 0.1); jaw = 0.4; }
      if (st === "attack" && dart) jaw = 0.4; // darting flat and straight
      if (st === "recover") { lunge = Math.max(0, 1 - age * 1.2); rear = 0; } // stretched out flat: the opening
      if (st === "stun" || st === "hit") roll = Math.sin(age * 30) * 0.3;
      if (st === "defeat") roll = Math.min(Math.PI * 0.9, age * 5);
      s0.position.set(0, (giant ? 0.32 : 0.2) + rear * (giant ? 0.7 : 0.45) + lunge * 0.05, lunge * (giant ? 1.15 : 0.9));
      s0.rotation.set(-rear * 0.75 + lunge * 0.25, Math.sin(c * sp2) * amp * 0.5, roll);
      s1.rotation.set(rear * 0.75 - lunge * 0.25, -Math.sin(c * sp2 - 1) * amp, 0);
      s2.rotation.set(0, Math.sin(c * sp2 - 2) * amp, 0);
      s3.rotation.set(0, -Math.sin(c * sp2 - 3) * amp, 0);
      if (s4) s4.rotation.set(0, Math.sin(c * sp2 - 4) * amp, 0);
      head.rotation.x = -jaw * 0.3 + (st === "windup" ? Math.sin(c * 20) * 0.05 : 0);
      break;
    }
    case "hogbrute":
    case "rattlebones": {
      const body = P("body"), head = P("head"), al = P("armL"), ar = P("armR"), ll = P("legL"), lr = P("legR");
      const bones = sp === "rattlebones";
      let walk = 0, amp = 0, lean = 0.12, roll = 0, wep = bones ? -0.5 : -0.2, guard = bones ? -1.1 : -0.15, headY = 0, headX = 0, drop = 0;
      if (st === "idle") { headY = Math.sin(c * 0.8) * 0.5; wep += Math.sin(c * 1.4) * 0.05; }
      if (st === "move") { walk = c * (bones ? 9 : 6); amp = bones ? 0.6 : 0.5; roll = Math.sin(walk) * 0.08; }
      if (st === "windup") {
        const u = Math.min(1, age / 0.45);
        if (bones) { wep = -0.5 - 2.2 * u; lean = -0.15 * u; } else { wep = -0.2 + 0.7 * u; lean = -0.2 * u; } // sword up / spear drawn back
      }
      if (st === "attack") {
        const u = Math.min(1, age / 0.12);
        if (bones) { wep = -2.7 + 3.4 * u; lean = 0.3 * u; } else { wep = 0.5 - 1.9 * u; lean = 0.35 * u; } // chop / thrust
      }
      if (st === "recover") { wep = bones ? 0.7 : -1.4; lean = 0.32; guard = 0.2; headX = 0.2; } // weapon stuck out, guard down: the opening
      if (st === "stun") { roll = Math.sin(c * 5) * 0.2; headY = Math.sin(c * 8) * 0.5; guard = 0.4; wep = 0.3; lean = -0.12; }
      if (st === "hit") { lean = -0.3; roll = Math.sin(age * 30) * 0.15; guard = 0.1; }
      if (st === "defeat") { lean = bones ? 0 : -Math.min(1.45, age * 3); drop = bones ? Math.min(1, age * 2.2) : 0; guard = 0.6; wep = 0.6; }
      ll.rotation.x = Math.sin(walk) * amp;
      lr.rotation.x = -Math.sin(walk) * amp;
      al.rotation.set(guard - Math.sin(walk) * amp * 0.3, bones ? 0.5 : 0, -0.2 - drop * 0.9);
      ar.rotation.set(wep, 0, 0.15 + drop * 0.9);
      body.rotation.set(lean, 0, roll);
      body.scale.set(1, 1 - drop * 0.55, 1); // Rattlebones clatters into a heap of bones (no gore)
      body.position.y = (bones ? 0.5 : 0.46) + Math.abs(Math.sin(walk)) * 0.05 - drop * 0.3;
      head.rotation.set(headX + drop * 0.8, headY, drop * 0.6);
      break;
    }
    case "dashclaw": {
      const body = P("body"), head = P("head"), tail = P("tail"), ll = P("legL"), lr = P("legR");
      let walk = 0, amp = 0, crouch = 0, pitch = 0.05, tuck = 0, roll = 0, headX = Math.sin(c * 1.7) * 0.12;
      if (st === "move") { walk = c * 11; amp = 0.6; pitch = 0.15; }
      if (st === "windup") { crouch = -0.25 * Math.min(1, age / 0.3); pitch = 0.25; headX = -0.25; }
      if (st === "attack") { tuck = 0.7; pitch = -0.1; headX = 0.3; }
      if (st === "recover") { const u = Math.min(1, age / 0.3); crouch = -0.22 * (1 - u); pitch = 0.3 * (1 - u); }
      if (st === "stun" || st === "hit") { roll = Math.sin(age * 25) * 0.25; headX = Math.sin(c * 8) * 0.4; }
      if (st === "defeat") roll = Math.min(1.5, age * 3.2);
      ll.rotation.x = Math.sin(walk) * amp + tuck;
      lr.rotation.x = -Math.sin(walk) * amp + tuck;
      body.position.y = 0.86 + crouch + Math.abs(Math.sin(walk)) * 0.06;
      body.rotation.set(pitch, 0, roll);
      head.rotation.x = headX - pitch * 0.6;
      tail.rotation.set(-pitch * 0.8, Math.sin(c * (st === "move" ? 11 : 2)) * 0.25, 0);
      break;
    }
    case "brambleback": {
      const body = P("body"), spines = P("spines");
      let rollX = 0, bob = Math.sin(c * 2.4) * 0.02, tuck = 1, wob = 0;
      if (st === "move") { rollX = Math.sin(c * 12) * 0.08; bob = Math.abs(Math.sin(c * 12)) * 0.05; }
      if (st === "windup") { tuck = 1.15; wob = Math.sin(age * 30) * 0.08; }
      if (st === "attack") { rollX = c * 14; tuck = 1.2; } // rolls at you, spines out
      if (st === "recover" || st === "stun") { tuck = 0.35; wob = st === "stun" ? Math.sin(c * 6) * 0.2 : 0; } // spines tucked in: strike now
      if (st === "hit") { tuck = 0.4; wob = Math.sin(age * 40) * 0.2; }
      if (st === "defeat") { tuck = 0.3; wob = Math.min(1.5, age * 3); }
      body.rotation.set(rollX, 0, wob);
      body.position.y = 0.48 + bob;
      spines.scale.set(1, tuck, 0.6 + tuck * 0.4);
      break;
    }
    case "snapshell":
    case "boulderback": {
      const body = P("body"), shell = P("shell"), head = P("head");
      const big = sp === "boulderback";
      let bob = Math.sin(c * 1.8) * 0.015, pitch = 0, roll = 0, stretch = 0, snap = 0;
      if (st === "idle") { stretch = Math.sin(c * 1.2) * 0.04; }
      if (st === "move") { bob = Math.abs(Math.sin(c * (big ? 6 : 10))) * 0.04; pitch = 0.08; }
      if (st === "windup") { stretch = -0.25 * Math.min(1, age / 0.4); snap = 0.3; pitch = -0.1; }
      if (st === "attack") {
        if (big) { stretch = 0.35; snap = 0.6; pitch = 0.15; }
        else { pitch = 0.12; bob = Math.abs(Math.sin(c * 20)) * 0.06; } // snapshell charges tucked
      }
      if (st === "stun") { roll = Math.PI * Math.min(1, age * 4); stretch = 0.15; } // flipped on its back
      if (st === "recover") { stretch = 0.2; pitch = 0.1; }
      if (st === "hit") { roll = Math.sin(age * 30) * 0.15; }
      if (st === "defeat") { roll = Math.PI * Math.min(1, age * 3); stretch = 0.3; }
      body.rotation.set(pitch, 0, roll);
      body.position.y = (big ? 0.55 : 0.4) + bob + (roll > 1 ? 0.2 : 0);
      head.position.z = stretch * (big ? 0.35 : 0.25);
      head.rotation.x = snap * 0.4 + (st === "windup" ? Math.sin(c * 18) * 0.05 : 0);
      shell.rotation.x = st === "attack" && !big ? -0.08 : 0;
      break;
    }
    case "stonesentry": {
      const body = P("body");
      let sq = 1, tilt = 0, roll = 0, shake = 0;
      if (st === "idle" || st === "move") shake = f.noticed ? Math.sin(c * 40) * 0.01 : 0; // a statue until it wakes
      if (st === "windup") { sq = 0.9; shake = Math.sin(age * 50) * 0.04; }
      if (st === "attack") { sq = 1.06; tilt = 0.12; }
      if (st === "recover") { const u = Math.min(1, age / 0.2); sq = 0.82 + 0.18 * u; } // THUMP
      if (st === "stun" || st === "hit") roll = Math.sin(age * 35) * 0.08;
      if (st === "defeat") { tilt = Math.min(1.4, age * 2.6); sq = 1 - Math.min(0.3, age * 0.5); }
      body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
      body.rotation.set(tilt, shake, roll + shake);
      break;
    }
    case "gulpblob": {
      const body = P("body"), jaw = P("jaw");
      let open = 0.1 + Math.sin(c * 1.6) * 0.05, lean = 0, wob = Math.sin(c * 2.2) * 0.04, sq = 1;
      if (st === "move") { wob = Math.sin(c * 5) * 0.08; sq = 1 + Math.sin(c * 5) * 0.05; }
      if (st === "windup") { open = 0.9 * Math.min(1, age / 0.4); lean = -0.25; }
      if (st === "attack") { open = age < 0.1 ? 1 : 0.05; lean = 0.55; }
      if (st === "recover") { open = 0.1 + Math.abs(Math.sin(c * 9)) * 0.2; lean = 0.25; wob = Math.sin(c * 9) * 0.08; } // chewing on nothing: the opening
      if (st === "stun" || st === "hit") { wob = Math.sin(age * 30) * 0.15; open = 0.4; }
      if (st === "defeat") { sq = 1 - Math.min(0.6, age); open = 0.6; }
      body.rotation.set(lean, 0, wob);
      body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
      jaw.scale.set(1 + open * 0.45, 1 + open * 0.6, 1 + open * 0.45);
      jaw.rotation.x = -open * 0.35;
      break;
    }
    case "shambler": {
      const body = P("body"), head = P("head"), al = P("armL"), ar = P("armR"), ll = P("legL"), lr = P("legR");
      let walk = 0, amp = 0, lean = 0.28, roll = Math.sin(c * 0.9) * 0.06, reach = -1.25, headX = 0.2, headZ = Math.sin(c * 0.7) * 0.2, drop = 0;
      if (st === "move") { walk = c * 3.2; amp = 0.35; roll = Math.sin(walk) * 0.12; }
      if (st === "windup") { reach = -2.2 * Math.min(1, age / 0.5) - 0.2; lean = 0.05; headX = -0.3; }
      if (st === "attack") { reach = -1.0; lean = 0.55; headX = 0.3; }
      if (st === "recover") { reach = -0.6; lean = 0.45; }
      if (st === "stun" || st === "hit") { roll = Math.sin(age * 25) * 0.2; reach = -0.5; }
      if (st === "defeat") { drop = Math.min(1, age * 2); reach = -0.3; }
      ll.rotation.x = Math.sin(walk) * amp;
      lr.rotation.x = -Math.sin(walk) * amp;
      al.rotation.set(reach + Math.sin(c * 1.7) * 0.08, 0, -0.1);
      ar.rotation.set(reach + Math.sin(c * 1.7 + 1) * 0.08, 0, 0.1);
      body.rotation.set(lean + drop * 1.0, 0, roll);
      body.position.y = 0.5 + Math.abs(Math.sin(walk)) * 0.03 - drop * 0.25;
      head.rotation.set(headX, 0, headZ);
      break;
    }
    case "hopplegs":
    case "emberhop": {
      const body = P("body");
      const legs = [P("leg0"), P("leg1"), P("leg2"), P("leg3")];
      let crouch = Math.sin(c * 3) * 0.03, splay = 0, tuck = 0, flip = 0, squash = 1;
      if (st === "idle" || st === "move") { crouch = -0.04 + Math.sin(c * 4) * 0.05; }
      if (st === "windup") { crouch = -0.22 * Math.min(1, age / 0.3); splay = 0.25; squash = 0.85; }
      if (st === "attack") { tuck = 0.5; squash = 1.12; }
      if (st === "recover") { const u = Math.min(1, age / 0.25); crouch = -0.25 * (1 - u); splay = 0.3 * (1 - u); squash = 0.78 + 0.22 * u; }
      if (st === "stun" || st === "hit") { flip = st === "hit" ? Math.sin(age * 30) * 0.3 : Math.PI * Math.min(1, age * 4); }
      if (st === "defeat") { flip = Math.PI * Math.min(1, age * 3); tuck = 0.8; }
      body.position.y = 0.62 + crouch;
      body.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
      body.rotation.set(0, 0, flip);
      legs.forEach((l, i) => {
        const side = i < 2 ? 1 : -1;
        const wig = st === "idle" ? Math.sin(c * 5 + i) * 0.08 : 0;
        l.rotation.set(0, 0, side * (splay - tuck) + wig);
      });
      break;
    }
  }
}

function FoeView({ L }: { L: Live }) {
  const root = useRef<THREE.Group>(null);
  const model = useMemo(() => modelFor(L.foe.sp), [L.foe.sp]);
  const parts = useRef<Record<string, THREE.Group>>({});
  const meshes = useRef<THREE.Mesh[]>([]);
  const tree = useMemo(() => {
    // nest parts by parent (one level deep is enough for these rigs; parent groups render children)
    const kids: Record<string, typeof model.parts> = {};
    for (const p of model.parts) (kids[p.parent ?? ""] ??= []).push(p);
    return kids;
  }, [model]);
  useFrame(() => {
    const g = root.current;
    if (!g) return;
    const f = L.foe;
    const on = f.st !== "gone" && Math.hypot(f.x - live.x, f.z - live.z) < ACTIVE_R && !live.house && !live.dungeon;
    g.visible = on;
    if (!on) return;
    g.position.set(f.x, heightAt(f.x, f.z) + f.y, f.z);
    g.rotation.y = f.yaw;
    pose(f.sp, f, parts.current, g);
    const mat = L.flash > 0 ? FOE_FLASH : FOE_MAT;
    for (const m of meshes.current) if (m && m.material !== mat) m.material = mat;
  });
  const render = (parent: string): React.ReactNode =>
    (tree[parent] ?? []).map((p) => (
      <group key={p.name} position={p.at} ref={(r) => { if (r) parts.current[p.name] = r; }}>
        <mesh geometry={p.geo} material={FOE_MAT} castShadow ref={(m) => { if (m && !meshes.current.includes(m)) meshes.current.push(m); }} />
        {render(p.name)}
      </group>
    ));
  return (
    <group ref={root} name={`foe-${L.foe.id}`} visible={false}>
      {render("")}
    </group>
  );
}

const POOF_COL: Record<string, string> = { dust: "#d8c8a8", leaf: "#7ac050", ash: "#ff9a50", frost: "#c8eaff", spark: "#fff0a0" };

export function CompendiumFoes() {
  const list = useMemo<Live[]>(() => SPAWNS.map((s, i) => ({ foe: makeFoe(s.id, s.sp, s.x, s.z, i + 1.37), gone: 0, flash: 0, told: false })), []);
  const solid = useRef<Solid | null>(null);
  useEffect(() => {
    const w = window as unknown as { __compendium?: unknown };
    w.__compendium = { list, stats: compendiumStats, spawns: SPAWNS, wet: SPAWNS.filter((s) => standingInWater(s.x, s.z)).map((s) => s.id) };
    return () => {
      delete w.__compendium;
      for (const L of list) delete live.foeTrack[`cf-${L.foe.id}`];
    };
  }, [list]);
  useFrame((_, raw) => {
    const dt = Math.min(0.05, raw);
    if (live.house || live.dungeon) return;
    const gs = useGame.getState();
    const hasShield = Boolean(gs.hasShield);
    const gy = heightAt(live.x, live.z);
    const power = live.spinning ? 1 : live.swingKind >= 2 ? 0.5 : 0;
    for (const L of list) {
      const f = L.foe;
      L.flash = Math.max(0, L.flash - dt);
      const d = Math.hypot(f.x - live.x, f.z - live.z);
      if (f.st === "gone") {
        delete live.foeTrack[`cf-${f.id}`];
        L.gone += dt;
        if (L.gone > RESPAWN_S && Math.hypot(f.homeX - live.x, f.homeZ - live.z) > ACTIVE_R + 10) {
          Object.assign(f, makeFoe(f.id, f.sp, f.homeX, f.homeZ, f.clock));
          L.gone = 0;
        }
        continue;
      }
      if (d > ACTIVE_R) {
        delete live.foeTrack[`cf-${f.id}`];
        continue;
      }
      const def = SPECIES[f.sp];
      const hero: HeroIn = {
        x: live.x,
        z: live.z,
        y: Math.max(0, live.y - gy),
        shieldBlocks: hasShield && live.shieldUp && shieldFacing(f.x, f.z),
        slash: live.slash ? { x: live.slash.x, z: live.slash.z, r: live.slash.r ?? 2 } : null,
        shot: shotHits(f, def.r * def.scale),
        power,
      };
      const px = f.x, pz = f.z;
      const ev = stepFoe(f, dt, gs.hp > 0 && !live.mounted ? hero : { ...hero, slash: live.mounted ? hero.slash : null }, solid.current);
      // ground foes stay out of ponds and creeks (flyers cross them)
      if (def.ai !== "flyer" && (f.x !== px || f.z !== pz) && standingInWater(f.x, f.z) && !standingInWater(px, pz)) {
        f.x = px;
        f.z = pz;
      }
      for (const e of ev) {
        if (e.k === "noticed" && !L.told && d < def.sight) {
          L.told = true;
          if (!live.hint) live.hint = def.tip;
        } else if (e.k === "struck") {
          compendiumStats.struck++;
          if (e.glance) {
            compendiumStats.glance++;
            sfx.block();
            sparkAt(f.x, heightAt(f.x, f.z) + f.y + 0.9, f.z, 5);
          } else {
            L.flash = 0.12;
            sfx.hit();
            live.hitStop = Math.max(live.hitStop, 0.05);
          }
        } else if (e.k === "blocked") {
          compendiumStats.blocked++;
          sfx.block();
          sparkAt((f.x + live.x) / 2, gy + 1.0, (f.z + live.z) / 2, 6);
        } else if (e.k === "hurtHero") {
          compendiumStats.hurt++;
          gs.hurtField(e.n, false, { x: e.fromX, z: e.fromZ });
          if (e.chill) live.hint = live.hint || "Brr! The Frostwing's touch is icy.";
        } else if (e.k === "attack") {
          if (f.st === "windup") {
            if (def.ai === "charger") sfx.snort();
            else if (def.ai === "brute") sfx.growl();
            else if (def.ai === "biter") sfx.hiss();
            else if (def.ai === "flyer") sfx.tweet();
          }
        } else if (e.k === "defeated") {
          compendiumStats.defeated[f.sp] = (compendiumStats.defeated[f.sp] ?? 0) + 1;
          sfx.foeDown();
        }
      }
      // defeat poof + drop as the defeat anim ends
      if ((f.st as string) === "gone") {
        const y = heightAt(f.x, f.z);
        puffAt(f.x, f.z, y + 0.3 + f.y * 0.5, true);
        sparkAt(f.x, y + 0.8, f.z, 8);
        void POOF_COL;
        const drop = rollDrop(f.sp, Math.random());
        if (drop) live.drops.push({ id: `cf-${f.id}-${live.playT.toFixed(2)}`, kind: drop.kind, x: f.x, z: f.z, y: 0.55, n: drop.n });
        delete live.foeTrack[`cf-${f.id}`];
        continue;
      }
      live.foeTrack[`cf-${f.id}`] = { x: f.x, z: f.z };
    }
  });
  return (
    <group name="compendium-foes">
      {list.map((L) => (
        <FoeView key={L.foe.id} L={L} />
      ))}
    </group>
  );
}
