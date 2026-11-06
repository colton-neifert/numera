/**
 * Run 177 COMPENDIUM: per-species pose (pure: reads the foe brain state, writes part-group transforms).
 * Split out of CompendiumFoes.tsx so the fidelity lab (screenshots/foelab) can pose a model exactly like the game.
 */
import type * as THREE from "three";
import { SPECIES, type SpeciesId } from "./foeDefs";
import type { Foe } from "./foeBrain";

/** Per-species pose: writes rotations/positions on the named part groups. */
/** Run 177 HULK v2 knuckle-walk rig: hunch, arm angle in the world (negative = fists forward), splay, hip height. */
const GOLEM: Partial<Record<SpeciesId, { lean: number; arm: number; splay: number; hipY: number }>> = {
  magmahulk: { lean: 0.38, arm: -0.12, splay: 0.1, hipY: 0.56 },
  thornhulk: { lean: 0.36, arm: -0.12, splay: 0.1, hipY: 0.515 },
  mossgolem: { lean: 0.36, arm: -0.12, splay: 0.1, hipY: 0.504 },
  rubblehulk: { lean: 0.12, arm: -0.32, splay: 0.16, hipY: 0.42 },
  cairntitan: { lean: 0.1, arm: -0.08, splay: 0.14, hipY: 0.9 },
};

