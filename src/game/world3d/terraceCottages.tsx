import { ChimneyTop } from "./chimneyTop";
import * as THREE from "three";
import { sampleH } from "./lush/grid";
import { lamb } from "./mats";
import { StaticMerge } from "./staticMerge";
import { rockSolidMaterial } from "./rockMat";
import { COTTAGE_DOOR, EAVE, TERRACE_COTTAGE_LIST, cottageLift, type TerraceCottage } from "./terraceCottageShapes";

/**
 * NUM-184: bigger Hearth terrace cottages in three shapes (front porch, L with a side wing, tall two-storey), same
 * cream plaster, red shingle, timber beam and green shutter style as the old small cottages. Pieces (walls, windows,
 * door, gable roof, chimney) are separate so the other houses can reuse them later.
 */

const BEAM = "#5a3c24";
const BEAM_DARK = "#46301c";
const PLASTER = "#eadfc6";
const ROOF = "#9a4438";
const SHUTTER = "#4f6a3c";

/** Gable roof prism: ridge along x, slopes facing +-z. */
export function gableGeo(len: number, h: number, span: number, part: "slopes" | "ends") {
  const g = new THREE.BufferGeometry();
  const L = len / 2, S = span / 2;
  const ends = [
    -L, 0, -S, -L, 0, S, -L, h, 0,
    L, 0, -S, L, h, 0, L, 0, S,
  ];
  const slopes = [
    -L, 0, -S, L, h, 0, L, 0, -S, -L, 0, -S, -L, h, 0, L, h, 0,
    -L, 0, S, L, 0, S, L, h, 0, -L, 0, S, L, h, 0, -L, h, 0,
    -L, 0, -S, L, 0, -S, L, 0, S, -L, 0, -S, L, 0, S, -L, 0, S,
  ];
  g.setAttribute("position", new THREE.Float32BufferAttribute(part === "ends" ? ends : slopes, 3));
  g.computeVertexNormals();
  return g;
}

/** Timber-framed window with green shutters, about 0.8 m square (never stretched). Faces +z. */
export function CottageWindow({ x, y, z, ry = 0, s = 1 }: { x: number; y: number; z: number; ry?: number; s?: number }) {
  return (
    <group position={[x, y, z]} rotation={[0, ry, 0]} scale={s}>
      <mesh position={[0, 0, -0.05]}>
        <boxGeometry args={[0.78, 0.86, 0.12]} />
        {lamb("#241a12")}
      </mesh>
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[0.64, 0.72, 0.04]} />
        {lamb("#7fa8c4", { emissive: "#ffb860", emit: 0.35 })}
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={`j${k}`} position={[k * 0.39, 0, 0.03]}>
          <boxGeometry args={[0.09, 0.94, 0.1]} />
          {lamb(BEAM, { kind: "wood" })}
        </mesh>
      ))}
      <mesh position={[0, 0.45, 0.03]}>
        <boxGeometry args={[0.88, 0.09, 0.1]} />
        {lamb(BEAM, { kind: "wood" })}
      </mesh>
      <mesh position={[0, -0.46, 0.06]}>
        <boxGeometry args={[0.96, 0.08, 0.18]} />
        {lamb("#9a8a74", { kind: "stone" })}
      </mesh>
      <mesh position={[0, 0, 0.035]}>
        <boxGeometry args={[0.04, 0.72, 0.04]} />
        {lamb(BEAM_DARK, { kind: "wood" })}
      </mesh>
      <mesh position={[0, 0, 0.035]}>
        <boxGeometry args={[0.64, 0.04, 0.04]} />
        {lamb(BEAM_DARK, { kind: "wood" })}
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={`s${k}`} position={[k * 0.58, 0, 0.04]} rotation={[0, k * 0.35, 0]}>
          <boxGeometry args={[0.28, 0.82, 0.04]} />
          {lamb(SHUTTER, { kind: "wood" })}
        </mesh>
      ))}
    </group>
  );
}

