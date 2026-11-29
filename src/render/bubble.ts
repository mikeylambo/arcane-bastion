import * as THREE from "three";
import { PAL } from "./palette";

const MAX_TELE = 24, MAX_CRACK = 24;

const VERT = /* glsl */ `
varying vec3 vN; varying vec3 vW; varying vec3 vObj;
void main(){
  vObj = normalize(position);
  vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const FRAG = /* glsl */ `
uniform float uTime; uniform float uStasis; uniform float uHit; uniform float uFracture; uniform float uIntegrity;
uniform vec4 uTele[${MAX_TELE}]; uniform vec4 uCrack[${MAX_CRACK}]; uniform float uPattern;
uniform vec3 uViolet; uniform vec3 uGold; uniform vec3 uDanger; uniform vec3 uGreen;
varying vec3 vN; varying vec3 vW; varying vec3 vObj;
float hash(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
// Cellular edge distance: crack network seeded per direction.
float cells(vec3 p){
  vec3 i = floor(p); vec3 f = fract(p); float d1 = 8.0, d2 = 8.0;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){
    vec3 g = vec3(x,y,z); vec3 o = vec3(hash(i+g), hash(i+g+3.1), hash(i+g+7.7));
    float d = length(g + o - f); if(d<d1){ d2=d1; d1=d; } else if(d<d2) d2=d;
  }
  return d2 - d1;
}
void main(){
  vec3 V = normalize(cameraPosition - vW);
  vec3 N = normalize(vN);
  float facing = abs(dot(N, V));
  float fres = pow(1.0 - facing, 2.6);
  vec3 col = uViolet * (0.02 + fres * 0.62) + vec3(0.95,0.9,1.0) * pow(1.0 - facing, 8.0) * 0.45;
  // Faint latitude/longitude etching: the bubble is an instrument.
  float lat = asin(clamp(vObj.y,-1.0,1.0)); float lon = atan(vObj.x, vObj.z);
  float grid = max(smoothstep(0.985, 1.0, cos(lat*12.0)), smoothstep(0.992, 1.0, cos(lon*12.0)));
  col += uViolet * grid * 0.09 * (0.4 + fres);
  col = mix(col, col * vec3(0.7,0.85,1.0) + uGreen*0.04, uStasis);
  float alpha = 0.025 + fres * 0.55 + grid * 0.04;
  // Telegraphs: one per formation, magenta, pulsing with urgency. Pattern hatch in colorblind mode.
  for(int i=0;i<${MAX_TELE};i++){
    vec4 t = uTele[i]; if(t.w <= 0.0) continue;
    float d = dot(vObj, t.xyz);
    float r = mix(0.993, 0.978, t.w);
    float spot = smoothstep(r, r + 0.02, d);
    float ring = smoothstep(r - 0.006, r, d) * (1.0 - smoothstep(r, r + 0.01, d));
    float pulse = 0.6 + 0.4 * sin(uTime * (4.0 + t.w * 10.0));
    float hatch = mix(1.0, step(0.5, fract((vObj.x + vObj.y + vObj.z) * 40.0)), uPattern);
    col += uDanger * (spot * (0.2 + t.w * 0.9) * pulse * hatch + ring * 1.8);
    alpha = max(alpha, spot * (0.12 + t.w * 0.35) * hatch + ring * 0.8);
  }
  // Integrity cracks at each impact point.
  for(int i=0;i<${MAX_CRACK};i++){
    vec4 c = uCrack[i]; if(c.w <= 0.0) continue;
    float d = dot(vObj, c.xyz);
    float reach = smoothstep(0.86, 0.995, d);
    float e = 1.0 - smoothstep(0.0, 0.05, cells(vObj * 9.0 + c.xyz * 13.0));
    col += vec3(1.0,0.85,0.95) * e * reach * 1.6 * c.w;
    alpha = max(alpha, e * reach * 0.8 * c.w);
  }
  // Fracture: the crack network spreads across the whole skin.
  if (uFracture > 0.0){
    float e = 1.0 - smoothstep(0.0, 0.035 + uFracture*0.02, cells(vObj * 5.0));
    float spread = smoothstep(1.0 - uFracture * 2.2, 1.0, dot(vObj, normalize(vec3(0.3,1.0,0.2))) * 0.5 + 0.5);
    col += vec3(1.0,0.95,1.0) * e * spread * (2.5 + uFracture * 4.0);
    alpha = max(alpha, e * spread);
  }
  col += uDanger * uHit * fres * 2.0;
  // Low integrity: the glass runs warm and unsteady.
  float low = 1.0 - smoothstep(0.15, 0.45, uIntegrity);
  col += uDanger * low * fres * (0.3 + 0.3 * sin(uTime * 9.0));
  gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
}`;

const RING_FRAG = /* glsl */ `
uniform float uFill; uniform float uTime; uniform vec3 uGold; uniform vec3 uDanger; uniform float uHit;
varying vec2 vUv;
void main(){
  vec2 p = vUv * 2.0 - 1.0; float r = length(p);
  float a = atan(p.x, p.y); float t = (a / 6.2831853) + 0.5;
  float band = smoothstep(0.872, 0.88, r) * (1.0 - smoothstep(0.895, 0.903, r));
  float track = smoothstep(0.874, 0.88, r) * (1.0 - smoothstep(0.9, 0.906, r));
  float filled = step(1.0 - uFill, t);
  float ticks = step(0.92, fract(t * 50.0)) * smoothstep(0.93, 0.935, r) * (1.0 - smoothstep(0.95, 0.955, r));
  vec3 c = mix(uDanger, uGold, smoothstep(0.2, 0.6, uFill));
  vec3 col = c * band * filled * (0.75 + uHit * 2.0) + c * track * 0.08 + uGold * ticks * 0.18;
  float alpha = band * (filled * 0.8 + 0.1) + ticks * 0.2;
  gl_FragColor = vec4(col, alpha);
}`;

export class BubbleView {
  readonly mesh: THREE.Mesh;
  readonly back: THREE.Mesh;
  readonly ring: THREE.Mesh;
  readonly mat: THREE.ShaderMaterial;
  private readonly ringMat: THREE.ShaderMaterial;
  private tele = Array.from({ length: MAX_TELE }, () => new THREE.Vector4());
  private crack = Array.from({ length: MAX_CRACK }, () => new THREE.Vector4());
  hit = 0;

  constructor(parent: THREE.Object3D, shared: { uTime: { value: number }; uStasis: { value: number } }) {
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: shared.uTime, uStasis: shared.uStasis, uHit: { value: 0 }, uFracture: { value: 0 }, uIntegrity: { value: 1 }, uPattern: { value: 0 },
        uTele: { value: this.tele }, uCrack: { value: this.crack },
        uViolet: { value: new THREE.Color(PAL.violet) }, uGold: { value: new THREE.Color(PAL.gold) }, uDanger: { value: new THREE.Color(PAL.danger) }, uGreen: { value: new THREE.Color(PAL.green) }
      },
      vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.FrontSide, blending: THREE.NormalBlending
    });
    const geo = new THREE.SphereGeometry(1, 96, 64);
    this.mesh = new THREE.Mesh(geo, this.mat);
    this.mesh.renderOrder = 5;
    const backMat = this.mat.clone();
    backMat.side = THREE.BackSide; backMat.uniforms = this.mat.uniforms;
    this.back = new THREE.Mesh(geo, backMat);
    this.back.renderOrder = 1;
    this.ringMat = new THREE.ShaderMaterial({
      uniforms: { uFill: { value: 1 }, uTime: shared.uTime, uGold: { value: new THREE.Color(PAL.gold) }, uDanger: { value: new THREE.Color(PAL.danger) }, uHit: { value: 0 } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: RING_FRAG, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending
    });
    this.ring = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), this.ringMat);
    this.ring.renderOrder = 20;
    parent.add(this.back, this.mesh, this.ring);
  }

  setRadius(r: number): void { this.mesh.scale.setScalar(r); this.back.scale.setScalar(r); this.ring.scale.setScalar(r); }

  update(dt: number, camera: THREE.Camera, s: { integrity: number; telegraphs: Array<{ dir: { x: number; y: number; z: number }; urgency: number }>; cracks: Array<{ x: number; y: number; z: number }>; fracture: number; pattern: boolean }): void {
    const u = this.mat.uniforms;
    for (let i = 0; i < MAX_TELE; i++) {
      const t = s.telegraphs[i];
      if (t) this.tele[i].set(t.dir.x, t.dir.y, t.dir.z, 0.05 + t.urgency * 0.95); else this.tele[i].w = 0;
    }
    for (let i = 0; i < MAX_CRACK; i++) {
      const c = s.cracks[s.cracks.length - 1 - i];
      if (c) this.crack[i].set(c.x, c.y, c.z, 1 - i / (MAX_CRACK + 4)); else this.crack[i].w = 0;
    }
    this.hit = Math.max(0, this.hit - dt * 6);
    u.uHit.value = this.hit; u.uFracture.value = s.fracture; u.uIntegrity.value = s.integrity / 100; u.uPattern.value = s.pattern ? 1 : 0;
    this.ringMat.uniforms.uFill.value += (s.integrity / 100 - this.ringMat.uniforms.uFill.value) * Math.min(1, dt * 8);
    this.ringMat.uniforms.uHit.value = this.hit;
    this.ring.quaternion.copy(camera.quaternion);
    const vis = s.fracture < 0.75;
    this.mesh.visible = vis; this.back.visible = vis; this.ring.visible = vis && s.fracture <= 0;
  }
}
