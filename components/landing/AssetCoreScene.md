'use client';

import { useCallback, useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import \* as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { useAssetMode } from './AssetModeContext';
import type { AssetMode } from '../../lib/asset-modes';
import MotionMasterEngine, { type SpinnerTarget } from '../../lib/motion/motionMaster';
import { SovereignScrollDirector } from '../../lib/motion/sovereignScrollDirector';

const SPINNER_VARIANTS = {
home: { id: 'home', url: '/spinner/spinner-home.glb', scale: 0.95, lock: 'home' },
services: { id: 'services', url: '/spinner/spinner-services.glb', scale: 1, lock: 'services' },
about: { id: 'about', url: '/spinner/spinner-about.glb', scale: 1, lock: 'about' },
bronze: { id: 'bronze', url: '/spinner/spinner-bronze.glb', scale: 0.92, lock: 'contact' },
} as const;

const BASE_SPINNER_SCALE = 0.64;
const BACKDROP_COLOR = new THREE.Color('#0a0f16');
const SPINNER_EMERALD = new THREE.Color('#39ff14');
const SPINNER_BLOOM_STRENGTH = 0.42;
const SPINNER_BLOOM_RADIUS = 0.3;
const SPINNER_BLOOM_THRESHOLD = 1.35;

type SpinnerVariantId = keyof typeof SPINNER_VARIANTS;

interface SpinnerEntry {
id: SpinnerVariantId;
group: THREE.Group;
center: THREE.Vector3;
bottomY: number;
size: THREE.Vector3;
orbitSamples: Float32Array;
orbitOffset: number;
}

const PRIMARY_VARIANT: SpinnerVariantId = 'home';

const MODE_TO_LOCK: Record<AssetMode, SpinnerTarget> = {
crypto: 'home',
stocks: 'services',
real_estate: 'about',
gold: 'contact',
oil: 'services',
indices: 'home',
prediction: 'about',
};

const SECTION_MODE_MAP: { id: string; mode: AssetMode }[] = [
{ id: 'hero', mode: 'crypto' },
{ id: 'products', mode: 'stocks' },
{ id: 'real-estate', mode: 'real_estate' },
{ id: 'terminal', mode: 'indices' },
{ id: 'portfolio', mode: 'gold' },
{ id: 'security', mode: 'oil' },
{ id: 'faq', mode: 'prediction' },
{ id: 'cta', mode: 'crypto' },
];

interface ScrollOverride {
enabled: boolean;
progress: number;
velocity: number;
};

declare global {
interface Window {
\_\_TYCN_SCROLL_OVERRIDE?: ScrollOverride;
}
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const sampleSpinnerVertices = (root: THREE.Object3D, maxSamples: number) => {
root.updateWorldMatrix(true, false);
const rootInverse = root.matrixWorld.clone().invert();
let meshCount = 0;
root.traverse((child) => {
if (child instanceof THREE.Mesh) meshCount += 1;
});
const perMeshTarget = Math.max(1, Math.floor(maxSamples / Math.max(1, meshCount)));
const samples: number[] = [];
const scratch = new THREE.Vector3();
const meshToRoot = new THREE.Matrix4();
let sumX = 0;
let sumY = 0;
let sumZ = 0;
let count = 0;

root.traverse((child) => {
if (!(child instanceof THREE.Mesh)) return;
const geometry: unknown = child.geometry;
if (!(geometry instanceof THREE.BufferGeometry)) return;
const positions: unknown = geometry.getAttribute('position');
if (
!(
positions instanceof THREE.BufferAttribute ||
positions instanceof THREE.InterleavedBufferAttribute
)
) {
return;
}

      child.updateWorldMatrix(true, false);
      meshToRoot.multiplyMatrices(rootInverse, child.matrixWorld);
      const step = Math.max(1, Math.floor(positions.count / perMeshTarget));
      for (let i = 0; i < positions.count; i += step) {
         scratch.fromBufferAttribute(positions, i);
         scratch.applyMatrix4(meshToRoot);
         samples.push(scratch.x, scratch.y, scratch.z);
         sumX += scratch.x;
         sumY += scratch.y;
         sumZ += scratch.z;
         count += 1;
      }

});

const centroid =
count > 0 ? new THREE.Vector3(sumX / count, sumY / count, sumZ / count) : new THREE.Vector3();
return { centroid, samples: new Float32Array(samples) };
};

const normalizeSpinner = (root: THREE.Object3D) => {
const { centroid } = sampleSpinnerVertices(root, 2000);
for (const child of root.children) {
child.position.sub(centroid);
}
root.updateWorldMatrix(true, false);

const box = new THREE.Box3().setFromObject(root);
const size = box.getSize(new THREE.Vector3());
const yOffset = box.min.y;
if (Math.abs(yOffset) > 1e-4) root.position.y -= yOffset;
root.updateWorldMatrix(true, false);

const alignedBox = new THREE.Box3().setFromObject(root);
const alignedCenterWorld = alignedBox.getCenter(new THREE.Vector3());
const alignedCenter = root.worldToLocal(alignedCenterWorld);
const bottomY = alignedBox.min.y;
const { centroid: alignedCentroid, samples } = sampleSpinnerVertices(root, 2000);
const orbitOffset = Math.hypot(alignedCentroid.x, alignedCentroid.z);
return { center: alignedCenter, bottomY, size, orbitSamples: samples, orbitOffset };
};

const QUIET_LUXURY_POST = {
vignetteStrength: 0.72,
vignetteSoftness: 0.55,
grainStrength: 0.028,
chromaStrength: 0.0016,
} as const;

const QuietLuxuryPostShader = {
uniforms: {
tDiffuse: { value: null },
uVignetteStrength: { value: QUIET_LUXURY_POST.vignetteStrength },
uVignetteSoftness: { value: QUIET_LUXURY_POST.vignetteSoftness },
uGrainStrength: { value: QUIET_LUXURY_POST.grainStrength },
uChromaStrength: { value: QUIET_LUXURY_POST.chromaStrength },
},
vertexShader: `       varying vec2 vUv;
      void main() {
         vUv = uv;
         gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
   `,
fragmentShader: `
uniform sampler2D tDiffuse;
uniform float uVignetteStrength;
uniform float uVignetteSoftness;
uniform float uGrainStrength;
uniform float uChromaStrength;
varying vec2 vUv;

      float hash12(vec2 p) {
         vec3 p3 = fract(vec3(p.xyx) * 0.1031);
         p3 += dot(p3, p3.yzx + 33.33);
         return fract((p3.x + p3.y) * p3.z);
      }

      void main() {
         vec2 uv = vUv;

         // Subtle chromatic fringe (cinematic, not game-y).
         vec2 d = uv - 0.5;
         float r = length(d);
         vec2 n = r > 0.0001 ? (d / r) : vec2(0);
         vec2 ca = n * (uChromaStrength * r);
         vec4 colR = texture2D(tDiffuse, uv + ca);
         vec4 colG = texture2D(tDiffuse, uv);
         vec4 colB = texture2D(tDiffuse, uv - ca);
         vec4 color = vec4(colR.r, colG.g, colB.b, 1.0);

         // Vignette (soft, consistent haze impression).
         float vignette = smoothstep(uVignetteSoftness, 0.95, r);
         float vignetteMul = mix(1.0, 1.0 - uVignetteStrength, vignette);
         color.rgb *= vignetteMul;

         // Diagonal lift (matches canon banding/falloff without adding geometry).
         float diag = clamp((uv.x * 0.65 + uv.y * 0.35), 0.0, 1.0);
         color.rgb *= mix(0.96, 1.04, diag);

         // Subtle film grain (static per-pixel; avoids shimmer).
         float g = (hash12(uv * 1920.0) - 0.5) * uGrainStrength;
         color.rgb += g;

         gl_FragColor = color;
      }

`,
};

export default function AssetCoreScene() {
const containerRef = useRef<HTMLDivElement | null>(null);
const { activeMode, setActiveMode } = useAssetMode();
const activeModeRef = useRef<AssetMode>(activeMode);
const activeVariantRef = useRef<SpinnerVariantId>(PRIMARY_VARIANT);
const sovereignScrollRef = useRef<SovereignScrollDirector>(new SovereignScrollDirector());
const scrollLockYRef = useRef<number | null>(null);

const sceneRef = useRef<THREE.Scene | null>(null);
const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
const composerRef = useRef<EffectComposer | null>(null);
const entriesRef = useRef<Map<SpinnerVariantId, SpinnerEntry>>(new Map());
const animationRef = useRef<number | null>(null);
const scrollStateRef = useRef({ progress: 0, velocity: 0 });
const motionMasterRef = useRef<MotionMasterEngine | null>(null);
const reflectionEntriesRef = useRef<Map<SpinnerVariantId, THREE.Group>>(new Map());

const applyMode = useCallback((mode: AssetMode) => {
activeVariantRef.current = PRIMARY_VARIANT;
const lock = MODE_TO_LOCK[mode];
motionMasterRef.current?.setActiveVariant(PRIMARY_VARIANT);
motionMasterRef.current?.lockActiveVariant(lock);
}, []);

useEffect(() => {
const container = containerRef.current;
if (!container) return;

      const landingRoot = container.closest<HTMLElement>('.landing');
      if (landingRoot) {
         landingRoot.dataset['spinnerReady'] = '0';
      }

      gsap.registerPlugin(ScrollTrigger);

      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
      renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio, 2));
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.setClearColor('#0b0f14', 1);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.append(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(
         36,
         container.clientWidth / container.clientHeight,
         0.1,
         50
      );
      camera.position.set(0, 0.55, 2.35);
      scene.add(camera);

      // Studio product rig: cool key + teal rim + low fill, with broad area highlights.
      RectAreaLightUniformsLib.init();
      const ambient = new THREE.AmbientLight('#dbe6ff', 0.18);
      const key = new THREE.DirectionalLight('#eef4ff', 1.1);
      key.position.set(2.6, 3.4, 2.4);
      key.castShadow = true;
      key.shadow.mapSize.width = 2048;
      key.shadow.mapSize.height = 2048;

      const fill = new THREE.DirectionalLight('#9db4d6', 0.45);
      fill.position.set(-2.4, 1.6, -2.2);

      const rim = new THREE.DirectionalLight('#9ee9c2', 0.9);
      rim.position.set(-3.2, 1.8, 3.8);

      const keyArea = new THREE.RectAreaLight('#f3f8ff', 6, 3.6, 2.6);
      keyArea.position.set(2.4, 1.4, 1.8);
      keyArea.lookAt(0, 0.2, 0);

      const rimArea = new THREE.RectAreaLight('#b6ffd8', 3.2, 4.8, 1.6);
      rimArea.position.set(-2.4, 0.8, 3.2);
      rimArea.lookAt(0, 0.1, 0);

      scene.add(ambient, key, fill, rim, keyArea, rimArea);

      const composer = new EffectComposer(renderer);
      composer.setSize(container.clientWidth, container.clientHeight);
      const renderPass = new RenderPass(scene, camera);
      const bloomPass = new UnrealBloomPass(
         new THREE.Vector2(container.clientWidth, container.clientHeight),
         SPINNER_BLOOM_STRENGTH,
         SPINNER_BLOOM_RADIUS,
         SPINNER_BLOOM_THRESHOLD
      );
      const postPass = new ShaderPass(QuietLuxuryPostShader);
      composer.addPass(renderPass);
      composer.addPass(bloomPass);
      composer.addPass(postPass);
      composerRef.current = composer;

      const spinnerPivot = new THREE.Group();
      const spinnerSpin = new THREE.Group();
      spinnerSpin.name = 'spinnerSpin';
      spinnerPivot.add(spinnerSpin);
      scene.add(spinnerPivot);

      const reflectionPivot = new THREE.Group();
      reflectionPivot.name = 'spinnerReflection';
      reflectionPivot.scale.y = -1;
      reflectionPivot.position.y = -1.22;
      reflectionPivot.visible = true;
      spinnerPivot.add(reflectionPivot);

      // Soft contact patch (a deliberate, blurred "reflection read" vs. a noisy mirror floor).
      const contactCanvas = document.createElement('canvas');
      contactCanvas.width = 256;
      contactCanvas.height = 256;
      {
         const ctx = contactCanvas.getContext('2d');
         if (ctx === null) {
            throw new Error('Failed to acquire 2D canvas context for spinner contact patch.');
         }
         const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
         g.addColorStop(0, 'rgba(57,255,20,0.85)');
         g.addColorStop(0.25, 'rgba(57,255,20,0.35)');
         g.addColorStop(1, 'rgba(57,255,20,0)');
         ctx.fillStyle = g;
         ctx.fillRect(0, 0, 256, 256);
      }
      const contactTexture = new THREE.CanvasTexture(contactCanvas);
      contactTexture.colorSpace = THREE.SRGBColorSpace;
      const contactMesh = new THREE.Mesh(
         new THREE.PlaneGeometry(3.4, 3.4),
         new THREE.MeshBasicMaterial({
            map: contactTexture,
            transparent: true,
            opacity: 0.28,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
         })
      );
      contactMesh.rotation.x = -Math.PI / 2;
      contactMesh.position.y = -0.605;
      contactMesh.renderOrder = 1;
      scene.add(contactMesh);

      const motionMaster = new MotionMasterEngine({
         scene,
         camera,
         spinnerPivot,
         spinnerSpin,
      });
      motionMasterRef.current = motionMaster;

      sceneRef.current = scene;
      cameraRef.current = camera;
      rendererRef.current = renderer;

      const loader = new GLTFLoader();
      const dracoLoader = new DRACOLoader();
      dracoLoader.setDecoderPath('/draco/');
      dracoLoader.setDecoderConfig({ type: 'wasm' });
      loader.setDRACOLoader(dracoLoader);

      const entries = entriesRef.current;
      const reflectionEntries = reflectionEntriesRef.current;
      const loadVariant = async (variant: (typeof SPINNER_VARIANTS)[SpinnerVariantId]) => {
         const gltf = await loader.loadAsync(variant.url);
         const group = gltf.scene;
         group.scale.setScalar(variant.scale * BASE_SPINNER_SCALE);
         const { center, bottomY, size, orbitSamples, orbitOffset } = normalizeSpinner(group);
         group.traverse((child) => {
            if (child instanceof THREE.Mesh) {
               child.castShadow = true;
               child.receiveShadow = true;
               child.frustumCulled = false;
               const material: unknown = child.material;
               const applyMaterialTuning = (entry: THREE.Material) => {
                  if (
                     entry instanceof THREE.MeshStandardMaterial ||
                     entry instanceof THREE.MeshPhysicalMaterial
                  ) {
                     // Respect Blender-authored base color/textures; only enforce premium metal response.
                     entry.emissiveIntensity = Math.min(entry.emissiveIntensity, 0.5);
                     entry.metalness = Math.max(entry.metalness, 0.85);
                     entry.roughness = Math.min(entry.roughness, 0.22);
                     entry.envMapIntensity = Math.max(entry.envMapIntensity, 1.2);
                     if (entry instanceof THREE.MeshPhysicalMaterial) {
                        entry.clearcoat = Math.max(entry.clearcoat, 0.35);
                        entry.clearcoatRoughness = Math.min(entry.clearcoatRoughness, 0.12);
                     }
                  }
               };
               if (Array.isArray(material)) {
                  for (const entry of material) {
                     if (entry instanceof THREE.Material) {
                        applyMaterialTuning(entry);
                     }
                  }
               } else if (material instanceof THREE.Material) {
                  applyMaterialTuning(material);
               }
            }
         });
         group.visible = variant.id === activeVariantRef.current;
         spinnerSpin.add(group);

         const reflection = group.clone(true);
         reflection.visible = group.visible;
         reflection.traverse((child) => {
            if (child instanceof THREE.Mesh) {
               const reflectionMaterial = new THREE.MeshBasicMaterial({
                  color: SPINNER_EMERALD,
                  transparent: true,
                  opacity: 0.08,
                  blending: THREE.NormalBlending,
                  depthWrite: false,
               });
               child.material = reflectionMaterial;
               child.castShadow = false;
               child.receiveShadow = false;
            }
         });
         reflectionPivot.add(reflection);
         reflectionEntries.set(variant.id, reflection);

         entries.set(variant.id, {
            id: variant.id,
            group,
            center,
            bottomY,
            size,
            orbitSamples,
            orbitOffset,
         });
         motionMaster.registerVariant(variant.id, group, {
            center,
            bottomY,
            size,
            orbitSamples,
            orbitOffset,
         });
         applyMode(activeModeRef.current);
         if (landingRoot && variant.id === PRIMARY_VARIANT) {
            landingRoot.dataset['spinnerReady'] = '1';
         }
      };

      const activeVariant = SPINNER_VARIANTS[PRIMARY_VARIANT];
      loadVariant(activeVariant).catch((error: unknown) => {
         console.error('Failed to load primary spinner asset', error);
      });

      spinnerPivot.position.set(0, 0, 0);

      const hero = document.querySelector<HTMLElement>('#hero');
      const terminal = document.querySelector<HTMLElement>('#terminal');
      const realEstate = document.querySelector<HTMLElement>('#real-estate');
      const cta = document.querySelector<HTMLElement>('#cta');
      let pinTrigger: ScrollTrigger | null = null;

      if (hero) {
         pinTrigger = ScrollTrigger.create({
            trigger: hero,
            start: 'top top',
            endTrigger: cta ?? terminal ?? realEstate ?? hero,
            end: 'bottom top',
            pin: container,
            pinSpacing: false,
            scrub: true,
            onUpdate: (self) => {
               const progress = self.progress;
               const velocity = self.getVelocity();
               sovereignScrollRef.current.setPageScroll(progress, velocity);
            },
         });
      }

      const triggers: ScrollTrigger[] = [];
      for (const { id, mode } of SECTION_MODE_MAP) {
         const section = document.querySelector<HTMLElement>(`#${id}`);
         if (!section) continue;
         triggers.push(
            ScrollTrigger.create({
               trigger: section,
               start: 'top 60%',
               end: 'bottom 40%',
               onEnter: () => {
                  sovereignScrollRef.current.setActiveSection(id);
                  setActiveMode(mode);
               },
               onEnterBack: () => {
                  sovereignScrollRef.current.setActiveSection(id);
                  setActiveMode(mode);
               },
            })
         );
      }

      ScrollTrigger.refresh();

      const clock = new THREE.Clock();
      const textureLoader = new THREE.TextureLoader();
      const disposables: { dispose: () => void }[] = [];
      const floorDisposables: { dispose: () => void }[] = [contactTexture];

      const envMap = textureLoader.load('/images/environment-map.jpg');
      envMap.mapping = THREE.EquirectangularReflectionMapping;
      envMap.colorSpace = THREE.SRGBColorSpace;
      scene.environment = envMap;
      disposables.push(envMap);
      scene.fog = new THREE.Fog(new THREE.Color('#0b0f14'), 7.25, 28);
      scene.background = new THREE.Color('#0b0f14');

      const backdrop = new THREE.Mesh(
         new THREE.PlaneGeometry(36, 22),
         new THREE.MeshStandardMaterial({
            color: BACKDROP_COLOR,
            roughness: 0.7,
            metalness: 0,
            envMapIntensity: 0,
            side: THREE.DoubleSide,
         })
      );
      backdrop.position.set(0, 4, -10);
      backdrop.receiveShadow = false;
      backdrop.castShadow = false;
      scene.add(backdrop);
      disposables.push(backdrop.geometry, backdrop.material);

      const floorMesh = new THREE.Mesh(
         new THREE.PlaneGeometry(80, 80),
         new THREE.MeshStandardMaterial({
            color: new THREE.Color('#0a0c10'),
            roughness: 0.24,
            metalness: 0.2,
            envMapIntensity: 0.18,
         })
      );
      floorMesh.rotation.x = -Math.PI / 2;
      floorMesh.position.y = -0.61;
      floorMesh.receiveShadow = true;
      floorMesh.castShadow = false;
      scene.add(floorMesh);
      disposables.push(floorMesh.geometry, floorMesh.material);
      floorDisposables.push(contactMesh.geometry, contactMesh.material);

      const animate = () => {
         const delta = Math.min(clock.getDelta(), 0.02);
         const nowSec = clock.elapsedTime;
         const motionMaster = motionMasterRef.current;
         if (motionMaster) {
            const override = globalThis.window.__TYCN_SCROLL_OVERRIDE;
            let cameraProgress = scrollStateRef.current.progress;
            let spinnerProgress = scrollStateRef.current.progress;
            let spinnerOverride: { x: number; y: number; z: number } | null = null;
            if (override?.enabled === true) {
               scrollStateRef.current.progress = clamp(override.progress, 0, 1);
               scrollStateRef.current.velocity = override.velocity;
               cameraProgress = scrollStateRef.current.progress;
               spinnerProgress = scrollStateRef.current.progress;
               spinnerOverride = null;
               if (landingRoot) {
                  landingRoot.dataset['sovereignPhase'] = 'OVERRIDE';
                  landingRoot.dataset['sovereignLocked'] = '0';
                  landingRoot.dataset['sovereignSection'] = 'OVERRIDE';
               }
               scrollLockYRef.current = null;
            } else {
               const sovereign = sovereignScrollRef.current.getState();
               scrollStateRef.current.progress = sovereign.motionProgress;
               scrollStateRef.current.velocity = sovereign.motionVelocity;
               cameraProgress = sovereign.cameraProgress;
               spinnerProgress = sovereign.spinnerProgress;
               spinnerOverride = sovereign.spinnerOverride;
               if (landingRoot) {
                  landingRoot.dataset['sovereignPhase'] = sovereign.phase;
                  landingRoot.dataset['sovereignLocked'] = sovereign.scrollLocked ? '1' : '0';
                  landingRoot.dataset['sovereignSection'] = sovereign.activeSectionId;
               }
               if (sovereign.scrollLocked) {
                  scrollLockYRef.current ??= globalThis.scrollY;
               } else {
                  scrollLockYRef.current = null;
               }
            }
            motionMaster.setScrollState(scrollStateRef.current.progress, scrollStateRef.current.velocity, {
               cameraProgress,
               spinnerProgress,
               spinnerOverride,
            });
            const state = motionMaster.tick(delta, nowSec);
            if (landingRoot) {
               landingRoot.dataset['spinnerVisible'] = state.spinnerVisible ? '1' : '0';
               landingRoot.dataset['chaseGate'] = state.chaseGate.toFixed(2);
               landingRoot.dataset['cameraYaw'] = state.cameraYaw.toFixed(2);
               landingRoot.dataset['spinnerX'] = state.spinnerPosition.x.toFixed(4);
               landingRoot.dataset['spinnerY'] = state.spinnerPosition.y.toFixed(4);
               landingRoot.dataset['spinnerZ'] = state.spinnerPosition.z.toFixed(4);
            }

            for (const [variantId, entry] of entriesRef.current.entries()) {
               const reflection = reflectionEntries.get(variantId);
               if (reflection) reflection.visible = entry.group.visible;
            }
         }

         const activeComposer = composerRef.current;
         if (activeComposer) {
            activeComposer.render();
         } else {
            renderer.render(scene, camera);
         }
         animationRef.current = requestAnimationFrame(animate);
      };

      animationRef.current = requestAnimationFrame(animate);

      const handleWheel = (event: WheelEvent) => {
         const override = globalThis.window.__TYCN_SCROLL_OVERRIDE;
         if (override?.enabled === true) return;

         const shouldLock = sovereignScrollRef.current.onWheel(event.deltaY, performance.now());
         if (!shouldLock) {
            scrollLockYRef.current = null;
            return;
         }

         scrollLockYRef.current ??= globalThis.scrollY;
         const lockY = scrollLockYRef.current ?? 0;
         event.preventDefault();
         event.stopPropagation();
         if (globalThis.scrollY !== lockY) {
            globalThis.scrollTo({ top: lockY, left: 0, behavior: 'auto' });
         }
      };

      const handleScroll = () => {
         const override = globalThis.window.__TYCN_SCROLL_OVERRIDE;
         if (override?.enabled === true) return;
         const sovereign = sovereignScrollRef.current.getState();
         if (!sovereign.scrollLocked) return;

         scrollLockYRef.current ??= globalThis.scrollY;
         const lockY = scrollLockYRef.current ?? 0;
         if (globalThis.scrollY !== lockY) {
            globalThis.scrollTo({ top: lockY, left: 0, behavior: 'auto' });
         }
      };

      const handleResize = () => {
         if (!containerRef.current || !rendererRef.current || !cameraRef.current) return;
         const { clientWidth, clientHeight } = containerRef.current;
         rendererRef.current.setSize(clientWidth, clientHeight);
         composerRef.current?.setSize(clientWidth, clientHeight);
         bloomPass.setSize(clientWidth, clientHeight);
         cameraRef.current.aspect = clientWidth / clientHeight;
         cameraRef.current.updateProjectionMatrix();
      };

      globalThis.addEventListener('resize', handleResize);
      globalThis.addEventListener('wheel', handleWheel, { passive: false });
      globalThis.addEventListener('scroll', handleScroll, { passive: true });

      return () => {
         if (landingRoot) {
            landingRoot.dataset['spinnerReady'] = '0';
         }
         if (pinTrigger) pinTrigger.kill();
         for (const trigger of triggers) {
            trigger.kill();
         }
         ScrollTrigger.refresh();
         globalThis.removeEventListener('resize', handleResize);
         globalThis.removeEventListener('wheel', handleWheel);
         globalThis.removeEventListener('scroll', handleScroll);
         if (animationRef.current !== null) {
            cancelAnimationFrame(animationRef.current);
         }
         if (motionMasterRef.current) {
            motionMasterRef.current.dispose();
            motionMasterRef.current = null;
         }
         for (const entry of entries.values()) {
            entry.group.traverse((child) => {
               if (child instanceof THREE.Mesh) {
                  const geometry: unknown = child.geometry;
                  if (geometry instanceof THREE.BufferGeometry) {
                     geometry.dispose();
                  }
                  const material: unknown = child.material;
                  if (Array.isArray(material)) {
                     for (const entry of material) {
                        if (entry instanceof THREE.Material) {
                           entry.dispose();
                        }
                     }
                  } else if (material instanceof THREE.Material) {
                     material.dispose();
                  }
               }
            });
         }
         reflectionPivot.traverse((child) => {
            if (child instanceof THREE.Mesh) {
               const geometry: unknown = child.geometry;
               if (geometry instanceof THREE.BufferGeometry) geometry.dispose();
               const material: unknown = child.material;
               if (material instanceof THREE.Material) material.dispose();
            }
         });
         for (const disposable of disposables) {
            disposable.dispose();
         }
         for (const disposable of floorDisposables) {
            disposable.dispose();
         }
         bloomPass.dispose();
         postPass.dispose();
         composerRef.current?.dispose();
         composerRef.current = null;
         renderer.dispose();
         renderer.domElement.remove();
         dracoLoader.dispose();
         entries.clear();
         reflectionEntries.clear();
         scene.clear();
      };

}, [applyMode, setActiveMode]);

useEffect(() => {
activeModeRef.current = activeMode;
applyMode(activeMode);
}, [activeMode, applyMode]);

return <div className="asset-core" ref={containerRef} aria-hidden="true" />;
}