/** Planked door about 2.2 m tall in a timber frame, with a stone step. Faces +z; z is the wall face. */
export function CottageDoor({ z, base = 0 }: { z: number; base?: number }) {
  const { w, h } = COTTAGE_DOOR;
  return (
    <group position={[0, base, z]}>
      <mesh position={[0, h / 2 + 0.02, -0.02]}>
        <boxGeometry args={[w, h, 0.1]} />
        {lamb("#1e150e")}
      </mesh>
      {[-0.45, -0.27, -0.09, 0.09, 0.27, 0.45].map((px, k) => (
        <mesh key={`dp${k}`} position={[px, h / 2, 0.035]}>
          <boxGeometry args={[0.17, h - 0.06 - (k % 2) * 0.02, 0.05]} />
          {lamb(k % 2 ? "#4a3220" : "#543a24", { kind: "wood" })}
        </mesh>
      ))}
      {[0.5, h - 0.35].map((yy) => (
        <mesh key={`ds${yy}`} position={[0, yy, 0.065]}>
          <boxGeometry args={[w - 0.1, 0.06, 0.02]} />
          {lamb("#2a2018", { kind: "metal" })}
        </mesh>
      ))}
      <mesh position={[0.36, 1.1, 0.08]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.07, 0.016, 5, 9]} />
        {lamb("#c9a227", { kind: "metal" })}
      </mesh>
      {[-1, 1].map((k) => (
        <mesh key={`j${k}`} position={[k * (w / 2 + 0.08), (h + 0.14) / 2, 0.06]} castShadow>
          <boxGeometry args={[0.16, h + 0.14, 0.16]} />
          {lamb(BEAM, { kind: "wood" })}
        </mesh>
      ))}
      <mesh position={[0, h + 0.2, 0.07]} castShadow>
        <boxGeometry args={[w + 0.5, 0.2, 0.18]} />
        {lamb(BEAM, { kind: "wood" })}
      </mesh>
    </group>
  );
}

/** Plaster block with a rubble-stone base, corner posts and timber rails. */
export function CottageWalls({ w, d, wallTop, stone, railYs }: { w: number; d: number; wallTop: number; stone: THREE.Material; railYs: number[] }) {
  return (
    <group>
      <mesh position={[0, 0.26, 0]} castShadow receiveShadow material={stone}>
        <boxGeometry args={[w + 0.24, 0.52, d + 0.24]} />
      </mesh>
      <mesh position={[0, 0.5 + (wallTop - 0.5) / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[w, wallTop - 0.5, d]} />
        {lamb(PLASTER, { kind: "plaster" })}
      </mesh>
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`p${sx}${sz}`} position={[sx * (w / 2 - 0.02), 0.5 + (wallTop - 0.5) / 2, sz * (d / 2 - 0.02)]} castShadow>
            <boxGeometry args={[0.22, wallTop - 0.5, 0.22]} />
            {lamb(BEAM, { kind: "wood" })}
          </mesh>
        )),
      )}
      {railYs.map((yy) => (
        <mesh key={`r${yy}`} position={[0, yy, 0]}>
          <boxGeometry args={[w + 0.08, 0.16, d + 0.08]} />
          {lamb(BEAM, { kind: "wood" })}
        </mesh>
      ))}
    </group>
  );
}

/** Red shingle gable roof with plaster gable ends, fascia, barge boards and a ridge cap. Ridge along x. */
export function CottageRoof({ w, d, y, rise }: { w: number; d: number; y: number; rise: number }) {
  const len = w + EAVE * 2 + 0.1;
  const span = d + EAVE * 2;
  const slopes = gableGeo(len, rise, span, "slopes");
  const ends = gableGeo(len, rise, span, "ends");
  const pitch = Math.atan2(rise, span / 2);
  const barge = Math.hypot(rise, span / 2) + 0.1;
  return (
    <group position={[0, y, 0]}>
      <mesh geometry={slopes} castShadow receiveShadow>
        {lamb(ROOF, { kind: "shingle" })}
      </mesh>
      <mesh geometry={ends} castShadow receiveShadow>
        {lamb(PLASTER, { kind: "plaster", side: THREE.DoubleSide })}
      </mesh>
      {[-1, 1].map((sz) => (
        <mesh key={`f${sz}`} position={[0, -0.06, sz * (span / 2 - 0.02)]}>
          <boxGeometry args={[len + 0.02, 0.16, 0.08]} />
          {lamb(BEAM, { kind: "wood" })}
        </mesh>
      ))}
      {[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) => (
          <mesh key={`b${sx}${sz}`} position={[sx * (len / 2 + 0.01), rise / 2, (sz * span) / 4]} rotation={[sz * pitch, 0, 0]}>
            <boxGeometry args={[0.08, 0.16, barge]} />
            {lamb(BEAM, { kind: "wood" })}
          </mesh>
        )),
      )}
      {[-1, 1].map((sx) => (
        <mesh key={`gc${sx}`} position={[sx * (w / 2 + 0.01), 0.04, 0]}>
          <boxGeometry args={[0.07, 0.12, d - 0.1]} />
          {lamb(BEAM, { kind: "wood" })}
        </mesh>
      ))}
      <mesh position={[0, rise + 0.03, 0]} castShadow>
        <boxGeometry args={[len + 0.1, 0.13, 0.28]} />
        {lamb("#6e2e28", { kind: "shingle" })}
      </mesh>
    </group>
  );
}

