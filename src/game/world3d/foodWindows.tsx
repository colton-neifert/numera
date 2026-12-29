// NUM-188 FOOD WINDOWS: the 3D serving window (wide open counter in a house wall, kitchen behind it, the cook
// inside), the cook's cooking show, steam, interaction prompts and collision. Mounted from PantryWorld.
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { live } from "./live";
import { heightAt } from "./field";
import { offerPickup } from "../groundPickup";
import { FOOD_WINDOWS, cookActAt, cookSay, dishName, foodWindowById, recipeById, timerLabel, RECIPE_TEACHERS, wallNow, type CookAct } from "../foodWindow188";
import { COUNTER_TOP, BAY_DEPTH, BAY_HALF_W, collideWindows, customerSpot, windowPoint, windowSpots, type WindowSpot } from "./foodWindowSpots";
import { askRecipe, closePanel, fwUi, openPanel, pickup, settleOrders, viewOf } from "./foodWindowState";
import { FolkKeep, FolkRig, type FolkLink, type FolkRefs } from "./people/folkRig";
import { folkSpec } from "./people/folkSpec";
import { FoodWindowOverlay } from "./foodWindowOverlay";
import { StaticMerge } from "./staticMerge";
import { HOUSE_LOOKS, houseTallOf } from "./houseLook";
import { HouseCutter } from "./foodWindowCut";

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

function Box({ p, s, m, r, shadow = true }: { p: [number, number, number]; s: [number, number, number]; m: THREE.Material; r?: [number, number, number]; shadow?: boolean }) {
  return (
    <mesh position={p} rotation={r} material={m} castShadow={shadow} receiveShadow>
      <boxGeometry args={s} />
    </mesh>
  );
}

function Cyl({ p, r, h, m, rot, r2, n = 12 }: { p: [number, number, number]; r: number; h: number; m: THREE.Material; rot?: [number, number, number]; r2?: number; n?: number }) {
  return (
    <mesh position={p} rotation={rot} material={m} castShadow receiveShadow>
      <cylinderGeometry args={[r, r2 ?? r, h, n]} />
    </mesh>
  );
}

function shade(hex: string, k: number) {
  const c = new THREE.Color(hex);
  if (k < 1) c.multiplyScalar(k);
  else c.lerp(new THREE.Color("#ffffff"), Math.min(1, k - 1));
  return "#" + c.getHexString();
}

