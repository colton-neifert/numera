// NUM-211: all ten worn-dirt trails in one mesh, and a few solid yard objects.
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { CELL, sampleH } from "./lush/grid";
import { GROUND } from "./lush/palette";
import { OAK_FOOTPATHS, OAK_FOOTPATH_HALF, OAK_YARDS } from "./oakScatterPaths";

type P = { x: number; z: number };
type Q = P & { across: number; along: number };

const ACROSS = [-1, -0.65, -0.3, 0.3, 0.65, 1];
const SIDE_ALPHA = [0, 0.62, 0.94, 0.94, 0.62, 0];

/** Keep the part of a polygon on the inner side of one directed edge. */
function clip(poly: P[], a: P, b: P, sign: number): P[] {
  const out: P[] = [];
  const side = (p: P) => sign * ((b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x));
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i]!, q = poly[(i + 1) % poly.length]!;
    const sp = side(p), sq = side(q);
    if (sp >= -1e-9) out.push(p);
    if ((sp > 1e-9 && sq < -1e-9) || (sp < -1e-9 && sq > 1e-9)) {
      const t = sp / (sp - sq);
      out.push({ x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t });
    }
  }
  return out;
}

/** Position inside a strip quad: 00, 10, 11, 01 (across, along). */
function coords(p: P, q: P[]) {
  let u = 0.5, v = 0.5;
  for (let i = 0; i < 8; i++) {
    const [a, b, c, d] = q as [P, P, P, P];
    const x = (1-u)*(1-v)*a.x + u*(1-v)*b.x + u*v*c.x + (1-u)*v*d.x - p.x;
    const z = (1-u)*(1-v)*a.z + u*(1-v)*b.z + u*v*c.z + (1-u)*v*d.z - p.z;
    const xu = (1-v)*(b.x-a.x) + v*(c.x-d.x), xv = (1-u)*(d.x-a.x) + u*(c.x-b.x);
    const zu = (1-v)*(b.z-a.z) + v*(c.z-d.z), zv = (1-u)*(d.z-a.z) + u*(c.z-b.z);
    const det = xu*zv - xv*zu;
    if (Math.abs(det) < 1e-10) break;
    const du = (x*zv - z*xv) / det, dv = (xu*z - zu*x) / det;
    u -= du; v -= dv;
    if (Math.abs(du) + Math.abs(dv) < 1e-6) break;
  }
  return { u: Math.max(0, Math.min(1, u)), v: Math.max(0, Math.min(1, v)) };
}

/** Cut the trails out of the rendered terrain triangles, so they follow every fold of the ground. */
export function oakTrailGeometry() {
  const pos: number[] = [], nor: number[] = [], col: number[] = [];
  const base = GROUND.dirt.clone();
  for (const path of OAK_FOOTPATHS) {
    const pts: P[] = path.pts.map(([x, z]) => ({ x, z }));
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i-1]! + Math.hypot(pts[i]!.x-pts[i-1]!.x, pts[i]!.z-pts[i-1]!.z));
    const total = cum[cum.length-1]!;
    // Tuck the first few centimetres under the bottom step.
    const first = pts[0]!, second = pts[1]!;
    const fl = Math.hypot(second.x-first.x, second.z-first.z) || 1;
    pts[0] = { x: first.x - (second.x-first.x)/fl*0.2, z: first.z - (second.z-first.z)/fl*0.2 };
    const rows: Q[][] = pts.map((p, i) => {
      const a = pts[Math.max(0, i-1)]!, b = pts[Math.min(pts.length-1, i+1)]!;
      const l = Math.hypot(b.x-a.x, b.z-a.z) || 1;
      const nx = -(b.z-a.z)/l, nz = (b.x-a.x)/l;
      const along = cum[i]!/total;
      const half = (OAK_FOOTPATH_HALF + 0.08*Math.sin(along*11 + first.x)) * (1 - 0.28*along*along);
      return ACROSS.map(v => ({ x: p.x+nx*half*v, z: p.z+nz*half*v, across: v, along }));
    });
    for (let i=0;i<rows.length-1;i++) for(let j=0;j<ACROSS.length-1;j++) {
      const quad: Q[] = [rows[i]![j]!, rows[i]![j+1]!, rows[i+1]![j+1]!, rows[i+1]![j]!];
      let area=0;
      for(let k=0;k<4;k++){const a=quad[k]!,b=quad[(k+1)%4]!;area+=a.x*b.z-b.x*a.z;}
      const sign=area>=0?1:-1;
      const minX=Math.min(...quad.map(p=>p.x)),maxX=Math.max(...quad.map(p=>p.x));
      const minZ=Math.min(...quad.map(p=>p.z)),maxZ=Math.max(...quad.map(p=>p.z));
      for(let ix=Math.floor(minX/CELL);ix<=Math.floor(maxX/CELL);ix++)
        for(let iz=Math.floor(minZ/CELL);iz<=Math.floor(maxZ/CELL);iz++){
          const x0=ix*CELL,z0=iz*CELL,x1=x0+CELL,z1=z0+CELL;
          const A={x:x0,z:z0},B={x:x1,z:z0},C={x:x0,z:z1},D={x:x1,z:z1};
          for(const tri of [[A,B,C],[B,D,C]]){
            let poly:P[]=tri;
            for(let k=0;k<4&&poly.length>=3;k++)poly=clip(poly,quad[k]!,quad[(k+1)%4]!,sign);
            if(poly.length<3)continue;
            const ys=tri.map(p=>sampleH(p.x,p.z));
            const [a,b,c]=tri as [P,P,P];
            const ux=b.x-a.x,uz=b.z-a.z,uy=ys[1]!-ys[0]!;
            const vx=c.x-a.x,vz=c.z-a.z,vy=ys[2]!-ys[0]!;
            const n=new THREE.Vector3(uy*vz-uz*vy,uz*vx-ux*vz,ux*vy-uy*vx).normalize();
            if(n.y<0)n.negate();
            for(let k=1;k<poly.length-1;k++){
              const t=[poly[0]!,poly[k]!,poly[k+1]!];
              const cr=(t[1]!.z-t[0]!.z)*(t[2]!.x-t[0]!.x)-(t[1]!.x-t[0]!.x)*(t[2]!.z-t[0]!.z);
              if(Math.abs(cr)<1e-8)continue;
              if(cr<0){const tmp=t[1]!;t[1]=t[2]!;t[2]=tmp;}
              for(const p of t){
                const uv=coords(p,quad);
                const along=quad[0]!.along+(quad[3]!.along-quad[0]!.along)*uv.v;
                const f=Math.max(0,Math.min(1,(along-.55)/.45));
                const fade=1-f*f*(3-2*f);
                const alpha=(SIDE_ALPHA[j]!+(SIDE_ALPHA[j+1]!-SIDE_ALPHA[j]!)*uv.u)*fade;
                const shade=.94+.06*Math.sin(p.x*2.1+Math.sin(p.z*1.7)*2);
                pos.push(p.x,sampleH(p.x,p.z)+.025,p.z);
                nor.push(n.x,n.y,n.z);
                col.push(base.r*shade,base.g*shade,base.b*shade,alpha);
              }
            }
          }
        }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute("normal",new THREE.Float32BufferAttribute(nor,3));
  g.setAttribute("color",new THREE.Float32BufferAttribute(col,4));
  g.computeBoundingSphere();
  return g;
}

