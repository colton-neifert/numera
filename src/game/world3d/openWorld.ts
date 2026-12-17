/**
 * Run 471 OPEN_WORLD (Payton t1383u, t1387u, Dec 15): the world is open. Pure flags, no imports, so field.ts,
 * ridgeData.ts and the node tests can all read them.
 *  - RING_WALLS: the old heartland cliff ring (Ridges) and its arches / rockfalls kept you in the small middle land like
 *    an old-console boundary. Off: no ring rock is drawn and collideRidge never stops you.
 *  - CASTLE: "take away the castle, it has nothing to do with the game". Off: no keep, cliff wing, moat, yard, gatehouse
 *    or castle road dressing. The jewel altar room is still reached through a plain old stone door in a rocky knoll
 *    where the castle stood (see sleepDoor.tsx), so saves and the jewel story keep working.
 */
export const RING_WALLS = false;
export const CASTLE = false;
/** Run 553 NUM-90: remove floating cliff walls and hollow flat-topped mesa caps (FieldLedges). */
export const FIELD_LEDGES_ACTIVE = false;
