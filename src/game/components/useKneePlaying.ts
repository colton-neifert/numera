import { useEffect, useState } from "react";
import { kneeLive } from "../world3d/kneeBallLive";

/** Cheap poll that re-renders only when a match starts or ends. */
export function useKneePlaying() {
  const [playing, setPlaying] = useState(kneeLive.playing);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      setPlaying(kneeLive.playing);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return playing;
}
