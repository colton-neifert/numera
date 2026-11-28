// Run 158 b18 THE MARKET (Payton, OoT Castle Town feel, original assets): the castle gatehouse is a real exit. Walk
// in from the drawbridge and the screen fades to the Market: a round cobbled square ringed by timbered town houses,
// a fountain in the middle and the six stalls on the castle side. Arriving, the camera starts high and wide over
// the lane between two houses and settles at the fountain; in the square it stays at the fountain and turns to
// follow the hero (WorldCanvas fountain branch, marketCamOn). The south lane leads back out over the bridge, the
// north lane on to the castle yard.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { stoneMaterialAsIs } from "./castleMat";
import { live } from "./live";
import { lamb } from "./mats";
import { rockSolidMaterial } from "./rockMat";
import { cobbleMaterial } from "./lush/cobble";
import { beginRealm } from "./realms";
import { StaticMerge } from "./staticMerge";
import { MARKET, MARKET_FLOOR, PLAZA_R, FOUNTAIN_R, CITY_R, AVENUE_HW } from "./marketShape";
import { MarketStalls, collideStalls } from "./castleYard";
import { sfx } from "../audio";
import { worldTex } from "./tex";
import { marketCityPlacements, marketHousePlacements, marketLampSpots } from "./townHouseList";

const F = MARKET_FLOOR;
// Run 330 BIG_CITY: the wall is CITY_R out; the avenues run from the square through the big gates and a little way outside.
const SOUTH_LANE = { hw: AVENUE_HW, end: -(CITY_R + 3.5) };
const NORTH_LANE = { hw: AVENUE_HW, end: CITY_R + 3.5 };
/** Arrival camera span: the high lane camera only follows him this far in from the gate. */
const LANE_CAM_LEN = 14;
const CAM_BASE = -(CITY_R - 2);
/** All houses (square ring + the two city rings) as local boxes, for collision and drawing. */
const LAMPS = marketLampSpots();
const ALL_HOUSES = [...marketHousePlacements(MARKET, PLAZA_R), ...marketCityPlacements(MARKET)];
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
  if (Math.abs(x) < SOUTH_LANE.hw + 0.5 && z < CAM_BASE + LANE_CAM_LEN && z > SOUTH_LANE.end - 1) return "lane";
  return null;
}
/** Lane camera: from high over the gate end, lowering and closing in as he walks toward the square. */
export function marketLaneCam(out: THREE.Vector3) {
  const z = lz(live.z);
  const u = Math.min(1, Math.max(0, (z - CAM_BASE) / LANE_CAM_LEN));
  // stays inside the town gate (a dark gateway is right behind it), looking down the lane over his head
  out.set(MARKET.x, F + 7.5 - u * 2.5, MARKET.z + CAM_BASE - 0.5 - (1 - u) * 0.5 + u * 4);
  return out;
}
/** The fixed fountain camera spot (it only turns). */
export const MARKET_CAM = { x: MARKET.x, y: F + 4.6, z: MARKET.z - 0.4 };
/** Arrival: start high and wide, then settle on the fountain spot. */
export const marketArrive = { t: 9 };

