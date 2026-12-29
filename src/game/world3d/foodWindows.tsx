// NUM-188 FOOD WINDOWS: the 3D serving window (wide open counter in a house wall, kitchen behind it, the cook
// inside), the cook's cooking show, steam, interaction prompts and collision. Mounted from PantryWorld.
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { live } from "./live";
import { heightAt } from "./field";
import { consumeTalk } from "../input";
import { offerPickup } from "../groundPickup";
import { FOOD_WINDOWS, cookActAt, dishName, foodWindowById, recipeById, timerLabel, RECIPE_TEACHERS, wallNow, type CookAct } from "../foodWindow188";
import { BAY_DEPTH, BAY_HALF_W, collideWindows, customerSpot, windowSpots, type WindowSpot } from "./foodWindowSpots";
import { askRecipe, closePanel, fwUi, openPanel, pickup, settleOrders, viewOf } from "./foodWindowState";
import { FolkRig, type FolkLink, type FolkRefs } from "./people/folkRig";
import { folkSpec } from "./people/folkSpec";
import { FoodWindowOverlay } from "./foodWindowOverlay";

const lam = (c: string, extra?: Partial<THREE.MeshLambertMaterialParameters>) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, ...extra });

function useMats() {
  return useMemo(
    () => ({
      wood: lam("#8a5a30"),
      woodDark: lam("#5a3a1e"),
      counter: lam("#b8844a"),
      plaster: lam("#e6d2a8"),
      floor: lam("#9a7048"),
      stone: lam("#6e6a64"),
      iron: lam("#2e2e34"),
      pot: lam("#3a3a42"),
      soup: lam("#d8903a"),
      fire: new THREE.MeshBasicMaterial({ color: "#ff9a2a" }),
      board: lam("#d8b27a"),
      veg: lam("#e0702a"),
      green: lam("#5a9a3a"),
      bowl: lam("#c8683a"),
      dish: lam("#f0c060"),
      sign: lam("#3e2a18"),
      cloth: lam("#c8403a"),
      steam: new THREE.MeshLambertMaterial({ color: "#ffffff", transparent: true, opacity: 0.55, depthWrite: false }),
    }),
    [],
  );
}
type Mats = ReturnType<typeof useMats>;

function Box({ p, s, m, shadow = true }: { p: [number, number, number]; s: [number, number, number]; m: THREE.Material; shadow?: boolean }) {
  return (
    <mesh position={p} material={m} castShadow={shadow} receiveShadow>
      <boxGeometry args={s} />
    </mesh>
  );
}

