import { useEffect, useState } from "react";
import { atmo } from "./lush/atmo";
import { live } from "./live";
import { GLAZE_GRADIENT, PAINT_LAYERS, paintFinishParams, paintGlaze, painterlyOn, paintRng, type PaintTier } from "./painterly";

/**
 * NUM-67 PAINTERLY: the still paper / gouache finish laid over the 3D canvas (see painterly.ts). Pure CSS on one
 * (Low / iPad) or three (High) absolutely positioned, pointer-transparent layers; the grain tiles are drawn once on
 * a small 2D canvas and reused. Nothing here re-renders per frame (the glaze opacity is checked once a second and
 * only changes in 0.05 steps), and it adds no WebGL work at all.
 */
const tiles = new Map<string, string>();

function tile(kind: "finish" | "weave", size: number, grain: number): string {
  const key = kind + size + grain;
  const hit = tiles.get(key);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (!g) return "";
  const rnd = paintRng(kind === "finish" ? 67 : 167);
  if (kind === "finish") {
    // Gouache mottling: a few broad, very faint warm and cool dabs, so flat colour reads as painted, not printed.
    for (let i = 0; i < 26; i++) {
      const x = rnd() * size, y = rnd() * size, r = 10 + rnd() * 26;
      const warm = rnd() > 0.45;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, warm ? "rgba(120,70,30,0.035)" : "rgba(255,244,220,0.04)");
      grd.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grd;
      // drawn at the 9 wrapped offsets so the tile repeats seamlessly
      for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
    // Paper tooth: fine umber and cream specks.
    for (let i = 0; i < size * size * 0.06; i++) {
      const a = (grain * (0.4 + rnd())).toFixed(3);
      g.fillStyle = rnd() > 0.5 ? "rgba(70,40,18," + a + ")" : "rgba(255,240,212," + a + ")";
      g.fillRect(Math.floor(rnd() * size), Math.floor(rnd() * size), 1, 1);
    }
  } else {
    // Canvas weave for soft-light: mid grey is neutral; threads a touch lighter / darker.
    g.fillStyle = "rgb(128,128,128)";
    g.fillRect(0, 0, size, size);
    const grey = (spread: number, a: number) => {
      const v = 128 + Math.round((rnd() - 0.5) * spread);
      return "rgba(" + v + "," + v + "," + v + "," + a + ")";
    };
    for (let y = 0; y < size; y += 2) {
      g.fillStyle = grey(22, 0.55);
      g.fillRect(0, y, size, 1);
    }
    for (let x = 0; x < size; x += 2) {
      g.fillStyle = grey(22, 0.45);
      g.fillRect(x, 0, 1, size);
    }
    for (let i = 0; i < size * size * 0.08; i++) {
      g.fillStyle = grey(70, 0.5);
      g.fillRect(Math.floor(rnd() * size), Math.floor(rnd() * size), 1, 1);
    }
  }
  const url = c.toDataURL("image/png");
  tiles.set(key, url);
  return url;
}

export function PainterlyFinish({ tier, dungeon }: { tier: PaintTier; dungeon: boolean }) {
  const [urls, setUrls] = useState<{ finish: string; weave: string } | null>(null);
  const p = paintFinishParams(tier, dungeon);
  useEffect(() => {
    if (!painterlyOn(window.location.search)) return;
    setUrls({ finish: tile("finish", p.tile, p.grain), weave: tier === "high" ? tile("weave", p.tile, p.grain) : "" });
  }, [tier, p.tile, p.grain]);
  const [glaze, setGlaze] = useState(0);
  useEffect(() => {
    if (!urls) return;
    const tick = () => setGlaze(paintGlaze(live.dusk, atmo.glow, Boolean(live.house) || Boolean(live.dungeon) || dungeon));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [urls, dungeon]);
  if (!urls) return null;
  const vig = "radial-gradient(ellipse at 50% 48%, rgba(74,42,18,0) " + p.vignetteClear + "%, rgba(74,42,18," + p.vignette + ") 100%)";
  const tileSize = p.tile + "px " + p.tile + "px";
  return (
    <div data-painterly={tier} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {PAINT_LAYERS[tier].map((l) => {
        const style =
          l.id === "finish"
            ? { backgroundImage: "url(" + urls.finish + "), " + vig, backgroundSize: tileSize + ", 100% 100%", backgroundRepeat: "repeat, no-repeat" }
            : l.id === "glaze"
              ? { backgroundImage: GLAZE_GRADIENT }
            : l.id === "weave"
              ? { backgroundImage: "url(" + urls.weave + ")", backgroundSize: tileSize, backgroundRepeat: "repeat" }
              : {};
        return <div key={l.id} data-paint-layer={l.id} className="absolute inset-0" style={{ ...style, opacity: l.id === "glaze" ? glaze * l.opacity : l.opacity, mixBlendMode: l.blend === "normal" ? undefined : l.blend }} />;
      })}
    </div>
  );
}
