import { GLADES } from "./deepShape";
import { beginRealm } from "./realms";
import { sfx } from "../audio";
/** Run 156 DEEPWOOD: home wood south log -> Mossy Hollow (arrive in front of its south log, facing in). */
export function enterDeepwood() {
  const g = GLADES[0];
  sfx.creak();
  beginRealm("deepwood", g.name, g.x, g.z - (g.r - 6), Math.PI);
}
