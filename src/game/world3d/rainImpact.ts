/** Allocation-free falling rain and a fixed pool of visual impacts. Positions use world coordinates. */
export const RAIN_GROUND = 0;
export const RAIN_WATER = 1;
export const RAIN_ROOF = 2;
export const RAIN_NONE = 3;
export const SPLAT_LIFE = 0.38;
export const SPLAT_RADIUS = 24;

export type RainSurface = { y: number; kind: number };
export interface RainSurfaces {
  sample(x: number, z: number, out: RainSurface): RainSurface;
}

const SURFACE_GRID = 128; // power of two, 1 m cells
/** Toroidal cache. Exact samples are still taken at the moment of impact. */
export class CachedRainSurfaces implements RainSurfaces {
  readonly ix = new Int32Array(SURFACE_GRID * SURFACE_GRID).fill(2147483647);
  readonly iz = new Int32Array(SURFACE_GRID * SURFACE_GRID);
  readonly y = new Float32Array(SURFACE_GRID * SURFACE_GRID);
  readonly kind = new Uint8Array(SURFACE_GRID * SURFACE_GRID);
  readonly stamp = new Float64Array(SURFACE_GRID * SURFACE_GRID);
  private tmp: RainSurface = { y: 0, kind: 0 };
  private tmp2: RainSurface = { y: 0, kind: 0 };
  time = 0;
  constructor(private source: RainSurfaces) {}

  clear() { this.ix.fill(2147483647); }

  private cell(i: number, j: number): number {
    const k = (i & 127) * 128 + (j & 127);
    if (this.ix[k] !== i || this.iz[k] !== j || this.time - this.stamp[k]! > 8) {
      const s = this.source.sample(i, j, this.tmp);
      this.ix[k] = i; this.iz[k] = j;
      this.y[k] = s.y; this.kind[k] = s.kind; this.stamp[k] = this.time;
    }
    return k;
  }

  exact(x: number, z: number, out: RainSurface): RainSurface {
    return this.source.sample(x, z, out);
  }

  sample(x: number, z: number, out: RainSurface): RainSurface {
    const i = Math.floor(x), j = Math.floor(z);
    const a = this.cell(i, j), b = this.cell(i + 1, j);
    const c = this.cell(i, j + 1), d = this.cell(i + 1, j + 1);
    const ka = this.kind[a]!, kb = this.kind[b]!, kc = this.kind[c]!, kd = this.kind[d]!;
    // Roofs and water edges are discontinuous: never invent a ramp across them.
    if (ka !== kb || ka !== kc || ka !== kd || ka === RAIN_ROOF || ka === RAIN_NONE) {
      const s = this.source.sample(x, z, this.tmp2);
      out.y = s.y; out.kind = s.kind;
      return out;
    }
    const u = x - i, v = z - j;
    const y0 = this.y[a]! + (this.y[b]! - this.y[a]!) * u;
    const y1 = this.y[c]! + (this.y[d]! - this.y[c]!) * u;
    out.y = y0 + (y1 - y0) * v;
    out.kind = ka;
    return out;
  }
}

export class SplatPool {
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly z: Float32Array;
  readonly age: Float32Array;
  readonly slopeX: Float32Array;
  readonly slopeZ: Float32Array;
  readonly kind: Uint8Array;
  readonly seed: Float32Array;
  count = 0;
  total = 0;
  private cursor = 0;
  constructor(readonly capacity = 1024) {
    this.x = new Float32Array(capacity);
    this.y = new Float32Array(capacity);
    this.z = new Float32Array(capacity);
    this.age = new Float32Array(capacity);
    this.slopeX = new Float32Array(capacity);
    this.slopeZ = new Float32Array(capacity);
    this.kind = new Uint8Array(capacity);
    this.seed = new Float32Array(capacity);
  }
  clear() { this.count = 0; this.cursor = 0; }
  step(dt: number) {
    let i = 0;
    while (i < this.count) {
      this.age[i]! += dt;
      if (this.age[i]! >= SPLAT_LIFE) {
        const last = --this.count;
        this.x[i] = this.x[last]!; this.y[i] = this.y[last]!; this.z[i] = this.z[last]!;
        this.age[i] = this.age[last]!;
        this.slopeX[i] = this.slopeX[last]!; this.slopeZ[i] = this.slopeZ[last]!;
        this.kind[i] = this.kind[last]!; this.seed[i] = this.seed[last]!;
      } else i++;
    }
  }
  add(x: number, y: number, z: number, kind: number, sx = 0, sz = 0, age = 0) {
    if (kind === RAIN_NONE || !Number.isFinite(y)) return;
    let i = this.count;
    if (i < this.capacity) this.count++;
    else {
      i = this.cursor;
      this.cursor = (this.cursor + 1) % this.capacity;
    }
    this.x[i] = x; this.y[i] = y; this.z[i] = z;
    this.kind[i] = kind; this.slopeX[i] = sx; this.slopeZ[i] = sz;
    this.age[i] = age;
    this.total++;
    this.seed[i] = (this.total * 0.61803398875) % 1;
  }
}

