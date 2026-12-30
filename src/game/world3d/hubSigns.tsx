// Run 177 FIELD_HUB: classic wooden direction arrow on one post (Payton ASCII ===>), tip toward the opening.
import { BufferGeometry, CanvasTexture, Float32BufferAttribute, SRGBColorSpace } from "three";
import { heightAt } from "./field";
import { lamb } from "./mats";
import { useDisposable } from "./useDisposable";
import { HUB_EXITS, hubSignSpot } from "./fieldHub";

const PLANK_LEN = 1.35;
const PLANK_TIP = 0.42;

/** Flat arrow plank in local XY (thin in Z): rectangle on -X, chevron tip on +X. */
function arrowPlankGeo(flip: boolean, len = PLANK_LEN, h = 0.5, tip = PLANK_TIP, thick = 0.055) {
  // Outline in XY, extruded ±thick/2 in Z (two faces + rim via Box-like tris).
  // Points clockwise looking from +Z: back-left, back-right-before-tip, tip, front-right-before-tip, front-left.
  const half = h / 2;
  const body = len - tip;
  const z = thick / 2;
  // 2D outline (x,y): left rect + right arrow tip
  const outline: [number, number][] = [
    [-body * 0.5, -half],
    [body * 0.5, -half],
    [body * 0.5 + tip, 0],
    [body * 0.5, half],
    [-body * 0.5, half],
  ];
  const pos: number[] = [];
  const idx: number[] = [];
  const uv: number[] = [];
  // Front (+z) uses the top half of the texture; back (-z) uses the bottom half.
  // Both halves read left to right when viewed from their own side.
  for (const s of [1, -1] as const) {
    const base = pos.length / 3;
    for (const [x0, y] of outline) {
      // flip: mirror the silhouette so the tip is on -X; UV still reads left→right from the +Z front.
      const x = flip ? -x0 : x0;
      pos.push(x, y, s * z);
      // u left→right as seen from +Z: butt→tip normally, tip→butt when flipped (canvas is drawn to match).
      const u = (x + (flip ? body * 0.5 + tip : body * 0.5)) / len;
      const v = (y + half) / h;
      uv.push(s > 0 ? u : 1 - u, (s > 0 ? 0.5 : 0) + v * 0.5);
    }
    if ((s > 0) !== flip) {
      // fan tris
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3, base, base + 3, base + 4);
    } else {
      idx.push(base, base + 2, base + 1, base, base + 3, base + 2, base, base + 4, base + 3);
    }
  }
  // rim quads between front/back
  const n = outline.length;
  const rim: number[] = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const a = i, b = j, c = n + j, d = n + i;
    if (flip) rim.push(a, c, b, a, d, c);
    else rim.push(a, b, c, a, c, d);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setIndex([...idx, ...rim]);
  g.computeVertexNormals();
  // Preserve the original shading while keeping the rim UVs within the front half of the texture.
  const normals = Array.from(g.getAttribute("normal").array);
  const rimBase = pos.length / 3;
  for (let i = 0; i < 2 * n; i++) {
    pos.push(...pos.slice(i * 3, i * 3 + 3));
    const front = (i % n) * 2;
    uv.push(...uv.slice(front, front + 2));
    normals.push(...normals.slice(i * 3, i * 3 + 3));
  }
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  g.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  g.setIndex([...idx, ...rim.map((i) => rimBase + i)]);
  return g;
}

