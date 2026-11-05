// Run 158 b18 THE MARKET (Payton, OoT Castle Town feel, original assets): the castle gatehouse is a real exit. Walk
// in from the drawbridge and the screen fades to the Market: a round cobbled square ringed by timbered town houses,
// a fountain in the middle and the six stalls on the castle side. Arriving, the camera starts high and wide over
// the lane between two houses and settles at the fountain; in the square it stays at the fountain and turns to
// follow the hero (WorldCanvas fountain branch, marketCamOn). The south lane leads back out over the bridge, the
// north lane on to the castle yard.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { live } from "./live";
import { lamb } from "./mats";
import { beginRealm } from "./realms";
import { StaticMerge } from "./staticMerge";
import { MARKET, MARKET_FLOOR, PLAZA_R, FOUNTAIN_R } from "./marketShape";
import { MarketStalls, collideStalls } from "./castleYard";
import { sfx } from "../audio";

const F = MARKET_FLOOR;
const SOUTH_LANE = { hw: 3.0, end: -28 };
const NORTH_LANE = { hw: 2.4, end: 24 };
/** Gatehouse triggers on the surface (castle passage between the drawbridge and the yard). */
const GATE_IN = { hw: 2.0, z0: 70.0, z1: 72.6 };
const GATE_OUT = { hw: 2.0, z0: 75.0, z1: 76.6 };

const lx = (x: number) => x - MARKET.x;
const lz = (z: number) => z - MARKET.z;

export function inMarket() {
  return live.realm === "market";
}

/** Which Market camera owns the view: "fountain" in the square, "lane" (high and wide, behind him) in the
 *  arrival lane, null elsewhere (counter, indoors, north lane = normal follow camera). */
export function marketCamOn(): "fountain" | "lane" | null {
  if (live.realm !== "market" || live.bazaar || live.house) return null;
  const x = lx(live.x);
  const z = lz(live.z);
  if (Math.hypot(x, z) < PLAZA_R + 1) return "fountain";
  if (Math.abs(x) < SOUTH_LANE.hw + 0.5 && z < 0 && z > SOUTH_LANE.end - 1) return "lane";
  return null;
}
/** Lane camera: from high over the gate end, lowering and closing in as he walks toward the square. */
export function marketLaneCam(out: THREE.Vector3) {
  const z = lz(live.z);
  const u = Math.min(1, Math.max(0, (z - SOUTH_LANE.end) / (-PLAZA_R - SOUTH_LANE.end)));
  // stays inside the town gate (a dark gateway is right behind it), looking down the lane over his head
  out.set(MARKET.x, F + 7.5 - u * 2.5, MARKET.z + SOUTH_LANE.end - 0.5 - (1 - u) * 0.5 + u * 4);
  return out;
}
/** The fixed fountain camera spot (it only turns). */
export const MARKET_CAM = { x: MARKET.x, y: F + 4.6, z: MARKET.z - 0.4 };
/** Arrival: start high and wide, then settle on the fountain spot. */
export const marketArrive = { t: 9 };

export function collideMarket(nx: number, nz: number): { x: number; z: number } | null {
  let x = lx(nx);
  let z = lz(nz);
  let hit = false;
  const r = Math.hypot(x, z);
  // fountain basin
  if (r < FOUNTAIN_R) {
    const k = FOUNTAIN_R / (r || 0.001);
    x *= k;
    z *= k;
    hit = true;
  }
  const inSouth = Math.abs(x) < SOUTH_LANE.hw && z < 0;
  const inNorth = Math.abs(x) < NORTH_LANE.hw && z > 0;
  const rr = Math.hypot(x, z);
  if (rr > PLAZA_R && !inSouth && !inNorth) {
    // lanes: hold to the lane walls once past the ring
    if (z < -PLAZA_R + 3 && Math.abs(x) < SOUTH_LANE.hw + 1.2 && rr > PLAZA_R) {
      x = Math.sign(x || 1) * SOUTH_LANE.hw;
    } else if (z > PLAZA_R - 3 && Math.abs(x) < NORTH_LANE.hw + 1.2 && rr > PLAZA_R) {
      x = Math.sign(x || 1) * NORTH_LANE.hw;
    } else {
      const k = PLAZA_R / rr;
      x *= k;
      z *= k;
    }
    hit = true;
  }
  if (z < SOUTH_LANE.end - 1.5) {
    z = SOUTH_LANE.end - 1.5;
    hit = true;
  }
  if (z > NORTH_LANE.end + 1.5) {
    z = NORTH_LANE.end + 1.5;
    hit = true;
  }
  let wx = MARKET.x + x;
  let wz = MARKET.z + z;
  const st = collideStalls(wx, wz);
  if (st) {
    wx = st.x;
    wz = st.z;
    hit = true;
  }
  return hit ? { x: wx, z: wz } : null;
}

