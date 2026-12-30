/**
 * NUM-215: music areas only. Separate from VILLAGE_SPOTS, which still controls the villagers' night routines.
 * Distances are metres: full volume inside `full`, start inside `enter`, stop beyond `exit`.
 */
export const VILLAGE_MUSIC = [
  { id: "oakstead", name: "Oakstead", place: "meadow", x: 140, z: -352, full: 85, enter: 165, exit: 175, file: "music-village", len: 44.444444 },
  { id: "newtown", name: "New Town", place: "meadow", x: 300, z: 460, full: 130, enter: 142, exit: 152, file: "music-newtown", len: 66 },
  { id: "alderhaven", name: "Alderhaven", place: "meadow", x: 2680, z: -420, full: 88, enter: 130, exit: 140, file: "music-alderhaven", len: 66.667 },
  { id: "ringhold", name: "Ringhold", place: "meadow", x: 500, z: 30, full: 76, enter: 120, exit: 130, file: "music-ringhold", len: 70 },
  { id: "hearth", name: "Hearth town", place: "meadow", x: 66.57353272576444, z: 535.8805508137159, full: 28, enter: 80, exit: 90, file: "music-hearth", len: 68.571 },
  { id: "oddwick", name: "Oddwick", place: "meadow", x: -497.37293676155804, z: -210.28590484667117, full: 28, enter: 80, exit: 90, file: "music-oddwick", len: 69 },
  // The Market is its own realm: its music plays throughout that realm.
  { id: "market", name: "The Market", place: "market", x: 5400, z: 5300, full: 100, enter: 100, exit: 110, file: "music-market", len: 70 },
] as const;

export type VillageMusicArea = (typeof VILLAGE_MUSIC)[number];
export type VillageTrack = VillageMusicArea["file"] | "sunset-village-evening" | "night-village-lullaby";

export type VillageMusicWhere = { x: number; z: number; place: "meadow" | "market" | "other"; house: boolean };
export type VillageMusicState = { area: VillageMusicArea | null };

export function villageMusicArea(file: string): VillageMusicArea {
  return VILLAGE_MUSIC.find((v) => v.file === file) ?? VILLAGE_MUSIC[0];
}

/** Select at most one village. Once inside, stay until beyond the outer edge to avoid flickering. */
export function selectVillageMusic(st: VillageMusicState, w: VillageMusicWhere, night: number) {
  let chosen: VillageMusicArea | null = null;
  if (w.place === "market") {
    chosen = VILLAGE_MUSIC.find((v) => v.place === "market") ?? null;
  } else if (w.place === "meadow" && Number.isFinite(w.x) && Number.isFinite(w.z)) {
    // Entering a neighbouring village takes over directly, even while still inside the previous outer edge.
    for (const v of VILLAGE_MUSIC) {
      if (v.place !== "meadow") continue;
      if (Math.hypot(w.x - v.x, w.z - v.z) <= v.enter) {
        chosen = v;
        break;
      }
    }
    const cur = st.area;
    if (cur && cur.place === "meadow" && Math.hypot(w.x - cur.x, w.z - cur.z) < cur.exit) chosen = cur;
  }
  st.area = chosen;
  if (!chosen || w.house) return { track: chosen?.file ?? null, level: 0 };
  let amount = 1;
  if (chosen.place !== "market") {
    const d = Math.hypot(w.x - chosen.x, w.z - chosen.z);
    const u = Math.max(0, Math.min(1, (chosen.exit - d) / (chosen.exit - chosen.full)));
    amount = u * u * (3 - 2 * u);
  }
  return { track: chosen.file as VillageTrack | null, level: amount * night };
}
