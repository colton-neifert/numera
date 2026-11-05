// Run 177 FIELD_HUB b2: a wooden signpost on the field side of every hub exit, naming where it leads.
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
        c.width = 512;
        c.height = 160;
        const g = c.getContext("2d");
        if (!g) return null;
        g.fillStyle = "#e2cc98";
        g.fillRect(0, 0, 512, 160);
        g.strokeStyle = "#7a5a34";
        g.lineWidth = 10;
        g.strokeRect(6, 6, 500, 148);
        g.fillStyle = "#3a2414";
        g.textAlign = "center";
        g.textBaseline = "middle";
        let px = 64;
        g.font = `bold ${px}px Georgia, serif`;
        while (g.measureText(s.name).width > 470 && px > 30) g.font = `bold ${(px -= 4)}px Georgia, serif`;
        g.fillText(s.name, 256, 82);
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
        <group key={i} position={[s.x, heightAt(s.x, s.z), s.z]} rotation={[0, s.yaw + Math.PI, 0]}>
          {[-0.95, 0.95].map((px) => (
            <mesh key={px} position={[px, 1.0, 0]} castShadow>
              <cylinderGeometry args={[0.09, 0.12, 2.0, 7]} />
              {lamb("#5a3a20", { kind: "wood" })}
            </mesh>
          ))}
          <mesh position={[0, 1.75, 0.06]} castShadow>
            <boxGeometry args={[2.3, 0.72, 0.08]} />
            {tex[i] ? <meshLambertMaterial map={tex[i]!} /> : lamb("#c4a06a", { kind: "wood" })}
          </mesh>
        </group>
      ))}
    </group>
  );
}
