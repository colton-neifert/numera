import * as THREE from "three";
import { atmo } from "./lush/atmo";
import { waterTime } from "./lush/water";

/**
 * NUM-172 (Kal: the water by Oakstead "is moving all weird"): the shared river shader drifts its ripple layers
 * diagonally in world coordinates, so on the east-west gorge river the pattern slid across the channel. This one
 * drifts every layer along the river (aFlow = +1 east, -1 west), slowly, and draws a soft broken foam line where
 * the water meets each bank.
 */
let mat: THREE.ShaderMaterial | null = null;

export function gorgeRiverMaterial() {
  if (mat) return mat;
  mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: true,
    fog: true,
    uniforms: {
      ...THREE.UniformsLib.fog,
      uTime: waterTime,
      uSunDir: { value: atmo.sunDir },
      uSunColor: { value: atmo.sunColor },
      uSky: { value: atmo.horizon },
      uZen: { value: atmo.zenith },
      uNight: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vW;
      varying float vEdge;
      varying float vFlow;
      attribute float aEdge;
      attribute float aFlow;
      #include <fog_pars_vertex>
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        float dir = aFlow < 0.0 ? -1.0 : 1.0;
        float wave = sin(w.x * 0.9 - dir * uTime * 0.9) * 0.025 + sin(w.x * 1.7 + w.z * 0.6 - dir * uTime * 1.3) * 0.012;
        w.y += wave * (1.0 - aEdge * 0.5);
        vW = w.xyz;
        vEdge = aEdge;
        vFlow = dir;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform vec3 uSky; uniform vec3 uZen; uniform float uNight;
      varying vec3 vW;
      varying float vEdge;
      varying float vFlow;
      #include <fog_pars_fragment>
      float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p){
        vec2 i = floor(p); vec2 f = fract(p); vec2 u = f*f*(3.0-2.0*f);
        return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
      }
      void main() {
        float dir = vFlow;
        vec2 p = vec2(vW.x - dir * uTime * 0.38, vW.z);
        float h0 = noise(p * vec2(0.45, 1.1)) * 0.6 + noise(p * vec2(1.1, 2.6) + vec2(3.1, 1.7)) * 0.4;
        vec2 q = vec2(vW.x * 1.6 - dir * uTime * 0.7, vW.z * 3.2);
        float f0 = noise(q);
        float fx = noise(q + vec2(0.17, 0.0)) - f0;
        float fz = noise(q + vec2(0.0, 0.17)) - f0;
        vec3 n = normalize(vec3((0.5 - h0) * 0.25 + fx * 0.3, 1.0, fz * 0.3));
        vec3 V = normalize(cameraPosition - vW);
        float cosV = max(dot(V, n), 0.0);
        float fres = 0.02 + 0.98 * pow(1.0 - cosV, 5.0);
        float shore = clamp(vEdge, 0.0, 1.0);
        float shallow = smoothstep(0.2, 0.95, shore);
        vec3 deep = vec3(0.03, 0.09, 0.1);
        vec3 shal = vec3(0.2, 0.22, 0.15);
        vec3 body = mix(deep, shal, shallow * 0.85);
        body *= 0.85 + 0.3 * h0;
        vec3 R = reflect(-V, n);
        vec3 sky = mix(uSky, uZen, clamp(R.y * 1.4, 0.0, 1.0));
        vec3 col = mix(body, sky, clamp(fres * 1.25, 0.0, 0.85));
        float spec = pow(max(dot(R, uSunDir), 0.0), 180.0);
        col += uSunColor * spec * 1.1;
        // Soft foam along the banks: a broken, drifting band that fades into the water and out at the edge.
        float fn = noise(vec2(vW.x * 0.8 - dir * uTime * 0.3, vW.z * 2.2)) * 0.65 + noise(vec2(vW.x * 2.1 - dir * uTime * 0.5, vW.z * 4.0)) * 0.35;
        float band = smoothstep(0.5, 0.78, shore) * (1.0 - smoothstep(0.9, 1.04, shore));
        float foam = band * smoothstep(0.38, 0.7, fn + shore * 0.15);
        vec3 foamCol = mix(vec3(0.86, 0.9, 0.88), vec3(0.45, 0.5, 0.55), uNight);
        col = mix(col, foamCol, foam * 0.55);
        vec3 nightBody = deep * 0.25;
        vec3 nsky = mix(vec3(dot(uSky, vec3(0.3, 0.5, 0.2))), uSky, 0.4) * 0.85;
        vec3 nightCol = mix(nightBody, nsky, clamp(fres * 1.4 + 0.05, 0.0, 0.9)) + vec3(0.75, 0.82, 1.0) * spec * 0.5;
        col = mix(col, nightCol, uNight * (1.0 - foam * 0.5));
        // Clear at the very edge so the ribbon melts into its bank instead of ending in a hard line.
        float alpha = mix(0.9, 0.1, smoothstep(0.45, 1.0, shore));
        alpha = max(alpha, max(fres * 0.9 * (1.0 - smoothstep(0.85, 1.0, shore)), foam * 0.6));
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
  (mat.defaultAttributeValues as Record<string, number[]>).aEdge = [0];
  (mat.defaultAttributeValues as Record<string, number[]>).aFlow = [1];
  return mat;
}
