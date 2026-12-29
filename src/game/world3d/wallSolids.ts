import { heightAt } from "./field";
import { OAK_TERRACES, OAK_WALLS } from "./oakHill";
import { HILL_TERRACES, HILL_WALLS } from "./siteHill";
import { COTTAGES as TERRACE_COTTAGES, WALL as TERRACE_WALL_H, WALLS as TERRACE_WALLS, terraceLift } from "./terraceWalls";
import { TERRACE_COTTAGE_LIST } from "./terraceCottageShapes";

/** Eave height above the terrace of the cottage whose box contains (x, z). */
function terraceCottageWallTop(x: number, z: number) {
  let top = 2.85;
  for (const c of TERRACE_COTTAGE_LIST) {
    if (Math.abs(x - c.x) < c.w / 2 + 1.2 && Math.abs(z - c.z) < c.d / 2 + 1.2) top = c.wallTop;
    if (c.wing) {
      const wx = c.x + c.wing.x * Math.cos(c.yaw);
      if (Math.abs(x - wx) < c.wing.w / 2 + 1.0 && Math.abs(z - (c.z + c.wing.z)) < c.wing.d / 2 + 1.0) top = c.wing.wallTop;
    }
  }
  return top;
}
import { CITY, CITY_R, GATE_TOWER_H, GATE_TOWER_R, WALL_H as CITY_WALL_H, WALL_IN as CITY_WALL_IN, WALL_OUT as CITY_WALL_OUT, WALL_TOWERS, WALL_TOWER_H, WALL_TOWER_R, cityHouses, collideCity, gateTowers } from "./cityShape";
import { FACES } from "./wallFaces";

/**
 * Run 514 NUM-82 CLIMB_WALLS (Kal: "You should be able to climb every single wall"). Stone walls that block walking but
 * were never named as climbable: the Hearth terrace walls and cottages, the town-hill terrace walls (village, Oddwick,
 * haunt, Oakstead hill), the Ringhold ring wall and the designed climb faces (their bare side too).
 * (x, z) is the probe point ahead of him; returns the wall top (world y) or null.
 */
export function wallSolidTop(x: number, z: number): number | null {
  const nearBox = (cx: number, cz: number, hx: number, hz: number, pad: number) => Math.abs(x - cx) < hx + pad && Math.abs(z - cz) < hz + pad;
  for (const b of TERRACE_WALLS) {
    if (nearBox(b.x, b.z, b.hx, b.hz, 0.85)) return heightAt(b.x, b.z) + (b.z < -90 ? 1.35 : TERRACE_WALL_H);
  }
  for (const b of TERRACE_COTTAGES) {
    // NUM-184: bigger cottages on raised terraces; their wall top is the terrace plus the eave line.
    if (nearBox(b.x, b.z, b.hx, b.hz, 0.85)) return heightAt(b.x, b.z) + terraceLift(b.x, b.z) + terraceCottageWallTop(b.x, b.z);
  }
  for (const w of HILL_WALLS) {
    if (x > w.x0 - 0.8 && x < w.x1 + 0.8 && z > w.z0 - 0.8 && z < w.z1 + 0.8) {
      const t = HILL_TERRACES[w.ti]!;
      return heightAt(t.x, t.z) + 0.1;
    }
  }
  for (const w of OAK_WALLS) {
    if (x > w.x0 - 0.8 && x < w.x1 + 0.8 && z > w.z0 - 0.8 && z < w.z1 + 0.8) {
      const t = OAK_TERRACES[w.ti]!;
      return heightAt(t.x, t.z) + 0.1;
    }
  }
  for (const f of FACES) {
    const hx = f.along === "x" ? f.half : 0.42;
    const hz = f.along === "x" ? 0.42 : f.half;
    if (nearBox(f.x, f.z, hx, hz, 0.85)) return heightAt(f.x, f.z) + f.h;
  }
  const rc = Math.hypot(x - CITY.x, z - CITY.z);
  if (rc < CITY_WALL_OUT + 16) {
    for (const t of gateTowers()) {
      if (Math.hypot(x - t.x, z - t.z) < GATE_TOWER_R + 1.1) return heightAt(t.x, t.z) + GATE_TOWER_H;
    }
    for (const a of WALL_TOWERS) {
      const tx = CITY.x + Math.sin(a) * CITY_R;
      const tz = CITY.z + Math.cos(a) * CITY_R;
      if (Math.hypot(x - tx, z - tz) < WALL_TOWER_R + 1.1) return heightAt(tx, tz) + WALL_TOWER_H;
    }
    if (rc > CITY_WALL_IN - 1.2 && rc < CITY_WALL_OUT + 1.2 && collideCity(x, z)) return heightAt(x, z) + CITY_WALL_H;
    if (rc < CITY_WALL_IN) {
      for (const h of cityHouses()) {
        if (Math.hypot(x - h.x, z - h.z) < Math.max(h.w, h.d) * 0.5 + 1.0 && collideCity(x, z)) return heightAt(h.x, h.z) + h.h;
      }
    }
  }
  return null;
}