/** Kitchen built inward from a real opening in the house wall; the counter sits in the opening. */
function Bay({ m, w, spot }: { m: Mats; w: (typeof FOOD_WINDOWS)[number]; spot: WindowSpot }) {
  const W = BAY_HALF_W;
  const D = spot.depth;
  const T = spot.top;
  const look = w.town === "Oakstead" ? HOUSE_LOOKS[w.house] : undefined;
  const roof = look?.roof ?? spot.roof;
  const k = useMemo(() => {
    const warm = (c: string, e = 0.28) => new THREE.MeshLambertMaterial({ color: c, emissive: new THREE.Color(c).multiplyScalar(e), flatShading: true, side: THREE.DoubleSide });
    return {
      planks: ["#a87443", "#b9804a", "#9c6838", "#c28c52", "#ad7745"].map((c) => warm(c, 0.16)),
      inner: ["#c99a62", "#bd8d55", "#d2a46c", "#c4935c"].map((c) => warm(c, 0.42)),
      roof: [roof, shade(roof, 0.82), shade(roof, 1.12), shade(roof, 0.92)].map((c) => lam(c, { side: THREE.DoubleSide })),
      stone: ["#8d8478", "#a09688", "#7b746b", "#968b79"].map((c) => warm(c, 0.2)),
      jars: ["#b8543c", "#6f8f4e", "#d8b45c", "#5d8290", "#a56b8e"].map((c) => warm(c, 0.25)),
      lid: lam("#e8d8b0"),
      glow: new THREE.MeshBasicMaterial({ color: "#ffd98a" }),
      flame: new THREE.MeshBasicMaterial({ color: "#ffcf4a" }),
      dark: new THREE.MeshBasicMaterial({ color: "#2a140a" }),
      copper: warm("#b8733e", 0.25),
    };
  }, [roof]);
  const signTex = useMemo(() => makeSign(w.shopName), [w.shopName]);
  const signMat = useMemo(() => new THREE.MeshLambertMaterial({ map: signTex, emissive: "#ffffff", emissiveMap: signTex, emissiveIntensity: 0.22, side: THREE.DoubleSide }), [signTex]);
  const fire = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (!fire.current) return;
    const t = clock.elapsedTime;
    fire.current.children.forEach((c, i) => {
      c.scale.set(1, 0.85 + Math.sin(t * 9 + i * 1.7) * 0.15 + Math.sin(t * 13.3 + i) * 0.08, 1);
    });
  });

  const parts = useMemo(() => {
    const P: ReactNode[] = [];
    let id = 0;
    const box = (p: [number, number, number], s: [number, number, number], mat: THREE.Material, r?: [number, number, number], shadow = true) =>
      P.push(<Box key={id++} p={p} s={s} m={mat} r={r} shadow={shadow} />);
    const cyl = (p: [number, number, number], r: number, h: number, mat: THREE.Material, rot?: [number, number, number], r2?: number, n?: number) =>
      P.push(<Cyl key={id++} p={p} r={r} h={h} m={mat} rot={rot} r2={r2} n={n} />);

    // Floor, side walls, back wall and ceiling, all inside the house.
    box([0, -0.12, -D / 2], [W * 2 + 0.1, 0.36, D + 0.2], m.woodDark, undefined, false);
    for (let i = 0; i < 9; i++) {
      const fw = (W * 2) / 9;
      box([-W + fw * (i + 0.5), 0.065, -D / 2], [fw - 0.018, 0.03, D], k.planks[i % 5]!, undefined, false);
    }
    const rows = 11;
    for (let i = 0; i < rows; i++) {
      const h = (T + 0.1) / rows;
      const y = h * (i + 0.5);
      box([0, y, -D - 0.04], [W * 2 + 0.16, h - 0.015, 0.1], k.inner[i % 4]!, undefined, false);
      for (const sx of [-1, 1]) box([sx * (W + 0.04), y, -D / 2], [0.1, h - 0.015, D + 0.1], k.inner[(i + 1) % 4]!, undefined, false);
    }
    box([0, T + 0.06, -D / 2], [W * 2 + 0.2, 0.12, D + 0.2], k.inner[1]!, undefined, false);
    for (const zz of [-0.8, -1.9, -3.0]) box([0, T - 0.05, zz * D / 3.4], [W * 2, 0.13, 0.14], m.woodDark, undefined, false);
    for (const sx of [-1, 1]) box([sx * (W - 0.16), T / 2, -D + 0.06], [0.16, T, 0.14], m.woodDark, undefined, false);

    // Timber frame lining the cut wall.
    for (const sx of [-1, 1]) {
      box([sx * (W + 0.07), T / 2, 0.02], [0.22, T + 0.22, 0.62], m.woodDark);
      box([sx * (W + 0.07), T / 2, 0.35], [0.14, T, 0.05], k.planks[1]!);
      // Open shutters folded against the outside wall.
      for (let j = 0; j < 2; j++) box([sx * (W + 0.28 + j * 0.19), 1.98, 0.25], [0.18, 1.65, 0.08], j ? m.wood : k.planks[2]!);
      for (const yy of [1.4, 2.55]) box([sx * (W + 0.37), yy, 0.31], [0.42, 0.09, 0.05], m.woodDark);
    }
    box([0, T + 0.08, 0.02], [W * 2 + 0.4, 0.22, 0.64], m.woodDark);

    // Plank counter: individual upright boards, dark rails and a top made of long boards.
    box([0, 0.42, -0.08], [W * 2, 1.12, 0.62], m.woodDark, undefined, false);
    const n = 12;
    for (let i = 0; i < n; i++) {
      const bw = (W * 2) / n;
      const x = -W + bw * (i + 0.5);
      box([x, 0.48, 0.26], [bw - 0.025, 1.04, 0.09], k.planks[i % 5]!);
      box([x, 0.5, -0.42], [bw - 0.025, 1.0, 0.07], k.planks[(i + 2) % 5]!, undefined, false);
    }
    for (const yy of [0.13, 0.88]) {
      box([0, yy, 0.33], [W * 2 + 0.06, 0.12, 0.07], m.woodDark);
      for (const sx of [-1, -0.5, 0, 0.5, 1]) cyl([sx * (W - 0.12), yy, 0.375], 0.025, 0.025, m.iron, [Math.PI / 2, 0, 0], 0.025, 6);
    }
    for (let j = 0; j < 4; j++) box([0, COUNTER_TOP - 0.05, -0.45 + j * 0.24 + 0.12], [W * 2 + 0.22, 0.1, 0.225], k.planks[(j + 1) % 5]!);
    for (const sx of [-1, 1]) {
      box([sx * 1.35, 0.82, 0.4], [0.12, 0.36, 0.12], m.woodDark, [-0.5, 0, 0]);
    }
    // A small stack of bowls at one end of the counter.
    for (let j = 0; j < 2; j++) cyl([-1.38, COUNTER_TOP + 0.05 + j * 0.09, -0.02], 0.17, 0.09, j ? k.lid : m.bowl, undefined, 0.12);
    // Apples in a little basket at the other end.
    cyl([1.4, COUNTER_TOP + 0.08, -0.03], 0.22, 0.16, m.woodDark, undefined, 0.17);
    for (let j = 0; j < 4; j++)
      P.push(
        <mesh key={id++} position={[1.4 + Math.cos(j * 1.57) * 0.1, COUNTER_TOP + 0.19, -0.03 + Math.sin(j * 1.57) * 0.1]} material={j % 2 ? m.cloth : m.green} castShadow>
          <sphereGeometry args={[0.085, 8, 6]} />
        </mesh>,
      );

    // Sloping shingled awning, attached below the house eaves.
    const awnW = W * 2 + 0.7;
    const angle = 0.32;
    const at = (dist: number, lift = 0): [number, number] => [T + 0.48 - Math.sin(angle) * dist + lift, -0.05 + Math.cos(angle) * dist];
    {
      const [yy, zz] = at(0.65);
      box([0, yy, zz], [awnW, 0.07, 1.4], m.woodDark, [angle, 0, 0]);
    }
    for (let r = 0; r < 4; r++) {
      const cols = 10;
      for (let c = 0; c <= cols; c++) {
        const sw = awnW / cols;
        let x0 = -awnW / 2 + (c - (r % 2 ? 0.5 : 0)) * sw;
        let x1 = x0 + sw;
        x0 = Math.max(-awnW / 2, x0);
        x1 = Math.min(awnW / 2, x1);
        if (x1 - x0 < 0.05) continue;
        const [yy, zz] = at(0.17 + r * 0.32, 0.075 + (3 - r) * 0.012);
        box([(x0 + x1) / 2, yy, zz], [x1 - x0 - 0.018, 0.065, 0.4], k.roof[(r * 3 + c * 7) % 4]!, [angle, 0, 0]);
      }
    }
    {
      const [yy, zz] = at(1.32, -0.03);
      box([0, yy, zz], [awnW + 0.06, 0.15, 0.1], m.woodDark);
    }
    for (const sx of [-1, 1]) {
      // Diagonal braces from the frame up to the awning edge.
      const [yy, zz] = at(1.12, -0.08);
      const y0 = T - 0.55;
      const dy = yy - y0, dz = zz - 0.3;
      const len = Math.hypot(dy, dz);
      box([sx * (W + 0.08), (yy + y0) / 2, (zz + 0.3) / 2], [0.11, 0.11, len], m.woodDark, [-Math.atan2(dy, dz), 0, 0]);
    }

    // Hanging bowl sign: an iron bracket out from the right-hand post, two chains, and a painted board facing out.
    // It sits at the edge so the kitchen stays in view.
    {
      const [yy, zz] = at(1.32, -0.1);
      box([1.22, yy, zz], [1.3, 0.1, 0.1], m.iron);
      for (const sx of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          P.push(
            <mesh key={id++} position={[1.22 + sx * 0.4, yy - 0.09 - j * 0.075, zz]} rotation={[0, j % 2 ? Math.PI / 2 : 0, 0]} material={m.iron}>
              <torusGeometry args={[0.035, 0.011, 5, 8]} />
            </mesh>,
          );
        }
      }
    }

    // Stove on the left, its fire facing into the room and slightly toward the customer.
    const stX = -1.25, stZ = -2.45;
    P.push(
      <group key={id++} position={[stX, 0, stZ]} rotation={[0, 0.62, 0]}>
        <Box p={[0, 0.5, 0]} s={[1.2, 0.9, 0.82]} m={m.stone} shadow={false} />
        {Array.from({ length: 4 }, (_, r) =>
          Array.from({ length: 3 }, (_, c) => (
            <Box key={r + ":" + c} p={[-0.4 + c * 0.4 + (r % 2 ? 0.04 : -0.02), 0.16 + r * 0.21, 0.425]} s={[0.37, 0.18, 0.05]} m={k.stone[(r + c) % 4]!} shadow={false} />
          )),
        )}
        <Box p={[0, 0.98, 0]} s={[1.32, 0.1, 0.94]} m={m.iron} />
        <Box p={[0, 0.4, 0.46]} s={[0.72, 0.53, 0.05]} m={k.dark} shadow={false} />
        <Box p={[0, 0.7, 0.48]} s={[0.86, 0.1, 0.1]} m={m.iron} />
        {[-0.15, 0.13].map((x, i) => (
          <Cyl key={i} p={[x, 0.2, 0.5]} r={0.065} h={0.55} m={m.woodDark} rot={[0, i ? 0.35 : -0.3, Math.PI / 2]} n={7} />
        ))}
        {/* pot */}
        <Cyl p={[0.12, 1.22, 0.02]} r={0.34} r2={0.27} h={0.38} m={m.pot} n={14} />
        <Cyl p={[0.12, 1.415, 0.02]} r={0.37} h={0.06} m={m.iron} n={14} />
        <Cyl p={[0.12, 1.45, 0.02]} r={0.31} h={0.015} m={m.soup} n={14} />
        {[-1, 1].map((sx) => (
          <Box key={sx} p={[0.12 + sx * 0.4, 1.29, 0.02]} s={[0.14, 0.07, 0.1]} m={m.iron} />
        ))}
        <Cyl p={[-0.43, 1.16, -0.1]} r={0.15} r2={0.18} h={0.24} m={k.copper} n={10} />
        {/* chimney hood */}
        <Box p={[0, T - 0.28, -0.17]} s={[1.1, 0.16, 0.65]} m={m.stone} shadow={false} />
        <Box p={[0, T - 0.12, -0.2]} s={[0.55, 0.25, 0.42]} m={m.stone} shadow={false} />
      </group>,
    );

    // Chopping table on the right.
    P.push(
      <group key={id++} position={[1.25, 0, -2.45]} rotation={[0, -0.62, 0]}>
        {[-1, 1].flatMap((sx) =>
          [-1, 1].map((sz) => <Box key={sx + ":" + sz} p={[sx * 0.48, 0.48, sz * 0.27]} s={[0.1, 0.86, 0.1]} m={m.woodDark} shadow={false} />),
        )}
        {[0, 1, 2].map((j) => (
          <Box key={"t" + j} p={[0, 0.92, -0.24 + j * 0.24]} s={[1.2, 0.08, 0.225]} m={k.planks[j + 1]!} />
        ))}
        <Box p={[0, 0.32, 0]} s={[1.02, 0.05, 0.55]} m={m.wood} shadow={false} />
        <Box p={[0, 0.985, 0]} s={[0.76, 0.05, 0.46]} m={k.lid} />
        <Cyl p={[0.46, 0.985, 0.05]} r={0.09} h={0.04} m={m.board} />
        {[-0.2, -0.08, 0.05].map((x, i) => (
          <Cyl key={"v" + i} p={[x, 1.035, 0.08 - i * 0.025]} r={0.055} h={0.035} m={m.veg} n={8} />
        ))}
        <Cyl p={[0.22, 1.055, -0.05]} r={0.025} r2={0.065} h={0.3} m={m.veg} rot={[0, 0.4, Math.PI / 2]} n={8} />
        <mesh position={[-0.18, 1.1, -0.12]} material={m.green} castShadow>
          <sphereGeometry args={[0.11, 8, 6]} />
        </mesh>
        <Cyl p={[-0.15, 0.49, 0]} r={0.22} r2={0.17} h={0.28} m={k.copper} />
        <Cyl p={[0.3, 0.47, 0]} r={0.15} h={0.25} m={m.board} />
      </group>,
    );

    // Shelves with jars across the middle of the back wall.
    {[1.25, 1.95, 2.55].map((yy, si) => {
      box([0, yy, -D + 0.2], [1.55, 0.07, 0.36], m.woodDark, undefined, false);
      for (const sx of [-1, 1]) box([sx * 0.6, yy - 0.12, -D + 0.12], [0.06, 0.2, 0.2], m.woodDark, undefined, false);
      for (let j = 0; j < 5; j++) {
        const x = -0.6 + j * 0.3;
        const h = 0.22 + ((j + si * 2) % 3) * 0.065;
        cyl([x, yy + 0.035 + h / 2, -D + 0.21], 0.095, h, k.jars[(j + si * 2) % 5]!, undefined, 0.105, 10);
        cyl([x, yy + 0.055 + h, -D + 0.21], 0.08, 0.045, si === 1 ? m.woodDark : k.lid, undefined, 0.08, 10);
        cyl([x, yy + 0.035 + h * 0.5, -D + 0.21], 0.103, 0.065, k.lid, undefined, 0.103, 10);
      }
    })}
    // Hanging pans on the side walls and a warm lantern.
    for (const sx of [-1, 1]) {
      box([sx * (W - 0.03), 2.25, -1.25], [0.06, 0.07, 1.25], m.woodDark, undefined, false);
      for (let j = 0; j < 2; j++) {
        const zz = -0.95 - j * 0.58;
        box([sx * (W - 0.08), 2.08, zz], [0.035, 0.3, 0.055], m.iron, undefined, false);
        cyl([sx * (W - 0.08), 1.78, zz], 0.2, 0.045, j ? k.copper : m.iron, [0, 0, Math.PI / 2], 0.2, 12);
      }
    }
    cyl([0, T - 0.2, -1.35], 0.015, 0.35, m.iron, undefined, 0.015, 5);
    box([0, T - 0.5, -1.35], [0.2, 0.26, 0.2], k.glow, undefined, false);
    box([0, T - 0.35, -1.35], [0.29, 0.06, 0.29], m.iron, undefined, false);
    box([0, T - 0.65, -1.35], [0.27, 0.05, 0.27], m.iron, undefined, false);

    return P;
  }, [D, T, W, k, m]);

  const signY = T + 0.48 - Math.sin(0.32) * 1.32 - 0.1;
  const signZ = -0.05 + Math.cos(0.32) * 1.32;
  return (
    <group name={"food-window-" + w.id}>
      <StaticMerge>{parts}</StaticMerge>
      <group position={[1.22, signY - 0.55, signZ]}>
        <Box p={[0, 0, 0]} s={[1.12, 0.66, 0.07]} m={m.woodDark} />
        <mesh position={[0, 0, 0.039]} material={signMat}>
          <planeGeometry args={[1.04, 0.58]} />
        </mesh>
        <mesh position={[0, 0, -0.039]} rotation={[0, Math.PI, 0]} material={signMat}>
          <planeGeometry args={[1.04, 0.58]} />
        </mesh>
      </group>
      <group position={[-1.25, 0, -2.45]} rotation={[0, 0.62, 0]}>
        <group ref={fire} position={[0, 0.2, 0.51]}>
          {[-0.2, 0, 0.2].map((x, i) => (
            <mesh key={i} position={[x, i === 1 ? 0.2 : 0.14, 0]} material={i === 1 ? k.flame : m.fire}>
              <coneGeometry args={[i === 1 ? 0.14 : 0.1, i === 1 ? 0.43 : 0.3, 6]} />
            </mesh>
          ))}
        </group>
      </group>
      <pointLight position={[0, T - 0.65, -1.25]} color="#ffc27a" intensity={5.5} distance={6.5} decay={1.4} />
    </group>
  );
}