export function HubSigns() {
  const spots = HUB_EXITS.map((e) => hubSignSpot(e.id));
  const plank = useDisposable(() => ({ r: arrowPlankGeo(false), l: arrowPlankGeo(true) }), []);
  const tex = useDisposable(
    () =>
      spots.map((s) => {
        const c = document.createElement("canvas");
        c.width = 512;
        c.height = 384;
        const g = c.getContext("2d");
        if (!g) return null;
        for (const back of [false, true]) {
          const flip = back ? !s.flip : s.flip;
          g.save();
          g.translate(0, back ? 192 : 0);
          g.beginPath();
          g.rect(0, 0, 512, 192);
          g.clip();
          // Wood fill matching the arrow silhouette (rect + tip)
          g.fillStyle = "#d4b884";
          // Canvas spans the full plank (len) in u; tip occupies the last tip/len of the width.
          const W = 512, tipPx = Math.round((PLANK_TIP / PLANK_LEN) * W);
          const X = (x: number) => (flip ? W - x : x);
          g.beginPath();
          g.moveTo(X(0), 0);
          g.lineTo(X(W - tipPx), 0);
          g.lineTo(X(W), 96);
          g.lineTo(X(W - tipPx), 192);
          g.lineTo(X(0), 192);
          g.closePath();
          g.fill();
          g.strokeStyle = "#6a4828";
          g.lineWidth = 10;
          g.stroke();
          g.strokeStyle = "rgba(90,60,30,0.2)";
          g.lineWidth = 2;
          for (let y = 48; y < 150; y += 24) {
            g.beginPath();
            g.moveTo(X(14), y);
            g.lineTo(X(W - tipPx - 6), y + (y % 48 === 0 ? 2 : -2));
            g.stroke();
          }
          g.fillStyle = "#2a180c";
          g.textAlign = "center";
          g.textBaseline = "middle";
          const label = s.name.replace(/^The\s+/, "");
          const words = label.split(" ");
          let px = 64;
          g.font = `bold ${px}px Georgia, serif`;
          const line1 = words.length > 2 ? words.slice(0, Math.ceil(words.length / 2)).join(" ") : label;
          const line2 = words.length > 2 ? words.slice(Math.ceil(words.length / 2)).join(" ") : "";
          while (g.measureText(line1).width > W - tipPx - 28 && px > 26) g.font = `bold ${(px -= 3)}px Georgia, serif`;
          // Text centred on the rectangular body (not the tip).
          const cx = X((W - tipPx) / 2);
          if (line2) {
            g.fillText(line1, cx, 76);
            g.fillText(line2, cx, 120);
          } else {
            g.fillText(line1, cx, 96);
          }
          g.restore();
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
        // hubSignSpot yaw: lettered face toward the field, tip toward the cut and ~26° out through it.
        <group key={i} name={`hub-sign-${HUB_EXITS[i].id}`} position={[s.x, heightAt(s.x, s.z), s.z]} rotation={[0, s.yaw, 0]}>
          {/* Single post in the ground */}
          <mesh position={[0, 0.7, 0]} castShadow>
            <cylinderGeometry args={[0.06, 0.075, 1.4, 7]} />
            {lamb("#4a3018", { kind: "wood" })}
          </mesh>
          {/* Small grass clump only around the post foot so it reads as planted (Payton: no open-ground carpet). */}
          {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => {
            const a = (k / 9) * Math.PI * 2 + i * 0.4;
            const r = 0.1 + (k % 3) * 0.05;
            return (
              <mesh
                key={`g${k}`}
                position={[Math.cos(a) * r, 0.12 + (k % 3) * 0.02, Math.sin(a) * r]}
                rotation={[0.15, a, (k % 2 ? 0.2 : -0.15)]}
                castShadow={false}
              >
                <coneGeometry args={[0.045, 0.32 + (k % 3) * 0.06, 4]} />
                {/* unlit: "leaf"-kind lambert blew these thin cones out to white in the sun (probe run177/arrowsigns) */}
                <meshBasicMaterial color={["#3a5a28", "#467e2c", "#5a9634", "#2a5a3a", "#4f6e2c", "#386a22"][k % 6]} />
              </mesh>
            );
          })}
          {/* Arrow plank: tip along ±X (flip), offset so the post sits near the butt end. */}
          <mesh position={[s.flip ? -0.3 : 0.3, 1.36, 0.075]} geometry={s.flip ? plank.l : plank.r} castShadow>
            {tex[i] ? <meshLambertMaterial map={tex[i]!} /> : lamb("#c4a06a", { kind: "wood" })}
          </mesh>
        </group>
      ))}
    </group>
  );
}