function Chimney({ x, z, base, top, stone, seed }: { x: number; z: number; base: number; top: number; stone: THREE.Material; seed: number }) {
  const h = top - base;
  return (
    <group>
      <mesh position={[x, base + h / 2, z]} castShadow material={stone}>
        <boxGeometry args={[0.72, h, 0.72]} />
      </mesh>
      <mesh position={[x, top + 0.06, z]} castShadow material={stone}>
        <boxGeometry args={[0.9, 0.12, 0.9]} />
      </mesh>
      <group userData={{ live: true }}>
        <ChimneyTop position={[x, top + 0.12, z]} seed={seed} />
      </group>
    </group>
  );
}

function Porch({ c, stone }: { c: TerraceCottage; stone: THREE.Material }) {
  const pd = c.porch ?? 1.9;
  const pw = c.w * 0.78;
  const z0 = c.d / 2;
  const z1 = z0 + pd;
  const postH = 2.75;
  return (
    <group>
      <mesh position={[0, 0.1, (z0 + z1) / 2 + 0.05]} receiveShadow castShadow material={stone}>
        <boxGeometry args={[pw + 0.3, 0.2, pd + 0.2]} />
      </mesh>
      <mesh position={[0, 0.05, z1 + 0.32]} receiveShadow material={stone}>
        <boxGeometry args={[1.8, 0.1, 0.42]} />
      </mesh>
      {[-1, 1].map((sx) => (
        <mesh key={`pp${sx}`} position={[sx * (pw / 2 - 0.12), 0.2 + postH / 2, z1 - 0.15]} castShadow>
          <boxGeometry args={[0.2, postH, 0.2]} />
          {lamb(BEAM, { kind: "wood" })}
        </mesh>
      ))}
      <mesh position={[0, 0.2 + postH + 0.08, z1 - 0.15]} castShadow>
        <boxGeometry args={[pw + 0.2, 0.18, 0.2]} />
        {lamb(BEAM, { kind: "wood" })}
      </mesh>
      {/* lean-to porch roof, sloping down toward the front */}
      <mesh position={[0, 0.2 + postH + 0.42, (z0 + z1) / 2 - 0.05]} rotation={[0.3, 0, 0]} castShadow receiveShadow>
        <boxGeometry args={[pw + 0.6, 0.12, pd + 0.5]} />
        {lamb(ROOF, { kind: "shingle" })}
      </mesh>
      {/* low porch rails */}
      {[-1, 1].map((sx) => (
        <mesh key={`pr${sx}`} position={[sx * (pw / 2 - 0.12), 1.05, (z0 + z1) / 2 - 0.1]}>
          <boxGeometry args={[0.1, 0.1, pd - 0.3]} />
          {lamb(BEAM, { kind: "wood" })}
        </mesh>
      ))}
    </group>
  );
}

