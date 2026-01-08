'use client';

import { useCallback, useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import { useAssetMode } from './AssetModeContext';
import type { AssetMode } from '../../lib/asset-modes';
import { SovereignScrollDirector } from '../../lib/motion/sovereignScrollDirector';
import { SparksSystem } from '../../lib/motion/sovereignSparksSystem';

const SPINNER_VARIANTS = {
   home: { id: 'home', url: '/spinner/spinner-home.glb', scale: 0.95 },
   services: { id: 'services', url: '/spinner/spinner-services.glb', scale: 1 },
   about: { id: 'about', url: '/spinner/spinner-about.glb', scale: 1 },
   bronze: { id: 'bronze', url: '/spinner/spinner-bronze.glb', scale: 0.92 },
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
   sphereRadius: number;
}

const PRIMARY_VARIANT: SpinnerVariantId = 'home';

const SECTION_MODE_MAP: { id: string; mode: AssetMode }[] = [
   { id: 'top', mode: 'crypto' },
   { id: 'crypto', mode: 'crypto' },
   { id: 'commodities', mode: 'gold' },
   { id: 'stocks', mode: 'stocks' },
   { id: 'real-estate', mode: 'real_estate' },
   { id: 'one-click', mode: 'prediction' },
];

declare global {
   interface Window {
      __TYCN_LANDING_CAPTURE?: {
         scrollProgress: number;
         scrollVelocity: number;
         timelineTime: number;
         spinner: {
            ndcX: number;
            ndcY: number;
            ndcRadiusY: number;
            distance: number;
            forwardDistance: number;
            orbitRadius: number;
            orbitMaxRadius: number;
            orbitPivot: number;
            orbitMesh: number;
            visible: boolean;
            offscreenLeft?: boolean;
            offscreenRight?: boolean;
         };
         camera: {
            fov: number;
            aspect: number;
            focusX: number;
            focusY: number;
            yaw: number;
            pitch: number;
            position: { x: number; y: number; z: number };
            phase: 'INTRO' | 'FRONT' | 'LEFT';
         };
         choreo?: string;
      };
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
   const yOffset = box.min.y;
   if (Math.abs(yOffset) > 1e-4) root.position.y -= yOffset;
   root.updateWorldMatrix(true, false);

   const alignedBox = new THREE.Box3().setFromObject(root);
   const alignedCenterWorld = alignedBox.getCenter(new THREE.Vector3());
   const alignedCenter = root.worldToLocal(alignedCenterWorld);
   const alignedSize = alignedBox.getSize(new THREE.Vector3());
   const bottomY = alignedBox.min.y;
   const sphereRadius = alignedSize.length() * 0.5;
   return { center: alignedCenter, bottomY, size: alignedSize, sphereRadius };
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
      uMotionBlurStrength: { value: 0 },
   },
   vertexShader: `
      varying vec2 vUv;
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
      uniform float uMotionBlurStrength;
      varying vec2 vUv;

      float hash12(vec2 p) {
         vec3 p3 = fract(vec3(p.xyx) * 0.1031);
         p3 += dot(p3, p3.yzx + 33.33);
         return fract((p3.x + p3.y) * p3.z);
      }

      void main() {
         vec2 uv = vUv;

         float motionBlur = clamp(uMotionBlurStrength, 0.0, 1.0);
         vec4 base = texture2D(tDiffuse, uv);
         if (motionBlur > 0.001) {
            float o = 0.0026 * motionBlur;
            vec4 accum = vec4(0.0);
            accum += base * 0.26;
            accum += texture2D(tDiffuse, uv + vec2(o, 0.0)) * 0.19;
            accum += texture2D(tDiffuse, uv - vec2(o, 0.0)) * 0.19;
            accum += texture2D(tDiffuse, uv + vec2(o * 2.0, 0.0)) * 0.18;
            accum += texture2D(tDiffuse, uv - vec2(o * 2.0, 0.0)) * 0.18;
            base = mix(base, accum, motionBlur * 0.85);
         }

         // Subtle chromatic fringe (cinematic, not game-y).
         vec2 d = uv - 0.5;
         float r = length(d);
         vec2 n = r > 0.0001 ? (d / r) : vec2(0);
         vec2 ca = n * (uChromaStrength * r);
         vec4 colR = texture2D(tDiffuse, uv + ca);
         vec4 colG = base;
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

const DEG2RAD = Math.PI / 180;
const cameraForward = new THREE.Vector3();
const captureDelta = new THREE.Vector3();
const captureNdc = new THREE.Vector3();
const captureCenterWorld = new THREE.Vector3();
const previousSpinnerPosition = new THREE.Vector3();
const spinnerVelocity = new THREE.Vector3();
const sparksFlow = new THREE.Vector3();

export default function AssetCoreScene() {
   const containerRef = useRef<HTMLDivElement | null>(null);
   const { activeMode, setActiveMode } = useAssetMode();
   const activeModeRef = useRef<AssetMode>(activeMode);
   const activeVariantRef = useRef<SpinnerVariantId>(PRIMARY_VARIANT);
   const sovereignRef = useRef<SovereignScrollDirector>(new SovereignScrollDirector());
   const scrollLockYRef = useRef<number | null>(null);

   const sceneRef = useRef<THREE.Scene | null>(null);
   const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
   const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
   const composerRef = useRef<EffectComposer | null>(null);
   const entriesRef = useRef<Map<SpinnerVariantId, SpinnerEntry>>(new Map());
   const animationRef = useRef<number | null>(null);

   const applyMode = useCallback((mode: AssetMode) => {
      // Keep variant swapping deterministic; the sovereign director controls motion, not selection.
      activeVariantRef.current = PRIMARY_VARIANT;
      activeModeRef.current = mode;
      for (const [id, entry] of entriesRef.current.entries()) {
         entry.group.visible = id === activeVariantRef.current;
      }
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
         58,
         container.clientWidth / container.clientHeight,
         0.1,
         60
      );
      camera.position.set(0, 4, 12);
      scene.add(camera);

      RectAreaLightUniformsLib.init();
      // Corporate = clean, slightly cooler and brighter
      const ambient = new THREE.AmbientLight('#e6ecfc', 0.4);
      const key = new THREE.DirectionalLight('#ffffff', 1.4);
      key.position.set(2.6, 3.4, 2.4);
      key.castShadow = true;
      key.shadow.mapSize.width = 2048;
      key.shadow.mapSize.height = 2048;

      const fill = new THREE.DirectionalLight('#b3c3e6', 0.6);
      fill.position.set(-2.4, 1.6, -2.2);

      const rim = new THREE.DirectionalLight('#a6eccf', 1.0);
      rim.position.set(-3.2, 1.8, 3.8);

      const keyArea = new THREE.RectAreaLight('#ffffff', 8, 3.6, 2.6);
      keyArea.position.set(2.4, 1.4, 1.8);
      keyArea.lookAt(0, 0.2, 0);

      const rimArea = new THREE.RectAreaLight('#c2ffd0', 4.0, 4.8, 1.6);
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
      let previousYaw = 6;
      let hasPreviousSpinnerPosition = false;
      let captureOrbitMaxRadius = 0;

      const spinnerPivot = new THREE.Group();
      const spinnerSpin = new THREE.Group();
      spinnerPivot.add(spinnerSpin);
      scene.add(spinnerPivot);

      const reflectionPivot = new THREE.Group();
      reflectionPivot.scale.y = -1;
      reflectionPivot.position.y = -1.22;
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

      const sparks = new SparksSystem({
         count: 120,
         emissionRate: 16,
         shotIntervalMin: 0.1,
         shotIntervalMax: 0.24,
         origin: new THREE.Vector3(0, -0.02, 0),
         hue: 0.32,
         speedMin: 8,
         speedMax: 14,
         liftMin: 0.14,
         liftMax: 0.32,
         lifeMin: 2,
         lifeMax: 3.6,
         drag: 0.035,
         gravity: 0.22,
      });
      sparks.attach(scene);

      const burstSparks = new SparksSystem({
         count: 365,
         emissionRate: 0,
         shotIntervalMin: 999,
         shotIntervalMax: 999,
         origin: new THREE.Vector3(0, -0.02, 0),
         hue: 0.32,
         speedMin: 10,
         speedMax: 18,
         liftMin: 0.18,
         liftMax: 0.42,
         lifeMin: 1.4,
         lifeMax: 2.4,
         drag: 0.028,
         gravity: 0.26,
      });
      burstSparks.group.visible = false;
      burstSparks.attach(scene);

      const entries = entriesRef.current;
      const loader = new GLTFLoader();
      const dracoLoader = new DRACOLoader();
      dracoLoader.setDecoderPath('/draco/');
      dracoLoader.setDecoderConfig({ type: 'wasm' });
      loader.setDRACOLoader(dracoLoader);

      const loadVariant = async (variant: (typeof SPINNER_VARIANTS)[SpinnerVariantId]) => {
         const gltf = await loader.loadAsync(variant.url);
         const group = gltf.scene;
         group.scale.setScalar(variant.scale * BASE_SPINNER_SCALE);
         const { center, bottomY, size, sphereRadius } = normalizeSpinner(group);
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
               child.material = new THREE.MeshBasicMaterial({
                  color: SPINNER_EMERALD,
                  transparent: true,
                  opacity: 0.08,
                  blending: THREE.NormalBlending,
                  depthWrite: false,
               });
               child.castShadow = false;
               child.receiveShadow = false;
            }
         });
         reflectionPivot.add(reflection);

         entries.set(variant.id, {
            id: variant.id,
            group,
            center,
            bottomY,
            size,
            sphereRadius,
         });
         applyMode(activeModeRef.current);

         if (landingRoot && variant.id === PRIMARY_VARIANT) {
            landingRoot.dataset['spinnerReady'] = '1';
         }
      };

      loadVariant(SPINNER_VARIANTS[PRIMARY_VARIANT]).catch((error: unknown) => {
         console.error('Failed to load primary spinner asset', error);
      });

      const hero = document.querySelector<HTMLElement>('#top'); // WAS #hero
      const oneClick = document.querySelector<HTMLElement>('#one-click'); // For scroll end
      let pinTrigger: ScrollTrigger | null = null;

      if (hero) {
         pinTrigger = ScrollTrigger.create({
            trigger: hero,
            start: 'top top',
            endTrigger: oneClick ?? hero,
            end: 'bottom top',
            pin: container,
            pinSpacing: false,
            scrub: true,
            onUpdate: (self) => {
               sovereignRef.current.setPageScroll(self.progress, self.getVelocity());
            },
         });
      }

      const sectionTriggers: ScrollTrigger[] = [];
      for (const { id, mode } of SECTION_MODE_MAP) {
         const section = document.querySelector<HTMLElement>(`#${id}`);
         if (!section) continue;
         // Adjust offset for correct trigger timing
         const start = id === 'one-click' ? 'top 60%' : 'top top';
         const end = 'bottom top';
         sectionTriggers.push(
            ScrollTrigger.create({
               trigger: section,
               start,
               end,
               onEnter: () => {
                  sovereignRef.current.setActiveSection(id);
                  setActiveMode(mode);
               },
               onEnterBack: () => {
                  sovereignRef.current.setActiveSection(id);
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


      // Clean Light Mode Background using Solid Color
      // Matches the CSS --color-bg (Soft Paper/Grey)
      const STUDIO_BG = new THREE.Color('#f2f4f7');
      scene.fog = new THREE.Fog(STUDIO_BG, 12, 45);
      scene.background = STUDIO_BG;

      const backdrop = new THREE.Mesh(
         new THREE.PlaneGeometry(60, 40),
         new THREE.MeshStandardMaterial({
            color: STUDIO_BG,
            roughness: 1,
            metalness: 0,
            side: THREE.BackSide,
         })
      );
      // Position backdrop to fill the view but sit behind the spinner
      backdrop.position.set(0, 5, -15);
      scene.add(backdrop);
      disposables.push(backdrop.geometry, backdrop.material);

      const floorMesh = new THREE.Mesh(
         new THREE.PlaneGeometry(80, 80),
         new THREE.MeshStandardMaterial({
            color: STUDIO_BG,
            roughness: 0.1, // Slightly polished floor
            metalness: 0.05,
            envMapIntensity: 0.6,
         })
      );
      floorMesh.rotation.x = -Math.PI / 2;
      floorMesh.position.y = -0.61;
      floorMesh.receiveShadow = true;
      floorMesh.castShadow = false;
      scene.add(floorMesh);
      disposables.push(floorMesh.geometry, floorMesh.material);
      floorDisposables.push(contactMesh.geometry, contactMesh.material);

      sceneRef.current = scene;
      cameraRef.current = camera;
      rendererRef.current = renderer;

      const animate = () => {
         const delta = Math.min(clock.getDelta(), 0.02);
         const state = sovereignRef.current.tick(delta);

         if (landingRoot) {
            landingRoot.dataset['sovereignPhase'] = state.phase;
            landingRoot.dataset['sovereignLocked'] = state.scrollLocked ? '1' : '0';
            landingRoot.dataset['sovereignSection'] = state.activeSectionId;
         }

         if (state.scrollLocked) {
            scrollLockYRef.current ??= globalThis.scrollY;
         } else {
            scrollLockYRef.current = null;
         }

         spinnerPivot.position.set(
            state.spinner.position.x,
            state.spinner.position.y,
            state.spinner.position.z
         );
         spinnerSpin.rotation.y = state.spinner.spinAngleRad;

         if (!hasPreviousSpinnerPosition) {
            previousSpinnerPosition.copy(spinnerPivot.position);
            hasPreviousSpinnerPosition = true;
         }

         camera.fov = state.camera.fov;
         camera.position.set(
            state.camera.position.x,
            state.camera.position.y,
            state.camera.position.z
         );
         camera.lookAt(state.camera.lookAt.x, state.camera.lookAt.y, state.camera.lookAt.z);
         camera.updateProjectionMatrix();
         camera.updateMatrixWorld(true);

         const yawRate = delta > 1e-4 ? Math.abs(state.camera.yawDeg - previousYaw) / delta : 0;
         previousYaw = state.camera.yawDeg;
         const turning =
            state.phase === 'PAGE3_CAMERA_LEFT' || state.phase === 'PAGE3_CAMERA_RIGHT';
         const blurStrength = turning ? clamp(yawRate / 130, 0, 1) : 0;
         const motionBlurUniform = postPass.uniforms['uMotionBlurStrength'];
         if (motionBlurUniform) {
            motionBlurUniform.value = blurStrength;
         }

         const chromaUniform = postPass.uniforms['uChromaStrength'];
         if (chromaUniform) {
            chromaUniform.value = QUIET_LUXURY_POST.chromaStrength + blurStrength * 0.0022;
         }

         const activeEntry = entries.get(activeVariantRef.current);
         if (activeEntry) {
            captureCenterWorld.copy(activeEntry.center);
            activeEntry.group.localToWorld(captureCenterWorld);

            const originY = activeEntry.bottomY + activeEntry.size.y * 0.02;
            captureDelta.set(0, originY, 0);
            spinnerSpin.localToWorld(captureDelta);
            sparks.setOrigin(captureDelta);
            burstSparks.setOrigin(captureDelta);
         } else {
            captureCenterWorld.set(0, 0.05, 0);
         }

         spinnerVelocity.copy(spinnerPivot.position).sub(previousSpinnerPosition);
         if (delta > 1e-4) {
            spinnerVelocity.divideScalar(delta);
         }
         previousSpinnerPosition.copy(spinnerPivot.position);
         const speed = spinnerVelocity.length();
         if (speed > 0.35) {
            sparksFlow.copy(spinnerVelocity).multiplyScalar(-1);
            const strength = clamp(speed / 10, 0, 1);
            sparks.setFlow(sparksFlow, strength);
         } else {
            sparks.setFlow(sparksFlow.set(0, 0, 0), 0);
         }

         sparks.setIntensity(state.sparks.intensity);
         sparks.update(delta);
         if (state.sparks.burst > 0) {
            burstSparks.group.visible = true;
            burstSparks.burst(state.sparks.burst, {
               speedMultiplier: 1.15,
               liftMultiplier: 1.25,
               spreadMultiplier: 1.2,
            });
         }
         burstSparks.update(delta);

         captureNdc.copy(captureCenterWorld).project(camera);
         camera.getWorldDirection(cameraForward);
         captureDelta.copy(captureCenterWorld).sub(camera.position);
         const forwardDist = cameraForward.dot(captureDelta);
         const distance = captureDelta.length();
         const fovRad = camera.fov * DEG2RAD;
         const sphereRadius = activeEntry ? activeEntry.sphereRadius : 0;
         const ndcRadiusY =
            forwardDist > 1e-3 && sphereRadius > 0
               ? sphereRadius / forwardDist / Math.tan(Math.max(1e-4, fovRad / 2))
               : 0;
         const ndcZOk = captureNdc.z >= -1 && captureNdc.z <= 1;
         const offscreenLeft = captureNdc.x + ndcRadiusY < -1.02;
         const offscreenRight = captureNdc.x - ndcRadiusY > 1.02;
         const fullyOffscreen =
            !ndcZOk ||
            offscreenLeft ||
            offscreenRight ||
            captureNdc.y + ndcRadiusY < -1.02 ||
            captureNdc.y - ndcRadiusY > 1.02;
         const visible = !fullyOffscreen;

         if (landingRoot) {
            landingRoot.dataset['spinnerVisible'] = visible ? '1' : '0';
            landingRoot.dataset['cameraYaw'] = state.camera.yawDeg.toFixed(2);
            landingRoot.dataset['spinnerX'] = state.spinner.position.x.toFixed(4);
            landingRoot.dataset['spinnerY'] = state.spinner.position.y.toFixed(4);
            landingRoot.dataset['spinnerZ'] = state.spinner.position.z.toFixed(4);
         }

         const orbitRadius = Math.hypot(spinnerPivot.position.x, spinnerPivot.position.z);
         captureOrbitMaxRadius = Math.max(captureOrbitMaxRadius, orbitRadius);
         const timelineTime = clamp(state.scrollProgress, 0, 2) * 16;

         globalThis.window.__TYCN_LANDING_CAPTURE = {
            scrollProgress: state.scrollProgress,
            scrollVelocity: state.scrollVelocity,
            timelineTime,
            spinner: {
               ndcX: captureNdc.x,
               ndcY: captureNdc.y,
               ndcRadiusY,
               distance,
               forwardDistance: forwardDist,
               orbitRadius,
               orbitMaxRadius: captureOrbitMaxRadius,
               orbitPivot: 0,
               orbitMesh: 0,
               visible,
               offscreenLeft,
               offscreenRight,
            },
            camera: {
               fov: camera.fov,
               aspect: camera.aspect,
               focusX: 0,
               focusY: 0,
               yaw: state.camera.yawDeg,
               pitch: state.camera.pitchDeg,
               position: {
                  x: camera.position.x,
                  y: camera.position.y,
                  z: camera.position.z,
               },
               phase: state.camera.phase,
            },
            choreo: state.phase,
         };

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
         const shouldLock = sovereignRef.current.onWheel(event.deltaY, performance.now());
         if (!shouldLock) {
            scrollLockYRef.current = null;
            return;
         }

         const lockY = scrollLockYRef.current ?? globalThis.scrollY;
         scrollLockYRef.current = lockY;
         event.preventDefault();
         event.stopPropagation();
         if (globalThis.scrollY !== lockY) {
            globalThis.scrollTo({ top: lockY, left: 0, behavior: 'auto' });
         }
      };

      const handleScroll = () => {
         const sovereign = sovereignRef.current.getLastState();
         if (!sovereign.scrollLocked) return;

         const lockY = scrollLockYRef.current ?? globalThis.scrollY;
         scrollLockYRef.current = lockY;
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
         for (const trigger of sectionTriggers) {
            trigger.kill();
         }
         ScrollTrigger.refresh();
         globalThis.removeEventListener('resize', handleResize);
         globalThis.removeEventListener('wheel', handleWheel);
         globalThis.removeEventListener('scroll', handleScroll);
         if (animationRef.current !== null) cancelAnimationFrame(animationRef.current);
         composerRef.current?.dispose();
         composerRef.current = null;
         for (const disposable of disposables) {
            disposable.dispose();
         }
         for (const disposable of floorDisposables) {
            disposable.dispose();
         }
         sparks.dispose();
         burstSparks.dispose();
         renderer.dispose();
         renderer.domElement.remove();
         dracoLoader.dispose();
         entries.clear();
         scene.clear();
      };
   }, [applyMode, setActiveMode]);

   useEffect(() => {
      activeModeRef.current = activeMode;
      applyMode(activeMode);
   }, [activeMode, applyMode]);

   return <div className="asset-core" ref={containerRef} aria-hidden="true" />;
}
