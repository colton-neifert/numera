import { TERRACE_COTTAGE_LIST } from "./terraceCottageShapes";

/** NUM-184: the Hearth terrace cottages as enterable houses. kit "terrace": drawn by terraces.tsx (not as a Hut),
 *  solid through the terrace collision boxes, always present. */
export function terraceCottageHouses() {
  return TERRACE_COTTAGE_LIST.map((c) => ({
    id: c.id,
    world: "meadow",
    x: c.x,
    z: c.z,
    name: c.name,
    kind: "home",
    w: c.w,
    d: c.d,
    yaw: c.yaw,
    always: true,
    kit: "terrace",
  }));
}
