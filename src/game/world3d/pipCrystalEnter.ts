/**
 * Run 223: fade-warp into the crystal-cave pocket and back to the hideout.
 * New flags only. Far Tower / hero mesh not touched.
 */
import { beginRealm } from "./realms";
import { live } from "./live";
import { useGame } from "../store";
import {
  CRYSTAL_QUEST, CRYSTAL_REALM, CRYSTAL_NAME,
  tunnelStart, hatchReturn,
} from "./pipCrystal";

export function enterCrystal() {
  if (live.realmWarp || live.roomWarp) return;
  if (live.realm === CRYSTAL_REALM) return;
  if (live.crystalGate && live.playT < live.crystalGate) return;
  useGame.getState().setQuest(CRYSTAL_QUEST, 1);
  const p = tunnelStart();
  live.crystalGate = live.playT + 1.5;
  beginRealm(CRYSTAL_REALM, CRYSTAL_NAME, p.x, p.z, 0);
}

export function exitCrystal() {
  if (live.realmWarp || live.roomWarp) return;
  if (live.realm !== CRYSTAL_REALM) return;
  if (live.crystalGate && live.playT < live.crystalGate) return;
  const p = hatchReturn();
  live.crystalGate = live.playT + 1.5;
  beginRealm("surface", "", p.x, p.z, Math.PI);
}
