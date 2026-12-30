/** Aged paper edges and a pen-drawn double frame for the illustrated world map. */
type Pt = { x: number; y: number };
type Ctx = CanvasRenderingContext2D;

function path(g: Ctx, q: Pt[]) {
  g.beginPath();
  g.moveTo(q[0]!.x, q[0]!.y);
  for (let i = 1; i < q.length; i++) g.lineTo(q[i]!.x, q[i]!.y);
  g.closePath();
}

/** Inset the clockwise map quadrilateral by a constant screen distance. */
function inset(q: Pt[], d: number): Pt[] {
  const lines = q.map((a, i) => {
    const b = q[(i + 1) % 4]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const dx = (b.x - a.x) / len, dy = (b.y - a.y) / len;
    return { x: a.x - dy * d, y: a.y + dx * d, dx, dy };
  });
  return lines.map((b, i) => {
    const a = lines[(i + 3) % 4]!;
    const den = a.dx * b.dy - a.dy * b.dx;
    const t = Math.abs(den) < 1e-8 ? 0 : ((b.x - a.x) * b.dy - (b.y - a.y) * b.dx) / den;
    return { x: a.x + a.dx * t, y: a.y + a.dy * t };
  });
}

function mixPoint(a: Pt, b: Pt, t: number): Pt {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
}

function unit(dpr: number, cw: number) {
  return dpr * (cw / dpr < 600 ? 0.65 : 1);
}

export function frameBorderObstacles(q: Pt[], dpr: number, cw: number, ch: number) {
  const k = unit(dpr, cw), d = 15 * k, c = 39 * k;
  const out: { x0: number; y0: number; x1: number; y1: number }[] = [];
  // A few segments along each slanted side keep lettering inside the frame.
  for (let i = 0; i < 4; i++) {
    const a = q[i]!, b = q[(i + 1) % 4]!;
    const n = i % 2 === 0 ? 1 : 12;
    for (let j = 0; j < n; j++) {
      const p = mixPoint(a, b, j / n), r = mixPoint(a, b, (j + 1) / n);
      const box = { x0: Math.min(p.x, r.x) - d, y0: Math.min(p.y, r.y) - d, x1: Math.max(p.x, r.x) + d, y1: Math.max(p.y, r.y) + d };
      if (box.x1 >= 0 && box.y1 >= 0 && box.x0 <= cw && box.y0 <= ch) out.push(box);
    }
    const p0 = q[i]!;
    const u = q[(i + 1) % 4]!, v = q[(i + 3) % 4]!;
    const lu = Math.hypot(u.x - p0.x, u.y - p0.y) || 1, lv = Math.hypot(v.x - p0.x, v.y - p0.y) || 1;
    const pu = mixPoint(p0, u, c / lu), pv = mixPoint(p0, v, c / lv);
    const pd = { x: pu.x + pv.x - p0.x, y: pu.y + pv.y - p0.y };
    out.push({ x0: Math.min(p0.x, pu.x, pv.x, pd.x), y0: Math.min(p0.y, pu.y, pv.y, pd.y), x1: Math.max(p0.x, pu.x, pv.x, pd.x), y1: Math.max(p0.y, pu.y, pv.y, pd.y) });
  }
  return out;
}

/** Subtle brown staining toward the edges; snow in the south keeps most of its white. */
export function drawAgedEdges(g: Ctx, q: Pt[], dpr: number, cw: number) {
  const k = unit(dpr, cw);
  g.save();
  path(g, q);
  g.clip();
  const inner = inset(q, 48 * k);
  for (let i = 0; i < 4; i++) {
    const a = q[i]!, b = q[(i + 1) % 4]!;
    const c = inner[(i + 1) % 4]!, d = inner[i]!;
    const m = mixPoint(a, b, 0.5), n = mixPoint(d, c, 0.5);
    const grad = g.createLinearGradient(m.x, m.y, n.x, n.y);
    const strength = i === 2 ? 0.13 : 0.25;
    grad.addColorStop(0, "rgba(104, 65, 28, " + strength + ")");
    grad.addColorStop(0.3, "rgba(116, 76, 34, " + strength * 0.52 + ")");
    grad.addColorStop(1, "rgba(116, 76, 34, 0)");
    g.fillStyle = grad;
    path(g, [a, b, c, d]);
    g.fill();

    // Uneven tea-coloured stains along the paper rim.
    for (let s = 0; s < 9; s++) {
      const t = (s + 0.5 + 0.18 * Math.sin(s * 4.7 + i * 2.1)) / 9;
      const p = mixPoint(a, b, t);
      const radius = (28 + 19 * (0.5 + 0.5 * Math.sin(s * 2.3 + i))) * k;
      const stain = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
      stain.addColorStop(0, i === 2 ? "rgba(119, 76, 33, 0.07)" : "rgba(119, 76, 33, 0.13)");
      stain.addColorStop(1, "rgba(119, 76, 33, 0)");
      g.fillStyle = stain;
      g.fillRect(p.x - radius, p.y - radius, radius * 2, radius * 2);
    }
  }
  g.restore();
}