export function collideMarket(nx: number, nz: number): { x: number; z: number } | null {
  if (live.house || live.doorUse) return null;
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
  // Run 330 BIG_CITY: streets are open everywhere inside the wall. Houses are solid boxes (door side included, a
  // hair off the wall so the Enter prompt still reaches), the wall is a ring with two real gate lanes (N, S).
  for (const h of ALL_HOUSES) {
    const fx = Math.sin(h.yaw), fz = Math.cos(h.yaw);
    const rx = x - h.lx, rz = z - h.lz;
    if (rx * rx + rz * rz > 36) continue;
    const along = rx * fx + rz * fz;
    const side = -rx * fz + rz * fx;
    const ha = h.d * 0.5 + 0.3, hs = h.w * 0.5 + 0.3;
    if (Math.abs(along) < ha && Math.abs(side) < hs) {
      let na = along, ns = side;
      if (ha - Math.abs(along) < hs - Math.abs(side)) na = Math.sign(along || 1) * ha;
      else ns = Math.sign(side || 1) * hs;
      x = h.lx + na * fx - ns * fz;
      z = h.lz + na * fz + ns * fx;
      hit = true;
    }
  }
  for (const l of LAMPS) {
    const dx = x - l.x, dz = z - l.z;
    const dd = dx * dx + dz * dz;
    if (dd < 0.45 * 0.45) {
      const k = 0.45 / (Math.sqrt(dd) || 0.001);
      x = l.x + dx * k;
      z = l.z + dz * k;
      hit = true;
    }
  }
  const rr = Math.hypot(x, z);
  const inLane = Math.abs(x) < SOUTH_LANE.hw + 0.4 && Math.abs(z) > CITY_R - 8;
  if (inLane) {
    if (Math.abs(z) > CITY_R - 3 && Math.abs(x) > SOUTH_LANE.hw - 0.3) {
      x = Math.sign(x) * (SOUTH_LANE.hw - 0.3);
      hit = true;
    }
  } else if (rr > CITY_R - 1.6) {
    const k = (CITY_R - 1.6) / rr;
    x *= k;
    z *= k;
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
        beginRealm("market", "The Market", MARKET.x, MARKET.z + CAM_BASE + 4.5, Math.PI);
      }
    } else if (Math.abs(live.x) < GATE_OUT.hw && live.z > GATE_OUT.z0 && live.z < GATE_OUT.z1 && cameFrom >= GATE_OUT.z1 - 0.4) {
      marketArrive.t = 9;
      beginRealm("market", "The Market", MARKET.x, MARKET.z + CITY_R - 5, 0);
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

const PLASTERS = ["#e4d5b8", "#e6d0ac", "#d8d0c0", "#e8d6b0", "#dcc8a8", "#d4c6b0"];
const ROOFS = ["#9a4a32", "#7a4a36", "#8a5a3a", "#a8583a", "#6a5446"];
const SHUTTERS = ["#4f6a46", "#3a5a88", "#8a3a30", "#5a4a70", "#3f6a68"];
const BEAM = "#5a3c24";
const BEAM_DARK = "#3e2a18";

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
function roofPrism(w: number, h: number, len: number) {
  const k = `${w}:${h}:${len}`;
  let g = ROOF_CACHE.get(k);
  if (!g) {
    g = prismGeo(w, h, len);
    ROOF_CACHE.set(k, g);
  }
  return g;
}

function CottageYard({ w, d, i }: { w: number; d: number; i: number }) {
  const fz = d / 2;
  const bush = (x: number, z: number, s: number, k: string) => (
    <group key={k} position={[x, 0, z]}>
      <mesh position={[0, 0.22 * s, 0]} castShadow>
        <sphereGeometry args={[0.28 * s, 7, 5]} />
        {lamb(i % 2 ? "#4a7a38" : "#3d6a32", { kind: "leaf" })}
      </mesh>
      <mesh position={[0.12 * s, 0.38 * s, 0.05]} castShadow>
        <sphereGeometry args={[0.2 * s, 6, 5]} />
        {lamb("#5a8a3c", { kind: "leaf" })}
      </mesh>
    </group>
  );
  return (
    <StaticMerge>
      {/* barrels */}
      {[-w * 0.42, w * 0.46].map((x, k) => (
        <mesh key={`ba${k}`} position={[x, 0.32, fz + 0.85]} castShadow>
          <cylinderGeometry args={[0.22, 0.24, 0.62, 8]} />
          {lamb(k ? "#6a4a28" : "#5a3e22", { kind: "wood" })}
        </mesh>
      ))}
      {/* bench */}
      <group position={[w * 0.18, 0, fz + 1.15]}>
        <mesh position={[0, 0.28, 0]} castShadow>
          <boxGeometry args={[1.15, 0.07, 0.34]} />
          {lamb("#6a4a2c", { kind: "wood" })}
        </mesh>
        {[-0.48, 0.48].map((x) => (
          <mesh key={x} position={[x, 0.14, 0]} castShadow>
            <boxGeometry args={[0.07, 0.28, 0.3]} />
            {lamb("#4a3220", { kind: "wood" })}
          </mesh>
        ))}
      </group>
      {bush(-w * 0.52, fz + 1.15, 1.05, "bl")}
      {bush(w * 0.58, fz + 1.05, 0.9, "br")}
      {/* crate */}
      <mesh position={[-w * 0.22, 0.2, fz + 1.05]} rotation={[0, 0.3, 0]} castShadow>
        <boxGeometry args={[0.38, 0.38, 0.38]} />
        {lamb("#7a5a32", { kind: "wood" })}
      </mesh>
    </StaticMerge>
  );
}

function TownHouseGlow({
  w,
  d,
  h,
  i,
}: {
  w: number;
  d: number;
  h: number;
  i: number;
}) {
  const winA = useRef<THREE.MeshStandardMaterial>(null);
  const winB = useRef<THREE.MeshStandardMaterial>(null);
  const winU = useRef<THREE.MeshStandardMaterial>(null);
  const lamp = useRef<THREE.PointLight>(null);
  const two = h > 5.5;
  const g1 = two ? 3.1 : h;
  const jet = two ? 0.42 : 0;
  const fz = d / 2;
  useFrame(() => {
    const lit = live.night;
    const glow = lit ? "#f4c878" : "#f0d090";
    const emit = lit ? 1.15 : 0.12;
    for (const m of [winA.current, winB.current, winU.current]) {
      if (!m) continue;
      m.color.set(glow);
      m.emissive.set("#f0b040");
      m.emissiveIntensity = emit;
    }
    if (lamp.current) lamp.current.intensity = lit ? 3.8 : 0.15;
  });
  const pane = (x: number, y: number, z: number, ref: typeof winA, k: string) => (
    <mesh key={k} position={[x, y, z + 0.03]} userData={{ live: true }}>
      <planeGeometry args={[0.7, 0.82]} />
      <meshStandardMaterial ref={ref} color="#f0d090" emissive="#f0b040" emissiveIntensity={0.12} />
    </mesh>
  );
  return (
    <group>
      {pane(-w / 2 + 1.3, 2.0, fz, winA, "ga")}
      {pane(w / 2 - 1.3, 2.0, fz, winB, "gb")}
      {two ? pane(0, g1 + 1.25, fz + jet, winU, "u") : null}
      {live.quality === "high" ? (
        <pointLight ref={lamp} position={[0.7, 2.15, fz + 0.35]} color="#ffb060" intensity={0.15} distance={7} />
      ) : null}
    </group>
  );
}

/**
 * A timber-framed town house; door and windows on its +z face (turned to face the square).
 * Run 325 HOUSE_LOOK: textured plaster (not flat pastel sheets), deeper beveled timber, a shingled prism
 * roof with eaves, rafters, barge boards and a dormer on two-storey houses, recessed multi-pane windows
 * with shutters and flower boxes, a carved door with a handle and stone step, a hanging lantern, and
 * optional yard props. Window glass and the lantern stay live so they glow at night.
 */
export function TownHouse({
  w,
  d,
  h,
  i,
  plaster: plasterIn,
  yard = false,
}: {
  w: number;
  d: number;
  h: number;
  i: number;
  plaster?: string;
  yard?: boolean;
}) {
  const plaster = plasterIn ?? PLASTERS[i % PLASTERS.length]!;
  const roof = ROOFS[i % ROOFS.length]!;
  const shut = SHUTTERS[i % SHUTTERS.length]!;
  const two = h > 5.5;
  const g1 = two ? 3.1 : h;
  const jet = two ? 0.42 : 0;
  const fz = d / 2;
  const stone = rockSolidMaterial("#8a8070", 0.2, 0.9);
  const plasterMap = worldTex("/game/world/plaster.jpg", 2.4, 1.9);
  const roofMap = worldTex("/game/world/roof.jpg", 2.6, 2.1);
  const win = (x: number, y: number, z: number, k: string, box = true) => (
    <group key={k} position={[x, y, z + 0.02]}>
      {/* recessed opening */}
      <mesh position={[0, 0, -0.04]}>
        <boxGeometry args={[0.86, 0.98, 0.12]} />
        {lamb("#2a2018")}
      </mesh>
      {/* glass is live (TownHouseGlow); a dark well sits behind it */}
      <mesh>
        <planeGeometry args={[0.74, 0.86]} />
        {lamb("#2a2016", { emissive: "#ffb860", emit: 0.08 })}
      </mesh>
      <mesh position={[0, 0.5, 0.06]}>
        <boxGeometry args={[1.04, 0.13, 0.14]} />
        {lamb(BEAM, { kind: "wood" })}
      </mesh>
      <mesh position={[0, -0.5, 0.09]}>
        <boxGeometry args={[1.12, 0.1, 0.22]} />
        {lamb("#9a8a74", { kind: "stone" })}
      </mesh>
      {[-1, 1].map((sd) => (
        <mesh key={`j${sd}`} position={[sd * 0.45, 0, 0.05]}>
          <boxGeometry args={[0.1, 0.96, 0.12]} />
          {lamb(BEAM, { kind: "wood" })}
        </mesh>
      ))}
      <mesh position={[0, 0.04, 0.05]}>
        <boxGeometry args={[0.05, 0.84, 0.05]} />
        {lamb(BEAM_DARK, { kind: "wood" })}
      </mesh>
      <mesh position={[0, 0.04, 0.05]}>
        <boxGeometry args={[0.78, 0.05, 0.05]} />
        {lamb(BEAM_DARK, { kind: "wood" })}
      </mesh>
      {[-1, 1].map((sd) => (
        <group key={`s${sd}`} position={[sd * 0.7, 0, 0.07]} rotation={[0, sd * 0.38, 0]}>
          <mesh>
            <boxGeometry args={[0.36, 0.96, 0.05]} />
            {lamb(shut, { kind: "wood" })}
          </mesh>
          <mesh position={[0, 0.2, 0.03]}>
            <boxGeometry args={[0.3, 0.04, 0.02]} />
            {lamb("#2a2018", { kind: "metal" })}
          </mesh>
          <mesh position={[0, -0.2, 0.03]}>
            <boxGeometry args={[0.3, 0.04, 0.02]} />
            {lamb("#2a2018", { kind: "metal" })}
          </mesh>
        </group>
      ))}
      {box ? (
        <group position={[0, -0.64, 0.22]}>
          <mesh>
            <boxGeometry args={[0.92, 0.2, 0.24]} />
            {lamb("#6a4a2c", { kind: "wood" })}
          </mesh>
          {[-0.3, -0.1, 0.1, 0.3].map((fx, k) => (
            <mesh key={k} position={[fx, 0.16, 0]} rotation={[0, k * 1.3, 0]}>
              <coneGeometry args={[0.09, 0.18, 5]} />
              {lamb(k % 2 ? "#c45c68" : "#e0c048", { kind: "leaf" })}
            </mesh>
          ))}
        </group>
      ) : null}
    </group>
  );
  const sideX = w / 2 - 1.3;
  const studs = (y0: number, y1: number, z: number, wid: number, k: string) =>
    [-0.5, -0.25, 0.25, 0.5].map((t) => (
      <mesh key={`${k}${t}`} position={[t * (wid - 0.3), (y0 + y1) / 2, z + 0.05]}>
        <boxGeometry args={[0.16, y1 - y0, 0.1]} />
        {lamb(BEAM, { kind: "wood" })}
      </mesh>
    ));
  const roofH = 2.7;
  const roofLen = w + 1.2;
  const roofSpan = d + jet + 1.6;
  return (
    <>
    <StaticMerge>
      {/* rubble-stone foundation with a slightly irregular cap */}
      <mesh position={[0, 0.45, 0]} castShadow receiveShadow material={stone}>
        <boxGeometry args={[w + 0.28, 0.9, d + 0.28]} />
      </mesh>
      <mesh position={[0, 0.92, 0]} material={stone}>
        <boxGeometry args={[w + 0.34, 0.1, d + 0.34]} />
      </mesh>
      {/* ground storey — textured plaster, not a flat colour sheet */}
      <mesh position={[0, 0.9 + (g1 - 0.9) / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, g1 - 0.9, d]} />
        {lamb(plaster, { kind: "plaster", map: plasterMap })}
      </mesh>
      {two ? (
        <>
          <mesh position={[0, g1 + (h - g1) / 2, jet / 2]} castShadow receiveShadow>
            <boxGeometry args={[w + 0.2, h - g1, d + jet]} />
            {lamb(plaster, { kind: "plaster", map: plasterMap })}
          </mesh>
          {Array.from({ length: Math.round(w / 0.7) }, (_, k) => (
            <mesh key={`jo${k}`} position={[-w / 2 + 0.35 + k * 0.7, g1 - 0.08, fz + jet - 0.05]}>
              <boxGeometry args={[0.14, 0.16, 0.22]} />
              {lamb(BEAM, { kind: "wood" })}
            </mesh>
          ))}
          {[-1, 0, 1].map((sx) => (
            <mesh key={`br${sx}`} position={[sx * (w / 2 - 0.3), g1 - 0.42, fz + 0.18]} rotation={[0.75, 0, 0]}>
              <boxGeometry args={[0.16, 0.64, 0.14]} />
              {lamb(BEAM, { kind: "wood" })}
            </mesh>
          ))}
          <mesh position={[0, g1 + 0.06, fz + jet + 0.04]}>
            <boxGeometry args={[w + 0.34, 0.2, 0.14]} />
            {lamb(BEAM, { kind: "wood" })}
          </mesh>
          {studs(g1 + 0.15, h - 0.1, fz + jet, w + 0.2, "us")}
          {[-1, 1].map((sx) => (
            <mesh key={`ub${sx}`} position={[sx * (w / 2 - 0.75), g1 + (h - g1) * 0.5, fz + jet + 0.05]} rotation={[0, 0, sx * 0.62]}>
              <boxGeometry args={[0.14, (h - g1) * 1.05, 0.08]} />
              {lamb(BEAM, { kind: "wood" })}
            </mesh>
          ))}
          {win(-sideX * 0.45, g1 + 1.25, fz + jet, "ua", false)}
          {win(sideX * 0.45, g1 + 1.25, fz + jet, "ub", i % 2 === 0)}
        </>
      ) : null}
      {/* corner posts (bevelled by sticking out of the plaster) and rails on every face */}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`p${sx}${sz}`} position={[sx * (w / 2 - 0.02), 0.9 + (g1 - 0.9) / 2, sz * (d / 2 - 0.02)]}>
            <boxGeometry args={[0.26, g1 - 0.9, 0.26]} />
            {lamb(BEAM, { kind: "wood" })}
          </mesh>
        )),
      )}
      <mesh position={[0, 0.96, 0]}>
        <boxGeometry args={[w + 0.08, 0.2, d + 0.08]} />
        {lamb(BEAM, { kind: "wood" })}
      </mesh>
      <mesh position={[0, g1 - 0.08, 0]}>
        <boxGeometry args={[w + 0.08, 0.16, d + 0.08]} />
        {lamb(BEAM, { kind: "wood" })}
      </mesh>
      {studs(1.05, g1 - 0.05, fz, w, "gs").filter((_, k) => k === 0 || k === 3)}
      {[-1, 1].map((sx) => (
        <mesh key={`b${sx}`} position={[sx * (w / 2 - 0.9), 1.05 + (g1 - 1.05) * 0.5, fz + 0.05]} rotation={[0, 0, sx * 0.55]}>
          <boxGeometry args={[0.14, (g1 - 1.05) * 1.1, 0.08]} />
          {lamb(BEAM, { kind: "wood" })}
        </mesh>
      ))}
      {/* mid rail and a cross brace on each side wall so the box is not a bare plaster slab */}
      {[-1, 1].map((sx) => (
        <group key={`sw${sx}`}>
          <mesh position={[sx * (w / 2 + 0.03), 1.9, 0]}>
            <boxGeometry args={[0.1, 0.12, d - 0.3]} />
            {lamb(BEAM, { kind: "wood" })}
          </mesh>
          <mesh position={[sx * (w / 2 + 0.03), 2.0, 0]} rotation={[sx * 0.45, 0, 0]}>
            <boxGeometry args={[0.08, 0.1, d * 0.7]} />
            {lamb(BEAM, { kind: "wood" })}
          </mesh>
        </group>
      ))}
      {win(-sideX, 2.0, fz, "a")}
      {win(sideX, 2.0, fz, "b")}
      {/* door: planked, lintel, jambs, iron straps, ring handle, stone doorstep */}
      {[-0.4, -0.13, 0.13, 0.4].map((x, k) => (
        <mesh key={`dp${k}`} position={[x, 1.15, fz + 0.04]}>
          <boxGeometry args={[0.26, 2.1 - (k % 2) * 0.02, 0.09]} />
          {lamb(k % 2 ? "#46301c" : "#3e2a18", { kind: "wood" })}
        </mesh>
      ))}
      {[0.6, 1.7].map((y) => (
        <mesh key={`ds${y}`} position={[0, y, fz + 0.1]}>
          <boxGeometry args={[1.0, 0.06, 0.02]} />
          {lamb("#2a2018", { kind: "metal" })}
        </mesh>
      ))}
      <mesh position={[0.38, 1.12, fz + 0.14]}>
        <torusGeometry args={[0.07, 0.018, 6, 10]} />
        {lamb("#c9a227", { kind: "metal" })}
      </mesh>
      <mesh position={[0.38, 1.2, fz + 0.12]}>
        <boxGeometry args={[0.04, 0.08, 0.03]} />
        {lamb("#8a7a38", { kind: "metal" })}
      </mesh>
      <mesh position={[0, 2.35, fz + 0.1]}>
        <boxGeometry args={[1.7, 0.24, 0.24]} />
        {lamb(BEAM, { kind: "wood" })}
      </mesh>
      {[-0.64, 0.64].map((x) => (
        <mesh key={`j${x}`} position={[x, 1.2, fz + 0.08]}>
          <boxGeometry args={[0.18, 2.3, 0.2]} />
          {lamb(BEAM, { kind: "wood" })}
        </mesh>
      ))}
      <mesh position={[0, 0.08, fz + 0.5]} material={stone}>
        <boxGeometry args={[1.55, 0.16, 0.7]} />
      </mesh>
      <mesh position={[0, 0.2, fz + 0.32]} material={stone}>
        <boxGeometry args={[1.35, 0.12, 0.42]} />
      </mesh>
      {/* hanging lantern on a bracket */}
      <group position={[0.95, 2.15, fz + 0.22]}>
        <mesh position={[-0.16, 0.08, 0]} rotation={[0, 0, 0.5]}>
          <boxGeometry args={[0.36, 0.05, 0.05]} />
          {lamb("#2a2018", { kind: "metal" })}
        </mesh>
        <mesh position={[0, -0.12, 0]}>
          <sphereGeometry args={[0.09, 8, 6]} />
          {lamb("#f4d090", { emissive: "#ffb060", emit: 0.55 })}
        </mesh>
        <mesh position={[0, 0.02, 0]}>
          <cylinderGeometry args={[0.06, 0.07, 0.05, 8]} />
          {lamb("#2a2018", { kind: "metal" })}
        </mesh>
      </group>
      {/* shingled roof, deep eaves, barge boards, rafter tails, ridge cap */}
      <mesh geometry={roofPrism(roofSpan, roofH, roofLen)} position={[0, h, jet / 2]} rotation={[0, Math.PI / 2, 0]} castShadow>
        {lamb(roof, { kind: "shingle", map: roofMap })}
      </mesh>
      <mesh position={[0, h - 0.02, jet / 2]}>
        <boxGeometry args={[w + 0.5, 0.14, d + jet + 0.9]} />
        {lamb("#4a3020", { kind: "wood" })}
      </mesh>
      {/* ridge cap */}
      <mesh position={[0, h + roofH - 0.08, jet / 2]} rotation={[0, 0, 0]}>
        <boxGeometry args={[w + 1.15, 0.12, 0.22]} />
        {lamb("#5a3220", { kind: "wood" })}
      </mesh>
      {Array.from({ length: Math.round(w / 0.55) }, (_, k) => (
        <mesh key={`ra${k}`} position={[-w / 2 + 0.28 + k * 0.55, h - 0.08, fz + jet + 0.62]}>
          <boxGeometry args={[0.1, 0.12, 0.55]} />
          {lamb("#4a3020", { kind: "wood" })}
        </mesh>
      ))}
      {/* barge boards on both gable ends */}
      {[-1, 1].map((sx) => (
        <group key={`bg${sx}`} position={[sx * (w / 2 + 0.52), h, jet / 2]}>
          <mesh rotation={[0, 0, 0.75]}>
            <boxGeometry args={[0.1, 3.0, 0.12]} />
            {lamb(BEAM_DARK, { kind: "wood" })}
          </mesh>
          <mesh rotation={[0, 0, -0.75]}>
            <boxGeometry args={[0.1, 3.0, 0.12]} />
            {lamb(BEAM_DARK, { kind: "wood" })}
          </mesh>
        </group>
      ))}
      {/* dormer on two-storey houses */}
      {two ? (
        <group position={[0, h + 0.15, fz + jet - 0.15]}>
          <mesh position={[0, 0.55, 0.15]} castShadow>
            <boxGeometry args={[1.15, 1.0, 0.7]} />
            {lamb(plaster, { kind: "plaster", map: plasterMap })}
          </mesh>
          <mesh geometry={roofPrism(0.85, 0.7, 1.35)} position={[0, 1.05, 0.15]} rotation={[0, Math.PI / 2, 0]} castShadow>
            {lamb(roof, { kind: "shingle", map: roofMap })}
          </mesh>
          <mesh position={[0, 0.55, 0.52]}>
            <planeGeometry args={[0.42, 0.5]} />
            {lamb("#2a2016", { emissive: "#ffb860", emit: 0.2 })}
          </mesh>
        </group>
      ) : null}
      {/* stone chimney with a corbelled cap and a clay pot, on every house */}
      <group position={[(i % 2 ? -1 : 1) * w * 0.28, h, -d * 0.12]}>
        <mesh position={[0, 1.4, 0]} castShadow material={stone}>
          <boxGeometry args={[0.7, 2.8, 0.7]} />
        </mesh>
        <mesh position={[0, 2.86, 0]} castShadow material={stone}>
          <boxGeometry args={[0.86, 0.14, 0.86]} />
        </mesh>
        <mesh position={[0, 3.08, 0]} castShadow>
          <cylinderGeometry args={[0.13, 0.17, 0.32, 10]} />
          {lamb("#a8583a", { kind: "stone" })}
        </mesh>
      </group>
    </StaticMerge>
    <TownHouseGlow w={w} d={d} h={h} i={i} />
    {yard ? <CottageYard w={w} d={d} i={i} /> : null}
    </>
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
      {/* grass only shows outside the wall; everything inside is paved */}
      <mesh position={[0, -0.06, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[CITY_R + 8, 64]} />
        {lamb("#6f8a4a", { kind: "grass" })}
      </mesh>
      {/* Run 330 BIG_CITY: the whole inside of the wall is cobbled street (dark kerb rings round the square) */}
      <mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={cobbleMaterial("#aaa08e", MARKET, [24.5, 44.5])}>
        <circleGeometry args={[CITY_R + 0.4, 96]} />
      </mesh>
      {/* Pass 5: real cobbles (stones, mortar, grime, darker kerb rings) round the fountain */}
      <mesh position={[0, 0.0, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={cobbleMaterial("#bab09e", MARKET, [4.5, 8.5, 12.5, 16.5])}>
        <circleGeometry args={[PLAZA_R + 3.6, 64]} />
      </mesh>
      {/* avenues out through the gates, and the E-W cross street */}
      {[-1, 1].map((sz) => (
        <mesh key={`av${sz}`} position={[0, 0.006, sz * (CITY_R + 3.5) * 0.5]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={cobbleMaterial("#b4a894")}>
          <planeGeometry args={[AVENUE_HW * 2 + 1, CITY_R + 3.5]} />
        </mesh>
      ))}
      {[-1, 1].map((sx) => (
        <mesh key={`ew${sx}`} position={[sx * (CITY_R * 0.5 + 6), 0.006, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]} receiveShadow material={cobbleMaterial("#b4a894")}>
          <planeGeometry args={[AVENUE_HW * 2 + 1, CITY_R - 12]} />
        </mesh>
      ))}
    </group>
  );
}

let GATE_ARCH: THREE.BufferGeometry | null = null;
/** 4.6 m wide round-headed opening, 5.4 m to the crown (sill at 0). */
function gateArchGeo() {
  if (GATE_ARCH) return GATE_ARCH;
  const sh = new THREE.Shape();
  sh.moveTo(-2.3, 0);
  sh.lineTo(2.3, 0);
  sh.lineTo(2.3, 3.1);
  sh.absarc(0, 3.1, 2.3, 0, Math.PI, false);
  sh.lineTo(-2.3, 0);
  GATE_ARCH = new THREE.ShapeGeometry(sh, 12);
  return GATE_ARCH;
}

const WALL_SEGS = 56;
const WALL_L = (Math.PI * 2 * CITY_R) / WALL_SEGS;
const WALL_H = 10;
/** Town wall closing the view, with a dark gateway at each lane and the castle rising to the north. */
function TownWall() {
  return (
    <group position={[MARKET.x, F, MARKET.z]}>
      <StaticMerge>
        {Array.from({ length: WALL_SEGS }, (_, k) => {
          const a = (k / WALL_SEGS) * Math.PI * 2;
          const wx = Math.sin(a) * CITY_R;
          const wz = Math.cos(a) * CITY_R;
          // leave the four gate mouths open (the gate buildings fill them)
          if ((Math.abs(wx) < 10.5 && Math.abs(wz) > CITY_R * 0.9) || (Math.abs(wz) < 10.5 && Math.abs(wx) > CITY_R * 0.9)) return null;
          const tone = k % 2 ? "#a49a88" : "#9c927f";
          return (
            <group key={k} position={[wx, 0, wz]} rotation={[0, a, 0]}>
              <mesh position={[0, WALL_H / 2, 0]} castShadow receiveShadow>
                <boxGeometry args={[WALL_L + 0.1, WALL_H, 2.6]} />
                <primitive object={rockSolidMaterial(tone, 0.16, 0.9)} attach="material" />
              </mesh>
              {/* walkway lip and merlons on the parapet */}
              <mesh position={[0, WALL_H + 0.15, 0.7]}>
                <boxGeometry args={[WALL_L + 0.1, 0.3, 1.2]} />
                <primitive object={rockSolidMaterial("#aaa08e", 0.16, 0.9)} attach="material" />
              </mesh>
              {[-2.4, 0, 2.4].map((mx) => (
                <mesh key={mx} position={[mx, WALL_H + 0.8, -0.85]}>
                  <boxGeometry args={[1.5, 1.0, 0.8]} />
                  <primitive object={rockSolidMaterial(tone, 0.16, 0.9)} attach="material" />
                </mesh>
              ))}
            </group>
          );
        })}
      </StaticMerge>
      {/* round corner towers between the gates */}
      {[45, 135, 225, 315].map((deg) => {
        const a = (deg * Math.PI) / 180;
        return (
          <group key={`wt${deg}`} position={[Math.sin(a) * CITY_R, 0, Math.cos(a) * CITY_R]}>
            <mesh position={[0, WALL_H * 0.6 + 1.2, 0]} castShadow>
              <cylinderGeometry args={[3.2, 3.5, WALL_H * 1.2 + 2.4, 16]} />
              <primitive object={rockSolidMaterial("#a39886", 0.16, 0.9)} attach="material" />
            </mesh>
            <mesh position={[0, WALL_H * 1.2 + 2.8, 0]}>
              <coneGeometry args={[3.9, 5.2, 16]} />
              {lamb("#a8583a", { kind: "shingle" })}
            </mesh>
          </group>
        );
      })}
      {/* barred east and west gates: same big gatehouse, wooden leaves shut */}
      {[-1, 1].map((sx) => (
        <group key={`bg${sx}`} position={[sx * CITY_R, 0, 0]} rotation={[0, sx * -Math.PI / 2, 0]} scale={1.45}>
          {[-1, 1].map((tx) => (
            <mesh key={tx} position={[tx * 4.4, 5.2, 0]} castShadow>
              <cylinderGeometry args={[2.0, 2.2, 10.4, 16]} />
              <primitive object={rockSolidMaterial("#a39886", 0.16, 0.9)} attach="material" />
            </mesh>
          ))}
          <mesh position={[0, 6.9, 0]}>
            <boxGeometry args={[7, 3.0, 1.8]} />
            <primitive object={rockSolidMaterial("#9c927f", 0.16, 0.9)} attach="material" />
          </mesh>
          <mesh position={[0, 1.7, 0.1]}>
            <boxGeometry args={[4.7, 3.4, 0.5]} />
            {lamb("#4e3622", { kind: "wood" })}
          </mesh>
          <mesh position={[0, 3.4, 0.1]} rotation={[0, 0, 0]} scale={[1, 1, 0.22]}>
            <cylinderGeometry args={[2.35, 2.35, 1.1, 16, 1, false, -Math.PI / 2, Math.PI]} />
            {lamb("#4e3622", { kind: "wood" })}
          </mesh>
          {[-1.5, 0, 1.5].map((bx) => (
            <mesh key={bx} position={[bx, 1.7, 0.4]}>
              <boxGeometry args={[0.18, 3.2, 0.1]} />
              {lamb("#3a362f", { kind: "metal" })}
            </mesh>
          ))}
          {[-3, -1.5, 0, 1.5, 3].map((x) => (
            <mesh key={`m${x}`} position={[x, 8.85, 0]}>
              <boxGeometry args={[0.9, 0.9, 1.8]} />
              <primitive object={rockSolidMaterial("#9c927f", 0.16, 0.9)} attach="material" />
            </mesh>
          ))}
        </group>
      ))}
      {[-1, 1].map((sz) => (
        <group key={sz} position={[0, 0, sz * CITY_R]} scale={1.45}>
          {[-1, 1].map((sx) => (
            <mesh key={sx} position={[sx * 4.4, 5.2, 0]} castShadow>
              <cylinderGeometry args={[2.0, 2.2, 10.4, 16]} />
              <primitive object={rockSolidMaterial("#a39886", 0.16, 0.9)} attach="material" />
            </mesh>
          ))}
          <mesh position={[0, 6.9, 0]}>
            <boxGeometry args={[7, 3.0, 1.8]} />
            <primitive object={rockSolidMaterial("#9c927f", 0.16, 0.9)} attach="material" />
          </mesh>
          {/* Pass 6: a round-arched gateway (dark passage, stone arch ring, half-raised iron-bound portcullis)
              instead of a flat black rectangle */}
          <mesh position={[0, 0, sz * -0.95]} rotation={[0, sz > 0 ? Math.PI : 0, 0]} geometry={gateArchGeo()}>
            <meshBasicMaterial color="#14100c" side={THREE.DoubleSide} />
          </mesh>
          <mesh position={[0, 3.1, sz * -0.98]} rotation={[0, 0, 0]}>
            <torusGeometry args={[2.38, 0.26, 6, 18, Math.PI]} />
            <primitive object={rockSolidMaterial("#b0a690", 0.16, 0.9)} attach="material" />
          </mesh>
          <group position={[0, 0, sz * -1.02]}>
            {[-1.9, -1.14, -0.38, 0.38, 1.14, 1.9].map((x) => {
              const top = 3.1 + Math.sqrt(Math.max(0, 2.3 * 2.3 - x * x)) - 0.12; // stays inside the arch
              return (
                <mesh key={`pv${x}`} position={[x, (3.3 + top) / 2, 0]}>
                  <boxGeometry args={[0.1, top - 3.3, 0.1]} />
                  {lamb("#5a554e", { kind: "metal" })}
                </mesh>
              );
            })}
            {[3.5, 4.3, 5.0].map((y) => {
              const half = Math.sqrt(Math.max(0, 2.3 * 2.3 - Math.max(0, y - 3.1) ** 2)) - 0.12;
              return (
                <mesh key={`ph${y}`} position={[0, y, 0]}>
                  <boxGeometry args={[half * 2, 0.1, 0.12]} />
                  {lamb("#5a554e", { kind: "metal" })}
                </mesh>
              );
            })}
            {[-1.9, -1.14, -0.38, 0.38, 1.14, 1.9].map((x) => (
              <mesh key={`pt${x}`} position={[x, 3.18, 0]} rotation={[Math.PI, 0, 0]}>
                <coneGeometry args={[0.08, 0.3, 5]} />
                {lamb("#5a554e", { kind: "metal" })}
              </mesh>
            ))}
          </group>
          {/* merlons on the gate lintel */}
          {[-3, -1.5, 0, 1.5, 3].map((x) => (
            <mesh key={`m${x}`} position={[x, 8.85, 0]} castShadow>
              <boxGeometry args={[0.9, 0.9, 1.8]} />
              <primitive object={rockSolidMaterial("#9c927f", 0.16, 0.9)} attach="material" />
            </mesh>
          ))}
        </group>
      ))}
      {/* the castle beyond the north wall (pass 6b: coursed ashlar masonry; pass 7: the same warm cream as the town wall, not the castle grey) */}
      <group position={[0, 0, CITY_R + 34]}>
        <mesh position={[0, 11, 0]} castShadow>
          <boxGeometry args={[22, 22, 12]} />
          <primitive object={stoneMaterialAsIs("#a8a08c")} attach="material" />
        </mesh>
        {Array.from({ length: 11 }, (_, m) => (
          <mesh key={`km${m}`} position={[-10 + m * 2, 22.5, -5.8]}>
            <boxGeometry args={[1.1, 1.0, 0.6]} />
            <primitive object={stoneMaterialAsIs("#a49a88")} attach="material" />
          </mesh>
        ))}
        {[-6, 0, 6].map((x) => (
          <mesh key={`kw${x}`} position={[x, 15, -6.02]}>
            <planeGeometry args={[1.0, 2.2]} />
            <meshBasicMaterial color="#1a1612" side={THREE.DoubleSide} />
          </mesh>
        ))}
        {[-11, 0, 11].map((x, i) => (
          <group key={x} position={[x, 0, -6]}>
            <mesh position={[0, i === 1 ? 15 : 13, 0]}>
              <cylinderGeometry args={[2.6, 2.8, i === 1 ? 30 : 26, 16]} />
              <primitive object={stoneMaterialAsIs("#aea490")} attach="material" />
            </mesh>
            {/* Pass 6: corbelled parapet ring with merlons, and arrow slits, so the towers aren't bare tubes */}
            <mesh position={[0, (i === 1 ? 30 : 26) - 0.9, 0]}>
              <cylinderGeometry args={[3.05, 2.6, 1.0, 16]} />
              <primitive object={stoneMaterialAsIs("#a49a88")} attach="material" />
            </mesh>
            {Array.from({ length: 10 }, (_, m) => {
              const a = (m / 10) * Math.PI * 2;
              return (
                <mesh key={`tm${m}`} position={[Math.sin(a) * 2.85, (i === 1 ? 30 : 26) - 0.05, Math.cos(a) * 2.85]} rotation={[0, a, 0]}>
                  <boxGeometry args={[0.9, 0.8, 0.45]} />
                  <primitive object={stoneMaterialAsIs("#a49a88")} attach="material" />
                </mesh>
              );
            })}
            {[0.35, 0.6].map((h, k) => (
              <mesh key={`sl${k}`} position={[0, (i === 1 ? 30 : 26) * h, -2.62]}>
                <planeGeometry args={[0.35, 1.6]} />
                <meshBasicMaterial color="#1a1612" side={THREE.DoubleSide} />
              </mesh>
            ))}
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

/** Run 330: iron street lamps along the ring streets (warm glass heads; no real light, so they cost almost nothing). */
function CityLamps() {
  return (
    <StaticMerge>
      {LAMPS.map((l, k) => (
        <group key={k} position={[MARKET.x + l.x, F, MARKET.z + l.z]}>
          <mesh position={[0, 0.12, 0]}>
            <cylinderGeometry args={[0.26, 0.32, 0.24, 8]} />
            {lamb("#5a554e", { kind: "metal" })}
          </mesh>
          <mesh position={[0, 1.7, 0]}>
            <cylinderGeometry args={[0.07, 0.1, 3.3, 8]} />
            {lamb("#2f2c28", { kind: "metal" })}
          </mesh>
          <mesh position={[0, 3.45, 0]}>
            <boxGeometry args={[0.46, 0.5, 0.46]} />
            {lamb("#ffd890", { emissive: "#ffb860", emit: 0.7 })}
          </mesh>
          <mesh position={[0, 3.82, 0]}>
            <coneGeometry args={[0.4, 0.3, 4]} />
            {lamb("#2f2c28", { kind: "metal" })}
          </mesh>
        </group>
      ))}
    </StaticMerge>
  );
}

export function MarketTown() {
  const root = useRef<THREE.Group>(null);
  useFrame(() => {
    stepMarket();
    if (root.current) root.current.visible = live.realm === "market";
  });
  const houses = ALL_HOUSES;
  return (
    <group ref={root} visible={false}>
      {/* Run 158 b22 (Payton: the Market houses and the first frame after the fade read dark): the low sun leaves the
          lane and half the plaza walls in shade, so the town gets a warm sky/bounce fill of its own (Sled Hill does
          the same). It only counts while the Market is shown. */}
      <hemisphereLight args={["#fff1d8", "#d8c4a0", 0.62]} />
      <Ground />
      <Fountain />
      <TownWall />
      <CityLamps />
      {houses.map((h) => (
        <group key={h.i} position={[h.x, F, h.z]} rotation={[0, h.yaw, 0]}>
          <TownHouse w={h.w} d={h.d} h={h.h} i={h.i} />
        </group>
      ))}
      <MarketStalls />
    </group>
  );
}

