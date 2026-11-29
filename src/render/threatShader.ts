import * as THREE from "three";

/** Shared emissive glyph shader for every enemy family; one material instance per family (one shader each). */
export function glyphMaterial(color: string, accent: string, shared: { uTime: { value: number }; uStasis: { value: number } }, opts: { dark?: boolean; pattern?: number } = {}): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uStasis: shared.uStasis, uColor: { value: new THREE.Color(color) }, uAccent: { value: new THREE.Color(accent) }, uDark: { value: opts.dark ? 1 : 0 }, uPattern: { value: opts.pattern ?? 0 } },
    vertexShader: /* glsl */ `
      attribute float aFlash; attribute float aSpawn; attribute float aSeed;
      varying vec3 vN; varying vec3 vV; varying vec3 vObj; varying float vFlash; varying float vSpawn; varying float vSeed;
      void main(){
        vObj = position; vFlash = aFlash; vSpawn = aSpawn; vSeed = aSeed;
        vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vV = cameraPosition - w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform vec3 uColor; uniform vec3 uAccent; uniform float uDark; uniform float uPattern;
      varying vec3 vN; varying vec3 vV; varying vec3 vObj; varying float vFlash; varying float vSpawn; varying float vSeed;
      void main(){
        vec3 N = normalize(vN); vec3 V = normalize(vV);
        float fres = pow(1.0 - abs(dot(N, V)), 2.0);
        // Glyph linework: banded runes that crawl across the surface.
        vec3 p = vObj * 3.2 + vSeed * 7.0;
        float g1 = abs(sin(p.x * 2.1 + uTime * 1.3) * sin(p.y * 2.7 - uTime * 0.7));
        float g2 = abs(sin((p.x + p.z) * 3.3 + uTime * 0.9));
        float glyph = smoothstep(0.92, 1.0, max(g1, g2 * 0.97));
        float facets = pow(max(0.0, dot(N, normalize(vec3(0.4, 0.8, 0.5)))), 3.0);
        vec3 base = uColor * (0.18 + facets * 0.25);
        vec3 col = mix(base, vec3(0.012, 0.008, 0.02), uDark);
        col += uColor * fres * (1.6 + uDark * 0.6);
        col += uAccent * glyph * (1.4 + uDark * 1.0);
        // Colorblind/pattern mode: hard stripes give each family a texture as well as a hue.
        if (uPattern > 0.5) col += uAccent * step(0.8, fract((vObj.y + vObj.x) * 6.0)) * 0.5;
        col = mix(col, uAccent * 1.3 + 0.3, vFlash * 0.7);
        float a = smoothstep(0.0, 1.0, vSpawn);
        gl_FragColor = vec4(col * (0.4 + 0.6 * a), 1.0);
      }`
  });
}
