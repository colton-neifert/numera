/** NUM-187: tiny side-on ink houses, like little drawings on an old map. Shared by the baked towns and the Oakstead symbol. */

const INK = "rgba(46, 33, 18, 0.92)";

/** A small side-on house standing on (px, py). s = 1 is about 7 px wide. flip mirrors it. */
export function inkHouse(g: CanvasRenderingContext2D, px: number, py: number, s: number, opt: { flip?: boolean; tall?: boolean; chimney?: boolean; roofShade?: string } = {}) {
  const w = 6.4 * s;
  const h = (opt.tall ? 5.2 : 3.8) * s;
  const f = opt.flip ? -1 : 1;
  g.save();
  g.translate(px, py);
  g.scale(f, 1);
  g.lineJoin = "round";
  g.lineCap = "round";
  // Walls.
  g.fillStyle = "#efe1bd";
  g.fillRect(-w / 2, -h, w, h);
  g.strokeStyle = INK;
  g.lineWidth = Math.max(0.6, 0.75 * s);
  g.strokeRect(-w / 2, -h, w, h);
  // Shaded side wall.
  g.fillStyle = "rgba(120, 90, 52, 0.28)";
  g.fillRect(w * 0.18, -h, w * 0.32, h);
  // Door and a window.
  g.fillStyle = "#5a3c22";
  g.fillRect(-w * 0.3, -h * 0.62, w * 0.2, h * 0.62);
  g.strokeStyle = INK;
  g.lineWidth = Math.max(0.45, 0.5 * s);
  g.strokeRect(w * 0.08, -h * 0.72, w * 0.2, h * 0.3);
  // Roof: slightly uneven eaves, ridge a touch off centre.
  const eave = w * 0.66;
  const rh = h * 0.78;
  g.beginPath();
  g.moveTo(-eave, -h + 0.3 * s);
  g.lineTo(-w * 0.04, -h - rh);
  g.lineTo(eave * 1.04, -h + 0.1 * s);
  g.closePath();
  g.fillStyle = opt.roofShade ?? "#b98a55";
  g.fill();
  g.strokeStyle = INK;
  g.lineWidth = Math.max(0.6, 0.75 * s);
  g.stroke();
  // Roof hatching on the shaded slope.
  g.save();
  g.clip();
  g.strokeStyle = "rgba(60, 40, 20, 0.55)";
  g.lineWidth = Math.max(0.4, 0.45 * s);
  g.beginPath();
  for (let k = 1; k <= 3; k++) {
    const x = w * 0.08 + k * w * 0.15;
    g.moveTo(x, -h - rh * 0.8);
    g.lineTo(x + w * 0.12, -h + 0.2 * s);
  }
  g.stroke();
  g.restore();
  if (opt.chimney !== false) {
    g.fillStyle = "#d8c49a";
    g.fillRect(w * 0.22, -h - rh * 0.95, w * 0.13, rh * 0.7);
    g.strokeStyle = INK;
    g.lineWidth = Math.max(0.45, 0.5 * s);
    g.strokeRect(w * 0.22, -h - rh * 0.95, w * 0.13, rh * 0.7);
  }
  // Ground line.
  g.strokeStyle = "rgba(46, 33, 18, 0.6)";
  g.lineWidth = Math.max(0.45, 0.55 * s);
  g.beginPath();
  g.moveTo(-eave * 1.1, 0.3 * s);
  g.lineTo(eave * 1.15, 0.3 * s);
  g.stroke();
  g.restore();
}
