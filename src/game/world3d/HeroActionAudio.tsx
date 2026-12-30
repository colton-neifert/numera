import { useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { adjustableLoop, getAmbMix, playClip, playClipHandle, type AdjustableLoop } from "../audio";
import { gameClock, live } from "./live";
import { areaMusicAt } from "../areaMusic";
import { SOUND_FERRIES } from "./duskspireCastleRules";
import { VILLAGE_MUSIC } from "../villageMusic";

let slide: AdjustableLoop | null = null;
let wasShield = false;
let lastShieldAt = -1e9;

function stop() {
  stopWorld();
  swimSound?.stop(0.12);
  swimSound = null;
  slide?.stop(0.12);
  slide = null;
  wasShield = false;
}

let swimSound: ReturnType<typeof playClipHandle> | null = null;
let nextSwim = 0;
let worldLoop: AdjustableLoop | null = null;
let worldLoopName = "";
let nextWorldAt = 0;
let nextWorldShot = 0;

function stopWorld() {
  worldLoop?.stop(1.0);
  worldLoop = null;
  worldLoopName = "";
}

function stepWorldAudio(worldId: string | undefined, held: boolean) {
  const now = performance.now() / 1000;
  const swimming = live.swim && !held && !live.talking && (Math.abs(live.speed) > 1.2 || live.groundSpeed > 1.2);
  if (!swimming && swimSound) {
    swimSound.stop(0.2);
    swimSound = null;
  }
  if (swimming && now >= nextSwim) {
    swimSound = playClipHandle("swim-strokes", 0.42 * Math.max(0, getAmbMix()));
    nextSwim = now + 2.1;
  }

  if (now < nextWorldAt) return;
  nextWorldAt = now + 1;
  const x = live.x, z = live.z;
  const realm = live.realm || "surface";
  const hour = gameClock().t;
  const day = hour >= 6 && hour < 19;
  let name = "";
  let volume = 0.25;
  let occasional = "";
  if (!live.story && worldId) {
    if (worldId === "keep") occasional = "castle-torches-echo-footsteps";
    else if (worldId === "meadow") {
      if (live.cave || realm === "oldroot" || realm === "grotto" || realm === "waystone") occasional = "cave-drip-echo";
      else if (!live.house && !live.dungeon) {
        if (realm === "deepwood") {
          if (day && !live.raining) name = "forest-birds-leaves-loop";
        } else if (realm === "surface") {
          const ferry = SOUND_FERRIES.find((f) => Math.hypot(x - f.x, z - f.z) < 55);
          const village = VILLAGE_MUSIC.find((v) => v.place === "meadow" && Math.hypot(x - v.x, z - v.z) < v.full);
          if (ferry) {
            name = "ferry-dock-sea-waves";
            volume *= Math.max(0.2, 1 - Math.hypot(x - ferry.x, z - ferry.z) / 55);
          } else if (village) {
            if (day && !live.raining) occasional = "village-chatter-well-bucket";
          } else {
            const area = areaMusicAt(x, z);
            if (area === "forest-exploring" && day && !live.raining) name = "forest-birds-leaves-loop";
            else if (live.dusk > 0.75 && !live.raining && area !== "snowy-lands" && area !== "desert-hot-lands") occasional = "cricket-chirp-hop";
          }
        }
      }
    }
  }
  if (held && !live.story) {
    // Keep the current ambience, but follow volume settings while paused.
    if (worldLoop) worldLoop.set(volume);
    return;
  }
  if (name !== worldLoopName) {
    stopWorld();
    if (name) {
      worldLoop = adjustableLoop(name, true);
      worldLoopName = name;
    }
  }
  worldLoop?.set(volume);
  if (occasional && !live.paused && now >= nextWorldShot) {
    nextWorldShot = now + (occasional === "cricket-chirp-hop" ? 35 : 18) + Math.random() * 15;
    playClip(occasional, 0.28 * Math.max(0, getAmbMix()));
  }
}

/** NUM-237: one watcher for every shield control and both kinds of shield sledding. */
export function HeroActionAudio({ paused = false, worldId }: { paused?: boolean; worldId?: string }) {
  useFrame(() => {
    stepWorldAudio(worldId, paused || live.paused || Boolean(live.story));
    const held = paused || live.paused || Boolean(live.story);
    const shield = Boolean(live.shieldUp && live.hasShield && !live.sled);
    const now = performance.now();
    if (shield && !wasShield && !held && now - lastShieldAt > 180) {
      lastShieldAt = now;
      playClip("shield-raise", 0.6, { rate: 0.97 + Math.random() * 0.06 });
    }
    wasShield = shield;

    const s = live.sled;
    const sliding = Boolean(s && !held && !live.talking && s.hop < 0.08 && Math.abs(live.sledSpeed) > 0.8);
    if (sliding) {
      if (!slide) slide = adjustableLoop("shield-sled-slide-loop");
      slide.set(0.2 + 0.18 * Math.min(1, Math.abs(live.sledSpeed) / 14));
    } else if (slide) {
      slide.stop(0.12);
      slide = null;
    }
  });
  useEffect(() => () => stop(), []);
  return null;
}
