/**
 * NUM-216 KNEE BALL TEAM SHIRTS: during a knee ball match every player wears his team's colour (red or blue) on his
 * whole torso and both sleeves, the hero included (kid and grown). The clothes keep their shape: only the material
 * (hero) or the cloth colours (villagers) change, and everything goes back to normal when the match ends.
 *
 * Kal (Dec 29): "your own color of shirt, red and blue, so you know who's on your team."
 *
 * Shared materials: two team materials for the hero, made once. Villager cloth colours live in vertex colours, so each
 * knee ball villager gets one recoloured copy of his cloth geometry, made once. Nothing is made per frame.
 */
import * as THREE from "three";
import { TEAM_COLORS } from "./kneeBallRules";
import { kneeLive } from "./kneeBallLive";
import { heroOf } from "./kneeBallSim";
import { getHeroTeam } from "./kneeSettings";

export type ShirtTeam = 0 | 1;

/** Default hero team (Blue = 0). Live matches use heroTeamNow(). */
export const HERO_TEAM: ShirtTeam = 0;

/** Current hero team colour (0 = Blue, 1 = Red). */
export function heroTeamNow(): ShirtTeam {
  const m = kneeLive.match;
  return m && m.heroIn ? heroOf(m).team : getHeroTeam();
}

/** Mark a hero clothing mesh (torso or sleeve) so the team shirt can find it. */
export const KNEE_SHIRT_TAG = { kneeShirt: true } as const;

/** True while the hero is in his knee ball match (every way out of a match clears kneeLive.playing). */
export function heroShirtOn() {
  const m = kneeLive.match;
  return Boolean(kneeLive.playing && m && m.heroIn);
}

/** Villager players wear team shirts while a match is on the field (tournament play or the hero's match). */
export function villagerShirtsOn() {
  const m = kneeLive.match;
  if (!m) return false;
  if (kneeLive.playing && m.heroIn) return true;
  return !(m as { resting?: boolean }).resting;
}

/* ------------------------------------------------------------------ the hero */

const heroMats: (THREE.Material | null)[] = [null, null];

/** One shared cloth material per team, copied from his own shirt material so the weave and lighting match. */
function heroTeamMaterial(team: ShirtTeam, like: THREE.Material): THREE.Material {
  let m = heroMats[team];
  if (!m) {
    m = like.clone();
    const c = m as THREE.MeshLambertMaterial;
    if (c.color) c.color.set(TEAM_COLORS[team]);
    m.name = "kneeTeamShirt" + team;
    heroMats[team] = m;
  }
  return m;
}

type ShirtMesh = THREE.Mesh & { userData: { kneeShirt?: boolean; kneeShirtOrig?: THREE.Material | THREE.Material[] } };

/** Put the team shirt on (team) or take it off (null) on every tagged clothing mesh under root. */
export function applyHeroTeamShirt(root: THREE.Object3D | null, team: ShirtTeam | null) {
  if (!root) return;
  root.traverse((o) => {
    const mesh = o as ShirtMesh;
    if (!(mesh as THREE.Mesh).isMesh || !mesh.userData.kneeShirt) return;
    if (team == null) {
      const orig = mesh.userData.kneeShirtOrig;
      if (orig) {
        mesh.material = orig;
        delete mesh.userData.kneeShirtOrig;
      }
      return;
    }
    if (Array.isArray(mesh.material)) return;
    const like = mesh.userData.kneeShirtOrig ?? mesh.material;
    if (Array.isArray(like)) return;
    const want = heroTeamMaterial(team, like);
    if (mesh.material === want) return;
    if (!mesh.userData.kneeShirtOrig) mesh.userData.kneeShirtOrig = mesh.material;
    mesh.material = want;
  });
}

/** Which team colour a hero mesh shows now, or null for his normal clothes. For tests. */
export function heroShirtTeamOf(mesh: THREE.Mesh): ShirtTeam | null {
  if (mesh.material === heroMats[0] && heroMats[0]) return 0;
  if (mesh.material === heroMats[1] && heroMats[1]) return 1;
  return null;
}

