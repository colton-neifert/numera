import * as THREE from "three";
import { atmo } from "./lush/atmo";
import { waterTime, waterNight } from "./lush/water";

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
      uNight: waterNight,
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vW;
      varying vec2 vJoin;
      varying float vEdge;
      varying float vFlow;
      varying float vEnd;
      attribute float aEdge;
      attribute float aEnd;
      attribute vec2 aJoin;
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
        vEnd = aEnd;
        vJoin = aJoin;
        vec4 mvPosition = viewMatrix * w;
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSunColor; uniform vec3 uSky; uniform vec3 uZen; uniform float uNight;
      varying vec3 vW;
      varying vec2 vJoin;
      varying float vEdge;
      varying float vFlow;
      varying float vEnd;
      #include <fog_pars_fragment>
      float gorgeEdgeAt(float q) {
          if (q < 0.2) return mix(0.0, 0.05, q / 0.2);
          if (q < 0.45) return mix(0.05, 0.22, (q - 0.2) / 0.25);
          if (q < 0.7) return mix(0.22, 0.5, (q - 0.45) / 0.25);
          if (q < 0.9) return mix(0.5, 0.82, (q - 0.7) / 0.2);
          return mix(0.82, 1.0, clamp((q - 0.9) / 0.14, 0.0, 1.0));
        }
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
        // NUM-172: where the vale river crosses, the gorge has no banks. Remove its pale shore lines there so
        // the two waters form one surface, and let the remaining banks curve into the vale.
        float valeX = 70.0 + (vW.z + 268.0) * (22.0 / 72.0);
        float valeD = abs(vW.x - valeX) * 0.9565;
        float shore = clamp(vEdge, 0.0, 1.0);
        float matchVale = 0.0;
        if (vJoin.y > 0.001) {
          float dz = abs(vW.z + 289.0);
          float gq = dz / max(vJoin.x, 0.001);
          float vq = valeD / 3.5;
          float kk = 0.30;
          float hh = max(kk - abs(gq - vq), 0.0) / kk;
          float uq = max(0.0, min(gq, vq) - hh * hh * kk * 0.25);
          // The vale ribbon takes over seven metres from the gorge centre.
          bool shared = dz <= 7.2 && vW.x >= 55.0 && vW.x <= 74.0;
          float joinedQ = shared ? uq : gq;
          if (joinedQ > 1.04) discard;
          shore = mix(shore, gorgeEdgeAt(joinedQ), vJoin.y);
          if (shared) matchVale = smoothstep(3.0, 6.8, dz);
        }
        float shallow = smoothstep(0.2, 0.95, shore);
        vec3 deep = vec3(0.03, 0.09, 0.1);
        vec3 shal = vec3(0.2, 0.22, 0.15);
        vec3 body = mix(deep, shal, shallow * 0.85);
        body *= 0.85 + 0.3 * h0;
        vec3 R = reflect(-V, n);
        vec3 sky = mix(uSky, uZen, clamp(R.y * 1.4, 0.0, 1.0));
        // NUM-172: the old sky mirror and sun highlight turned into big cream blotches (sun glare broken up by
        // leaf shadows) near the camera. Keep only a soft sky tint and small sparkles.
        vec3 col = mix(body, sky, clamp(fres * 0.45, 0.0, 0.32));
        float spec = pow(max(dot(R, uSunDir), 0.0), 260.0);
        float sparkle = smoothstep(0.55, 0.8, noise(vec2(vW.x * 3.1 - dir * uTime * 0.5, vW.z * 3.1)));
        col += uSunColor * spec * (0.12 + 0.28 * sparkle);
        // Soft foam along the banks: a broken, drifting band that fades into the water and out at the edge.
        float fn = noise(vec2(vW.x * 0.8 - dir * uTime * 0.3, vW.z * 2.2)) * 0.65 + noise(vec2(vW.x * 2.1 - dir * uTime * 0.5, vW.z * 4.0)) * 0.35;
        // Narrow, even rim: a thin soft line right at the bank instead of a wide patchy band.
        float band = smoothstep(0.74, 0.88, shore) * (1.0 - smoothstep(0.95, 1.04, shore));
        float foam = band * (0.55 + 0.45 * smoothstep(0.35, 0.7, fn + shore * 0.15));
        vec3 foamCol = mix(vec3(0.86, 0.9, 0.88), vec3(0.12, 0.15, 0.19), uNight);
        vec3 nightBody = deep * 0.25;
        vec3 nsky = mix(vec3(dot(uSky, vec3(0.3, 0.5, 0.2))), uSky, 0.4) * 0.85;
        vec3 nightCol = mix(nightBody, nsky, clamp(fres * 1.4 + 0.05, 0.0, 0.9)) + vec3(0.75, 0.82, 1.0) * spec * 0.5;
        col = mix(col, nightCol, uNight);
        col = mix(col, foamCol, foam * 0.32 * (1.0 - matchVale));
        // Clear at the very edge so the ribbon melts into its bank instead of ending in a hard line.
        // Stay opaque further toward the bank so the pale bed does not show as a wide sandy rim.
        float alpha = mix(0.94, 0.12, smoothstep(0.78, 1.0, shore));
        alpha = max(alpha, max(fres * 0.5 * (1.0 - smoothstep(0.85, 1.0, shore)), foam * 0.5));
        float valeAlpha = max(mix(0.93, 0.14, smoothstep(0.32, 1.0, shore)), fres * 0.9 * (1.0 - smoothstep(0.85, 1.0, shore)));
        alpha = mix(alpha, valeAlpha, matchVale);
        alpha *= 1.0 - 0.85 * clamp(vEnd, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `,
  });
  (mat.defaultAttributeValues as Record<string, number[]>).aEdge = [0];
  (mat.defaultAttributeValues as Record<string, number[]>).aFlow = [1];
  (mat.defaultAttributeValues as Record<string, number[]>).aEnd = [0];
  return mat;
}