/** The serving bay: built outward from the house wall, open toward the customer (+z local). */
function Bay({ m, w }: { m: Mats; w: (typeof FOOD_WINDOWS)[number] }) {
  const D = BAY_DEPTH;
  const W = BAY_HALF_W;
  const signTex = useMemo(() => makeSign(w.shopName), [w.shopName]);
  return (
    <group name={"food-window-" + w.id}>
      {/* floor and inside walls */}
      <Box p={[0, 0.04, D / 2]} s={[W * 2, 0.08, D]} m={m.floor} shadow={false} />
      <Box p={[0, 1.75, 0.06]} s={[W * 2, 3.5, 0.12]} m={m.plaster} />
      <Box p={[-W + 0.06, 1.75, D / 2]} s={[0.12, 3.5, D]} m={m.wood} />
      <Box p={[W - 0.06, 1.75, D / 2]} s={[0.12, 3.5, D]} m={m.wood} />
      {/* roof over the bay with a little awning lip */}
      <Box p={[0, 3.55, D / 2 + 0.15]} s={[W * 2 + 0.4, 0.18, D + 0.6]} m={m.woodDark} />
      <Box p={[0, 3.25, D + 0.38]} s={[W * 2 + 0.4, 0.42, 0.1]} m={m.cloth} />
      {/* front posts and the beam over the opening */}
      <Box p={[-W + 0.1, 1.75, D]} s={[0.22, 3.5, 0.22]} m={m.woodDark} />
      <Box p={[W - 0.1, 1.75, D]} s={[0.22, 3.5, 0.22]} m={m.woodDark} />
      <Box p={[0, 3.0, D]} s={[W * 2, 0.3, 0.22]} m={m.woodDark} />
      {/* wide counter */}
      <Box p={[0, 0.52, D - 0.05]} s={[W * 2 - 0.2, 1.04, 0.7]} m={m.wood} />
      <Box p={[0, 1.08, D - 0.02]} s={[W * 2 + 0.1, 0.1, 0.9]} m={m.counter} />
      {/* sign */}
      <mesh position={[0, 3.95, D + 0.2]}>
        <boxGeometry args={[2.8, 0.62, 0.08]} />
        <meshLambertMaterial map={signTex} />
      </mesh>
      {/* kitchen: stone stove with fire, pot */}
      <Box p={[-1.25, 0.5, 0.55]} s={[1.3, 0.9, 0.8]} m={m.stone} />
      <mesh position={[-1.25, 0.62, 0.96]}>
        <boxGeometry args={[0.7, 0.42, 0.04]} />
        <meshBasicMaterial color="#1a1008" />
      </mesh>
      <mesh position={[-1.25, 0.56, 0.97]} material={m.fire}>
        <coneGeometry args={[0.2, 0.34, 6]} />
      </mesh>
      <mesh position={[-1.25, 1.12, 0.55]} material={m.pot} castShadow>
        <cylinderGeometry args={[0.34, 0.3, 0.36, 12]} />
      </mesh>
      <mesh position={[-1.25, 1.305, 0.55]} rotation={[-Math.PI / 2, 0, 0]} material={m.soup}>
        <circleGeometry args={[0.31, 12]} />
      </mesh>
      {/* chopping table */}
      <Box p={[1.25, 0.45, 0.6]} s={[1.2, 0.9, 0.75]} m={m.wood} />
      <Box p={[1.25, 0.93, 0.6]} s={[0.8, 0.06, 0.5]} m={m.board} />
      <mesh position={[1.1, 1.02, 0.6]} material={m.veg} castShadow>
        <sphereGeometry args={[0.11, 8, 6]} />
      </mesh>
      <mesh position={[1.38, 1.01, 0.52]} material={m.green} castShadow>
        <sphereGeometry args={[0.09, 8, 6]} />
      </mesh>
      {/* shelves on the back wall with jars and pots */}
      {[2.05, 2.6].map((y) => (
        <Box key={y} p={[0, y, 0.28]} s={[2.2, 0.07, 0.34]} m={m.woodDark} />
      ))}
      {[-0.8, -0.3, 0.25, 0.8].map((x, i) => (
        <mesh key={x} position={[x, 2.24, 0.28]} material={i % 2 ? m.bowl : m.veg}>
          <cylinderGeometry args={[0.12, 0.1, 0.3, 8]} />
        </mesh>
      ))}
      {[-0.6, 0.1, 0.65].map((x, i) => (
        <mesh key={x} position={[x, 2.78, 0.28]} material={i === 1 ? m.pot : m.board}>
          <cylinderGeometry args={[0.14, 0.12, 0.26, 8]} />
        </mesh>
      ))}
      {/* pans hanging */}
      {[-1.75, 1.75].map((x) => (
        <mesh key={x} position={[x, 2.3, 0.2]} rotation={[0, 0, 0]} material={m.iron}>
          <cylinderGeometry args={[0.24, 0.24, 0.05, 12]} />
        </mesh>
      ))}
    </group>
  );
}

