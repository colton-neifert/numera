// Run 154 LEAPFROG (brief 18): a village boy invites you to leapfrog. The controls hide, both walk into place, the
// camera frames the pair from the side, JUMP vaults the hero over the crouched boy on a scripted arc, then the boy
// vaults him; four jumps (three role swaps), a cheer, and the first win pays a small reward. Cancel (or any
// interruption) puts the hero back on his feet with the controls back. No math or story is touched.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { sfx } from "../audio";
import { useGame } from "../store";
import { Humanoid } from "./actors";
import { heightAt, vWorld } from "./field";
import { live } from "./live";
import { registerMini } from "./minigame";

export const LEAP_SPOT = vWorld(-5, -45.5);
/** Direction the game moves along (unit xz). */
export const LEAP_AX = { x: 0.8, z: 0.6 };
export const LEAP_GAP = 1.7;
export const LEAP_JUMPS = 4;
export const LEAP_REWARD = 15;
const VAULT_T = 0.95;
const PLACE_T = 1.2;

export type LeapState = {
  phase: "place" | "ready" | "vault" | "land" | "cheer";
  t: number;
  jump: number; // jumps done
  /** Along-axis positions (m from LEAP_SPOT) of hero and boy. */
  h: number;
  b: number;
  hy: number;
  by: number;
  cancel?: boolean;
};

/** Who leaps on jump n (hero first). */
export const leaperOf = (n: number) => (n % 2 === 0 ? "hero" : "boy");
/** Height of the vault arc at u in [0,1] (clears a crouched kid ~0.75 m tall). */
export const vaultLift = (u: number) => Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, u)))) * 1.25;

function at(s: number) {
  return { x: LEAP_SPOT.x + LEAP_AX.x * s, z: LEAP_SPOT.z + LEAP_AX.z * s };
}
const AX_YAW = Math.atan2(-LEAP_AX.x, -LEAP_AX.z);

export function startLeap() {
  live.miniJump = false;
  live.leap = { phase: "place", t: 0, jump: 0, h: -LEAP_GAP, b: 0, hy: 0, by: 0 };
  live.speed = 0;
  sfx.ok();
}

export function endLeap() {
  if (!live.leap) return;
  const p = at(live.leap.h);
  live.x = p.x;
  live.z = p.z;
  live.y = heightAt(p.x, p.z);
  live.grounded = true;
  live.crouch = false;
  live.airVy = 0;
  live.leap = null;
  live.miniJump = false;
}

/** One game tick (from the player loop). `jump` is a fresh JUMP press. */
export function stepLeap(dt: number, jump: boolean) {
  const L = live.leap;
  if (!L) return;
  if (L.cancel || live.house || live.mounted || live.swim || live.passedOut) {
    endLeap();
    return;
  }
  L.t += dt;
  // Run 158 LEAP_WIN: a JUMP from the keyboard, the overlay button (latched) or the talk key all vault; a tap made
  // while it isn't your turn is dropped, not banked.
  const press = jump || live.miniJump;
  live.miniJump = false;
  const who = leaperOf(L.jump);
  // Hero placement: walk him to his mark facing along the line.
  const hp = at(L.h + (L.phase === "vault" && who === "hero" ? Math.min(1, L.t / VAULT_T) * LEAP_GAP * 2 : 0));
  const k = L.phase === "place" ? 1 - Math.exp(-dt * 5) : 1;
  live.x += (hp.x - live.x) * k;
  live.z += (hp.z - live.z) * k;
  live.yaw = AX_YAW;
  live.speed = 0;
  const g = heightAt(live.x, live.z);
  L.hy = L.phase === "vault" && who === "hero" ? vaultLift(L.t / VAULT_T) : 0;
  live.y = g + L.hy;
  live.grounded = L.hy < 0.02;
  live.airVy = L.phase === "vault" && who === "hero" ? (L.t / VAULT_T < 0.5 ? 3 : -3) : 0;
  live.crouch = (L.phase === "ready" || L.phase === "vault") && who === "boy";
  L.by = L.phase === "vault" && who === "boy" ? vaultLift(L.t / VAULT_T) : 0;
  if (L.phase === "place" && L.t > PLACE_T) {
    live.x = hp.x;
    live.z = hp.z;
    live.y = heightAt(hp.x, hp.z);
    L.phase = "ready";
    L.t = 0;
    live.banner = "Leapfrog! Press JUMP to vault over him.";
    live.bannerMs = 2600;
  } else if (L.phase === "ready" && ((who === "hero" && press) || (who === "boy" && L.t > 0.9))) {
    L.phase = "vault";
    L.t = 0;
    sfx.jump();
  } else if (L.phase === "vault" && L.t > VAULT_T) {
    if (who === "hero") L.h += LEAP_GAP * 2;
    else L.b += LEAP_GAP * 2;
    L.jump += 1;
    L.phase = "land";
    L.t = 0;
    sfx.step();
  } else if (L.phase === "land" && L.t > 0.45) {
    L.t = 0;
    L.phase = L.jump >= LEAP_JUMPS ? "cheer" : "ready";
    if (L.phase === "cheer") {
      const st = useGame.getState();
      if (!(st.quests ?? {}).leapfrog) {
        st.setQuest("leapfrog", 1);
        useGame.setState({ coins: st.coins + LEAP_REWARD });
        live.banner = `You won leapfrog! +${LEAP_REWARD} coins`;
        sfx.secretFound();
      } else live.banner = "Leapfrog again! Great vaults.";
      live.bannerMs = 2600;
    }
  } else if (L.phase === "cheer" && L.t > 3.2) {
    endLeap();
  }
}

