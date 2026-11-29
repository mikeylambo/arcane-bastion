import * as THREE from "three";
import { createLook, createPalette, type LookKit } from "@slu/web-shell/look/three";
import { tunables } from "@slu/web-shell/tuning";
import { LOOK_TOKENS, PAL } from "./palette";

export interface Stage {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  look: LookKit;
  /** Global shader uniforms shared by every Bastion material. */
  uniforms: { uTime: { value: number }; uStasis: { value: number }; uDesat: { value: number } };
  resize(): void;
}

export function createStage(canvas: HTMLCanvasElement): Stage {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance", alpha: false });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(new THREE.Color(PAL.voidDeep), 1);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(PAL.voidDeep);
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, 0.05, 2000);
  camera.position.set(0, 2, 9);

  const palette = createPalette(LOOK_TOKENS, tunables, "bastion.palette");
  const look = createLook({ renderer, scene, camera, registry: tunables, palette, particles: 4096 });
  // GDD §11: ACES, UnrealBloom threshold 0.8, FXAA; anti-targets: noise grain, flashes over 30%.
  tunables.applyValues("look.post", {
    bloom: true, bloomThreshold: 0.8, bloomStrength: 0.95, bloomRadius: 0.55, grain: false, aa: "fxaa",
    grade: true, saturation: 1.05, lift: 0.0, gain: 1.02, vignette: true, vignetteAmount: 0.5, vignetteSoftness: 0.6, chromatic: false, edges: false
  });

  scene.add(new THREE.AmbientLight(0x6b4fa8, 0.5));
  const key = new THREE.DirectionalLight(0xfff0dd, 1.6); key.position.set(3, 5, 4); scene.add(key);
  const rim = new THREE.DirectionalLight(0xa35cff, 2.2); rim.position.set(-4, 2, -5); scene.add(rim);
  const fill = new THREE.PointLight(0x57ff91, 0.6, 6); fill.position.set(0.5, 0.4, 0.6); scene.add(fill);

  const uniforms = { uTime: { value: 0 }, uStasis: { value: 0 }, uDesat: { value: 0 } };
  const resize = () => {
    const w = canvas.clientWidth || window.innerWidth, h = canvas.clientHeight || window.innerHeight;
    look.resize(w, h, Math.min(window.devicePixelRatio || 1, 2));
  };
  resize();
  return { renderer, scene, camera, look, uniforms, resize };
}

/** Shared GLSL: desaturation toward a cool violet luminance, used for the Stasis grade on world materials. */
export const DESAT_GLSL = /* glsl */ `
vec3 bastionDesat(vec3 c, float amount){ float l = dot(c, vec3(0.2126,0.7152,0.0722)); return mix(c, vec3(l*0.92, l*0.9, l*1.08), amount); }
`;
