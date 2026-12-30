/** NUM-187: small ink symbols for the hand-drawn world map: inn, volcano, compass rose and a sea serpent. */

const INK = "rgba(44, 32, 18, 0.92)";

/** A little inn: two-storey ink house with a hanging sign. Stands on (px, py). */
export function drawInnSymbol(g: CanvasRenderingContext2D, px: number, py: number, s = 1) {
  g.save();
  g.translate(px, py);
  g.scale(s, s);
  g.lineJoin = "round";
  g.lineCap = "round";
  g.strokeStyle = INK;
  g.lineWidth = 0.8;
  // Ground floor and upper floor that juts out.
  g.fillStyle = "#efe1bd";
  g.fillRect(-6, -6, 12, 6);
  g.strokeRect(-6, -6, 12, 6);
  g.fillRect(-7, -11, 14, 5);
  g.strokeRect(-7, -11, 14, 5);
  g.fillStyle = "rgba(120, 90, 52, 0.28)";
  g.fillRect(3, -11, 4, 5);
  g.fillRect(3, -6, 3, 6);
  // Roof.
  g.fillStyle = "#a87a4a";
  g.beginPath();
  g.moveTo(-8.6, -10.8);
  g.lineTo(-0.4, -16.4);
  g.lineTo(8.8, -10.8);
  g.closePath();
  g.fill();
  g.stroke();
  // Door and windows.
  g.fillStyle = "#5a3c22";
  g.fillRect(-1.4, -4, 2.8, 4);
  g.strokeStyle = INK;
  g.lineWidth = 0.5;
  g.strokeRect(-5, -9.8, 2, 2.2);
  g.strokeRect(2.6, -9.8, 2, 2.2);
  // Hanging sign on a bracket.
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(7, -9.5);
  g.lineTo(11, -9.5);
  g.moveTo(10, -9.5);
  g.lineTo(10, -8.4);
  g.stroke();
  g.fillStyle = "#d9b46a";
  g.fillRect(8.6, -8.4, 2.8, 2.6);
  g.strokeRect(8.6, -8.4, 2.8, 2.6);
  g.restore();
}

/** A volcano: ink cone with a crater and a few smoke curls. Stands on (px, py). */
export function drawVolcanoSymbol(g: CanvasRenderingContext2D, px: number, py: number, s = 1) {
  g.save();
  g.translate(px, py);
  g.scale(s, s);
  g.lineJoin = "round";
  g.lineCap = "round";
  const outline: [number, number][] = [[-22, 0], [-17, -4], [-14, -9], [-10, -13], [-7, -18], [-4.5, -20], [-3, -18.6], [0, -19.6], [3, -18.6], [4.5, -20], [8, -16], [11, -12], [15, -7], [18, -3], [22, 0]];
  g.beginPath();
  outline.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fillStyle = "#b58a68";
  g.fill();
  // Shadow side.
  g.save();
  g.clip();
  g.fillStyle = "rgba(70, 40, 30, 0.32)";
  g.fillRect(1, -24, 24, 26);
  g.strokeStyle = "rgba(50, 28, 20, 0.75)";
  g.lineWidth = 0.6;
  for (let k = 0; k < 6; k++) {
    const x = 3 + k * 3;
    g.beginPath();
    g.moveTo(x, -18 + k * 1.6);
    g.lineTo(x + 2.5, -1);
    g.stroke();
  }
  // Lava trickles from the crater.
  g.strokeStyle = "rgba(170, 60, 30, 0.85)";
  g.lineWidth = 1.1;
  g.beginPath();
  g.moveTo(-1.5, -18.5);
  g.quadraticCurveTo(-3, -13, -2, -9);
  g.moveTo(1.5, -18.5);
  g.quadraticCurveTo(3.5, -14, 2.5, -11);
  g.stroke();
  g.restore();
  g.beginPath();
  outline.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.strokeStyle = INK;
  g.lineWidth = 1.1;
  g.stroke();
  // Ridge lines.
  g.lineWidth = 0.6;
  g.beginPath();
  g.moveTo(-3, -18);
  g.quadraticCurveTo(-6, -10, -9, -1);
  g.moveTo(-6, -10);
  g.lineTo(-12, -2);
  g.stroke();
  // Smoke curls.
  g.strokeStyle = "rgba(60, 46, 34, 0.7)";
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(-1, -21);
  g.quadraticCurveTo(-4, -25, -1, -28);
  g.quadraticCurveTo(2, -31, -1, -34);
  g.moveTo(2, -21);
  g.quadraticCurveTo(6, -24, 4, -28);
  g.quadraticCurveTo(2, -31, 5, -33);
  g.stroke();
  g.restore();
}