const prev = { x: 0, z: 0, ok: false };
/** Gatehouse in/out and the Market's two lane exits. */
function stepMarket() {
  if (live.realmWarp || live.roomWarp || live.house) {
    prev.ok = false;
    return;
  }
  const surface = !live.realm || live.realm === "surface";
  if (surface) {
    const cameFrom = prev.ok ? prev.z : live.z;
    if (Math.abs(live.x) < GATE_IN.hw && live.z > GATE_IN.z0 && live.z < GATE_IN.z1 && cameFrom <= GATE_IN.z0 + 0.4) {
      if (live.mounted) {
        live.hint = "Leave the horse outside the Market.";
        live.z = GATE_IN.z0 - 0.3;
      } else {
        sfx.creak();
        marketArrive.t = 0;
        beginRealm("market", "The Market", MARKET.x, MARKET.z + SOUTH_LANE.end + 4.5, Math.PI);
      }
    } else if (Math.abs(live.x) < GATE_OUT.hw && live.z > GATE_OUT.z0 && live.z < GATE_OUT.z1 && cameFrom >= GATE_OUT.z1 - 0.4) {
      marketArrive.t = 9;
      beginRealm("market", "The Market", MARKET.x, MARKET.z + NORTH_LANE.end - 3, 0);
    }
  } else if (live.realm === "market") {
    const z = lz(live.z);
    // Run 177 FIELD_HUB: south-lane leave redirects to the se hub cut when armed.
    if (z < SOUTH_LANE.end) beginRealm("surface", "", 0, GATE_IN.z0 - 1.6, 0);
    else if (z > NORTH_LANE.end) beginRealm("surface", "", 0, GATE_OUT.z1 + 2.2, Math.PI);
  }
  prev.x = live.x;
  prev.z = live.z;
  prev.ok = true;
}

// ---------------------------------------------------------------- art

const PLASTERS = ["#e6d8bc", "#e8d2b0", "#dcd4c4", "#ead9b8", "#e2cfae", "#d8cbb4"];
const ROOFS = ["#9a4a32", "#7a4a36", "#8a5a3a", "#a8583a", "#6a5446"];
const SHUTTERS = ["#4f6a46", "#3a5a88", "#8a3a30", "#5a4a70", "#3f6a68"];
const BEAM = "#5a3c24";

function prismGeo(w: number, h: number, len: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(0, h);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false });
  g.translate(0, 0, -len / 2);
  g.computeVertexNormals();
  return g;
}
const ROOF_CACHE = new Map<string, THREE.BufferGeometry>();
function roofGeo(w: number, h: number, len: number) {
  const k = `${w}:${h}:${len}`;
  let g = ROOF_CACHE.get(k);
  if (!g) {
    g = prismGeo(w, h, len);
    ROOF_CACHE.set(k, g);
  }
  return g;
}