function makeSign(text: string): THREE.Texture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 288;
  const g = c.getContext("2d")!;
  g.fillStyle = "#f0dfb8";
  g.fillRect(0, 0, 512, 288);
  // painted wooden boards behind the bowl
  g.strokeStyle = "rgba(120,80,40,.28)";
  g.lineWidth = 4;
  for (const y of [72, 144, 216]) {
    g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke();
  }
  g.strokeStyle = "#7a4a24";
  g.lineWidth = 12;
  g.strokeRect(6, 6, 500, 276);
  // steam
  g.strokeStyle = "#9a5a32";
  g.lineWidth = 11;
  g.lineCap = "round";
  for (const x of [135, 180, 225]) {
    g.beginPath();
    g.moveTo(x, 112);
    g.bezierCurveTo(x - 22, 88, x + 22, 70, x, 40);
    g.stroke();
  }
  // bowl
  g.fillStyle = "#e0a03a";
  g.beginPath(); g.ellipse(180, 126, 112, 25, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = "#b94b32";
  g.beginPath(); g.moveTo(65, 128);
  g.bezierCurveTo(75, 230, 120, 238, 180, 238);
  g.bezierCurveTo(240, 238, 285, 230, 295, 128);
  g.closePath(); g.fill();
  g.strokeStyle = "#5a2e18"; g.lineWidth = 9; g.stroke();
  g.fillStyle = "#5a2e18"; g.fillRect(140, 236, 80, 18);
  g.strokeStyle = "#f4e3bd"; g.lineWidth = 9;
  g.beginPath(); g.moveTo(91, 164); g.quadraticCurveTo(180, 188, 269, 164); g.stroke();
  // spoon
  g.strokeStyle = "#70431f"; g.lineWidth = 14;
  g.beginPath(); g.moveTo(240, 120); g.lineTo(315, 48); g.stroke();
  const words = text.split(" ");
  g.fillStyle = "#4e2e16";
  g.font = "bold 45px Georgia, serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  words.forEach((word, i) => g.fillText(word, 407, 144 + (i - (words.length - 1) / 2) * 52, 170));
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
  const plate = useRef<THREE.Group>(null);
  const bubble = useRef<THREE.Sprite>(null);
  const bubbleText = useRef("");
  const refs: FolkRefs = { root, torso, head, lArm, rArm, lFore, rFore, lHand, rHand, lLeg, rLeg, lShin, rShin, lBoot, rBoot };
  const spec = useMemo(
    () => folkSpec({ tunic: w.look.tunic, hair: w.look.hair, skin: w.look.skin, boots: "#4a3020", pants: "#4a3a2c", apron: w.look.apron, longHair: w.look.longHair }, "fw-" + w.id, false, "villager"),
    [w],
  );
  const anim = useRef({ x: 0, z: -0.95, yaw: 0, walk: 0, serveT: 9 });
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

    // Stations inside the house: counter, chopping table (right), stove (left).
    let tx = 0;
    let tz = -0.95;
    let face = 0; // yaw, 0 = toward customer (+z)
    const chopX = 0.78, chopZ = -1.83;
    const potX = -0.78, potZ = -1.83;
    if (act === "toKitchen" || act === "chop" || act === "plate") {
      tx = chopX;
      tz = chopZ;
      face = Math.PI - 0.62;
    } else if (act === "chop") {
      tx = chopX;
      tz = chopZ;
      face = Math.PI - 0.62;
    } else if (act === "stir" || act === "taste") {
      tx = potX;
      tz = potZ;
      face = -Math.PI + 0.62;
    } else if (act === "toCounter") {
      face = 0;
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
    // FolkRig faces -z; the animation yaw below measures from the customer's side (+z).
    g.rotation.y = a.yaw + Math.PI;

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
    let showPlate = false;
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
    } else if (!moving && act === "taste") {
      // lifts the spoon from the pot up to the mouth for a taste
      const lift = Math.min(1, u * 2.2);
      lax = F * 1.0;
      rax = F * (1.05 + 1.25 * lift);
      lfx = F * 0.6;
      rfx = F * (0.9 + 0.7 * lift);
      torsoX = 0.1 - 0.12 * lift;
      showSpoon = true;
    } else if (!moving && act === "plate") {
      lax = F * 0.9;
      rax = F * 0.85 + Math.abs(Math.sin(t * 4)) * 0.3 * F;
      lfx = F * 0.6;
      rfx = F * 0.5;
      torsoX = 0.2;
      showSpoon = true;
      showPlate = u > 0.35;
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
    if (plate.current) plate.current.visible = showPlate;
    const say = cookSay(act, v.dish);
    if (bubble.current) {
      bubble.current.visible = Boolean(say) && v.phase !== "none";
      if (bubble.current.visible && bubbleText.current !== say) {
        bubbleText.current = say;
        const tex = makeBubble(say);
        const mat = bubble.current.material as THREE.SpriteMaterial;
        mat.map?.dispose();
        mat.map = tex;
        mat.needsUpdate = true;
        bubble.current.scale.set(2.6, 0.65, 1);
      }
      bubble.current.position.set(a.x, 2.25 + Math.sin(t * 2) * 0.03, a.z);
    }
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
                </group>
              </group>
            </group>
            <group ref={rArm} position={[0.24, 0.41, 0]}>
              <group ref={rFore} position={[0, -0.28, 0.01]}>
                <group ref={rHand} position={[-0.006, -0.262, 0.035]}>
                  {/* Hand tools ride the new villager's right hand (FolkKeep); the old body group is hidden. */}
                </group>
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
                  <FolkKeep link={link} slot="rHand">
                    <group ref={knife} visible={false} position={[0, -0.08, 0.05]} rotation={[Math.PI / 2, 0, 0]}>
                      <mesh>
                        <boxGeometry args={[0.035, 0.06, 0.36]} />
                        <meshLambertMaterial color="#d8dce0" />
                      </mesh>
                      <mesh position={[0, 0, 0.24]}>
                        <boxGeometry args={[0.045, 0.05, 0.14]} />
                        <meshLambertMaterial color="#6a3e1e" />
                      </mesh>
                    </group>
                    <group ref={spoon} visible={false} position={[0, -0.06, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
                      <mesh position={[0, 0, 0.12]}>
                        <cylinderGeometry args={[0.02, 0.02, 0.36, 6]} />
                        <meshLambertMaterial color="#a8784a" />
                      </mesh>
                      <mesh position={[0, 0, 0.33]} scale={[1, 0.35, 1.35]}>
                        <sphereGeometry args={[0.055, 8, 6]} />
                        <meshLambertMaterial color="#a8784a" />
                      </mesh>
                    </group>
                  </FolkKeep>
      {/* folkSkip: hideOld() in folkRig hides every old mesh under the cook root, which hid this dish. */}
      <group ref={held} visible={false} position={[0, 1.0, -0.42]} userData={{ folkSkip: true }}>
        <Dish />
      </group>
      <sprite ref={bubble} visible={false} position={[0, 2.25, 0]} scale={[2.6, 0.65, 1]} userData={{ folkSkip: true }}>
        <spriteMaterial transparent depthWrite={false} />
      </sprite>
    </group>
  );
}

/** Which way arm rotation.x swings the arm forward. FolkRig faces -z? Checked in pictures; flip if needed. */
const ARM_FWD = 1;

/** Speech bubble texture with the cook's words. */
function makeBubble(text: string) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "rgba(255,248,230,0.95)";
  g.strokeStyle = "#6a3a14";
  g.lineWidth = 6;
  g.beginPath();
  g.roundRect(6, 6, 500, 100, 26);
  g.fill();
  g.stroke();
  g.fillStyle = "#3a2614";
  g.font = "bold 40px Georgia, serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, 256, 58, 480);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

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

function Window3D({ spot: base, m }: { spot: WindowSpot; m: Mats }) {
  const w = foodWindowById(base.id)!;
  const root = useRef<THREE.Group>(null);
  const dish = useRef<THREE.Group>(null);
  const plate = useRef<THREE.Group>(null);
  const spot = useMemo(() => {
    if (w.town !== "Oakstead") return base;
    const tall = houseTallOf(w.house);
    return { ...base, top: Math.min(3.15, 2.8 * tall) };
  }, [base, w]);
  const y = useMemo(() => spot.y ?? heightAt(spot.hx, spot.hz), [spot]);
  const cutter = useMemo(() => new HouseCutter(), []);
  const scan = useRef(-1);
  useEffect(() => () => cutter.dispose(), [cutter]);
  useFrame(({ scene, clock }) => {
    const g = root.current;
    if (!g) return;
    const near = Math.hypot(live.x - spot.x, live.z - spot.z) < 140;
    g.visible = !live.house && near;
    const v = viewOf(w.id);
    if (dish.current) dish.current.visible = v.phase === "ready";
    if (plate.current) {
      const { act, u } = cookActAt(v);
      plate.current.visible = act === "plate" && u > 0.35;
    }
    if (g.visible && (scan.current < 0 || clock.elapsedTime - scan.current > 0.6)) {
      scan.current = clock.elapsedTime;
      cutter.update(scene, g, spot);
    }
  });
  return (
    // The window is part of the house: never fade it away as camera clutter (the old counter vanished from the front).
    <group ref={root} name={"food-window-root-" + w.id} position={[spot.x, y, spot.z]} rotation={[0, spot.yaw, 0]} userData={{ noCamFade: true }}>
      <Bay m={m} w={w} spot={spot} />
      <Cook w={w} spot={spot} />
      <group ref={dish} position={[0, COUNTER_TOP + 0.06, 0.05]} visible={false}>
        <Dish />
      </group>
      {/* the dish being plated on the chopping table */}
      <group ref={plate} position={[1.25, 1.07, -2.45]} visible={false}>
        <Dish />
      </group>
      <Steam show={() => viewOf(w.id).phase === "ready"} x={0} y={COUNTER_TOP + 0.17} z={0.05} />
      <Steam show={() => viewOf(w.id).phase === "cooking"} x={-1.14} y={1.5} z={-2.5} />
    </group>
  );
}

const TALK_R = 2.6;

/**
 * Outside camera while the menu / lesson is open: off to one side and a little above, looking in through the
 * window so the hero, the cook and the kitchen all show. Gives the camera back when the panel closes.
 */
const foodCam = { on: false, cam: null as null | { x: number; y: number; z: number; lx: number; ly: number; lz: number } };
function updateFoodCam(spots: WindowSpot[]) {
  const o = fwUi.open;
  const s = o ? spots.find((q) => q.id === o.id) : undefined;
  if (!s || live.house) {
    if (foodCam.on && live.shotCam === foodCam.cam) live.shotCam = null;
    foodCam.on = false;
    return;
  }
  if (foodCam.on && live.shotCam && live.shotCam !== foodCam.cam) return; // something else took the camera
  const y = s.y ?? heightAt(s.hx, s.hz);
  const side = s.id === "alder-river" ? -1 : 1;
  const c = windowPoint(s, 3.1 * side, 5.6);
  const l = windowPoint(s, -0.2 * side, -1.3);
  const cam = { x: c.x, y: y + 2.9, z: c.z, lx: l.x, ly: y + 1.35, lz: l.z };
  foodCam.cam = cam;
  foodCam.on = true;
  live.shotCam = cam;
}


/** Interaction + collision each frame. */
export function stepFoodWindows() {
  settleOrders();
  const spots = windowSpots();
  const push = collideWindows(live.x, live.z);
  if (push && !live.house) {
    live.x = push.x;
    live.z = push.z;
  }
  updateFoodCam(spots);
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