/** Compass rose in the sea, north pointing up. */
export function drawCompassRose(g: CanvasRenderingContext2D, px: number, py: number, s = 1) {
  g.save();
  g.translate(px, py);
  g.scale(s, s);
  g.lineJoin = "round";
  const ink = "rgba(30, 22, 14, 0.9)";
  // Faint long rays.
  g.strokeStyle = "rgba(236, 222, 184, 0.55)";
  g.lineWidth = 0.6;
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a) * 30, Math.sin(a) * 30);
    g.stroke();
  }
  // Minor points.
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2;
    g.save();
    g.rotate(a);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(3, -3);
    g.lineTo(15, 0);
    g.lineTo(3, 3);
    g.closePath();
    g.fillStyle = "#d8c69a";
    g.fill();
    g.strokeStyle = ink;
    g.lineWidth = 0.6;
    g.stroke();
    g.restore();
  }
  // Major points, each split into a light and a dark half.
  for (let k = 0; k < 4; k++) {
    g.save();
    g.rotate((k * Math.PI) / 2);
    const len = k === 0 ? 27 : 22;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-4.5, -len * 0.45);
    g.lineTo(0, -len);
    g.closePath();
    g.fillStyle = k === 0 ? "#b8453a" : "#efe3c0";
    g.fill();
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(4.5, -len * 0.45);
    g.lineTo(0, -len);
    g.closePath();
    g.fillStyle = k === 0 ? "#7e2c26" : "#b9a67c";
    g.fill();
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(-4.5, -len * 0.45);
    g.lineTo(0, -len);
    g.lineTo(4.5, -len * 0.45);
    g.closePath();
    g.strokeStyle = ink;
    g.lineWidth = 0.7;
    g.stroke();
    g.restore();
  }
  g.beginPath();
  g.arc(0, 0, 3, 0, Math.PI * 2);
  g.fillStyle = "#efe3c0";
  g.fill();
  g.strokeStyle = ink;
  g.lineWidth = 0.7;
  g.stroke();
  g.fillStyle = "rgba(240, 228, 190, 0.95)";
  g.font = "bold 7px serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("N", 0, -32);
  g.restore();
}

/** A sea serpent: looping ink body with a head, in the open sea. */
export function drawSeaSerpent(g: CanvasRenderingContext2D, px: number, py: number, s = 1) {
  g.save();
  g.translate(px, py);
  g.scale(s, s);
  g.lineJoin = "round";
  g.lineCap = "round";
  const ink = "rgba(24, 20, 16, 0.9)";
  const body = () => {
    g.beginPath();
    g.moveTo(-26, 6);
    g.quadraticCurveTo(-22, -8, -14, -2);
    g.quadraticCurveTo(-8, 4, -4, -6);
    g.quadraticCurveTo(0, -16, 8, -12);
    g.quadraticCurveTo(15, -8, 14, -18);
  };
  body();
  g.strokeStyle = ink;
  g.lineWidth = 4.2;
  g.stroke();
  body();
  g.strokeStyle = "#7fa39a";
  g.lineWidth = 2.6;
  g.stroke();
  // Belly lines.
  body();
  g.strokeStyle = "rgba(230, 236, 220, 0.55)";
  g.lineWidth = 0.6;
  g.stroke();
  // Tail fluke.
  g.fillStyle = "#7fa39a";
  g.strokeStyle = ink;
  g.lineWidth = 0.8;
  g.beginPath();
  g.moveTo(-26, 6);
  g.lineTo(-32, 3);
  g.lineTo(-29, 8);
  g.lineTo(-33, 11);
  g.closePath();
  g.fill();
  g.stroke();
  // Head with snout, eye and horns.
  g.fillStyle = "#7fa39a";
  g.beginPath();
  g.moveTo(12, -17);
  g.quadraticCurveTo(12, -24, 18, -24);
  g.lineTo(24, -22);
  g.lineTo(19, -20);
  g.quadraticCurveTo(18, -16, 15, -16);
  g.closePath();
  g.fill();
  g.stroke();
  g.beginPath();
  g.moveTo(14, -23);
  g.lineTo(12, -28);
  g.moveTo(16, -24);
  g.lineTo(16, -29);
  g.stroke();
  g.fillStyle = "#f4ecd2";
  g.beginPath();
  g.arc(18, -22.3, 0.9, 0, Math.PI * 2);
  g.fill();
  // Spines along the back.
  g.strokeStyle = ink;
  g.lineWidth = 0.7;
  g.beginPath();
  g.moveTo(-15, -4.5);
  g.lineTo(-16, -8);
  g.moveTo(-10, -1.5);
  g.lineTo(-10, -5);
  g.moveTo(3, -12);
  g.lineTo(3, -16);
  g.stroke();
  // Little waves.
  g.strokeStyle = "rgba(220, 232, 222, 0.6)";
  g.lineWidth = 0.7;
  g.beginPath();
  g.moveTo(-20, 11);
  g.quadraticCurveTo(-17, 9, -14, 11);
  g.quadraticCurveTo(-11, 13, -8, 11);
  g.moveTo(6, 4);
  g.quadraticCurveTo(9, 2, 12, 4);
  g.quadraticCurveTo(15, 6, 18, 4);
  g.stroke();
  g.restore();
}