/** Boy position along the line (vaulting: between his mark and 2 gaps ahead). */
export function boyAt(L: LeapState | null) {
  if (!L) return { ...LEAP_SPOT, y: 0, crouch: false };
  const who = leaperOf(L.jump);
  const s = L.b + (L.phase === "vault" && who === "boy" ? Math.min(1, L.t / VAULT_T) * LEAP_GAP * 2 : 0);
  const p = at(s);
  return { ...p, y: L.by, crouch: (L.phase === "ready" || L.phase === "vault" || L.phase === "place") && who === "hero" };
}

const BOY_LOOK = {
  tunic: "#4f7fa8",
  sash: "#d9b45a",
  hair: "#6a4426",
  skin: "#c8946c",
  boots: "#3a2a1e",
  pants: "#5b4a3a",
};

export function LeapfrogBoy() {
  const root = useRef<THREE.Group>(null);
  const crouch = useRef(false);
  const gait = useRef(false);
  const wave = useRef(false);
  const look = useMemo(() => BOY_LOOK as never, []);
  useFrame(() => {
    if (!root.current) return;
    const L = live.leap;
    const b = boyAt(L);
    const g = heightAt(b.x, b.z);
    root.current.position.set(b.x, g + b.y, b.z);
    // Idle he faces the path toward the hero's side; in the game he faces along the line.
    if (L) root.current.rotation.y = AX_YAW;
    else root.current.rotation.y = Math.atan2(-(live.x - b.x), -(live.z - b.z));
    // Run 158 LEAP_CROUCH: the rig bends into a real leapfrog crouch (was a 0.58 squash of the whole body).
    crouch.current = b.crouch;
    wave.current = !L ? Math.hypot(live.x - b.x, live.z - b.z) < 7 : L.phase === "cheer";
    live.nearLeap = !L && !live.house && !live.mounted && Math.hypot(live.x - b.x, live.z - b.z) < 2.4;
  });
  return (
    <group ref={root}>
      <Humanoid look={look} kid gait={gait} wave={wave} crouch={crouch} />
    </group>
  );
}

registerMini({
  id: "leapfrog",
  hud: () =>
    live.leap
      ? {
          title: "Leapfrog",
          info: live.leap.phase === "cheer" ? `You did it! Jumps ${LEAP_JUMPS} / ${LEAP_JUMPS}` : `Jumps ${live.leap.jump} / ${LEAP_JUMPS}`,
          say: live.leap.phase === "cheer" ? "Thanks for playing!" : undefined,
          jump: live.leap.phase === "ready" && leaperOf(live.leap.jump) === "hero",
          hideHud: true,
        }
      : null,
  cancel: () => {
    if (live.leap) live.leap.cancel = true;
  },
});
