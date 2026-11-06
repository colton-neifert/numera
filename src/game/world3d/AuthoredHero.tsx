import { useEffect, useLayoutEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import type { RefObject } from "react";
import {
  FireSword,
  HeroBomb,
  HeroBoom,
  HeroPole,
  HeroShield,
  HeroSling,
  HeroSword,
  IceSword,
  ThrowKnife,
} from "./heroes";
import { HookModel } from "./hookshot";
import { GroundBlob } from "./mats";

/** Original flat-faceted mesh, articulated by the game's existing Humanoid. */
type GroupRef = RefObject<THREE.Group | null>;
type MeshRef = RefObject<THREE.Mesh | null>;
type Props = {
  refs: {
    standLift: GroupRef;
    root: GroupRef;
    bodyLift: GroupRef;
    torso: GroupRef;
    chest: GroupRef;
    blob: GroupRef;
    head: GroupRef;
    hairSwing: GroupRef;
    lArm: GroupRef;
    rArm: GroupRef;
    lFore: GroupRef;
    rFore: GroupRef;
    lHand: GroupRef;
    rHand: GroupRef;
    lLeg: GroupRef;
    rLeg: GroupRef;
    lShin: GroupRef;
    rShin: GroupRef;
    lBoot: GroupRef;
    rBoot: GroupRef;
    blade: GroupRef;
  };
  legacy: {
    axe: GroupRef;
    bow: GroupRef;
    sling: GroupRef;
    boom: GroupRef;
    bomb: GroupRef;
    pole: GroupRef;
    bottle: GroupRef;
    hook: GroupRef;
    shield: GroupRef;
    shieldUp: GroupRef;
    sheath: GroupRef;
    flute: GroupRef;
    rock: MeshRef;
    nocked: GroupRef;
    strA: MeshRef;
    strB: MeshRef;
    bottleIn: RefObject<(THREE.Object3D | null)[]>;
  };
};
const JOINTS = [
  "torso",
  "head",
  "armL",
  "armR",
  "foreL",
  "foreR",
  "handL",
  "handR",
  "thighL",
  "thighR",
  "shinL",
  "shinR",
  "bootL",
  "bootR",
] as const;
type Joint = (typeof JOINTS)[number];
type JointRef = keyof Props["refs"];
const ATTACH: readonly [Joint, JointRef][] = [
  ["torso", "torso"],
  ["head", "head"],
  ["armL", "lArm"],
  ["armR", "rArm"],
  ["foreL", "lFore"],
  ["foreR", "rFore"],
  ["handL", "lHand"],
  ["handR", "rHand"],
  ["thighL", "lLeg"],
  ["thighR", "rLeg"],
  ["shinL", "lShin"],
  ["shinR", "rShin"],
  ["bootL", "lBoot"],
  ["bootR", "rBoot"],
];

export function AuthoredHeroPart({ refs, legacy }: Props) {
  const { scene } = useGLTF("/game/hero-authored.glb");
  const parts = useMemo(() => {
    const out = new Map<Joint, THREE.Group>();
    const groups = scene.children.filter((o) => JOINTS.includes(o.name as Joint));
    for (const joint of groups) {
      const g = new THREE.Group();
      for (const child of joint.children) {
        const o = child.clone(true);
        o.position.set(0, 0, 0);
        o.quaternion.identity();
        o.scale.set(1, 1, 1);
        o.traverse((n) => {
          const m = n as THREE.Mesh;
          if (!m.isMesh) return;
          m.material = new THREE.MeshLambertMaterial({
            vertexColors: true,
            flatShading: true,
            side: THREE.DoubleSide,
          });
          m.castShadow = true;
          m.receiveShadow = true;
          m.frustumCulled = false;
        });
        g.add(o);
      }
      out.set(joint.name as Joint, g);
    }
    return out;
  }, [scene]);
  useLayoutEffect(() => {
    const attached: THREE.Object3D[] = [];
    for (const [joint, ref] of ATTACH) {
      const target = refs[ref].current,
        part = parts.get(joint);
      if (target && part) {
        target.add(part);
        attached.push(part);
      }
    }
    return () => {
      for (const p of attached) p.removeFromParent();
      for (const p of parts.values())
        p.traverse((o) => {
          if (o instanceof THREE.Mesh)
            (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
        });
    };
  }, [parts, refs]);

  return (
    <group ref={refs.standLift} position={[0, 0.12, 0]}>
      <group ref={refs.root} scale={1.1}>
        <group ref={refs.blob}>
          <GroundBlob radius={0.42} opacity={0.32} y={0.02} />
        </group>
        <group ref={refs.bodyLift} position={[0, 0.04, 0]}>
          <group ref={refs.torso} name="heroTorso" position={[0, 0.56, 0]}>
            <group ref={refs.chest} name="heroChest" />
            <mesh position={[0, 0.57, 0.015]} castShadow>
              <cylinderGeometry args={[0.06, 0.073, 0.18, 8]} />
              <meshLambertMaterial color="#f1bd91" flatShading />
            </mesh>
            <group ref={refs.head} name="heroHead" scale={[0.78, 0.95, 0.82]}>
              <group ref={refs.hairSwing}>
                <HeroFlute ref={legacy.flute} />
              </group>
            </group>
            {[-1, 1].map((sd) => {
              const arm = sd < 0 ? refs.lArm : refs.rArm;
              const fore = sd < 0 ? refs.lFore : refs.rFore;
              const hand = sd < 0 ? refs.lHand : refs.rHand;
              return (
                <group
                  key={sd}
                  ref={arm}
                  name={`heroArm${sd < 0 ? "L" : "R"}`}
                  position={[sd * 0.285, 0.43, 0.03]}
                >
                  <group
                    ref={fore}
                    name={`heroFore${sd < 0 ? "L" : "R"}`}
                    position={[0, -0.295, 0.01]}
                  >
                    <LegacyShield ref={legacy.shieldUp} />
                    <group
                      ref={hand}
                      name={`heroHand${sd < 0 ? "L" : "R"}`}
                      position={[sd * -0.008, -0.262, 0.025]}
                    >
                      {sd < 0 ? (
                        <mesh ref={legacy.rock} visible={false}>
                          <dodecahedronGeometry args={[0.1, 0]} />
                          <meshLambertMaterial color="#7a7468" />
                        </mesh>
                      ) : (
                        <HeldEquipment refs={refs} legacy={legacy} />
                      )}
                    </group>
                  </group>
                </group>
              );
            })}
            <group ref={legacy.shield} visible={false} position={[0, 0.24, 0.22]} scale={0.65}>
              <HeroShield />
            </group>
            <group
              ref={legacy.sheath}
              visible={false}
              position={[0.14, 0.21, 0.22]}
              rotation={[-0.2, 0, -0.65]}
            >
              <mesh position={[0, -0.16, 0]} castShadow>
                <boxGeometry args={[0.055, 0.55, 0.09]} />
                <meshLambertMaterial color="#4a3220" />
              </mesh>
            </group>
          </group>
          {[-1, 1].map((sd) => (
            <group
              key={sd}
              ref={sd < 0 ? refs.lLeg : refs.rLeg}
              name={`heroLeg${sd < 0 ? "L" : "R"}`}
              position={[sd * 0.14, 0.52, 0]}
            >
              <group ref={sd < 0 ? refs.lShin : refs.rShin} position={[0, -0.32, 0]}>
                <group ref={sd < 0 ? refs.lBoot : refs.rBoot} position={[0, -0.33, -0.02]} />
              </group>
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}

function HeldEquipment({ refs, legacy }: Props) {
  return (
    <>
      <group ref={legacy.axe} visible={false} position={[0, -0.06, 0]}>
        <mesh position={[0, -0.27, 0]}>
          <cylinderGeometry args={[0.024, 0.024, 0.55, 6]} />
          <meshLambertMaterial color="#6a4a28" />
        </mesh>
      </group>
      <LegacyBow ref={legacy.bow} arrowRef={legacy.nocked} strA={legacy.strA} strB={legacy.strB} />
      <group ref={legacy.sling} visible={false} position={[0, -0.06, 0]}>
        <HeroSling scale={0.75} />
      </group>
      <group ref={legacy.boom} visible={false}>
        <HeroBoom scale={0.6} />
      </group>
      <group ref={legacy.bomb} visible={false}>
        <HeroBomb scale={0.85} />
      </group>
      <group ref={legacy.pole} visible={false}>
        <HeroPole />
      </group>
      <group ref={legacy.bottle} visible={false}>
        <Bottle bottleIn={legacy.bottleIn} />
      </group>
      <group ref={legacy.hook} visible={false} rotation={[1.2, 0, 0]}>
        <HookModel />
        <group name="heroHookTip" position={[0, 0.245, 0]} />
      </group>
      <group
        ref={refs.blade}
        name="heroBlade"
        visible={false}
        position={[-0.006, -0.055, -0.02]}
        rotation={[1.15, 0.05, 0.08]}
        scale={0.72}
      >
        <group name="steel">
          <HeroSword />
        </group>
        <group name="fire">
          <FireSword />
        </group>
        <group name="ice">
          <IceSword />
        </group>
        <group name="knife">
          <ThrowKnife />
        </group>
      </group>
    </>
  );
}

function LegacyShield({ ref }: { ref: GroupRef }) {
  return (
    <group
      ref={ref}
      visible={false}
      name="heroShieldUp"
      position={[-0.019, -0.161, 0.073]}
      rotation={[0.38, -0.045, 1.8]}
      scale={0.7}
    >
      <HeroShield burnable />
    </group>
  );
}
function HeroFlute({ ref }: { ref: GroupRef }) {
  return (
    <group
      ref={ref}
      name="heroFlute"
      visible={false}
      position={[0.03, 0.68 / 0.95, -0.27 / 0.82]}
      rotation={[0, -0.16, Math.PI / 2]}
    >
      <mesh>
        <cylinderGeometry args={[0.016, 0.013, 0.5, 8]} />
        <meshLambertMaterial color="#d8c48a" />
      </mesh>
    </group>
  );
}
function Bottle({ bottleIn }: { bottleIn: Props["legacy"]["bottleIn"] }) {
  return (
    <>
      <mesh>
        <cylinderGeometry args={[0.043, 0.045, 0.11, 8]} />
        <meshLambertMaterial color="#9dc5b1" transparent opacity={0.65} />
      </mesh>
      <group
        ref={(m) => {
          bottleIn.current[0] = m;
        }}
      />
      <mesh
        ref={(m) => {
          bottleIn.current[1] = m;
        }}
        visible={false}
      >
        <sphereGeometry args={[0.025, 8, 6]} />
        <meshBasicMaterial color="#ff3f71" />
      </mesh>
      <mesh
        ref={(m) => {
          bottleIn.current[2] = m;
        }}
        visible={false}
        scale={[1, 0.45, 0.35]}
      >
        <sphereGeometry args={[0.036, 8, 6]} />
        <meshLambertMaterial color="#f08d30" />
      </mesh>
      <mesh
        ref={(m) => {
          bottleIn.current[3] = m;
        }}
        visible={false}
      >
        <meshLambertMaterial color="#e0a040" transparent opacity={0.8} />
      </mesh>
    </>
  );
}
function LegacyBow({
  ref,
  arrowRef,
  strA,
  strB,
}: {
  ref: GroupRef;
  arrowRef: GroupRef;
  strA: MeshRef;
  strB: MeshRef;
}) {
  return (
    <group
      ref={ref}
      visible={false}
      position={[0.03, -0.07, -0.015]}
      rotation={[Math.PI / 2, 0, 0.4]}
    >
      <group position={[0.28, 0, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.28, 0.02, 4, 12, Math.PI]} />
          <meshLambertMaterial color="#6a4a28" />
        </mesh>
      </group>
      <group ref={arrowRef}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.008, 0.008, 0.55, 5]} />
          <meshLambertMaterial color="#c4a06a" />
        </mesh>
      </group>
      <mesh ref={strA}>
        <cylinderGeometry args={[0.004, 0.004, 1, 4]} />
        <meshLambertMaterial color="#e8dcc4" />
      </mesh>
      <mesh ref={strB}>
        <cylinderGeometry args={[0.004, 0.004, 1, 4]} />
        <meshLambertMaterial color="#e8dcc4" />
      </mesh>
    </group>
  );
}
useGLTF.preload("/game/hero-authored.glb");