/** A timber-framed town house; door and windows on its +z face (turned to face the square). */
function TownHouse({ w, d, h, i }: { w: number; d: number; h: number; i: number }) {
  const plaster = PLASTERS[i % PLASTERS.length]!;
  const roof = ROOFS[i % ROOFS.length]!;
  const shut = SHUTTERS[i % SHUTTERS.length]!;
  const two = h > 5.5;
  const winRow = (y: number, xs: number[], k: string) =>
    xs.map((x) => (
      <group key={`${k}${x}`} position={[x, y, d / 2 + 0.02]}>
        <mesh>
          <boxGeometry args={[0.8, 0.9, 0.06]} />
          {lamb("#2a2016", { emissive: "#ffb860", emit: 0.12 })}
        </mesh>
        <mesh position={[0, 0, 0.05]}>
          <boxGeometry args={[0.98, 0.1, 0.08]} />
          {lamb(BEAM, { kind: "wood" })}
        </mesh>
        <mesh position={[0, -0.5, 0.08]}>
          <boxGeometry args={[1.06, 0.09, 0.18]} />
          {lamb("#9a8a74", { kind: "stone" })}
        </mesh>
        <mesh position={[0, 0.5, 0.05]}>
          <boxGeometry args={[1.0, 0.1, 0.08]} />
          {lamb(BEAM, { kind: "wood" })}
        </mesh>
        {[-1, 1].map((sd) => (
          <mesh key={sd} position={[sd * 0.66, 0, 0.06]}>
            <boxGeometry args={[0.36, 0.94, 0.05]} />
            {lamb(shut, { kind: "wood" })}
          </mesh>
        ))}
        {i % 3 === 0 ? (
          <mesh position={[0, -0.62, 0.2]}>
            <boxGeometry args={[0.9, 0.18, 0.22]} />
            {lamb("#6a4a2c", { kind: "wood" })}
          </mesh>
        ) : null}
      </group>
    ));
  const sideX = w / 2 - 1.3;
  return (
    <StaticMerge>
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow>
        <boxGeometry args={[w + 0.24, 0.9, d + 0.24]} />
        {lamb("#857a6a", { kind: "stone" })}
      </mesh>
      <mesh position={[0, 0.9 + (h - 0.9) / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, h - 0.9, d]} />
        {lamb(plaster, { kind: "plaster" })}
      </mesh>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`p${sx}${sz}`} position={[sx * (w / 2 - 0.02), 0.9 + (h - 0.9) / 2, sz * (d / 2 - 0.02)]}>
            <boxGeometry args={[0.22, h - 0.9, 0.22]} />
            {lamb(BEAM, { kind: "wood" })}
          </mesh>
        )),
      )}
      {(two ? [0.96, 3.1, h - 0.08] : [0.96, h - 0.08]).map((y, j) => (
        <mesh key={`r${j}`} position={[0, y, 0]}>
          <boxGeometry args={[w + 0.06, 0.18, d + 0.06]} />
          {lamb(BEAM, { kind: "wood" })}
        </mesh>
      ))}
      {[-1, 1].map((sx) => (
        <mesh key={`b${sx}`} position={[sx * (w / 2 - 0.9), two ? 4.3 : 2.4, d / 2 + 0.03]} rotation={[0, 0, sx * 0.7]}>
          <boxGeometry args={[0.13, two ? 1.9 : 1.6, 0.06]} />
          {lamb(BEAM, { kind: "wood" })}
        </mesh>
      ))}
      {winRow(2.0, [-sideX, sideX], "a")}
      {two ? winRow(4.3, [-sideX * 0.45, sideX * 0.45], "b") : null}
      {/* door */}
      <mesh position={[0, 1.15, d / 2 + 0.03]}>
        <boxGeometry args={[1.1, 2.1, 0.1]} />
        {lamb("#3e2a18", { kind: "wood" })}
      </mesh>
      <mesh position={[0, 2.35, d / 2 + 0.08]}>
        <boxGeometry args={[1.6, 0.22, 0.22]} />
        {lamb(BEAM, { kind: "wood" })}
      </mesh>
      {[-0.64, 0.64].map((x) => (
        <mesh key={`j${x}`} position={[x, 1.2, d / 2 + 0.07]}>
          <boxGeometry args={[0.16, 2.3, 0.18]} />
          {lamb(BEAM, { kind: "wood" })}
        </mesh>
      ))}
      <mesh position={[0, 0.07, d / 2 + 0.45]}>
        <boxGeometry args={[1.5, 0.14, 0.6]} />
        {lamb("#8e8474", { kind: "stone" })}
      </mesh>
      {/* gable roof, ridge parallel to the face, with overhang; gable ends plastered */}
      <mesh geometry={roofGeo(d + 1.1, 2.6, w + 0.9)} position={[0, h, 0]} rotation={[0, Math.PI / 2, 0]} castShadow>
        {lamb(roof, { kind: "shingle" })}
      </mesh>
      <mesh position={[0, h - 0.02, 0]}>
        <boxGeometry args={[w + 0.5, 0.14, d + 0.6]} />
        {lamb("#4a3020", { kind: "wood" })}
      </mesh>
      {i % 2 === 0 ? (
        <mesh position={[w * 0.28, h + 1.6, -d * 0.1]} castShadow>
          <boxGeometry args={[0.6, 2.0, 0.6]} />
          {lamb("#8a7a68", { kind: "stone" })}
        </mesh>
      ) : null}
    </StaticMerge>
  );
}

