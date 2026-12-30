import { useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { adjustableLoop, playClip, type AdjustableLoop } from "../audio";
import { live } from "./live";

let slide: AdjustableLoop | null = null;
let wasShield = false;
let lastShieldAt = -1e9;

function stop() {
  slide?.stop(0.12);
  slide = null;
  wasShield = false;
}

/** NUM-237: one watcher for every shield control and both kinds of shield sledding. */
export function HeroActionAudio({ paused = false }: { paused?: boolean }) {
  useFrame(() => {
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