export function pose(sp: SpeciesId, f: Foe, parts: Record<string, THREE.Group>, root: THREE.Group) {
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
    case "tuskrump":
    case "fusemouse": {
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
      body.position.y = (sp === "fusemouse" ? 0.35 : 0.86) + bob;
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
    case "buzzbee":
    case "glimmerbub":
    case "hexrobe":
    case "duskmage":
    case "tidemage":
    case "stonemage":
    case "whirlgust":
    case "bubbleclutch":
    case "glowgulper":
    case "snapfin": {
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
      if (sp === "glimmerbub" || sp === "bubbleclutch") { const b = Math.sin(c * 8) * 0.35; wr.rotation.set(0.2, -0.3, b); wl.rotation.set(0.2, 0.3, -b); body.rotation.z = Math.sin(c * 1.5) * 0.15; if (st === "attack") body.rotation.x = 0.5; }
      if (sp === "whirlgust") { body.rotation.y = c * 8; body.rotation.z = Math.sin(c * 3) * 0.08; if (st === "attack") body.rotation.x = 0.25; if (st === "defeat") body.rotation.y = c * 14; }
      if (sp === "hexrobe" || sp === "duskmage" || sp === "tidemage" || sp === "stonemage") {
        const cast = st === "windup" ? -1.6 * Math.min(1, age / 0.45) : st === "attack" ? 0.4 : -0.4 + Math.sin(c * 1.2) * 0.08;
        wr.rotation.set(cast, 0, 0.2); wl.rotation.set(-0.5 + Math.sin(c * 1.5) * 0.15, 0, -0.2);
        body.rotation.y = st === "attack" ? Math.sin(age * 20) * 0.1 : Math.sin(c * 0.8) * 0.1;
        if (st === "hit" || st === "stun") body.rotation.y = Math.sin(c * 10) * 0.4; // blink wobble
        if (st === "defeat") body.rotation.x = Math.min(1.2, age * 2.5);
      }
      body.position.y = (sp === "needlewasp" ? 0.15 : 0) + Math.sin(c * (sp === "rookbeak" ? 7 : sp === "hexrobe" || sp === "duskmage" || sp === "tidemage" || sp === "stonemage" ? 3 : 15)) * 0.05;
      break;
    }
    case "grubgob": {
      // Run 177 GOBLIN v3: crouched low, hunched; empty hands hang long and low; attack = low claw rake.
      const body = P("body"), head = P("head"), al = P("armL"), ar = P("armR"), ll = P("legL"), lr = P("legR");
      let walk = 0, amp = 0, lean = 0.62, roll = 0, rake = 0.12, headY = 0, headX = -0.48; // GOB_FID2: deeper crouch
      if (st === "idle") { headY = Math.sin(c * 0.8) * 0.4; rake = 0.12 + Math.sin(c * 1.4) * 0.05; }
      if (st === "move") { walk = c * 7.5; amp = 0.4; roll = Math.sin(c * 7.5) * 0.08; lean = 0.5; }
      if (st === "windup") { rake = -0.7 * Math.min(1, age / 0.35); lean = 0.3; }
      if (st === "attack") { rake = -0.7 + Math.min(1, age / 0.12) * 1.9; lean = 0.6; }
      if (st === "recover") { rake = 0.6; lean = 0.5; }
      if (st === "stun") { roll = Math.sin(c * 5) * 0.2; headY = Math.sin(c * 8) * 0.45; lean = 0.25; }
      if (st === "hit") { lean = 0.15; roll = Math.sin(age * 30) * 0.15; }
      if (st === "defeat") { lean = -Math.min(1.2, age * 2.8); }
      // legs counter the body lean so the bent knees stay under him
      ll.rotation.x = -lean + Math.sin(walk) * amp;
      lr.rotation.x = -lean - Math.sin(walk) * amp;
      // arms hang straight down from the hunched shoulders (counter the lean), slight outward splay
      al.rotation.set(-lean + 0.15 - Math.sin(walk) * amp * 0.4, 0, -0.1);
      ar.rotation.set(-lean + rake + Math.sin(walk) * amp * 0.4, 0, 0.1);
      body.rotation.set(lean, 0, roll);
      body.position.y = 0.38 + Math.abs(Math.sin(walk)) * 0.03 + (st === "idle" ? Math.sin(c * 2.2) * 0.01 : 0); // GOB_FID2 lower crouch
      head.rotation.set(headX, headY, 0);
      break;
    }
    case "maskedgob":
    case "gullbrig":
    case "bomblet":
    case "finfolk":
    case "finfolkspear": {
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
      body.position.y = (sp === "bomblet" ? 0.35 : 0.42) + Math.abs(Math.sin(walk)) * 0.05 + (st === "idle" ? Math.sin(c * 2.2) * 0.01 : 0);
      head.rotation.set(headX, headY, 0);
      break;
    }
    case "reedarcher":
    case "bonesarcher": {
      const body = P("body"), head = P("head"), al = P("armL"), ar = P("armR"), ll = P("legL"), lr = P("legR");
      const bones = sp === "bonesarcher";
      let walk = 0, amp = 0, lean = 0.08, roll = 0, draw = -0.35, pull = -0.4, headY = 0, headX = 0, drop = 0;
      if (st === "idle") { headY = Math.sin(c * 0.9) * 0.4; draw = -0.5 + Math.sin(c * 1.2) * 0.05; }
      if (st === "move") { walk = c * (bones ? 8 : 7); amp = 0.5; roll = Math.sin(walk) * 0.08; }
      if (st === "windup") {
        const u = Math.min(1, age / 0.5);
        draw = -0.35 - 1.4 * u; pull = -0.4 - 1.6 * u; lean = -0.1 * u; headX = -0.15;
      }
      if (st === "attack") { draw = -1.7 + Math.min(1, age / 0.1) * 1.5; pull = 0.3; lean = 0.15; } // release
      if (st === "recover") { draw = -0.2; pull = -0.2; lean = 0.12; }
      if (st === "stun") { roll = Math.sin(c * 6) * 0.18; headY = Math.sin(c * 7) * 0.4; draw = 0.2; }
      if (st === "hit") { lean = -0.3; roll = Math.sin(age * 30) * 0.15; }
      if (st === "defeat") { lean = bones ? 0 : -Math.min(1.4, age * 3); drop = bones ? Math.min(1, age * 2.2) : 0; }
      ll.rotation.x = Math.sin(walk) * amp;
      lr.rotation.x = -Math.sin(walk) * amp;
      al.rotation.set(pull, 0.4, -0.3 - drop * 0.8);
      ar.rotation.set(draw, 0, 0.2 + drop * 0.8);
      body.rotation.set(lean, 0, roll);
      body.scale.set(1, 1 - drop * 0.5, 1);
      body.position.y = (bones ? 0.48 : 0.42) + Math.abs(Math.sin(walk)) * 0.04 - drop * 0.25;
      head.rotation.set(headX + drop * 0.7, headY, drop * 0.5);
      break;
    }
    case "gloomknight":
    case "ironhulk": {
      const body = P("body"), head = P("head"), al = P("armL"), ar = P("armR"), ll = P("legL"), lr = P("legR");
      const chest = parts["chest"], pl = parts["pauldronL"], pr = parts["pauldronR"];
      let walk = 0, amp = 0, lean = 0.1, roll = 0, wep = -0.3, guard = -0.5, headY = 0, headX = 0;
      if (st === "idle") { headY = Math.sin(c * 0.6) * 0.35; wep += Math.sin(c * 1.2) * 0.04; }
      if (st === "move") { walk = c * 5.5; amp = 0.4; roll = Math.sin(walk) * 0.06; }
      if (st === "windup") { const u = Math.min(1, age / 0.5); wep = -0.3 - 2.0 * u; lean = -0.15 * u; guard = -0.2; }
      if (st === "attack") { const u = Math.min(1, age / 0.12); wep = -2.3 + 3.2 * u; lean = 0.35 * u; }
      if (st === "recover") { wep = 0.8; lean = 0.3; guard = 0.2; headX = 0.15; }
      if (st === "stun") { roll = Math.sin(c * 5) * 0.15; guard = 0.3; wep = 0.2; lean = -0.1; }
      if (st === "hit") { lean = -0.28; roll = Math.sin(age * 28) * 0.12; }
      if (st === "defeat") { lean = -Math.min(1.5, age * 2.8); wep = 0.5; }
      ll.rotation.x = Math.sin(walk) * amp;
      lr.rotation.x = -Math.sin(walk) * amp;
      al.rotation.set(guard - Math.sin(walk) * amp * 0.25, 0.3, -0.2);
      ar.rotation.set(wep, 0, 0.15);
      body.rotation.set(lean, 0, roll);
      body.position.y = (sp === "ironhulk" ? 0.55 : 0.5) + Math.abs(Math.sin(walk)) * 0.04;
      head.rotation.set(headX, headY, 0);
      // armour plates fall away as HP is chipped (pose reads f.hp vs species max)
      const maxHp = SPECIES[sp].hp;
      const plates = Math.max(0, Math.min(1, (f.hp - 1) / Math.max(1, maxHp * 0.55)));
      if (chest) chest.scale.setScalar(plates > 0.55 ? 1 : 0.001);
      if (pl) pl.scale.setScalar(plates > 0.25 ? 1 : 0.001);
      if (pr) pr.scale.setScalar(plates > 0.4 ? 1 : 0.001);
      break;
    }
    case "cragmaw": {
      const body = P("body"), head = P("head"), jaw = P("jaw");
      let bob = Math.sin(c * 1.6) * 0.02, pitch = 0.05, roll = 0, open = 0.1 + Math.sin(c * 1.4) * 0.05, rear = 0;
      if (st === "move") { bob = Math.abs(Math.sin(c * 7)) * 0.05; pitch = 0.1; }
      if (st === "windup") { rear = Math.min(1, age / 0.4); open = 0.85 * rear; pitch = -0.15; }
      if (st === "attack") { open = age < 0.12 ? 1 : 0.15; pitch = 0.25; rear = 0.3; }
      if (st === "recover") { open = 0.35; pitch = 0.15; } // mouth still ajar: bomb window
      if (st === "stun") { roll = Math.sin(c * 6) * 0.2; open = 0.7; }
      if (st === "hit") { roll = Math.sin(age * 30) * 0.15; open = 0.4; }
      if (st === "defeat") { roll = Math.min(1.4, age * 2.8); open = 0.5; }
      body.position.y = 0.7 + bob + rear * 0.15;
      body.rotation.set(pitch, 0, roll);
      head.rotation.x = -rear * 0.25 + (st === "attack" ? 0.2 : 0);
      jaw.rotation.x = open * 0.9;
      break;
    }
    case "cragpup": {
      const body = P("body"), head = P("head");
      let gait = 0, amp = 0, bob = 0, headX = Math.sin(c * 1.5) * 0.15, pitch = 0.05, roll = 0;
      if (st === "idle") bob = Math.sin(c * 2.2) * 0.015;
      if (st === "move") { gait = c * 10; amp = 0.1; bob = Math.abs(Math.sin(c * 10)) * 0.05; }
      if (st === "windup") { headX = 0.35; pitch = -0.1; }
      if (st === "attack") { gait = c * 16; bob = Math.abs(Math.sin(c * 16)) * 0.1; pitch = 0.15; headX = 0.4; }
      if (st === "recover") { pitch = -0.12; headX = -0.1; }
      if (st === "stun") { roll = Math.sin(c * 7) * 0.2; }
      if (st === "hit") { roll = Math.sin(age * 35) * 0.2; pitch = -0.2; }
      if (st === "defeat") { roll = Math.min(1.5, age * 3.2); }
      body.position.y = 0.42 + bob;
      body.rotation.set(pitch, 0, roll + Math.sin(gait) * amp);
      head.rotation.x = headX;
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
    case "hangspinner":
    case "gildedhang": {
      const body = P("body"), ll = P("legsL"), lr = P("legsR");
      const big = sp === "broodweaver";
      const hang = sp === "hangspinner" || sp === "gildedhang";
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
    case "ropesnap": {
      // ROPE_FID2: baked pretzel body — keep pose near-static so silhouette holds
      const s0 = P("seg0"), head = P("head");
      let bob = Math.sin(c * 1.6) * 0.02, lean = 0, roll = 0;
      if (st === "windup") lean = -0.12 * Math.min(1, age / 0.3);
      if (st === "attack") lean = 0.25;
      if (st === "hit" || st === "stun") roll = Math.sin(age * 28) * 0.2;
      if (st === "defeat") lean = Math.min(1.0, age * 2.2);
      s0.position.set(0, 0.08 + bob, 0);
      s0.rotation.set(lean, Math.sin(c * 1.1) * 0.05, roll);
      if (head) head.rotation.set(0, 0, 0);
      break;
    }
    case "hisslet":
    case "coilcrusher": {
      const s0 = P("seg0"), s1 = P("seg1"), s2 = P("seg2"), s3 = P("seg3"), head = P("head");
      const s4 = parts["seg4"];
      const giant = sp === "coilcrusher";
      const sp2 = st === "move" ? (giant ? 5 : 7) : 2.2;
      const amp = st === "move" ? (giant ? 0.35 : 0.45) : (giant ? 0.18 : 0.14);
      let rear = 0, lunge = 0, roll = 0, jaw = 0;
      const dart = false;
      // Run 177 SNAKE v2: idle = tall S-rear over a tight ground coil (Payton: NOT a flat tube)
      if (st === "idle") rear = (dart ? 0.55 : giant ? 0.6 : 0.65) + Math.sin(c * 1.3) * 0.05; // ROPE_FID: coiled idle for ropesnap too
      if (st === "windup") rear = Math.min(1, age / 0.3) * (dart ? 0.6 : giant ? 0.85 : 0.9);
      if (st === "attack" && !dart) { rear = 0.55; lunge = Math.min(1, age / 0.1); jaw = 0.55; }
      if (st === "attack" && dart) jaw = 0.4;
      if (st === "recover") { lunge = Math.max(0, 1 - age * 1.2); rear = 0.35; }
      if (st === "stun" || st === "hit") roll = Math.sin(age * 30) * 0.3;
      if (st === "defeat") roll = Math.min(Math.PI * 0.9, age * 5);
      // raise the front high; coil the rest into a spiral on the ground
      s0.position.set(0, (giant ? 0.28 : 0.2) + rear * (giant ? 0.6 : 0.45) + lunge * 0.05, lunge * (giant ? 1.15 : 0.9));
      s0.rotation.set(-rear * 0.95 + lunge * 0.3, Math.sin(c * sp2) * amp * 0.4, roll);
      const coil = st === "idle" || st === "windup" ? (giant ? 0.85 : 0.8) : st === "recover" ? 0.3 : 0.1; // SNAKE v3: wider, longer coil
      // S-curve: seg1 counters the rear, then segs 2-4 wrap into a horizontal coil
      s1.rotation.set(rear * 1.05 - lunge * 0.3, -Math.sin(c * sp2 - 1) * amp + coil * 0.55, 0);
      s2.rotation.set(rear * 0.15, Math.sin(c * sp2 - 2) * amp * (1 - coil * 0.7) + coil * 1.0, 0);
      s3.rotation.set(-rear * 0.1, -Math.sin(c * sp2 - 3) * amp * (1 - coil * 0.7) + coil * 1.0, 0);
      if (s4) s4.rotation.set(0, Math.sin(c * sp2 - 4) * amp * (1 - coil * 0.7) + coil * 1.0, 0);
      // SNAKE v3: extra tail segments keep winding the ground coil (tighter each turn)
      for (let i = 5; parts[`seg${i}`]; i++) parts[`seg${i}`]!.rotation.set(0, Math.sin(c * sp2 - i) * amp * (1 - coil * 0.7) + coil * 0.95, 0);
      head.rotation.x = -jaw * 0.45 + rear * 0.55 + (st === "windup" ? Math.sin(c * 20) * 0.08 : Math.sin(c * 2.2) * 0.04);
      head.rotation.y = Math.sin(c * 0.9) * 0.12;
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
    case "stonesentry":
    case "sentinelnight":
    case "maskedcolossus": {
      const body = P("body");
      let sq = 1, tilt = 0, roll = 0, shake = 0;
      if (st === "idle" || st === "move") shake = f.noticed ? Math.sin(c * 40) * 0.01 : 0; // a statue until it wakes
      if (st === "windup") { sq = 0.9; shake = Math.sin(age * 50) * 0.04; }
      if (st === "attack") { sq = 1.06; tilt = 0.12; }
      if (st === "recover") { const u = Math.min(1, age / 0.2); sq = 0.82 + 0.18 * u; } // THUMP
      if (st === "stun" || st === "hit") roll = Math.sin(age * 35) * 0.08;
      if (st === "defeat") { tilt = Math.min(1.4, age * 2.6); sq = 1 - Math.min(0.3, age * 0.5); }
      if (sp === "maskedcolossus") {
        let lean = 0.1, wep = -0.2;
        if (st === "move") { lean = 0.12; }
        if (st === "windup") { wep = -1.5 * Math.min(1, age / 0.45); lean = -0.15; }
        if (st === "attack") { wep = 0.8; lean = 0.35; }
        if (st === "recover") { wep = 0.6; lean = 0.3; }
        if (st === "hit" || st === "stun") roll = Math.sin(age * 25) * 0.12;
        if (st === "defeat") lean = -Math.min(1.3, age * 2.5);
        body.rotation.set(lean, 0, roll);
        body.position.y = Math.abs(Math.sin(c * (st === "move" ? 5 : 1))) * 0.03;
        break;
      }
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
    case "mossgolem":
    case "thornhulk":
    case "rubblehulk":
    case "cairntitan":
    case "magmahulk": {
      // Run 177 HULK v2: hunched knuckle-walk (gorilla) rig. Arms/legs are counter-rotated against the hunch so the
      // knuckles plant on the ground and the legs stay under the hips; windup = both fists overhead, attack = slam.
      const body = P("body"), head = P("head"), al = P("armL"), ar = P("armR"), ll = P("legL"), lr = P("legR");
      const G = GOLEM[sp]!;
      const L = G.lean;
      let walk = 0, amp = 0, lean = L, roll = Math.sin(c * 0.8) * 0.025, arm = G.arm + Math.sin(c * 1.6) * 0.03, swing = 0, headX = -L * 0.7 + Math.sin(c * 0.6) * 0.05, headY = Math.sin(c * 0.45) * 0.3, drop = 0, bob = Math.sin(c * 1.6) * 0.012;
      if (st === "move") { walk = c * 3.4; amp = 0.34; swing = 0.42; roll = Math.sin(walk) * 0.07; headY = 0; bob = Math.abs(Math.sin(walk)) * 0.035; }
      if (st === "windup") { const u = Math.min(1, age / 0.5); arm = G.arm - 2.5 * u; lean = L * (1 - 0.6 * u); headX = -L * 0.7 - 0.25 * u; headY = 0; }
      if (st === "attack") { const u = Math.min(1, age / 0.14); arm = G.arm - 2.5 + 2.2 * u; lean = L + 0.22 * u; headX = -L * 0.5; headY = 0; }
      if (st === "recover") { arm = G.arm - 0.35; lean = L + 0.2; headX = -L * 0.3; headY = 0; }
      if (st === "stun" || st === "hit") { roll = Math.sin(age * 25) * 0.16; arm = G.arm + 0.2; headY = Math.sin(age * 18) * 0.3; }
      if (st === "defeat") { drop = Math.min(1, age * 2); arm = G.arm + 0.5 * drop; }
      const sw = Math.sin(walk);
      ll.rotation.set(-lean + sw * amp, 0, 0);
      lr.rotation.set(-lean - sw * amp, 0, 0);
      al.rotation.set(-lean + arm - sw * swing, 0, -G.splay);
      ar.rotation.set(-lean + arm + sw * swing, 0, G.splay);
      body.rotation.set(lean + drop * 0.9, 0, roll);
      body.position.y = G.hipY + bob - drop * G.hipY * 0.45;
      head.rotation.set(headX, headY, 0);
      break;
    }
    case "shambler":
    case "wrapwalker":
    case "tombshuffler": {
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
      const baseY = 0.5;
      body.position.y = baseY + Math.abs(Math.sin(walk)) * 0.03 - drop * 0.25;
      head.rotation.set(headX, 0, headZ);
      if (sp === "wrapwalker" || sp === "tombshuffler") {
        lean = sp === "tombshuffler" ? 0.18 : 0.22;
        if (st === "move") { walk = c * (sp === "tombshuffler" ? 2.6 : 3.0); amp = 0.3; }
        body.rotation.set(lean + (st === "attack" ? 0.35 : 0) + drop, 0, roll);
      }
      break;
    }

    case "blastbloom": {
      const base = P("base"), stem = P("stem"), body = P("body");
      let sway = Math.sin(c * 1.4) * 0.08, bob = Math.sin(c * 2.2) * 0.02, lean = 0;
      if (st === "windup") { lean = -0.15 * Math.min(1, age / 0.35); sway = 0; }
      if (st === "attack") { lean = 0.45; bob = 0.05; }
      if (st === "recover") { lean = 0.2; sway = Math.sin(c * 6) * 0.1; }
      if (st === "hit" || st === "stun") { sway = Math.sin(age * 30) * 0.2; }
      if (st === "defeat") { lean = Math.min(1.2, age * 2.5); bob = -age * 0.2; }
      base.rotation.set(0, Math.sin(c * 0.5) * 0.05, 0);
      stem.rotation.set(lean * 0.4 + sway * 0.3, 0, sway);
      body.rotation.set(lean * 0.5, Math.sin(c * 1.1) * 0.1, sway * 0.5);
      // BLAST_FID3: nest bud in stem cup (was 0.95 float gap)
      body.position.y = 0.16 + bob;
      break;
    }

    case "hopplegs":
    case "emberhop":
    case "blazejelly":
    case "frostjelly": {
      const body = P("body");
      const legs = [P("leg0"), P("leg1"), P("leg2"), P("leg3")];
      let crouch = Math.sin(c * 3) * 0.03, splay = 0, tuck = 0, flip = 0, squash = 1;
      if (st === "idle" || st === "move") { crouch = -0.04 + Math.sin(c * 4) * 0.05; }
      if (st === "windup") { crouch = -0.22 * Math.min(1, age / 0.3); splay = 0.25; squash = 0.85; }
      if (st === "attack") { tuck = 0.5; squash = 1.12; }
      if (st === "recover") { const u = Math.min(1, age / 0.25); crouch = -0.25 * (1 - u); splay = 0.3 * (1 - u); squash = 0.78 + 0.22 * u; }
      if (st === "stun" || st === "hit") { flip = st === "hit" ? Math.sin(age * 30) * 0.3 : Math.PI * Math.min(1, age * 4); }
      if (st === "defeat") { flip = Math.PI * Math.min(1, age * 3); tuck = 0.8; }
      body.position.y = (sp === "blazejelly" || sp === "frostjelly" ? 0.4 : 0.62) + crouch;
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