/* ------------------------------------------------------------------ knee ball villagers */

type FolkShirt = {
  orig: THREE.BufferGeometry;
  tinted: [THREE.BufferGeometry | null, THREE.BufferGeometry | null];
  mask: Uint8Array | null;
};

const folkShirts = new WeakMap<THREE.SkinnedMesh, FolkShirt>();

const TORSO_BONES = new Set([1]); // J.torso
const SLEEVE_BONES = new Set([3, 4, 5, 6]); // J.armL, J.armR, J.foreL, J.foreR

/** Cloth on the torso and both sleeves (upper arm and forearm). Hands, legs, skirts and hats keep their colours. */
function shirtMask(g: THREE.BufferGeometry) {
  const si = g.getAttribute("skinIndex");
  const sw = g.getAttribute("skinWeight");
  const mask = new Uint8Array(g.getAttribute("position").count);
  if (!si) return mask;
  for (let k = 0; k < mask.length; k++) {
    let best = -1;
    let bw = -1;
    for (let c = 0; c < 4; c++) {
      const w = sw ? sw.getComponent(k, c) : c === 0 ? 1 : 0;
      if (w > bw) {
        bw = w;
        best = si.getComponent(k, c);
      }
    }
    if (TORSO_BONES.has(best) || SLEEVE_BONES.has(best)) mask[k] = 1;
  }
  return mask;
}

function tintedCopy(shirt: FolkShirt, team: ShirtTeam) {
  let g = shirt.tinted[team];
  if (g) return g;
  g = shirt.orig.clone();
  const col = g.getAttribute("color") as THREE.BufferAttribute;
  const src = shirt.orig.getAttribute("color") as THREE.BufferAttribute;
  const mask = (shirt.mask ??= shirtMask(shirt.orig));
  const team_ = new THREE.Color(TEAM_COLORS[team]);
  // Keep the cloth's own light and shade (patches, folds) as brightness on the team colour.
  let sum = 0;
  let n = 0;
  for (let k = 0; k < mask.length; k++) {
    if (!mask[k]) continue;
    sum += 0.3 * src.getX(k) + 0.59 * src.getY(k) + 0.11 * src.getZ(k);
    n++;
  }
  const avg = n ? Math.max(0.02, sum / n) : 1;
  for (let k = 0; k < mask.length; k++) {
    if (!mask[k]) continue;
    const lum = 0.3 * src.getX(k) + 0.59 * src.getY(k) + 0.11 * src.getZ(k);
    const shade = Math.max(0.55, Math.min(1.35, lum / avg));
    col.setXYZ(k, Math.min(1, team_.r * shade), Math.min(1, team_.g * shade), Math.min(1, team_.b * shade));
  }
  col.needsUpdate = true;
  shirt.tinted[team] = g;
  return g;
}

/** Put the team shirt on (team) or take it off (null) on a knee ball villager's cloth mesh. */
export function applyFolkTeamShirt(mesh: THREE.SkinnedMesh | null, team: ShirtTeam | null) {
  if (!mesh) return;
  let shirt = folkShirts.get(mesh);
  if (!shirt) {
    if (team == null) return;
    shirt = { orig: mesh.geometry, tinted: [null, null], mask: null };
    folkShirts.set(mesh, shirt);
  }
  const want = team == null ? shirt.orig : tintedCopy(shirt, team);
  if (mesh.geometry !== want) mesh.geometry = want;
}

/** Forget a villager's recoloured copies (unmount). */
export function disposeFolkTeamShirt(mesh: THREE.SkinnedMesh | null) {
  if (!mesh) return;
  const shirt = folkShirts.get(mesh);
  if (!shirt) return;
  mesh.geometry = shirt.orig;
  for (const g of shirt.tinted) g?.dispose();
  folkShirts.delete(mesh);
}
