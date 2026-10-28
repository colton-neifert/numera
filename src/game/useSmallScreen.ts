import { useEffect, useState } from "react";

/** Run 158 MOBILE_HUD: a phone-size screen (either side 500 px or less): touch controls and HUD go compact. */
export function isSmallScreen() {
  return typeof window !== "undefined" && Math.min(window.innerWidth, window.innerHeight) <= 500;
}

export function useSmallScreen() {
  const [s, setS] = useState(isSmallScreen);
  useEffect(() => {
    const go = () => setS(isSmallScreen());
    window.addEventListener("resize", go);
    window.addEventListener("orientationchange", go);
    return () => {
      window.removeEventListener("resize", go);
      window.removeEventListener("orientationchange", go);
    };
  }, []);
  return s;
}