function makeSign(text: string): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 112;
  const g = c.getContext("2d")!;
  g.fillStyle = "#3e2a18";
  g.fillRect(0, 0, 512, 112);
  g.strokeStyle = "#d8b060";
  g.lineWidth = 8;
  g.strokeRect(8, 8, 496, 96);
  g.fillStyle = "#ffe9b0";
  g.font = "bold 58px Georgia, serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 256, 60);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Cook built on the villager rig (FolkRig), posed by hidden joints. */
function Cook({ w, spot }: { w: (typeof FOOD_WINDOWS)[number]; spot: WindowSpot }) {
  const root = useRef<THREE.Group>(null);
  const bodyLift = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const lArm = useRef<THREE.Group>(null);
  const rArm = useRef<THREE.Group>(null);
  const lFore = useRef<THREE.Group>(null);
  const rFore = useRef<THREE.Group>(null);
  const lHand = useRef<THREE.Group>(null);
  const rHand = useRef<THREE.Group>(null);
  const lLeg = useRef<THREE.Group>(null);
  const rLeg = useRef<THREE.Group>(null);
  const lShin = useRef<THREE.Group>(null);
  const rShin = useRef<THREE.Group>(null);
  const lBoot = useRef<THREE.Group>(null);
  const rBoot = useRef<THREE.Group>(null);
  const link = useRef<FolkLink>({ followers: [] });
  const knife = useRef<THREE.Group>(null);
  const spoon = useRef<THREE.Group>(null);
  const held = useRef<THREE.Group>(null);
  const refs: FolkRefs = { root, torso, head, lArm, rArm, lFore, rFore, lHand, rHand, lLeg, rLeg, lShin, rShin, lBoot, rBoot };
  const spec = useMemo(
    () => folkSpec({ tunic: w.look.tunic, hair: w.look.hair, skin: w.look.skin, boots: "#4a3020", pants: "#4a3a2c", apron: w.look.apron, longHair: w.look.longHair }, "fw-" + w.id, false, "villager"),
    [w],
  );
  const anim = useRef({ x: 0, z: 1.55, yaw: 0, walk: 0, serveT: 9 });
  const serveSeen = useRef("");

  useFrame(({ clock }, dt) => {
    const g = root.current;
    if (!g) return;
    const t = clock.elapsedTime;
    const v = viewOf(w.id);
    const a = anim.current;
    // serving moment: when the order becomes ready, play the put-down for 1.6 s
    const key = v.phase + ":" + v.dish;
    if (v.phase === "ready" && serveSeen.current !== key && serveSeen.current !== "seen:" + key) {
      if (serveSeen.current.startsWith("cook")) a.serveT = 0;
      serveSeen.current = "seen:" + key;
    }
    if (v.phase === "cooking") serveSeen.current = "cook:" + v.dish;
    if (v.phase === "none") serveSeen.current = "";
    a.serveT += dt;
    const serveU = Math.min(1, a.serveT / 1.6);
    const { act, u } = cookActAt(v, serveU);

    // stations (local to the bay): counter z 1.55, chop table at x 1.25 z 0.6 (stand at z 1.25), stove x -1.25
    let tx = 0;
    let tz = 1.55;
    let face = 0; // yaw, 0 = toward customer (+z)
    if (act === "toKitchen") {
      const k = u;
      tx = 1.25 * k;
      tz = 1.55 - 0.3 * k;
      face = Math.PI;
    } else if (act === "chop") {
      tx = 1.25;
      tz = 1.25;
      face = Math.PI;
    } else if (act === "stir" || act === "bake") {
      const k = act === "stir" ? Math.min(1, u * 3) : 1;
      tx = 1.25 - 2.5 * k;
      tz = 1.25;
      face = Math.PI;
    } else if (act === "toCounter") {
      tx = -1.25 * (1 - u);
      tz = 1.25 + 0.3 * u;
      face = u < 0.8 ? 0 : 0;
    }
    const dx = tx - a.x;
    const dz = tz - a.z;
    const dist = Math.hypot(dx, dz);
    const moving = dist > 0.03;
    if (moving) {
      const sp = Math.min(dist, 1.6 * dt);
      a.x += (dx / dist) * sp;
      a.z += (dz / dist) * sp;
      face = Math.atan2(dx, dz);
      a.walk += dt * 9;
    }
    let dy = face - a.yaw;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    a.yaw += dy * Math.min(1, dt * 8);
    g.position.set(a.x, 0.08, a.z);
    g.rotation.y = a.yaw;

    const set = (r: { current: THREE.Group | null }, x: number, y = 0, zz = 0) => r.current?.rotation.set(x, y, zz);
    const breathe = Math.sin(t * 1.8) * 0.03;
    const swing = moving ? Math.sin(a.walk) * 0.55 : 0;
    set(lLeg, swing);
    set(rLeg, -swing);
    set(lShin, moving ? Math.max(0, -Math.sin(a.walk)) * 0.5 : 0);
    set(rShin, moving ? Math.max(0, Math.sin(a.walk)) * 0.5 : 0);
    // arms: negative x swings forward (toward the body's -z)? computed below by test; FWD is set by ARM_FWD.
    const F = ARM_FWD;
    let lax = moving ? -swing * 0.6 : 0;
    let rax = moving ? swing * 0.6 : 0;
    let lfx = -0.25;
    let rfx = -0.25;
    let torsoX = 0;
    let showKnife = false;
    let showSpoon = false;
    let showHeld = false;
    if (!moving && act === "chop") {
      lax = F * 0.95;
      rax = F * 0.9 + Math.abs(Math.sin(t * 7)) * 0.45 * F;
      lfx = F * 0.7;
      rfx = F * 0.6;
      torsoX = 0.18;
      showKnife = true;
    } else if (!moving && act === "stir") {
      lax = F * 1.0;
      rax = F * 1.05;
      lfx = F * 0.6;
      rfx = F * 0.9;
      torsoX = 0.15;
      showSpoon = true;
      if (rArm.current) rArm.current.rotation.z = Math.sin(t * 5) * 0.25;
      if (rFore.current) rFore.current.rotation.z = Math.cos(t * 5) * 0.2;
    } else if (!moving && act === "bake") {
      lax = F * 0.8;
      rax = F * 1.2;
      lfx = F * 0.5;
      rfx = F * 0.3;
      torsoX = 0.25;
    } else if (act === "toCounter" || act === "serve") {
      lax = F * 1.1;
      rax = F * 1.1;
      lfx = F * 0.5;
      rfx = F * 0.5;
      showHeld = true;
    } else if (!moving && (act === "wait" || act === "idle")) {
      lax = 0;
      rax = 0;
      lfx = -0.2;
      rfx = -0.2;
    }
    set(lArm, lax, 0, 0.08);
    if (!(!moving && act === "stir")) set(rArm, rax, 0, -0.08);
    else if (rArm.current) rArm.current.rotation.x = rax;
    set(lFore, lfx);
    if (!(!moving && act === "stir")) set(rFore, rfx);
    else if (rFore.current) rFore.current.rotation.x = rfx;
    set(torso, torsoX + breathe);
    set(head, act === "chop" ? 0.3 : 0);
    if (knife.current) knife.current.visible = showKnife;
    if (spoon.current) spoon.current.visible = showSpoon;
    if (held.current) held.current.visible = showHeld;
    void spot;
  });

  return (
    <group ref={root}>
      <group visible={false}>
        <group ref={bodyLift} position={[0, 0.04, 0]}>
          <group ref={torso} position={[0, 0.58, 0]}>
            <group ref={head} position={[0, 0.5, 0]} />
            <group ref={lArm} position={[-0.24, 0.41, 0]}>
              <group ref={lFore} position={[0, -0.28, 0.01]}>
                <group ref={lHand} position={[0.006, -0.262, 0.035]}>
                  <group ref={knife} visible={false} position={[0, -0.08, 0.05]} rotation={[Math.PI / 2, 0, 0]}>
                    <mesh>
                      <boxGeometry args={[0.03, 0.05, 0.34]} />
                      <meshLambertMaterial color="#d0d4d8" />
                    </mesh>
                  </group>
                  <group ref={spoon} visible={false} position={[0, -0.1, 0.04]}>
                    <mesh>
                      <cylinderGeometry args={[0.018, 0.018, 0.42, 6]} />
                      <meshLambertMaterial color="#a8784a" />
                    </mesh>
                  </group>
                </group>
              </group>
            </group>
            <group ref={rArm} position={[0.24, 0.41, 0]}>
              <group ref={rFore} position={[0, -0.28, 0.01]}>
                <group ref={rHand} position={[-0.006, -0.262, 0.035]} />
              </group>
            </group>
          </group>
          <group ref={lLeg} position={[-0.14, 0.52, 0]}>
            <group ref={lShin} position={[0, -0.32, 0]}>
              <group ref={lBoot} position={[0, -0.3, -0.02]} />
            </group>
          </group>
          <group ref={rLeg} position={[0.14, 0.52, 0]}>
            <group ref={rShin} position={[0, -0.32, 0]}>
              <group ref={rBoot} position={[0, -0.3, -0.02]} />
            </group>
          </group>
        </group>
      </group>
      <group>
        <FolkRig spec={spec} refs={refs} link={link} lift={bodyLift} hideRoot={root} />
      </group>
      <group ref={held} visible={false} position={[0, 1.0, 0.42]}>
        <Dish />
      </group>
    </group>
  );
}