export function OakScatterTrails(){
  const geometry=useMemo(()=>oakTrailGeometry(),[]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return <mesh name="oakstead-scatter-trails" geometry={geometry} receiveShadow renderOrder={1}>
    <meshStandardMaterial vertexColors transparent depthWrite={false} roughness={1} polygonOffset polygonOffsetFactor={-1} polygonOffsetUnits={-2}/>
  </mesh>;
}

export function OakScatterYards(){
  return <>{OAK_YARDS.map(y=>{
    const sink=y.y-y.low+.35;
    return <group key={y.house} position={[y.x,y.y,y.z]} rotation={[0,y.yaw,0]}>
      {y.kind==="woodpile"?<>
        <mesh position={[0,(.16-sink)/2,0]} castShadow receiveShadow>
          <boxGeometry args={[1.7,.16+sink,.96]}/>
          <meshStandardMaterial color="#4a301c" roughness={.88}/>
        </mesh>
        {[4,3,2].flatMap((n,row)=>Array.from({length:n},(_,i)=>{
          const x=(i-(n-1)/2)*.36,yy=.3+row*.3;
          return <group key={row+"-"+i} position={[x,yy,0]} rotation={[Math.PI/2,0,0]}>
            <mesh castShadow receiveShadow><cylinderGeometry args={[.18,.18,.88,9]}/><meshStandardMaterial color="#6e4a2c" roughness={.88}/></mesh>
            {[-1,1].map(s=><mesh key={s} position={[0,s*.443,0]} castShadow receiveShadow><cylinderGeometry args={[.145,.145,.012,9]}/><meshStandardMaterial color="#c9a472" roughness={.88}/></mesh>)}
          </group>;
        }))}
      </>:<>
        <mesh position={[0,(1-sink)/2,0]} castShadow receiveShadow>
          <cylinderGeometry args={[.4,.4,1+sink,12]}/>
          <meshStandardMaterial color="#4a301c" roughness={.88}/>
          {/* Base extends below the grass on the downhill side. */}
        </mesh>
        <mesh position={[0,.52,0]} scale={[1,1,1]} castShadow receiveShadow>
          <cylinderGeometry args={[.43,.43,.94,12]}/>
          <meshStandardMaterial color="#8a5a36" roughness={.88}/>
        </mesh>
        <mesh position={[0,1,0]} castShadow receiveShadow><cylinderGeometry args={[.36,.4,.04,12]}/><meshStandardMaterial color="#a57c50" roughness={.88}/></mesh>
        {[.16,.5,.86].map(h=><mesh key={h} position={[0,h,0]} castShadow receiveShadow><cylinderGeometry args={[.45,.45,.07,12]}/><meshStandardMaterial color="#4e4840" roughness={.88}/></mesh>)}
      </>}
    </group>;
  })}</>;
}
