// NUM-165: scares are not saved. Loading a file or starting a new game clears any scare left in this session.
import { live } from "./live";
import { clearLifePose, getLifePose } from "./npcLifePose";
import { villagerOrders, villagerHome, villagerKills, villagerDebug, villagerReload } from "./villagerReact";

export function resetVillagersOnLoad() {
  const ids = new Set([...Object.keys(villagerOrders), ...Object.keys(villagerHome)]);
  for (const [id, act] of Object.entries(villagerDebug.acts)) if (act !== "normal") ids.add(id);
  for (const id of Object.keys(live.npcPos)) if (getLifePose(id)?.kind === "swing") ids.add(id);

  villagerReload.epoch++;
  for (const id of ids) {
    const home = villagerHome[id];
    const current = live.npcPos[id];
    if (home) {
      villagerReload.places[id] = { x: home.x, z: home.z, epoch: villagerReload.epoch };
      if (current) live.npcPos[id] = { ...current, x: home.x, z: home.z };
    }
    if (getLifePose(id)?.kind === "swing") clearLifePose(id);
  }
  for (const k of Object.keys(villagerOrders)) delete villagerOrders[k];
  for (const k of Object.keys(villagerHome)) delete villagerHome[k];
  for (const k of Object.keys(villagerDebug.acts)) delete villagerDebug.acts[k];
  villagerDebug.scare = 0;
  villagerDebug.danger = false;
  villagerDebug.foes = [];

  // Mounted directors clear their own timers and fighter lists; soldiers send the visitor back to camp.
  const killed = new Set(villagerKills);
  villagerKills.clear();
  for (const hook of villagerReload.hooks) hook(killed);
}