/** Which way arm rotation.x swings the arm forward. FolkRig faces -z? Checked in pictures; flip if needed. */
const ARM_FWD = 1;

function Dish() {
  return (
    <group>
      <mesh castShadow>
        <cylinderGeometry args={[0.24, 0.16, 0.12, 12]} />
        <meshLambertMaterial color="#c8683a" />
      </mesh>
      <mesh position={[0, 0.065, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.21, 12]} />
        <meshLambertMaterial color="#f0b850" />
      </mesh>
    </group>
  );
}

function Steam({ show, x, y, z }: { show: () => boolean; x: number; y: number; z: number }) {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const grp = g.current;
    if (!grp) return;
    grp.visible = show();
    if (!grp.visible) return;
    const t = clock.elapsedTime;
    grp.children.forEach((c, i) => {
      const u = (t * 0.45 + i / grp.children.length) % 1;
      c.position.set(Math.sin(t * 2 + i * 2.1) * 0.06, u * 0.9, Math.cos(t * 1.7 + i) * 0.05);
      const s = 0.5 + u * 1.1;
      c.scale.setScalar(s);
      const mm = (c as THREE.Mesh).material as THREE.MeshLambertMaterial;
      mm.opacity = 0.6 * (1 - u);
    });
  });
  return (
    <group ref={g} position={[x, y, z]} visible={false}>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.07, 6, 5]} />
          <meshLambertMaterial color="#ffffff" transparent opacity={0.5} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

