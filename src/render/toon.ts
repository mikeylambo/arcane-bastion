import * as THREE from "three";
import { DESAT_GLSL } from "./scene";

let gradient: THREE.DataTexture | null = null;
function gradientMap(): THREE.DataTexture {
  if (gradient) return gradient;
  const data = new Uint8Array([60, 60, 60, 255, 150, 150, 150, 255, 255, 255, 255, 255]);
  gradient = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  gradient.minFilter = THREE.NearestFilter; gradient.magFilter = THREE.NearestFilter; gradient.needsUpdate = true;
  return gradient;
}

/** Toon material with a violet rim light and the shared Stasis desaturation. */
export function toon(color: string, shared: { uStasis: { value: number } }, opts: { emissive?: string; emissiveIntensity?: number; rim?: string; rimPower?: number } = {}): THREE.MeshToonMaterial {
  const m = new THREE.MeshToonMaterial({ color: new THREE.Color(color), gradientMap: gradientMap(), emissive: new THREE.Color(opts.emissive ?? "#000000"), emissiveIntensity: opts.emissiveIntensity ?? 1 });
  const rimColor = new THREE.Color(opts.rim ?? "#b98bff");
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uStasis = shared.uStasis;
    sh.uniforms.uRim = { value: rimColor };
    sh.uniforms.uRimPow = { value: opts.rimPower ?? 2.4 };
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform float uStasis; uniform vec3 uRim; uniform float uRimPow;\n${DESAT_GLSL}`)
      .replace("#include <dithering_fragment>", `
        float rimF = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), uRimPow);
        gl_FragColor.rgb += uRim * rimF * 0.9;
        gl_FragColor.rgb = bastionDesat(gl_FragColor.rgb, uStasis * 0.6);
        #include <dithering_fragment>`);
  };
  return m;
}
