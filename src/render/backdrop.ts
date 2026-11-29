import * as THREE from "three";

/** The infinite dark study-room void: a slow violet nebula, far dust and drifting glyph motes. */
export class Backdrop {
  readonly group = new THREE.Group();
  private dust: THREE.Points;
  private sky: THREE.Mesh;
  constructor(shared: { uTime: { value: number }; uStasis: { value: number } }) {
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 32), new THREE.ShaderMaterial({
      uniforms: { uTime: shared.uTime, uStasis: shared.uStasis, uTint: { value: new THREE.Color("#a35cff") }, uIntensity: { value: 1 } },
      vertexShader: "varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: /* glsl */ `uniform float uTime; uniform float uStasis; uniform vec3 uTint; uniform float uIntensity; varying vec3 vD;
        float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7))) * 43758.5453); }
        float n(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
        float fbm(vec3 p){ float a = 0.5, s = 0.0; for(int i=0;i<5;i++){ s += a*n(p); p*=2.03; a*=0.5; } return s; }
        void main(){
          vec3 d = normalize(vD);
          float neb = fbm(d * 2.2 + vec3(0.0, uTime * 0.004, 0.0));
          float neb2 = fbm(d * 5.0 - vec3(uTime * 0.003));
          vec3 col = vec3(0.006, 0.004, 0.014);
          col += uTint * pow(neb, 3.2) * 0.22 * uIntensity;
          col += vec3(0.25,0.1,0.45) * pow(neb2, 4.0) * 0.12 * uIntensity;
          float star = step(0.9975, h(floor(d * 380.0))); col += vec3(0.9,0.85,1.0) * star * 0.5;
          float l = dot(col, vec3(0.3,0.59,0.11)); col = mix(col, vec3(l*0.9,l*0.95,l*1.15), uStasis*0.6);
          gl_FragColor = vec4(col, 1.0);
        }`,
      side: THREE.BackSide, depthWrite: false, depthTest: false
    }));
    this.sky.renderOrder = -10;
    const n = 1400;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const r = 20 + Math.random() * 160; const v = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize().multiplyScalar(r); pos.set([v.x, v.y, v.z], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.dust = new THREE.Points(g, new THREE.PointsMaterial({ color: new THREE.Color("#8f6cd8"), size: 0.18, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.group.add(this.sky, this.dust);
  }
  follow(p: THREE.Vector3): void { this.sky.position.copy(p); }
  update(dt: number): void { this.dust.rotation.y += dt * 0.006; this.dust.rotation.x += dt * 0.002; }
  tint(hex: string, intensity: number): void { const u = (this.sky.material as THREE.ShaderMaterial).uniforms; u.uTint.value.set(hex); u.uIntensity.value = intensity; }
}