function Window3D({ spot, m }: { spot: WindowSpot; m: Mats }) {
  const w = foodWindowById(spot.id)!;
  const root = useRef<THREE.Group>(null);
  const dish = useRef<THREE.Group>(null);
  const y = useMemo(() => heightAt(spot.x + spot.nx * 1.2, spot.z + spot.nz * 1.2), [spot]);
  useFrame(() => {
    const g = root.current;
    if (!g) return;
    g.visible = !live.house && Math.hypot(live.x - spot.x, live.z - spot.z) < 140;
    if (dish.current) dish.current.visible = viewOf(w.id).phase === "ready";
  });
  return (
    <group ref={root} position={[spot.x, y, spot.z]} rotation={[0, spot.yaw, 0]}>
      <Bay m={m} w={w} />
      <Cook w={w} spot={spot} />
      <group ref={dish} position={[0, 1.2, BAY_DEPTH - 0.05]} visible={false}>
        <Dish />
      </group>
      <Steam show={() => viewOf(w.id).phase === "ready"} x={0} y={1.3} z={BAY_DEPTH - 0.05} />
      <Steam show={() => viewOf(w.id).phase === "cooking"} x={-1.25} y={1.35} z={0.55} />
    </group>
  );
}

const TALK_R = 2.6;

/** Interaction + collision each frame. */
export function stepFoodWindows() {
  settleOrders();
  const spots = windowSpots();
  const push = collideWindows(live.x, live.z);
  if (push && !live.house) {
    live.x = push.x;
    live.z = push.z;
  }
  if (fwUi.open) {
    const s = spots.find((q) => q.id === fwUi.open!.id);
    const t = RECIPE_TEACHERS.find((q) => q.id === fwUi.open!.id);
    const at = s ? customerSpot(s) : t ? { x: t.x, z: t.z } : null;
    if (!at || Math.hypot(live.x - at.x, live.z - at.z) > 6 || live.talking) closePanel();
    return;
  }
  if (live.talking || live.house || live.mounted) return;
  for (const s of spots) {
    const c = customerSpot(s);
    if (Math.hypot(live.x - c.x, live.z - c.z) > TALK_R) continue;
    const w = foodWindowById(s.id)!;
    const v = viewOf(s.id);
    if (v.phase === "ready") {
      offerPickup({
        key: "fw-take-" + s.id,
        x: c.x,
        z: c.z,
        r: TALK_R,
        verb: "Take",
        name: dishName(v.dish),
        take: () => {
          const msg = pickup(s.id);
          if (msg) {
            live.banner = msg;
            live.bannerMs = 3000;
          }
        },
      });
    }
    live.hint = v.phase === "ready" ? `${w.cookName} · F` : `Talk to ${w.cookName} · F`;
    if (consumeTalk()) {
      openPanel(s.id, "menu");
    }
    return;
  }
  for (const t of RECIPE_TEACHERS) {
    if (Math.hypot(live.x - t.x, live.z - t.z) > 3.4) continue;
    // The pizza baker uses F for pizza; ask for a recipe with the pickup prompt instead.
    offerPickup({
      key: "fw-recipe-" + t.id,
      x: t.x,
      z: t.z,
      r: 3.4,
      verb: "Ask",
      name: "about recipes",
      take: () => {
        askRecipe(t.recipe);
        openPanel(t.id, "lesson", { recipe: t.recipe, teacher: t.name });
      },
    });
  }
}

