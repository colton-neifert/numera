// Run 156 DEEPWOOD: two enclosed forest glades (realm "deepwood") far off the map, reached by a hollow log from the
// home wood. Flat mossy floor.
export const DEEP_FLOOR = 5;
export const GLADES = [
  { id: "moss", name: "Mossy Hollow", x: 6000, z: 6000, r: 17 },
  { id: "owl", name: "Owl Glade", x: 6000, z: 6100, r: 15 },
] as const;
export function inDeepZone(x: number, z: number) {
  return Math.abs(x - 6000) < 45 && z > 5955 && z < 6145;
}
