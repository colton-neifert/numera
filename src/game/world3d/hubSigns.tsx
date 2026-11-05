// Run 177 FIELD_HUB: OoT-style wooden signpost planted beside each hub exit (not a hanging gate board).
import { CanvasTexture, SRGBColorSpace } from "three";
import { heightAt } from "./field";
import { lamb } from "./mats";
import { useDisposable } from "./useDisposable";
import { HUB_EXITS, hubSignSpot } from "./fieldHub";

export function HubSigns() {
  const spots = HUB_EXITS.map((e) => hubSignSpot(e.id));
  const tex = useDisposable(
    () =>
      spots.map((s) => {
        const c = document.createElement("canvas");
        c.width = 384;
        c.height = 192;
        const g = c.getContext("2d");
        if (!g) return null;
        // Arrow-ish board: fill a rounded rect, then a pointing tip on the opening side (drawn as full board; mesh is tapered).
        g.fillStyle = "#d8bc88";
        g.fillRect(0, 0, 384, 192);
        g.strokeStyle = "#6a4828";
        g.lineWidth = 12;
        g.strokeRect(8, 8, 368, 176);
        // Soft wood grain lines
        g.strokeStyle = "rgba(90,60,30,0.18)";
        g.lineWidth = 2;
        for (let y = 28; y < 170; y += 22) {
          g.beginPath();
          g.moveTo(24, y);
          g.lineTo(360, y + (y % 44 === 0 ? 3 : -2));
          g.stroke();
        }
        g.fillStyle = "#2e1a0c";
        g.textAlign = "center";
        g.textBaseline = "middle";
        let px = 52;
        g.font = `bold ${px}px Georgia, serif`;
        const words = s.name.replace(/^The\s+/, "").split(" ");
        const line1 = words.length > 2 ? words.slice(0, Math.ceil(words.length / 2)).join(" ") : s.name.replace(/^The\s+/, "");
        const line2 = words.length > 2 ? words.slice(Math.ceil(words.length / 2)).join(" ") : "";
        while (g.measureText(line1).width > 320 && px > 26) g.font = `bold ${(px -= 3)}px Georgia, serif`;
        if (line2) {
          g.fillText(line1, 192, 78);
          g.fillText(line2, 192, 122);
        } else {
          g.fillText(line1, 192, 96);
        }
        const t = new CanvasTexture(c);
        t.colorSpace = SRGBColorSpace;
        t.needsUpdate = true;
        return t;
      }),
    [],
  );
  return (
    <group name="hub-signs">
      {spots.map((s, i) => (
        // yaw faces the opening; board sits on the post facing the walker / pointing at the cut.
        <group key={i} position={[s.x, heightAt(s.x, s.z), s.z]} rotation={[0, s.yaw, 0]}>
          {/* Short stake planted in the ground */}
          <mesh position={[0, 0.72, 0]} castShadow>
            <cylinderGeometry args={[0.055, 0.07, 1.44, 7]} />
            {lamb("#4a3018", { kind: "wood" })}
          </mesh>
          {/* Small cross-peg */}
          <mesh position={[0, 1.28, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.03, 0.03, 0.22, 5]} />
            {lamb("#3a2410", { kind: "wood" })}
          </mesh>
          {/* Arrow-shaped board: wider at the post, tip toward +z (opening). */}
          <mesh position={[0, 1.38, 0.12]} castShadow>
            <boxGeometry args={[0.92, 0.48, 0.06]} />
            {tex[i] ? <meshLambertMaterial map={tex[i]!} /> : lamb("#c4a06a", { kind: "wood" })}
          </mesh>
          {/* Pointing tip toward the opening */}
          <mesh position={[0, 1.38, 0.42]} rotation={[0, Math.PI / 4, 0]} castShadow>
            <boxGeometry args={[0.34, 0.48, 0.06]} />
            {lamb("#c9b07a", { kind: "wood" })}
          </mesh>
        </group>
      ))}
    </group>
  );
}
