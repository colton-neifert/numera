/** Rounded leaf with a short, smooth, pointed tip. Returns a fraction of the half-width. */
export function roundedLeafWidth(t: number): number {
  if (t <= 0 || t >= 1) return 0;
  if (t < 0.43) {
    const q = (0.43 - t) / 0.43;
    return Math.sqrt(Math.max(0, 1 - Math.pow(q, 2.15)));
  }
  if (t < 0.8) {
    const q = (t - 0.43) / 0.43;
    return Math.sqrt(Math.max(0, 1 - q * q));
  }
  const q0 = (0.8 - 0.43) / 0.43;
  const w0 = Math.sqrt(1 - q0 * q0);
  const m0 = (-q0 / w0 / 0.43) * 0.2;
  const m1 = -0.38;
  const u = (t - 0.8) / 0.2;
  return Math.max(0, (2 * u ** 3 - 3 * u * u + 1) * w0 + (u ** 3 - 2 * u * u + u) * m0 + (u ** 3 - u * u) * m1);
}