export function FoodWindows() {
  const m = useMats();
  const spots = useMemo(() => windowSpots(), []);
  void timerLabel;
  void recipeById;
  return (
    <>
      {spots.map((s) => (
        <Window3D key={s.id} spot={s} m={m} />
      ))}
      <FoodWindowOverlay />
      <HeroSteam />
    </>
  );
}

function HeroSteam() {
  const g = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const grp = g.current;
    if (!grp) return;
    grp.visible = wallNow() < fwUi.hotUntil;
    if (!grp.visible) return;
    grp.position.set(live.x, live.y + 1.6, live.z);
    const t = clock.elapsedTime;
    grp.children.forEach((c, i) => {
      const u = (t * 0.5 + i / 3) % 1;
      c.position.set(Math.sin(i * 2) * 0.15, u * 0.6, Math.cos(i * 2) * 0.15);
      ((c as THREE.Mesh).material as THREE.MeshLambertMaterial).opacity = 0.5 * (1 - u);
    });
  });
  return (
    <group ref={g} visible={false}>
      {[0, 1, 2].map((i) => (
        <mesh key={i}>
          <sphereGeometry args={[0.06, 6, 5]} />
          <meshLambertMaterial color="#ffffff" transparent opacity={0.5} depthWrite={false} />
        </mesh>
      ))}
    </group>
  );
}

export type { CookAct };