export function drawMapFrame(g: Ctx, q: Pt[], dpr: number, cw: number) {
  const k = unit(dpr, cw);
  g.save();
  g.lineJoin = "miter";
  g.lineCap = "round";
  const outer = inset(q, 1.5 * k);
  const middle = inset(q, 11.5 * k);
  const inner = inset(q, 15 * k);

  // Parchment band between the outer and inner rules.
  g.beginPath();
  for (const ring of [q, middle]) {
    g.moveTo(ring[0]!.x, ring[0]!.y);
    for (let i = 1; i < 4; i++) g.lineTo(ring[i]!.x, ring[i]!.y);
    g.closePath();
  }
  g.fillStyle = "rgba(211, 181, 126, 0.94)";
  g.fill("evenodd");

  const pen = (offset: number, width: number, color: string, phase: number) => {
    const ring = inset(q, offset * k);
    g.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = ring[i]!, b = ring[(i + 1) % 4]!;
      // Sample only visible portions, while keeping a continuous line across zoomed edges.
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const nx = -(b.y - a.y) / len, ny = (b.x - a.x) / len;
      const count = 80;
      for (let j = 0; j < count; j++) {
        const t = j / count;
        const p = mixPoint(a, b, t);
        const w = (Math.sin(t * 37 + i * 2 + phase) * 0.45 + Math.sin(t * 83 + i + phase * 2) * 0.23) * k * Math.sin(t * Math.PI);
        const x = p.x + nx * w, y = p.y + ny * w;
        if (i === 0 && j === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
    }
    g.closePath();
    g.lineWidth = width * k;
    g.strokeStyle = color;
    g.stroke();
  };
  pen(1.5, 2.3, "rgba(65, 43, 22, 0.96)", 0);
  pen(11.5, 1.05, "rgba(76, 50, 26, 0.92)", 1.7);

  // Short engraved ticks within the parchment band.
  g.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = outer[i]!, b = outer[(i + 1) % 4]!;
    const c = middle[(i + 1) % 4]!, d = middle[i]!;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    const count = Math.max(1, Math.floor(len / (15 * k)));
    for (let j = 3; j < count - 2; j++) {
      const t = j / count;
      const p = mixPoint(mixPoint(a, b, t), mixPoint(d, c, t), 0.5);
      if (p.x < -40 || p.y < -40 || p.x > cw + 40) continue;
      const dx = (b.x - a.x) / len, dy = (b.y - a.y) / len;
      g.moveTo(p.x - dx * 1.8 * k + dy * 1.7 * k, p.y - dy * 1.8 * k - dx * 1.7 * k);
      g.lineTo(p.x + dx * 1.8 * k - dy * 1.7 * k, p.y + dy * 1.8 * k + dx * 1.7 * k);
    }
  }
  g.strokeStyle = "rgba(102, 70, 36, 0.43)";
  g.lineWidth = 0.65 * k;
  g.stroke();

  // Matching curled leaves and a small diamond at each corner.
  for (let i = 0; i < 4; i++) {
    const p = inner[i]!;
    const next = inner[(i + 1) % 4]!, prev = inner[(i + 3) % 4]!;
    const ln = Math.hypot(next.x - p.x, next.y - p.y) || 1;
    const lp = Math.hypot(prev.x - p.x, prev.y - p.y) || 1;
    const ux = (next.x - p.x) / ln, uy = (next.y - p.y) / ln;
    const vx = (prev.x - p.x) / lp, vy = (prev.y - p.y) / lp;
    g.save();
    g.transform(ux, uy, vx, vy, p.x, p.y);
    // The linear path coordinates below are in CSS pixels; draw scaled ornament paths.
    const s = k;
    g.beginPath();
    g.moveTo(32 * s, -5 * s);
    g.bezierCurveTo(22 * s, -6 * s, 25 * s, 7 * s, 15 * s, 7 * s);
    g.bezierCurveTo(8 * s, 7 * s, 10 * s, 0, 15 * s, 1 * s);
    g.bezierCurveTo(19 * s, 2 * s, 16 * s, 4 * s, 14 * s, 3 * s);
    g.moveTo(15 * s, 7 * s);
    g.bezierCurveTo(7 * s, 15 * s, 0, 8 * s, -3 * s, -3 * s);
    g.strokeStyle = "rgba(61, 39, 19, 0.94)";
    g.lineWidth = 1.15 * s;
    g.stroke();
    g.transform(0, 1, 1, 0, 0, 0);
    g.beginPath();
    g.moveTo(32 * s, -5 * s);
    g.bezierCurveTo(22 * s, -6 * s, 25 * s, 7 * s, 15 * s, 7 * s);
    g.bezierCurveTo(8 * s, 7 * s, 10 * s, 0, 15 * s, 1 * s);
    g.bezierCurveTo(19 * s, 2 * s, 16 * s, 4 * s, 14 * s, 3 * s);
    g.moveTo(15 * s, 7 * s);
    g.bezierCurveTo(7 * s, 15 * s, 0, 8 * s, -3 * s, -3 * s);
    g.stroke();
    g.beginPath();
    g.moveTo(7 * s, 0);
    g.lineTo(13 * s, 13 * s);
    g.lineTo(0, 7 * s);
    g.lineTo(-7 * s, -7 * s);
    g.closePath();
    g.fillStyle = "#b98b4d";
    g.fill();
    g.stroke();
    g.beginPath();
    g.arc(3.5 * s, 3.5 * s, 1.8 * s, 0, Math.PI * 2);
    g.fillStyle = "#493019";
    g.fill();
    g.restore();
  }
  g.restore();
}