function Fountain() {
  const spray = useRef<THREE.Group>(null);
  const basin = useMemo(() => {
    const pts = [
      [FOUNTAIN_R - 0.35, 0],
      [FOUNTAIN_R + 0.05, 0],
      [FOUNTAIN_R + 0.1, 0.55],
      [FOUNTAIN_R + 0.05, 0.72],
      [FOUNTAIN_R - 0.28, 0.72],
      [FOUNTAIN_R - 0.3, 0.2],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    return new THREE.LatheGeometry(pts, 8);
  }, []);
  const bowl = useMemo(() => {
    const pts = [
      [0.2, 0],
      [0.45, 0.06],
      [1.0, 0.3],
      [1.12, 0.42],
      [1.05, 0.46],
      [0.4, 0.3],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    return new THREE.LatheGeometry(pts, 16);
  }, []);
  const column = useMemo(() => {
    const pts = [
      [0.55, 0],
      [0.5, 0.18],
      [0.32, 0.3],
      [0.28, 1.2],
      [0.36, 1.32],
      [0.3, 1.45],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    return new THREE.LatheGeometry(pts, 12);
  }, []);
  useFrame(({ clock }) => {
    const g = spray.current;
    if (!g) return;
    const t = clock.elapsedTime;
    g.children.forEach((m, i) => {
      const u = (t * 0.6 + i / g.children.length) % 1;
      m.scale.set(1 + u * 1.8, 1, 1 + u * 1.8);
      ((m as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.35 * (1 - u);
    });
  });
  return (
    <group position={[MARKET.x, F, MARKET.z]}>
      <mesh geometry={basin} castShadow receiveShadow>
        {lamb("#a39886", { kind: "stone" })}
      </mesh>
      <mesh position={[0, 0.5, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[FOUNTAIN_R - 0.28, 24]} />
        {lamb("#5f93ad", { kind: "water" })}
      </mesh>
      <mesh geometry={column} position={[0, 0.2, 0]} castShadow>
        {lamb("#9a917f", { kind: "stone" })}
      </mesh>
      <mesh geometry={bowl} position={[0, 1.62, 0]} castShadow>
        {lamb("#a39886", { kind: "stone" })}
      </mesh>
      <mesh position={[0, 2.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.98, 20]} />
        {lamb("#6fa6c0", { kind: "water" })}
      </mesh>
      {/* finial and the spout */}
      <mesh position={[0, 2.25, 0]} castShadow>
        <cylinderGeometry args={[0.1, 0.16, 0.5, 8]} />
        {lamb("#9a917f", { kind: "stone" })}
      </mesh>
      <mesh position={[0, 2.62, 0]}>
        <cylinderGeometry args={[0.04, 0.09, 0.5, 8, 1, true]} />
        <meshBasicMaterial color="#cfe8f4" transparent opacity={0.55} depthWrite={false} />
      </mesh>
      {/* water curtain from the bowl lip down into the basin */}
      <mesh position={[0, 1.27, 0]}>
        <cylinderGeometry args={[1.1, 1.3, 0.8, 24, 1, true]} />
        <meshBasicMaterial color="#cfe8f4" transparent opacity={0.28} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <group ref={spray} position={[0, 0.53, 0]}>
        {[0, 1, 2].map((i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[1.25, 1.36, 28]} />
            <meshBasicMaterial color="#e8f6ff" transparent opacity={0.3} depthWrite={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

/** The square's floor: cobbles in rings round the fountain, a darker kerb, lane paving. */
function Ground() {
  return (
    <group position={[MARKET.x, F, MARKET.z]}>
      <mesh position={[0, -0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[70, 40]} />
        {lamb("#6f8a4a", { kind: "grass" })}
      </mesh>
      <mesh position={[0, 0.0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[PLAZA_R + 3.6, 48]} />
        {lamb("#bab09e", { kind: "stone" })}
      </mesh>
      {[4.5, 8.5, 12.5, 16.5].map((r, i) => (
        <mesh key={r} position={[0, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <ringGeometry args={[r - 0.18, r + 0.18, 56]} />
          {lamb(i % 2 ? "#aca08e" : "#a29684", { kind: "stone" })}
        </mesh>
      ))}
      {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => (
        <mesh key={`s${k}`} position={[0, 0.011, 0]} rotation={[-Math.PI / 2, 0, (k / 8) * Math.PI * 2]} receiveShadow>
          <planeGeometry args={[0.28, PLAZA_R * 2]} />
          {lamb("#aea290", { kind: "stone" })}
        </mesh>
      ))}
      {/* lanes */}
      <mesh position={[0, 0.006, -24]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[SOUTH_LANE.hw * 2 + 1, 14]} />
        {lamb("#bcb09c", { kind: "stone" })}
      </mesh>
      <mesh position={[0, 0.006, 22]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[NORTH_LANE.hw * 2 + 1, 12]} />
        {lamb("#bcb09c", { kind: "stone" })}
      </mesh>
    </group>
  );
}

/** Town wall closing the view, with a dark gateway at each lane and the castle rising to the north. */
function TownWall() {
  return (
    <group position={[MARKET.x, F, MARKET.z]}>
      {Array.from({ length: 28 }, (_, k) => {
        const a = (k / 28) * Math.PI * 2;
        const near = Math.abs(Math.sin(a / 2)) < 0.12 || Math.abs(Math.cos(a / 2)) < 0.12;
        if (near) return null;
        return (
          <mesh key={k} position={[Math.sin(a) * 30, 4.2, Math.cos(a) * 30]} rotation={[0, a, 0]} castShadow receiveShadow>
            <boxGeometry args={[7.0, 8.4, 1.6]} />
            {lamb(k % 2 ? "#a49a88" : "#9c927f", { kind: "stone" })}
          </mesh>
        );
      })}
      {[-1, 1].map((sz) => (
        <group key={sz} position={[0, 0, sz * 30]}>
          {[-1, 1].map((sx) => (
            <mesh key={sx} position={[sx * 4.4, 5.2, 0]} castShadow>
              <cylinderGeometry args={[2.0, 2.2, 10.4, 12]} />
              {lamb("#a39886", { kind: "stone" })}
            </mesh>
          ))}
          <mesh position={[0, 6.9, 0]}>
            <boxGeometry args={[7, 3.0, 1.8]} />
            {lamb("#9c927f", { kind: "stone" })}
          </mesh>
          <mesh position={[0, 2.7, sz * -0.95]}>
            <boxGeometry args={[4.6, 5.4, 0.1]} />
            <meshBasicMaterial color="#0c0a08" />
          </mesh>
        </group>
      ))}
      {/* the castle beyond the north wall */}
      <group position={[0, 0, 62]}>
        <mesh position={[0, 11, 0]} castShadow>
          <boxGeometry args={[22, 22, 12]} />
          {lamb("#b0a690", { kind: "stone" })}
        </mesh>
        {[-11, 0, 11].map((x, i) => (
          <group key={x} position={[x, 0, -6]}>
            <mesh position={[0, i === 1 ? 15 : 13, 0]}>
              <cylinderGeometry args={[2.6, 2.8, i === 1 ? 30 : 26, 16]} />
              {lamb("#b8ae98", { kind: "stone" })}
            </mesh>
            <mesh position={[0, (i === 1 ? 30 : 26) + 3.2, 0]}>
              <coneGeometry args={[3.2, 6.4, 16]} />
              {lamb("#a8583a", { kind: "shingle" })}
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

const HOUSE_ANG = [20, 47, 74, 101, 128, 160, 200, 232, 259, 286, 313, 340];
export function MarketTown() {
  const root = useRef<THREE.Group>(null);
  useFrame(() => {
    stepMarket();
    if (root.current) root.current.visible = live.realm === "market";
  });
  const houses = useMemo(
    () =>
      HOUSE_ANG.map((deg, i) => {
        const a = (deg * Math.PI) / 180;
        const w = i % 3 === 1 ? 7.0 : 8.0;
        const d = 6;
        const h = i % 2 ? 6.4 : 4.8;
        const r = PLAZA_R + 0.6 + d / 2;
        return { x: Math.sin(a) * r, z: Math.cos(a) * r, rot: a + Math.PI, w, d, h, i };
      }),
    [],
  );
  return (
    <group ref={root} visible={false}>
      {/* Run 158 b22 (Payton: the Market houses and the first frame after the fade read dark): the low sun leaves the
          lane and half the plaza walls in shade, so the town gets a warm sky/bounce fill of its own (Sled Hill does
          the same). It only counts while the Market is shown. */}
      <hemisphereLight args={["#fff1d8", "#d8c4a0", 0.62]} />
      <Ground />
      <Fountain />
      <TownWall />
      {houses.map((h) => (
        <group key={h.i} position={[MARKET.x + h.x, F, MARKET.z + h.z]} rotation={[0, h.rot, 0]}>
          <TownHouse w={h.w} d={h.d} h={h.h} i={h.i} />
        </group>
      ))}
      <MarketStalls />
    </group>
  );
}