export type RainDropOptions = {
  count: number;
  box: number;
  height: number;
  minSpeed: number;
  maxSpeed: number;
  windX: number;
  windZ: number;
  minLen: number;
  maxLen: number;
  hideNear?: number;
};

/** x/y/z is the leading lower tip of each streak. */
export class RainDrops {
  readonly x: Float32Array;
  readonly y: Float32Array;
  readonly z: Float32Array;
  readonly speed: Float32Array;
  readonly len: Float32Array;
  readonly shown: Uint8Array;
  readonly pool = new SplatPool(1024);
  private initialized = false;
  private cx = 0;
  private cz = 0;
  private seed = 17;
  private surf: RainSurface = { y: 0, kind: 0 };
  private prevSurf: RainSurface = { y: 0, kind: 0 };
  private side: RainSurface = { y: 0, kind: 0 };

  constructor(readonly options: RainDropOptions, readonly surfaces: RainSurfaces | CachedRainSurfaces) {
    const n = options.count;
    this.x = new Float32Array(n);
    this.y = new Float32Array(n);
    this.z = new Float32Array(n);
    this.speed = new Float32Array(n);
    this.len = new Float32Array(n);
    this.shown = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      this.speed[i] = options.minSpeed + this.random() * (options.maxSpeed - options.minSpeed);
      this.len[i] = options.minLen + this.random() * (options.maxLen - options.minLen);
    }
  }

  private random() {
    this.seed = (this.seed * 16807) % 2147483647;
    return (this.seed - 1) / 2147483646;
  }

  reset() {
    this.initialized = false;
    this.pool.clear();
    this.shown.fill(0);
  }

  private spawn(i: number, initial: boolean, remainder = 0) {
    const o = this.options;
    const x = this.cx + (this.random() - 0.5) * o.box;
    const z = this.cz + (this.random() - 0.5) * o.box;
    const s = this.surfaces.sample(x, z, this.side);
    const base = Number.isFinite(s.y) ? s.y : 0;
    // Respawning high above the surface avoids a sudden appearance at the camera.
    const h = initial ? this.random() * o.height + 0.15 : o.height * (0.8 + this.random() * 0.2);
    this.x[i] = x;
    this.z[i] = z;
    this.y[i] = base + Math.max(0.15, h - remainder);
    this.shown[i] = 0;
  }

  step(dt: number, cx: number, cz: number, camX: number, camY: number, camZ: number, active = this.options.count) {
    const o = this.options;
    if (this.surfaces instanceof CachedRainSurfaces) this.surfaces.time += dt;
    this.pool.step(dt);
    this.cx = cx; this.cz = cz;
    if (!this.initialized) {
      for (let i = 0; i < o.count; i++) this.spawn(i, true);
      this.initialized = true;
    }
    for (let i = 0; i < o.count; i++) {
      let x = this.x[i]!, y = this.y[i]!, z = this.z[i]!;
      // Follow the moving centre only by wrapping the outer edges.
      const dx = x - cx, dz = z - cz;
      if (Math.abs(dx) > o.box || Math.abs(dz) > o.box) {
        this.spawn(i, true);
        x = this.x[i]!; y = this.y[i]!; z = this.z[i]!;
      } else if (Math.abs(dx) > o.box / 2 || Math.abs(dz) > o.box / 2) {
        x = cx + ((((dx + o.box / 2) % o.box) + o.box) % o.box) - o.box / 2;
        z = cz + ((((dz + o.box / 2) % o.box) + o.box) % o.box) - o.box / 2;
        this.shown[i] = 0;
        const s = this.surfaces.sample(x, z, this.surf);
        if (y <= s.y + 0.02) {
          this.spawn(i, true);
          x = this.x[i]!; y = this.y[i]!; z = this.z[i]!;
        }
      }
      if (i >= active) {
        this.x[i] = x; this.y[i] = y; this.z[i] = z;
        this.shown[i] = 0;
        continue;
      }
      const fall = this.speed[i]! * dt;
      const nx = x + o.windX * fall, nz = z + o.windZ * fall, ny = y - fall;
      const s = this.surfaces.sample(nx, nz, this.surf);
      if (s.kind !== RAIN_NONE && ny <= s.y) {
        // Interpolate along this frame's path, then refine against the actual surface.
        const before = this.surfaces.sample(x, z, this.prevSurf);
        const gap0 = y - before.y, gap1 = ny - s.y;
        let t = Number.isFinite(gap0) && gap0 - gap1 > 1e-6 ? Math.max(0, Math.min(1, gap0 / (gap0 - gap1))) : 1;
        let hitX = x + (nx - x) * t, hitZ = z + (nz - z) * t;
        const hit = this.exact(hitX, hitZ);
        if (hit.kind !== RAIN_NONE && Math.abs(y + (ny - y) * t - hit.y) > 0.015) {
          let lo = 0, hi = 1;
          for (let k = 0; k < 6; k++) {
            t = (lo + hi) * 0.5;
            const mx = x + (nx - x) * t, mz = z + (nz - z) * t;
            this.exact(mx, mz);
            if (hit.kind === RAIN_NONE || y + (ny - y) * t > hit.y) lo = t;
            else hi = t;
          }
          t = hi;
          hitX = x + (nx - x) * t;
          hitZ = z + (nz - z) * t;
          this.exact(hitX, hitZ);
        }
        const hitY = hit.y;
        const kind = hit.kind;
        const camDist2 = (hitX - camX) ** 2 + (hitY - camY) ** 2 + (hitZ - camZ) ** 2;
        const hide = o.hideNear ?? 0;
        const visible = hide <= 0 || this.shown[i] === 1;
        if (visible && kind !== RAIN_NONE && camDist2 <= SPLAT_RADIUS * SPLAT_RADIUS) {
          let sx = 0, sz = 0;
          if (kind !== RAIN_WATER) {
            const ax = this.surfaces.sample(hitX + 0.18, hitZ, this.side);
            if (ax.kind === kind && Math.abs(ax.y - hitY) < 0.3) sx = (ax.y - hitY) / 0.18;
            const az = this.surfaces.sample(hitX, hitZ + 0.18, this.side);
            if (az.kind === kind && Math.abs(az.y - hitY) < 0.3) sz = (az.y - hitY) / 0.18;
            sx = Math.max(-1.5, Math.min(1.5, sx));
            sz = Math.max(-1.5, Math.min(1.5, sz));
          }
          this.pool.add(hitX, hitY, hitZ, kind, sx, sz, Math.min(SPLAT_LIFE * 0.5, (1 - t) * dt));
        }
        this.spawn(i, false);
        continue;
      }
      this.x[i] = nx; this.y[i] = ny; this.z[i] = nz;
      if (s.kind === RAIN_NONE && ny < (Number.isFinite(s.y) ? s.y : 0) - 20) {
        this.spawn(i, false);
        continue;
      }
      const hide = o.hideNear ?? 0;
      if (hide > 0) {
        const d2 = (nx - camX) ** 2 + (ny - camY) ** 2 + (nz - camZ) ** 2;
        this.shown[i] = d2 >= hide * hide ? 1 : 0;
      } else {
        const d2 = (nx - camX) ** 2 + (ny - camY) ** 2 + (nz - camZ) ** 2;
        this.shown[i] = d2 < 32 * 32 ? 1 : 0;
      }
    }
  }

  private hit: RainSurface = { y: 0, kind: 0 };
  private exact(x: number, z: number) {
    if (this.surfaces instanceof CachedRainSurfaces) return this.surfaces.exact(x, z, this.hit);
    return this.surfaces.sample(x, z, this.hit);
  }
}

/** Wetting and gradual drying, in seconds. */
export function stepPlantWetness(wet: number, rain: number, dt: number): number {
  if (dt <= 0) return wet;
  const target = Math.max(0, Math.min(1, rain));
  if (target > 0 && wet < target) return Math.min(target, wet + dt * 0.65 * Math.max(0.25, target));
  if (target > 0) return wet;
  return Math.max(0, wet - dt / 30);
}