function CottageBody({ c }: { c: TerraceCottage }) {
  const stone = rockSolidMaterial("#8a8070", 0.2, 0.9);
  const { w, d, wallTop } = c;
  const fz = d / 2;
  const two = c.shape === "storey";
  const rails = two ? [0.52, 3.05, wallTop - 0.08] : [0.52, wallTop - 0.08];
  const winY = 1.75;
  const upY = 4.35;
  const side = c.wing ? -1 : 0; // L shape: windows on the free side only
  return (
    <group>
      <CottageWalls w={w} d={d} wallTop={wallTop} stone={stone} railYs={rails} />
      {/* front braces beside the door */}
      {!two &&
        [-1, 1].map((sx) => (
          <mesh key={`br${sx}`} position={[sx * (w / 2 - 0.55), 1.75, fz + 0.04]} rotation={[0, 0, sx * 0.6]}>
            <boxGeometry args={[0.11, 1.5, 0.07]} />
            {lamb(BEAM, { kind: "wood" })}
          </mesh>
        ))}
      <CottageDoor z={fz} />
      <mesh position={[0, 0.08, fz + 0.42]} receiveShadow material={stone}>
        <boxGeometry args={[1.7, 0.16, 0.55]} />
      </mesh>
      {/* front windows */}
      {[-1, 1].map((sx) => (
        <CottageWindow key={`fw${sx}`} x={sx * (w / 2 - 1.05)} y={two ? upY : winY} z={fz} />
      ))}
      {two && [-1, 1].map((sx) => <CottageWindow key={`fl${sx}`} x={sx * (w / 2 - 1.05)} y={winY} z={fz} />)}
      {/* side windows */}
      {(side ? [side] : [-1, 1]).map((sx) => (
        <group key={`sw${sx}`}>
          <CottageWindow x={sx * (w / 2)} y={winY} z={sx * 0.2} ry={(sx * Math.PI) / 2} />
          {two && <CottageWindow x={sx * (w / 2)} y={upY} z={sx * 0.2} ry={(sx * Math.PI) / 2} />}
        </group>
      ))}
      {/* back windows */}
      {[-1, 1].map((sx) => (
        <group key={`bw${sx}`}>
          <CottageWindow x={sx * (w / 4)} y={winY} z={-d / 2} ry={Math.PI} />
          {two && <CottageWindow x={sx * (w / 4)} y={upY} z={-d / 2} ry={Math.PI} />}
        </group>
      ))}
      <CottageRoof w={w} d={d} y={wallTop} rise={c.rise} />
      {c.wing && <Wing wg={c.wing} stone={stone} mainHalfW={w / 2} />}
      {c.porch && <Porch c={c} stone={stone} />}
      <Chimney x={c.chimney.x} z={c.chimney.z} base={wallTop + c.rise * 0.35} top={wallTop + c.rise + 0.75} stone={stone} seed={c.x + c.z} />
    </group>
  );
}

/** Side wing: its ridge runs along z, out from the main east wall, with the gable facing +z. */
function Wing({ wg, stone, mainHalfW }: { wg: NonNullable<TerraceCottage["wing"]>; stone: THREE.Material; mainHalfW: number }) {
  const len = wg.d + EAVE * 2;
  const span = wg.w + 0.7;
  return (
    <group position={[wg.x, 0, wg.z]}>
      <CottageWalls w={wg.w + 0.3} d={wg.d} wallTop={wg.wallTop} stone={stone} railYs={[0.52, wg.wallTop - 0.08]} />
      <group rotation={[0, Math.PI / 2, 0]}>
        <CottageRoof w={wg.d} d={wg.w} y={wg.wallTop} rise={wg.rise} />
      </group>
      <CottageWindow x={0} y={1.65} z={wg.d / 2} />
      <CottageWindow x={wg.w / 2 + 0.15} y={1.65} z={0} ry={Math.PI / 2} />
      <mesh position={[-(wg.x - mainHalfW) / 2 - 0.0, wg.wallTop + wg.rise + 0.02, 0]} visible={false}>
        <boxGeometry args={[0.1, 0.1, 0.1]} />
      </mesh>
    </group>
  );
}

export function TerraceCottageModel({ c }: { c: TerraceCottage }) {
  const y = sampleH(c.x, c.z) + cottageLift(c);
  return (
    <group position={[c.x, y, c.z]} rotation={[0, c.yaw, 0]}>
      <StaticMerge>
        <CottageBody c={c} />
      </StaticMerge>
    </group>
  );
}

export function TerraceCottages() {
  return (
    <group>
      {TERRACE_COTTAGE_LIST.map((c) => (
        <TerraceCottageModel key={c.id} c={c} />
      ))}
    </group>
  );
}
