/**
 * Run 471 OPEN_WORLD (Payton t1383u, t1387u, Dec 15): the world is open. Pure flags, no imports, so field.ts,
 * ridgeData.ts and the node tests can all read them.
 *  - RING_WALLS: the old heartland cliff ring (Ridges) and its arches / rockfalls kept you in the small middle land like
 *    an old-console boundary. Off: no ring rock is drawn and collideRidge never stops you.
 *  - CASTLE (NUM-117, Kal Dec 21): ON! Numeria Castle stands grandly in the world, housing the 3-slot Jewel Pedestal
 *    and the Locked Floor Trap Door in the middle of its great hall that leads down to the Underground Vault & Book of True Names.
 */
export const RING_WALLS = false;
export const CASTLE = true;
/** Run 553 NUM-90: remove floating cliff walls and hollow flat-topped mesa caps (FieldLedges). */
export const FIELD_LEDGES_ACTIVE = false;
