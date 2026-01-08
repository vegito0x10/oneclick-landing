/\*\*

- ================================================================================================================
- M O T I O N M A S T E R
- ================================================================================================================
-
- Single source of truth for ALL spinner, camera, scroll, and sparks motion logic.
- Organized per mandatory-code-format.md structure.
  \*/

import \* as THREE from 'three';

const TAU = Math.PI \* 2;
const DEG2RAD = Math.PI / 180;

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) _ t;
const rpmToOmega = (rpm: number) => (rpm _ TAU) / 60;

const smoothDampVector3 = (
current: THREE.Vector3,
target: THREE.Vector3,
velocity: THREE.Vector3,
smoothTime: number,
maxSpeed: number,
dt: number,
out?: THREE.Vector3
) => {
const dest = out ?? new THREE.Vector3();
const safeSmooth = Math.max(1e-4, smoothTime);
const omega = 2 / safeSmooth;
const x = omega _ dt;
const exp = 1 / (1 + x + 0.48 _ x _ x + 0.235 _ x _ x _ x);
const maxChange = maxSpeed \* safeSmooth;

let velX = velocity.x;
let velY = velocity.y;
let velZ = velocity.z;

const currentX = current.x;
const currentY = current.y;
const currentZ = current.z;

let changeX = currentX - target.x;
let changeY = currentY - target.y;
let changeZ = currentZ - target.z;

const originalTargetX = target.x;
const originalTargetY = target.y;
const originalTargetZ = target.z;

changeX = clamp(changeX, -maxChange, maxChange);
changeY = clamp(changeY, -maxChange, maxChange);
changeZ = clamp(changeZ, -maxChange, maxChange);

const targetX = currentX - changeX;
const targetY = currentY - changeY;
const targetZ = currentZ - changeZ;

const tempX = (velX + omega _ changeX) _ dt;
const tempY = (velY + omega _ changeY) _ dt;
const tempZ = (velZ + omega _ changeZ) _ dt;

velX = (velX - omega _ tempX) _ exp;
velY = (velY - omega _ tempY) _ exp;
velZ = (velZ - omega _ tempZ) _ exp;

let outX = targetX + (changeX + tempX) _ exp;
let outY = targetY + (changeY + tempY) _ exp;
let outZ = targetZ + (changeZ + tempZ) \* exp;

if (originalTargetX - currentX > 0 === outX - originalTargetX > 0) {
outX = originalTargetX;
velX = 0;
}
if (originalTargetY - currentY > 0 === outY - originalTargetY > 0) {
outY = originalTargetY;
velY = 0;
}
if (originalTargetZ - currentZ > 0 === outZ - originalTargetZ > 0) {
outZ = originalTargetZ;
velZ = 0;
}

dest.set(outX, outY, outZ);
velocity.set(velX, velY, velZ);
return dest;
};

const mulberry32 = (seed: number) => {
let t = seed >>> 0;
return () => {
t += 1_831_565_813;
let x = t;
x = Math.imul(x ^ (x >>> 15), x | 1);
x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
return ((x ^ (x >>> 14)) >>> 0) / 4_294_967_296;
};
};

// ================================================================================================================
//
// / S P I N N E R L O G I C / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / /
//
// ================================================================================================================

// ----------------------------------------------------------------------------------------------------------------
// SPINNER OSCILLATION RPM SPEED [ ZERO LATITUDE OR LONGITUDE - PURE RPM LOGIC ]
// ----------------------------------------------------------------------------------------------------------------

export interface SpinnerRpmConfig {
baseRpm: number;
maxRpm: number;
wobbleHz: number;
wobbleRpm: number;
}

export const SPINNER_RPM_CONFIG: SpinnerRpmConfig = {
baseRpm: 340,
maxRpm: 520,
wobbleHz: 0.85,
wobbleRpm: 18,
};

class SpinnerRpm {
private omega: number;
private targetOmega: number;
private maxOmega: number;
private wobbleAmp: number;
private wobbleHz: number;
private wobbleTimer = 0;
private harness: THREE.Object3D | null = null;

intensity = 0;

constructor(config: SpinnerRpmConfig = SPINNER_RPM_CONFIG) {
this.maxOmega = rpmToOmega(config.maxRpm);
this.omega = rpmToOmega(config.baseRpm);
this.targetOmega = this.omega;
this.wobbleHz = config.wobbleHz;
this.wobbleAmp = rpmToOmega(config.wobbleRpm);
}

setHarness(obj: THREE.Object3D | null) {
this.harness = obj;
}

setTargetRpm(rpm: number) {
this.targetOmega = clamp(rpmToOmega(rpm), 0, this.maxOmega);
}

tick(dt: number) {
if (dt <= 0) return;

      this.wobbleTimer += dt;
      const wobble = this.wobbleAmp * Math.sin(this.wobbleTimer * TAU * this.wobbleHz);
      const desired = clamp(this.targetOmega + wobble, 0, this.maxOmega);

      const accel = 1 - Math.exp(-dt * 8.5);
      this.omega += (desired - this.omega) * accel;
      this.omega = clamp(this.omega, 0, this.maxOmega);

      this.intensity = this.maxOmega > 0 ? this.omega / this.maxOmega : 0;

      if (this.harness) {
         this.harness.rotation.y += this.omega * dt;
      }

}

getIntensity() {
return this.intensity;
}
}

// ----------------------------------------------------------------------------------------------------------------
// SPINNER WOBBLE [ MINIMAL CONTACT POINT OSCILLATION ]
// ----------------------------------------------------------------------------------------------------------------

const SPINNER_ORBIT_SCALE = 0;

export interface SpinnerWobbleConfig {
toeRadiusMin: number;
toeRadiusMax: number;
toeFrequency: number;
bobAmplitude: number;
bobFrequency: number;
}

export const SPINNER_WOBBLE_CONFIG: SpinnerWobbleConfig = {
toeRadiusMin: 0.0005,
toeRadiusMax: 0.002,
toeFrequency: 0.9,
bobAmplitude: 0.003,
bobFrequency: 0.28,
};

export function computeWobble(
time: number,
spinIntensity: number,
config: SpinnerWobbleConfig = SPINNER*WOBBLE_CONFIG
): { toeX: number; toeZ: number; bob: number } {
const toeRadius = lerp(config.toeRadiusMin, config.toeRadiusMax, spinIntensity);
const toePhase = time * TAU \_ config.toeFrequency;

return {
toeX: Math.cos(toePhase) _ toeRadius,
toeZ: Math.sin(toePhase _ 0.85 + 0.4) _ toeRadius _ 0.55,
bob:
Math.sin(time _ TAU _ config.bobFrequency) _
config.bobAmplitude _
(0.8 + spinIntensity \* 0.2),
};
}

// ----------------------------------------------------------------------------------------------------------------
// SPINNER TRANSLOCATION [ POSITION PER PAGE ]
// ----------------------------------------------------------------------------------------------------------------

export interface SpinnerDestination {
x: number;
y: number;
z: number;
}

export interface SpinnerTransition {
duration: number;
easeType: EaseName;
speedMultiplier?: number;
}

export const SPINNER_DESTINATIONS = {
HERO: { x: 0, y: 0.05, z: 0 },
HERO_HOLD: { x: 0, y: 0.05, z: 0 },
HERO_DIVE: { x: 0, y: 0.045, z: 0 },
PRODUCTS: { x: 0, y: 0.035, z: 0 },
REAL_ESTATE: { x: -0.06, y: 0.02, z: -0.01 },
CHASE_SETUP: { x: -0.08, y: 0.02, z: -0.01 },
// Exit left-down (≈ 7 o'clock) with enough amplitude to leave the viewport under a fixed camera.
CHASE_LAUNCH: { x: -10.5, y: -5.8, z: -2.8 },
CHASE_VANISH: { x: -35, y: -18.5, z: -5.2 },
CHASE_CATCH: { x: -0.45, y: 0.012, z: -0.02 },
CHASE_LEFT: { x: -0.15, y: 0.012, z: -0.02 },
CHASE_RETURN: { x: -0.35, y: -0.08, z: -0.06 },
RETURN: { x: 0.04, y: 0.01, z: -0.01 },
TERMINAL: { x: 0.08, y: -0.015, z: -0.01 },
PORTFOLIO: { x: 0.15, y: -0.012, z: -0.02 },
SECURITY: { x: -0.08, y: -0.016, z: -0.03 },
FAQ: { x: 0.2, y: -0.02, z: 0.06 },
CTA_CLOSE: { x: 0.25, y: -0.02, z: 0.12 },
CTA_HOLD: { x: 0.22, y: -0.02, z: 0.1 },
CTA_EXIT: { x: -0.8, y: -0.03, z: -0.15 },
} satisfies Record<string, SpinnerDestination>;

export const SPINNER_TRANSITIONS: Record<string, SpinnerTransition> = {
HERO_TO_HOLD: { duration: 3.2, easeType: 'none' },
HOLD_TO_DIVE: { duration: 5.4, easeType: 'power2.inOut' },
DIVE_TO_PRODUCTS: { duration: 2.2, easeType: 'none' },
PRODUCTS_TO_REAL_ESTATE: { duration: 1.45, easeType: 'none' },
REAL_ESTATE_TO_CHASE_SETUP: { duration: 0.9, easeType: 'power2.out' },
CHASE_SETUP_TO_LAUNCH: { duration: 0.95, easeType: 'power3.in', speedMultiplier: 1.1 },
CHASE_LAUNCH_TO_VANISH: { duration: 0.85, easeType: 'power2.in' },
CHASE_VANISH_TO_CATCH: { duration: 1.45, easeType: 'power2.out' },
CHASE_CATCH_TO_LEFT: { duration: 1.1, easeType: 'none' },
CHASE_LEFT_TO_RETURN: { duration: 1.55, easeType: 'power2.out' },
RETURN_TO_TERMINAL: { duration: 1.6, easeType: 'none' },
TERMINAL_TO_PORTFOLIO: { duration: 1.4, easeType: 'none' },
PORTFOLIO_TO_SECURITY: { duration: 1.6, easeType: 'none' },
SECURITY_TO_FAQ: { duration: 1.7, easeType: 'power2.inOut' },
FAQ_TO_CTA_CLOSE: { duration: 1.9, easeType: 'power2.inOut' },
CTA_CLOSE_TO_HOLD: { duration: 1.6, easeType: 'power2.out' },
CTA_HOLD_TO_EXIT: { duration: 1.35, easeType: 'power2.inOut' },
} as const;

// ----------------------------------------------------------------------------------------------------------------
// SPINNER ETC [ BODY LEAN / TILT ]
// ----------------------------------------------------------------------------------------------------------------

export interface SpinnerLeanConfig {
maxLean: number;
idlePitch: number;
idleRoll: number;
idleYaw: number;
pitchFreq: number;
rollFreq: number;
yawFreq: number;
}

export const SPINNER_LEAN_CONFIG: SpinnerLeanConfig = {
maxLean: 0.12,
idlePitch: 0.025,
idleRoll: 0.018,
idleYaw: 0.035,
pitchFreq: 0.75,
rollFreq: 0.55,
yawFreq: 0.4,
};

export function computeLean(
time: number,
velocity: THREE.Vector3,
spinIntensity: number,
config: SpinnerLeanConfig = SPINNER_LEAN_CONFIG
): { pitch: number; roll: number; yaw: number } {
const speed = Math.hypot(velocity.x, velocity.z);
const leanStrength = clamp(speed / 5, 0, 0.7);

const motionDirX = speed > 0.01 ? velocity.x / speed : 0;
const motionDirZ = speed > 0.01 ? velocity.z / speed : 0;

return {
pitch:
Math.sin(time _ config.pitchFreq) _ config.idlePitch -
motionDirZ _ config.maxLean _ leanStrength,
roll:
Math.sin(time _ config.rollFreq) _ config.idleRoll +
motionDirX _ config.maxLean _ leanStrength,
yaw: Math.sin(time _ config.yawFreq) _ (config.idleYaw + spinIntensity \* 0.04),
};
}

// ----------------------------------------------------------------------------------------------------------------
// SPARKS MOTION SYSTEM
// ----------------------------------------------------------------------------------------------------------------

export interface SparksSystemOptions {
count?: number;
origin?: THREE.Vector3;
hue?: number;
emissionRate?: number;
shotIntervalMin?: number;
shotIntervalMax?: number;
speedMin?: number;
speedMax?: number;
liftMin?: number;
liftMax?: number;
lifeMin?: number;
lifeMax?: number;
drag?: number;
gravity?: number;
}

export class SparksSystem {
group: THREE.Group;
mesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
glowMesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
material: THREE.MeshBasicMaterial;
glowMaterial: THREE.MeshBasicMaterial;
intensity = 1;

private count: number;
private positions: Float32Array;
private velocities: Float32Array;
private lifetimes: Float32Array;
private maxLifetimes: Float32Array;
private alive: Uint8Array;
private cursor = 0;
private emissionRate: number;
private shotIntervalMin: number;
private shotIntervalMax: number;
private shotTimer = 0;
private origin: THREE.Vector3;
private speedMin: number;
private speedMax: number;
private liftMin: number;
private liftMax: number;
private lifeMin: number;
private lifeMax: number;
private drag: number;
private gravity: number;
private baseColor = new THREE.Color(1, 1, 1);
private scratch = {
matrix: new THREE.Matrix4(),
glowMatrix: new THREE.Matrix4(),
rotation: new THREE.Quaternion(),
scale: new THREE.Vector3(),
glowScale: new THREE.Vector3(),
direction: new THREE.Vector3(),
position: new THREE.Vector3(),
};

constructor(opts: SparksSystemOptions = {}) {
this.count = typeof opts.count === 'number' ? opts.count : 90;
this.origin = opts.origin ? opts.origin.clone() : new THREE.Vector3(0, -0.02, 0);
this.emissionRate = typeof opts.emissionRate === 'number' ? opts.emissionRate : 10;
const baseInterval = 1 / Math.max(1e-3, this.emissionRate);
this.shotIntervalMin =
typeof opts.shotIntervalMin === 'number' ? opts.shotIntervalMin : baseInterval _ 0.65;
this.shotIntervalMax =
typeof opts.shotIntervalMax === 'number' ? opts.shotIntervalMax : baseInterval _ 1.45;
this.shotTimer = THREE.MathUtils.lerp(
this.shotIntervalMin,
this.shotIntervalMax,
Math.random()
);
this.speedMin = typeof opts.speedMin === 'number' ? opts.speedMin : 8;
this.speedMax = typeof opts.speedMax === 'number' ? opts.speedMax : 14;
this.liftMin = typeof opts.liftMin === 'number' ? opts.liftMin : 0.14;
this.liftMax = typeof opts.liftMax === 'number' ? opts.liftMax : 0.32;
this.lifeMin = typeof opts.lifeMin === 'number' ? opts.lifeMin : 2;
this.lifeMax = typeof opts.lifeMax === 'number' ? opts.lifeMax : 3.6;
this.drag = typeof opts.drag === 'number' ? opts.drag : 0.035;
this.gravity = typeof opts.gravity === 'number' ? opts.gravity : 0.22;

      this.positions = new Float32Array(this.count * 3);
      this.velocities = new Float32Array(this.count * 3);
      this.lifetimes = new Float32Array(this.count);
      this.maxLifetimes = new Float32Array(this.count);
      this.alive = new Uint8Array(this.count);

      this.group = new THREE.Group();
      this.group.name = 'sparksSystem';

      const geometry = new THREE.PlaneGeometry(0.9, 0.1, 1, 1);
      const sparkColor = new THREE.Color('#39ff14');
      const material = new THREE.MeshBasicMaterial({
         color: sparkColor,
         transparent: true,
         opacity: 0.95,
         depthWrite: false,
         depthTest: true,
         blending: THREE.AdditiveBlending,
         side: THREE.DoubleSide,
      });
      material.toneMapped = false;
      this.material = material;

      const instanced = new THREE.InstancedMesh(geometry, material, this.count);
      instanced.frustumCulled = false;
      instanced.renderOrder = 6;
      this.mesh = instanced;
      this.group.add(instanced);

      const glowMaterial = new THREE.MeshBasicMaterial({
         color: sparkColor,
         transparent: true,
         opacity: 0.4,
         depthWrite: false,
         depthTest: true,
         blending: THREE.AdditiveBlending,
         side: THREE.DoubleSide,
      });
      glowMaterial.toneMapped = false;
      this.glowMaterial = glowMaterial;

      const glowMesh = new THREE.InstancedMesh(geometry, glowMaterial, this.count);
      glowMesh.frustumCulled = false;
      glowMesh.renderOrder = 5;
      this.glowMesh = glowMesh;
      this.group.add(glowMesh);

      if (typeof opts.hue === 'number') {
         this.material.color.setHSL(opts.hue, 0.98, 0.55);
         this.glowMaterial.color.copy(this.material.color);
      } else {
         this.material.color.copy(sparkColor);
         this.glowMaterial.color.copy(sparkColor);
      }
      this.baseColor.copy(this.material.color);
      this.setIntensity(this.intensity);

      for (let i = 0; i < this.count; i += 1) {
         this.resetSpark(i, true);
      }
      this.mesh.instanceMatrix.needsUpdate = true;
      this.glowMesh.instanceMatrix.needsUpdate = true;

}

setIntensity(value: number) {
const next = clamp(value, 0, 2);
this.intensity = next;
this.material.opacity = clamp(0.7 + next _ 0.45, 0.35, 1);
const gain = 2.1 + next _ 0.45;
this.material.color.copy(this.baseColor).multiplyScalar(gain);
this.glowMaterial.opacity = clamp(0.28 + next _ 0.35, 0.18, 0.75);
this.glowMaterial.color.copy(this.baseColor).multiplyScalar(gain _ 1.2);
}

setOrigin(origin: THREE.Vector3) {
this.origin.copy(origin);
}

update(dt: number) {
if (dt <= 0) return;
const rateBoost = 0.6 + this.intensity _ 0.35;
this.shotTimer -= dt _ rateBoost;
let shots = 0;
while (this.shotTimer <= 0 && shots < 2) {
this.resetSpark(this.cursor, false);
this.cursor = (this.cursor + 1) % this.count;
this.shotTimer += THREE.MathUtils.lerp(
this.shotIntervalMin,
this.shotIntervalMax,
Math.random()
);
shots += 1;
}

      const { matrix, glowMatrix, rotation, scale, glowScale, direction, position } = this.scratch;

      for (let i = 0; i < this.count; i += 1) {
         if (this.alive[i] !== 1) continue;
         const life = (this.lifetimes[i] ?? 0) + dt;
         this.lifetimes[i] = life;
         const maxLife = this.maxLifetimes[i] ?? 0;

         if (maxLife > 0 && life >= maxLife) {
            this.alive[i] = 0;
            this.scaleOut(i, matrix);
            this.mesh.setMatrixAt(i, matrix);
            this.glowMesh.setMatrixAt(i, matrix);
            continue;
         }

         const idx = i * 3;
         const posX = this.positions[idx] ?? 0;
         const posY = this.positions[idx + 1] ?? 0;
         const posZ = this.positions[idx + 2] ?? 0;
         const velX = this.velocities[idx] ?? 0;
         const velY = this.velocities[idx + 1] ?? 0;
         const velZ = this.velocities[idx + 2] ?? 0;

         const nextPosX = posX + velX * dt;
         const nextPosY = posY + velY * dt;
         const nextPosZ = posZ + velZ * dt;
         this.positions[idx] = nextPosX;
         this.positions[idx + 1] = nextPosY;
         this.positions[idx + 2] = nextPosZ;

         const drag = this.drag;
         const nextVelX = velX * (1 - dt * drag);
         const nextVelY = velY - this.gravity * dt;
         const nextVelZ = velZ * (1 - dt * drag);
         this.velocities[idx] = nextVelX;
         this.velocities[idx + 1] = nextVelY;
         this.velocities[idx + 2] = nextVelZ;

         const safeMaxLife = Math.max(maxLife, 1e-5);
         const progress = clamp(life / safeMaxLife, 0, 1);
         const growth = 1 - Math.pow(1 - progress, 2.6);
         const speed = Math.hypot(nextVelX, nextVelY, nextVelZ);
         const minLength = 0.14 + speed * 0.02;
         const maxLength = 1.1 + speed * 0.16;
         const length = lerp(minLength, maxLength, growth);
         const thickness = 0.16 + growth * 0.12;

         direction.set(nextVelX, nextVelY * 0.6, nextVelZ);
         if (direction.lengthSq() < 1e-6) {
            direction.set(1, 0, 0);
         }
         direction.normalize();
         rotation.setFromUnitVectors(new THREE.Vector3(1, 0, 0), direction);
         scale.set(length, thickness, 1);
         position.set(nextPosX, nextPosY, nextPosZ).addScaledVector(direction, length * 0.5);
         matrix.compose(position, rotation, scale);
         this.mesh.setMatrixAt(i, matrix);
         glowScale.set(length * 1.35, thickness * 1.9, 1);
         glowMatrix.compose(position, rotation, glowScale);
         this.glowMesh.setMatrixAt(i, glowMatrix);
      }

      this.mesh.instanceMatrix.needsUpdate = true;
      this.glowMesh.instanceMatrix.needsUpdate = true;

}

attach(parent: THREE.Object3D) {
parent.add(this.group);
}

dispose() {
this.mesh.geometry.dispose();
this.material.dispose();
this.glowMaterial.dispose();
}

private resetSpark(index: number, seedOnly: boolean) {
const idx = index _ 3;
const angle = Math.random() _ TAU;
const speed = THREE.MathUtils.lerp(this.speedMin, this.speedMax, Math.random());
const up = THREE.MathUtils.lerp(this.liftMin, this.liftMax, Math.random());
const spread = THREE.MathUtils.lerp(0.015, 0.05, Math.random());
this.positions[idx] = this.origin.x + Math.cos(angle) _ spread;
this.positions[idx + 1] = this.origin.y;
this.positions[idx + 2] = this.origin.z + Math.sin(angle) _ spread;
this.velocities[idx] = Math.cos(angle) _ speed;
this.velocities[idx + 1] = up;
this.velocities[idx + 2] = Math.sin(angle) _ speed;
this.lifetimes[index] = seedOnly ? Math.random() \* 0.3 : 0;
this.maxLifetimes[index] = THREE.MathUtils.lerp(this.lifeMin, this.lifeMax, Math.random());
this.alive[index] = 1;
}

private scaleOut(index: number, matrix: THREE.Matrix4) {
const idx = index \* 3;
matrix.compose(
new THREE.Vector3(this.positions[idx], this.positions[idx + 1], this.positions[idx + 2]),
new THREE.Quaternion(),
new THREE.Vector3(0, 0, 0)
);
}
}

// ================================================================================================================
//
// / C A M E R A L O G I C / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / /
//
// ================================================================================================================

type EaseName =
| 'none'
| 'linear'
| 'power2.in'
| 'power2.out'
| 'power2.inOut'
| 'power3.in'
| 'power3.out'
| 'power3.inOut';

const EASE: Record<EaseName, (t: number) => number> = {
'none': (t) => t,
'linear': (t) => t,
'power2.in': (t) => t _ t,
'power2.out': (t) => 1 - Math.pow(1 - t, 2),
'power2.inOut': (t) => (t < 0.5 ? 2 _ t _ t : 1 - Math.pow(-2 _ t + 2, 2) / 2),
'power3.in': (t) => t _ t _ t,
'power3.out': (t) => 1 - Math.pow(1 - t, 3),
'power3.inOut': (t) => (t < 0.5 ? 4 _ t _ t _ t : 1 - Math.pow(-2 _ t + 2, 3) / 2),
};

const resolveEase = (name?: EaseName) => EASE[name ?? 'none'];

export interface CameraDestination {
radius: number;
yaw: number;
pitch: number;
fov: number;
mode: 'orbit';
track?: number;
anchorX?: number;
anchorY?: number;
anchorZ?: number;
focusX?: number;
focusY?: number;
focusZ?: number;
}

const CAMERA_DISTANCE = 10.4;
const CAMERA_FOV = 58;
const CAMERA_ANCHOR = { x: 0, y: 0.02, z: 0 } as const;

// Camera is allowed to move ONLY between these poses:
// 1) Birdseye → front (intro)
// 2) Front → left (after spinner is confirmed gone; gated on an additional scroll input)
// 3) Left → front (after spinner returns; gated on an additional scroll input)
const CAMERA_POSES = {
BIRDEYE: {
radius: 11,
yaw: 6,
pitch: 80,
fov: 60,
mode: 'orbit',
track: 0,
anchorX: CAMERA_ANCHOR.x,
anchorY: CAMERA_ANCHOR.y,
anchorZ: CAMERA_ANCHOR.z,
},
FRONT: {
radius: CAMERA_DISTANCE - 0.1,
yaw: 6,
pitch: 12,
fov: CAMERA_FOV - 1,
mode: 'orbit',
track: 0,
anchorX: CAMERA_ANCHOR.x,
anchorY: CAMERA_ANCHOR.y,
anchorZ: CAMERA_ANCHOR.z,
},
LEFT: {
// "Neck turn" to the left: camera position must stay fixed (no orbit translation).
// The turn is expressed as a view-direction yaw delta (applied later) — no focus offsets.
radius: CAMERA_DISTANCE - 0.1,
yaw: 6,
pitch: 12,
fov: CAMERA_FOV - 1,
mode: 'orbit',
track: 0,
anchorX: CAMERA_ANCHOR.x,
anchorY: CAMERA_ANCHOR.y,
anchorZ: CAMERA_ANCHOR.z,
},
} as const satisfies Record<'BIRDEYE' | 'FRONT' | 'LEFT', CameraDestination>;

export const CAMERA_DESTINATIONS = {
HERO: {
...CAMERA_POSES.BIRDEYE,
},
HERO_HOLD: {
...CAMERA_POSES.BIRDEYE,
pitch: 78,
},
HERO_DIVE: {
...CAMERA_POSES.FRONT,
},
PRODUCTS: {
...CAMERA_POSES.FRONT,
},
REAL_ESTATE: {
...CAMERA_POSES.FRONT,
},
CHASE_SETUP: {
...CAMERA_POSES.FRONT,
},
CHASE_LAUNCH: {
...CAMERA_POSES.FRONT,
},
CHASE_VANISH: {
...CAMERA_POSES.FRONT,
},
CHASE_CATCH: {
...CAMERA_POSES.FRONT,
},
CHASE_LEFT: {
...CAMERA_POSES.LEFT,
},
CHASE_RETURN: {
...CAMERA_POSES.FRONT,
},
RETURN: {
...CAMERA_POSES.FRONT,
},
TERMINAL: {
...CAMERA_POSES.FRONT,
},
PORTFOLIO: {
...CAMERA_POSES.FRONT,
},
SECURITY: {
...CAMERA_POSES.FRONT,
},
FAQ: {
...CAMERA_POSES.FRONT,
},
CTA_CLOSE: {
...CAMERA_POSES.FRONT,
},
CTA_HOLD: {
...CAMERA_POSES.FRONT,
},
CTA_EXIT: {
...CAMERA_POSES.FRONT,
},
} satisfies Record<string, CameraDestination>;

export interface CameraTransition {
duration: number;
easeType: EaseName;
}

export const CAMERA_TRANSITIONS: Record<string, CameraTransition> = {
HERO_TO_HOLD: { duration: 3.2, easeType: 'none' },
HOLD_TO_DIVE: { duration: 5.4, easeType: 'power2.inOut' },
DIVE_TO_PRODUCTS: { duration: 2.2, easeType: 'none' },
PRODUCTS_TO_REAL_ESTATE: { duration: 1.45, easeType: 'none' },
REAL_ESTATE_TO_CHASE_SETUP: { duration: 0.9, easeType: 'power2.out' },
CHASE_SETUP_TO_LAUNCH: { duration: 0.95, easeType: 'power3.inOut' },
CHASE_LAUNCH_TO_VANISH: { duration: 0.85, easeType: 'none' },
CHASE_VANISH_TO_CATCH: { duration: 1.45, easeType: 'power3.inOut' },
CHASE_CATCH_TO_LEFT: { duration: 1.1, easeType: 'none' },
CHASE_LEFT_TO_RETURN: { duration: 1.55, easeType: 'power2.out' },
RETURN_TO_TERMINAL: { duration: 1.6, easeType: 'none' },
TERMINAL_TO_PORTFOLIO: { duration: 1.4, easeType: 'none' },
PORTFOLIO_TO_SECURITY: { duration: 1.6, easeType: 'none' },
SECURITY_TO_FAQ: { duration: 1.7, easeType: 'power2.inOut' },
FAQ_TO_CTA_CLOSE: { duration: 1.9, easeType: 'power2.inOut' },
CTA_CLOSE_TO_HOLD: { duration: 1.6, easeType: 'power2.out' },
CTA_HOLD_TO_EXIT: { duration: 1.35, easeType: 'power2.inOut' },
} as const;

// ================================================================================================================
//
// / S C R O L L I N G L O G I C / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / /
//
// ================================================================================================================

export interface ScrollFrame {
id: string;
dur: number;
spinner: SpinnerDestination;
camera: CameraDestination;
ease?: {
spinner?: EaseName;
camera?: EaseName;
};
}

export const SCROLL_FRAMES: ScrollFrame[] = [
{
id: 'hero',
dur: 0,
spinner: SPINNER_DESTINATIONS.HERO,
camera: CAMERA_DESTINATIONS.HERO,
},
{
id: 'hero-hold',
dur: 3.2,
spinner: SPINNER_DESTINATIONS.HERO_HOLD,
camera: CAMERA_DESTINATIONS.HERO_HOLD,
},
{
id: 'hero-dive',
dur: 5.4,
spinner: SPINNER_DESTINATIONS.HERO_DIVE,
camera: CAMERA_DESTINATIONS.HERO_DIVE,
ease: { camera: 'power2.inOut' },
},
{
id: 'products',
dur: 2.2,
spinner: SPINNER_DESTINATIONS.PRODUCTS,
camera: CAMERA_DESTINATIONS.PRODUCTS,
},
{
id: 'real-estate',
dur: 1.45,
spinner: SPINNER_DESTINATIONS.REAL_ESTATE,
camera: CAMERA_DESTINATIONS.REAL_ESTATE,
},
{
id: 'chase-setup',
dur: 0.9,
spinner: SPINNER_DESTINATIONS.CHASE_SETUP,
camera: CAMERA_DESTINATIONS.CHASE_SETUP,
ease: { spinner: 'power2.out', camera: 'power2.out' },
},
{
id: 'chase-launch',
dur: 0.95,
spinner: SPINNER_DESTINATIONS.CHASE_LAUNCH,
camera: CAMERA_DESTINATIONS.CHASE_LAUNCH,
ease: { spinner: 'power3.in' },
},
{
id: 'chase-vanish',
dur: 0.85,
spinner: SPINNER_DESTINATIONS.CHASE_VANISH,
camera: CAMERA_DESTINATIONS.CHASE_VANISH,
ease: { spinner: 'power2.in' },
},
{
id: 'chase-catch',
dur: 1.45,
spinner: SPINNER_DESTINATIONS.CHASE_CATCH,
camera: CAMERA_DESTINATIONS.CHASE_CATCH,
ease: { spinner: 'power2.out', camera: 'power3.inOut' },
},
{
id: 'chase-left',
dur: 1.1,
spinner: SPINNER_DESTINATIONS.CHASE_LEFT,
camera: CAMERA_DESTINATIONS.CHASE_LEFT,
},
{
id: 'chase-return',
dur: 1.55,
spinner: SPINNER_DESTINATIONS.CHASE_RETURN,
camera: CAMERA_DESTINATIONS.CHASE_RETURN,
ease: { spinner: 'power2.out', camera: 'power2.out' },
},
{
id: 'return',
dur: 1.6,
spinner: SPINNER_DESTINATIONS.RETURN,
camera: CAMERA_DESTINATIONS.RETURN,
},
{
id: 'terminal',
dur: 1.4,
spinner: SPINNER_DESTINATIONS.TERMINAL,
camera: CAMERA_DESTINATIONS.TERMINAL,
},
{
id: 'portfolio',
dur: 1.6,
spinner: SPINNER_DESTINATIONS.PORTFOLIO,
camera: CAMERA_DESTINATIONS.PORTFOLIO,
},
{
id: 'security',
dur: 1.7,
spinner: SPINNER_DESTINATIONS.SECURITY,
camera: CAMERA_DESTINATIONS.SECURITY,
ease: { camera: 'power2.inOut' },
},
{
id: 'faq',
dur: 1.9,
spinner: SPINNER_DESTINATIONS.FAQ,
camera: CAMERA_DESTINATIONS.FAQ,
ease: { spinner: 'power2.inOut', camera: 'power2.inOut' },
},
{
id: 'cta-close',
dur: 1.6,
spinner: SPINNER_DESTINATIONS.CTA_CLOSE,
camera: CAMERA_DESTINATIONS.CTA_CLOSE,
ease: { camera: 'power2.out' },
},
{
id: 'cta-hold',
dur: 1.35,
spinner: SPINNER_DESTINATIONS.CTA_HOLD,
camera: CAMERA_DESTINATIONS.CTA_HOLD,
},
{
id: 'cta-exit',
dur: 1.7,
spinner: SPINNER_DESTINATIONS.CTA_EXIT,
camera: CAMERA_DESTINATIONS.CTA_EXIT,
ease: { spinner: 'power2.in', camera: 'power2.inOut' },
},
];

// ================================================================================================================
//
// / M A S T E R C O N T R O L L E R / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / / /
//
// ================================================================================================================

const SPINNER_TARGETS_DEG = { home: 0, services: 90, about: 180, contact: 270 } as const;
export type SpinnerTarget = keyof typeof SPINNER_TARGETS_DEG;

class EMA {
private alpha: number;
private y = 0;
private initialized = false;

constructor(alpha = 0.2) {
this.alpha = clamp(alpha, 0.001, 1);
}

reset(value = 0) {
this.y = value;
this.initialized = false;
}

next(value: number) {
if (!this.initialized) {
this.y = value;
this.initialized = true;
return value;
}
const a = this.alpha;
this.y = (1 - a) _ this.y + a _ value;
return this.y;
}
}

const shortestAngleDelta = (from: number, to: number) => {
let delta = (to - from) % TAU;
if (delta > Math.PI) delta -= TAU;
if (delta <= -Math.PI) delta += TAU;
return delta;
};

class Timeline {
private keys: { x: number; a: number }[] = [];
duration = 0;

loadFromArray(arr: { t?: number; f?: number; angleDeg: number }[]) {
this.keys = arr
.map((key) => ({ x: key.t ?? key.f ?? 0, a: key.angleDeg \* DEG2RAD }))
.toSorted((a, b) => a.x - b.x);
const lastKey = this.keys.at(-1);
this.duration = lastKey ? lastKey.x : 0;
}

sample(x: number) {
if (this.keys.length === 0) return null;
const first = this.keys.at(0);
const last = this.keys.at(-1);
if (!first || !last) return null;
if (x <= first.x) return first.a;
if (x >= last.x) return last.a;
let lo = 0;
let hi = this.keys.length - 1;
while (hi - lo > 1) {
const mid = (lo + hi) >> 1;
const midKey = this.keys[mid];
if (!midKey) break;
if (midKey.x < x) lo = mid;
else hi = mid;
}
const k0 = this.keys[lo] ?? first;
const k1 = this.keys[hi] ?? last;
const t = (x - k0.x) / (k1.x - k0.x);
const delta = shortestAngleDelta(k0.a, k1.a);
return k0.a + delta \* t;
}
}

interface SpinnerEngineConfig {
friction: number;
torquePerUnit: number;
maxTorque: number;
maxSpeed: number;
springK: number;
springD: number;
lockStrength: number;
kickSpeed: number;
kickThresh: number;
inputAlpha: number;
disableInput: boolean;
wobbleAmpDeg: number;
wobbleHz: number;
}

interface SpinnerEngineOptions {
object3D: THREE.Object3D;
axis?: THREE.Vector3;
initialAngleRad?: number;
friction?: number;
torquePerUnit?: number;
maxTorque?: number;
maxSpeed?: number;
springK?: number;
springD?: number;
lockStrength?: number;
kickSpeed?: number;
kickThresh?: number;
inputAlpha?: number;
disableInput?: boolean;
wobbleAmpDeg?: number;
wobbleHz?: number;
sectionTargetsDeg?: Record<string, number>;
domElement?: Window | HTMLElement;
}

class SpinnerEngine {
private obj: THREE.Object3D;
private axis: THREE.Vector3;
private baseQ: THREE.Quaternion;
private filter: EMA;
private targetsDeg: Record<string, number>;
private timeline = new Timeline();
private useTimeline = false;
private timelinePos = 0;
private timelineRate = 1;

private wheel = 0;
private drag = { active: false, lastX: 0, vx: 0 };
private lastSign = 0;
private listeners: (() => void)[] = [];

private handleWheel = (event: Event) => {
if (!(event instanceof WheelEvent)) return;
this.wheel += event.deltaY || 0;
};

private handlePointerDown = (event: Event) => {
if (!(event instanceof PointerEvent)) return;
this.drag.active = true;
this.drag.lastX = event.clientX;
this.drag.vx = 0;
};

private handlePointerMove = (event: Event) => {
if (!(event instanceof PointerEvent)) return;
if (!this.drag.active) return;
const dx = event.clientX - this.drag.lastX;
this.drag.lastX = event.clientX;
this.drag.vx = dx;
};

private handlePointerUp = () => {
this.drag.active = false;
};

angle: number;
omega = 0;
targetAngle: number;
cfg: SpinnerEngineConfig;

constructor(opts: SpinnerEngineOptions) {
this.obj = opts.object3D;
this.axis = (opts.axis ?? new THREE.Vector3(0, 1, 0)).clone().normalize();
this.baseQ = this.obj.quaternion.clone();
this.angle = opts.initialAngleRad ?? 0;
this.targetAngle = this.angle;

      const springK = opts.springK ?? 18;
      this.cfg = {
         friction: opts.friction ?? 1.8,
         torquePerUnit: opts.torquePerUnit ?? 0.018,
         maxTorque: opts.maxTorque ?? 6,
         maxSpeed: opts.maxSpeed ?? 7,
         springK,
         springD: opts.springD ?? 2 * Math.sqrt(springK),
         lockStrength: opts.lockStrength ?? 0.85,
         kickSpeed: opts.kickSpeed ?? 0.8,
         kickThresh: opts.kickThresh ?? 0.6,
         inputAlpha: opts.inputAlpha ?? 0.18,
         disableInput: opts.disableInput ?? false,
         wobbleAmpDeg: opts.wobbleAmpDeg ?? 0.6,
         wobbleHz: opts.wobbleHz ?? 0.7,
      };

      this.filter = new EMA(this.cfg.inputAlpha);
      this.targetsDeg = opts.sectionTargetsDeg ?? { ...SPINNER_TARGETS_DEG };

      if (this.cfg.disableInput) return;

      const dom: Window | HTMLElement = opts.domElement ?? globalThis.window;
      dom.addEventListener('wheel', this.handleWheel, { passive: true });
      dom.addEventListener('pointerdown', this.handlePointerDown);
      dom.addEventListener('pointermove', this.handlePointerMove);
      dom.addEventListener('pointerup', this.handlePointerUp);
      dom.addEventListener('pointercancel', this.handlePointerUp);
      dom.addEventListener('mouseleave', this.handlePointerUp);
      this.listeners.push(
         () => {
            dom.removeEventListener('wheel', this.handleWheel);
         },
         () => {
            dom.removeEventListener('pointerdown', this.handlePointerDown);
         },
         () => {
            dom.removeEventListener('pointermove', this.handlePointerMove);
         },
         () => {
            dom.removeEventListener('pointerup', this.handlePointerUp);
         },
         () => {
            dom.removeEventListener('pointercancel', this.handlePointerUp);
         },
         () => {
            dom.removeEventListener('mouseleave', this.handlePointerUp);
         }
      );

}

dispose() {
for (const remove of this.listeners) {
remove();
}
this.listeners = [];
}

setLockStrength(value: number) {
this.cfg.lockStrength = clamp(value, 0, 1);
}

setTargets(map: Record<string, number>) {
this.targetsDeg = { ...this.targetsDeg, ...map };
}

lockTo(label: string) {
if (label in this.targetsDeg) {
const target = this.targetsDeg[label] ?? 0;
this.targetAngle = (target % 360) \* DEG2RAD;
}
}

loadTimelineFromArray(arr: { t?: number; f?: number; angleDeg: number }[]) {
this.timeline.loadFromArray(arr);
}

enableTimeline(enabled = true) {
this.useTimeline = enabled;
}

setTimelineRate(rate = 1) {
this.timelineRate = rate;
}

nudgeVelocity(delta: number) {
this.omega = clamp(this.omega + delta, -this.cfg.maxSpeed, this.cfg.maxSpeed);
}

setAngleRad(angle: number) {
this.angle = angle % TAU;
}

update(dt: number, nowSec = 0) {
if (dt <= 0 || dt > 1) return;
let input = 0;
if (!this.cfg.disableInput) {
if (this.wheel !== 0) {
input += this.wheel;
this.wheel = 0;
}
if (this.drag.active) {
input += this.drag.vx;
}
}

      const filtered = this.filter.next(input);
      const normalized = clamp(filtered / 100, -1, 1);
      const sign = Math.sign(normalized);
      if (
         sign &&
         this.lastSign &&
         sign !== this.lastSign &&
         Math.abs(normalized) > this.cfg.kickThresh
      ) {
         this.omega += this.cfg.kickSpeed * sign;
      }
      if (sign) this.lastSign = sign;

      const torque = clamp(
         normalized * this.cfg.torquePerUnit,
         -this.cfg.maxTorque,
         this.cfg.maxTorque
      );
      this.omega += torque * dt;

      if (this.cfg.lockStrength > 0) {
         const delta = shortestAngleDelta(this.angle, this.targetAngle);
         const accel = -this.cfg.springK * delta - this.cfg.springD * this.omega;
         this.omega += accel * this.cfg.lockStrength * dt;
      }

      this.omega *= Math.exp(-this.cfg.friction * dt);
      this.omega = clamp(this.omega, -this.cfg.maxSpeed, this.cfg.maxSpeed);
      this.angle = (this.angle + this.omega * dt) % TAU;

      if (this.useTimeline && this.timeline.duration > 0) {
         this.timelinePos += this.timelineRate * dt;
         const sampled = this.timeline.sample(this.timelinePos);
         if (sampled !== null) this.angle = sampled;
      }

      const wobble = this.cfg.wobbleAmpDeg * DEG2RAD * Math.sin(nowSec * TAU * this.cfg.wobbleHz);
      const axisQ = new THREE.Quaternion().setFromAxisAngle(this.axis, this.angle + wobble);
      this.obj.quaternion.copy(this.baseQ).multiply(axisQ);

}
}

interface SpinnerVariantEntry {
id: string;
group: THREE.Group;
engine: SpinnerEngine;
center: THREE.Vector3;
bottomY: number;
size: THREE.Vector3;
orbitSamples: Float32Array;
orbitOffset: number;
}

interface MotionMasterOptions {
scene: THREE.Scene;
camera: THREE.PerspectiveCamera;
spinnerPivot: THREE.Object3D;
spinnerSpin: THREE.Object3D;
}

export interface LandingCaptureFrame {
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
}

declare global {
interface Window {
\_\_TYCN_LANDING_CAPTURE?: LandingCaptureFrame;
}
}

export interface MotionState {
scrollProgress: number;
scrollVelocity: number;
time: number;
timelineTime: number;
spinnerPosition: SpinnerDestination;
spinnerWobble: { toeX: number; toeZ: number; bob: number };
spinnerLean: { pitch: number; roll: number; yaw: number };
spinnerIntensity: number;
cameraOrbit: CameraDestination;
cameraPosition: THREE.Vector3;
cameraLookAt: THREE.Vector3;
cameraYaw: number;
chaseGate: number;
spinnerVisible: boolean;
}

export class MotionMaster {
private spinnerRpm: SpinnerRpm;
private scene: THREE.Scene;
private camera: THREE.PerspectiveCamera;
private spinnerPivot: THREE.Object3D;
private spinnerSpin: THREE.Object3D;

private scrollProgress = 0;
private scrollVelocity = 0;
private cameraProgress = 0;
private spinnerProgress = 0;
private time = 0;

private entries = new Map<string, SpinnerVariantEntry>();
private activeVariantId: string | null = null;

private spinnerBase = new THREE.Vector3();
private spinnerVelocity = new THREE.Vector3();
private spinnerDesired = new THREE.Vector3();
private spinnerOverride: SpinnerDestination | null = null;

private targetWorld = new THREE.Vector3();
private targetWorldSmoothed = new THREE.Vector3();
private targetWorldVelocity = new THREE.Vector3();
private cameraPosVelocity = new THREE.Vector3();
private cameraLookVelocity = new THREE.Vector3();
private lookAtTarget = new THREE.Vector3(0, 0.15, 0);

private centerWorld = new THREE.Vector3();
private anchorWorld = new THREE.Vector3();
private cameraDir = new THREE.Vector3();
private cameraRight = new THREE.Vector3();
private cameraUp = new THREE.Vector3();
private spinnerMotionDir = new THREE.Vector3();
private sparkOrigin = new THREE.Vector3();
private desiredCameraPos = new THREE.Vector3();
private desiredLookAt = new THREE.Vector3();

private captureNdc = new THREE.Vector3();
private captureForward = new THREE.Vector3();
private captureDelta = new THREE.Vector3();

private wiggleRng = mulberry32(1_464_420_172);
private wiggleSmoothOffset = new THREE.Vector3();
private wiggleRoughOffset = new THREE.Vector3();
private wiggleStart = new THREE.Vector3();
private wiggleEnd = new THREE.Vector3();
private wiggleScratch = new THREE.Vector3();
private wiggleProgress = 0;
private wiggleTime = 0;
private wiggleRadius = 0;

private settleTimer = 0;
private spinnerOrbitMax = 0;
private cameraInitialized = false;

private sparks: SparksSystem;

private timelineMarkers: Map<string, { start: number; end: number }>;
private totalDuration: number;
private chaseStartTime: number;
private chaseEndTime: number;

private cameraPhase: 'INTRO' | 'FRONT' | 'LEFT' = 'INTRO';
private leftTurnPulses = 0;
private returnPulses = 0;
private scrollPulseActive = false;
private leftCycleCompleted = false;

private spinnerChoreo:
| 'TIMELINE'
| 'HOLD_LEFT'
| 'LEFT_VIEW'
| 'RETURNING'
| 'HOLD_RIGHT' = 'TIMELINE';
private spinnerGonePos = new THREE.Vector3();
private spinnerReturnT = 0;
private spinnerReturnStart = new THREE.Vector3();
private spinnerReturnEnd = new THREE.Vector3(0, 0.045, 0);

constructor(opts: MotionMasterOptions) {
this.scene = opts.scene;
this.camera = opts.camera;
this.spinnerPivot = opts.spinnerPivot;
this.spinnerSpin = opts.spinnerSpin;

      this.spinnerRpm = new SpinnerRpm(SPINNER_RPM_CONFIG);
      this.spinnerRpm.setHarness(this.spinnerSpin);

      this.sparks = new SparksSystem({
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
      this.sparks.attach(this.scene);

      const markers = new Map<string, { start: number; end: number }>();
      let cursor = 0;
      for (const frame of SCROLL_FRAMES.slice(1)) {
         markers.set(frame.id, { start: cursor, end: cursor + frame.dur });
         cursor += frame.dur;
      }
      this.timelineMarkers = markers;
      this.totalDuration = cursor;

      this.chaseStartTime = this.timelineMarkers.get('chase-launch')?.start ?? 0;
      this.chaseEndTime = this.timelineMarkers.get('chase-return')?.end ?? this.chaseStartTime;

}

registerVariant(
id: string,
group: THREE.Group,
metrics: {
center: THREE.Vector3;
bottomY: number;
size: THREE.Vector3;
orbitSamples: Float32Array;
orbitOffset: number;
}
) {
const engine = new SpinnerEngine({
object3D: group,
axis: new THREE.Vector3(0, 1, 0),
friction: 1.8,
torquePerUnit: 0.018,
maxTorque: 6,
maxSpeed: 7,
springK: 18,
springD: 2 \* Math.sqrt(18),
lockStrength: 0.85,
inputAlpha: 0.18,
wobbleAmpDeg: 0.6,
wobbleHz: 0.7,
sectionTargetsDeg: SPINNER_TARGETS_DEG,
domElement: globalThis.window,
disableInput: true,
});
this.entries.set(id, {
id,
group,
engine,
center: metrics.center.clone(),
bottomY: metrics.bottomY,
size: metrics.size.clone(),
orbitSamples: metrics.orbitSamples,
orbitOffset: metrics.orbitOffset,
});
}

setActiveVariant(id: string) {
this.activeVariantId = id;
}

lockActiveVariant(label: string) {
const entry = this.getActiveEntry();
if (!entry) return;
entry.engine.lockTo(label);
}

setScrollState(
progress: number,
velocity: number,
channels?: {
cameraProgress?: number;
spinnerProgress?: number;
spinnerOverride?: SpinnerDestination | null;
}
) {
this.scrollProgress = clamp(progress, 0, 1);
this.scrollVelocity = velocity;
this.cameraProgress = clamp(channels?.cameraProgress ?? progress, 0, 1);
this.spinnerProgress = clamp(channels?.spinnerProgress ?? progress, 0, 1);
this.spinnerOverride = channels?.spinnerOverride ?? null;
}

tick(dt: number, nowSec: number): MotionState {
this.time += dt;
const timelineTime = this.totalDuration _ this.scrollProgress;
const timelineTimeCamera = this.totalDuration _ this.cameraProgress;
const timelineTimeSpinner = this.totalDuration \* this.spinnerProgress;
const spinnerSample = this.sampleTimeline(timelineTimeSpinner).spinner;
const cameraSample = this.sampleTimeline(timelineTimeCamera).camera;
let baseSpinner = spinnerSample;
const baseCamera = cameraSample;
let spinnerOrbitRadius = 0;

      if (this.spinnerChoreo === 'RETURNING') {
         this.spinnerReturnT = clamp(this.spinnerReturnT + dt / 0.65, 0, 1);
         const eased = resolveEase('power2.out')(this.spinnerReturnT);
         baseSpinner = {
            x: lerp(this.spinnerReturnStart.x, this.spinnerReturnEnd.x, eased),
            y: lerp(this.spinnerReturnStart.y, this.spinnerReturnEnd.y, eased),
            z: lerp(this.spinnerReturnStart.z, this.spinnerReturnEnd.z, eased),
         };
         if (this.spinnerReturnT >= 1) {
            this.spinnerChoreo = 'HOLD_RIGHT';
            this.spinnerGonePos.copy(this.spinnerReturnEnd);
            this.returnPulses = 0;
         }
      } else if (
         this.spinnerChoreo === 'HOLD_LEFT' ||
         this.spinnerChoreo === 'LEFT_VIEW' ||
         this.spinnerChoreo === 'HOLD_RIGHT'
      ) {
         baseSpinner = { x: this.spinnerGonePos.x, y: this.spinnerGonePos.y, z: this.spinnerGonePos.z };
      }

      if (this.spinnerChoreo === 'TIMELINE' && this.spinnerOverride) {
         baseSpinner = this.spinnerOverride;
      }

      const velocity = Math.abs(this.scrollVelocity);
      const speed = Math.min(1, velocity / 1400);
      const inChaseSequence =
         timelineTime >= this.chaseStartTime && timelineTime <= this.chaseEndTime;
      const chaseIntent = inChaseSequence
         ? clamp(
              (timelineTime - this.chaseStartTime) /
                 Math.max(1e-4, this.chaseEndTime - this.chaseStartTime),
              0,
              1
           )
         : 0;

      const isSettling = velocity < 40;
      this.settleTimer = isSettling ? this.settleTimer + dt : 0;
      const shouldSnap = this.settleTimer > 0.12;

      const spin = 280 + speed * 80 + chaseIntent * 90;
      this.spinnerRpm.setTargetRpm(spin);
      this.spinnerRpm.tick(dt);
      const spinIntensity = this.spinnerRpm.getIntensity();

      this.sparks.setIntensity(1 + spinIntensity * 0.9);

      const entry = this.getActiveEntry();
      if (entry) {
         const lockStrength = 0.6 + 0.4 * (1 - speed);
         entry.engine.setLockStrength(lockStrength);
         if (velocity > 200) {
            entry.engine.nudgeVelocity(Math.sign(this.scrollVelocity) * 0.02);
         }
         entry.engine.update(dt, nowSec);
      }

      this.spinnerDesired.set(baseSpinner.x, baseSpinner.y, baseSpinner.z);
      const spinnerSmoothTime = lerp(0.05, 0.12, speed);
      if (shouldSnap) {
         this.spinnerBase.copy(this.spinnerDesired);
         this.spinnerVelocity.set(0, 0, 0);
      } else {
         smoothDampVector3(
            this.spinnerBase,
            this.spinnerDesired,
            this.spinnerVelocity,
            spinnerSmoothTime,
            40,
            dt,
            this.spinnerBase
         );
      }

      this.spinnerMotionDir.set(this.spinnerVelocity.x, 0, this.spinnerVelocity.z);
      const translocationSpeed = this.spinnerMotionDir.length();
      const toeDampen = 1 - clamp(translocationSpeed / 4, 0, 0.8);
      const toeRadiusBase = entry ? entry.size.length() * 0.0008 : 0.0015;
      const toeRadius =
         clamp(toeRadiusBase, 0.0005, 0.002) * (0.85 + spinIntensity * 0.25) * toeDampen;
      const toePhase = nowSec * TAU * 0.9;
      const toeX = Math.cos(toePhase) * toeRadius * SPINNER_ORBIT_SCALE;
      const toeZ = Math.sin(toePhase * 0.85 + 0.4) * toeRadius * 0.55 * SPINNER_ORBIT_SCALE;
      const bob =
         Math.sin(nowSec * TAU * 0.28) * (0.002 + spinIntensity * 0.004) * (0.8 + 0.2 * toeDampen);

      const wiggleGate = 1 - clamp(translocationSpeed / 3, 0, 0.85);
      const wiggleBase = entry ? entry.size.length() * 0.0006 : 0.001;
      const roughRadius = clamp(wiggleBase * 0.8, 0.0004, 0.002);
      const smoothStrength =
         clamp(wiggleBase * 0.5, 0.0003, 0.0015) *
         (0.7 + spinIntensity * 0.3) *
         SPINNER_ORBIT_SCALE;
      const roughStrength =
         clamp(wiggleBase * 0.6, 0.0004, 0.002) *
         (0.6 + spinIntensity * 0.25) *
         SPINNER_ORBIT_SCALE;

      this.wiggleTime += dt;
      this.wiggleSmoothOffset.set(
         Math.sin(this.wiggleTime * 0.9 + 1.4) * smoothStrength,
         Math.sin(this.wiggleTime * 1.1 - 0.3) * smoothStrength * 0.6,
         Math.sin(this.wiggleTime * 0.7 + 0.6) * smoothStrength * 0.8
      );

      if (Math.abs(roughRadius - this.wiggleRadius) > 1e-4) {
         this.wiggleRadius = roughRadius;
         this.wiggleStart.copy(this.getWigglePoint(this.wiggleRadius));
         this.wiggleEnd.copy(this.getWigglePoint(this.wiggleRadius));
         this.wiggleProgress = 0;
      }
      this.wiggleProgress += dt * 0.32;
      if (this.wiggleProgress > 1) {
         this.wiggleProgress = 0;
         this.wiggleStart.copy(this.wiggleEnd);
         this.wiggleEnd.copy(this.getWigglePoint(this.wiggleRadius));
      }
      const roughT = resolveEase('power2.inOut')(clamp(this.wiggleProgress, 0, 1));
      this.wiggleRoughOffset
         .lerpVectors(this.wiggleStart, this.wiggleEnd, roughT)
         .multiplyScalar(roughStrength);

      this.spinnerPivot.position.set(
         this.spinnerBase.x +
            toeX +
            (this.wiggleSmoothOffset.x + this.wiggleRoughOffset.x) * wiggleGate,
         this.spinnerBase.y +
            bob +
            (this.wiggleSmoothOffset.y + this.wiggleRoughOffset.y) * wiggleGate,
         this.spinnerBase.z +
            toeZ +
            (this.wiggleSmoothOffset.z + this.wiggleRoughOffset.z) * wiggleGate
      );

      if (translocationSpeed > 1e-5) {
         this.spinnerMotionDir.normalize();
      } else {
         this.spinnerMotionDir.set(0, 0, 0);
      }

      const lean = computeLean(this.time, this.spinnerVelocity, spinIntensity);
      this.spinnerPivot.rotation.x = lean.pitch;
      this.spinnerPivot.rotation.z = lean.roll;
      this.spinnerPivot.rotation.y = lean.yaw;

      let sphereRadius = 0.85;

      if (entry) {
         entry.group.updateWorldMatrix(true, false);
         this.centerWorld.copy(entry.center);
         entry.group.localToWorld(this.centerWorld);

         sphereRadius = entry.size.length() * 0.5;
      }

      // Camera choreography (hard rule): only 3 allowed camera moves, all scroll-gated.
      const introEnd = this.timelineMarkers.get('hero-dive')?.end ?? 0;
      if (timelineTimeCamera >= introEnd && this.cameraPhase === 'INTRO') {
         this.cameraPhase = 'FRONT';
      }

      const pulseThreshold = 280;
      const pulseActive = Math.abs(this.scrollVelocity) >= pulseThreshold;
      const isScrollPulse = pulseActive && !this.scrollPulseActive;
      this.scrollPulseActive = pulseActive;

      let cameraPose: CameraDestination;
      if (this.cameraPhase === 'INTRO') {
         cameraPose = baseCamera;
      } else if (this.cameraPhase === 'LEFT') {
         cameraPose = CAMERA_POSES.LEFT;
      } else {
         cameraPose = CAMERA_POSES.FRONT;
      }

      // Never track the spinner. Default to fixed anchor even if a camera destination omits `track`.
      const trackRaw = typeof cameraPose.track === 'number' ? clamp(cameraPose.track, 0, 1) : 0;

      // No "eye turn" offsets allowed. The camera has exactly three allowed moves:
      // 1) INTRO birdseye → FRONT (drop-down) via orbit pitch change
      // 2) FRONT → LEFT via in-place yaw (neck turn; position fixed)
      // 3) LEFT → FRONT via in-place yaw (neck return; position fixed)
      const orbitYawDeg = this.cameraPhase === 'INTRO' ? cameraPose.yaw : CAMERA_POSES.FRONT.yaw;
      const orbitPitchDeg = this.cameraPhase === 'INTRO' ? cameraPose.pitch : CAMERA_POSES.FRONT.pitch;
      const orbitYawRad = orbitYawDeg * DEG2RAD;
      const orbitPitchRad = orbitPitchDeg * DEG2RAD;

      const viewYawDeg = this.cameraPhase === 'LEFT' ? orbitYawDeg + 90 : orbitYawDeg;
      const viewPitchDeg = orbitPitchDeg;

      // Radius must be derived from the active camera pose, not from the scroll timeline, otherwise the
      // camera "moves" even in FRONT lock as scrollProgress changes.
      let radius = cameraPose.radius;
      if (entry) {
         const fovRad = Math.max(1e-4, (cameraPose.fov * DEG2RAD) / 2);
         const minDistance = (sphereRadius / Math.sin(fovRad)) * 1.35;
         radius = Math.max(radius, minDistance);
      }

      if (entry) {
         const anchorX = cameraPose.anchorX;
         const anchorY = cameraPose.anchorY;
         const anchorZ = cameraPose.anchorZ;
         if (
            typeof anchorX === 'number' &&
            typeof anchorY === 'number' &&
            typeof anchorZ === 'number'
         ) {
            this.anchorWorld.set(anchorX, anchorY, anchorZ);
         } else {
            this.anchorWorld.set(CAMERA_ANCHOR.x, CAMERA_ANCHOR.y, CAMERA_ANCHOR.z);
         }
         this.targetWorld.copy(this.anchorWorld).lerp(this.centerWorld, trackRaw);
      } else {
         this.targetWorld.set(CAMERA_ANCHOR.x, CAMERA_ANCHOR.y, CAMERA_ANCHOR.z);
      }

      // Do not modify the camera target during chase: the camera must never track the spinner.

      const targetSmooth = lerp(0.08, 0.22, speed);
      if (this.cameraInitialized) {
         smoothDampVector3(
            this.targetWorldSmoothed,
            this.targetWorld,
            this.targetWorldVelocity,
            targetSmooth,
            30,
            dt,
            this.targetWorldSmoothed
         );
      } else {
         this.targetWorldSmoothed.copy(this.targetWorld);
      }
      if (shouldSnap) {
         this.targetWorldSmoothed.copy(this.targetWorld);
         this.targetWorldVelocity.set(0, 0, 0);
      }

      this.desiredCameraPos.set(
         this.targetWorldSmoothed.x + radius * Math.cos(orbitPitchRad) * Math.sin(orbitYawRad),
         this.targetWorldSmoothed.y + radius * Math.sin(orbitPitchRad),
         this.targetWorldSmoothed.z + radius * Math.cos(orbitPitchRad) * Math.cos(orbitYawRad)
      );

      const cameraSmooth = lerp(0.12, 0.34, speed) + chaseIntent * 0.08;
      if (this.cameraInitialized) {
         smoothDampVector3(
            this.camera.position,
            this.desiredCameraPos,
            this.cameraPosVelocity,
            cameraSmooth,
            65,
            dt,
            this.camera.position
         );
      } else {
         this.camera.position.copy(this.desiredCameraPos);
      }
      if (shouldSnap) {
      this.camera.position.copy(this.desiredCameraPos);
      this.cameraPosVelocity.set(0, 0, 0);
      }

      this.camera.fov = cameraPose.fov;
      this.camera.updateProjectionMatrix();

      const viewYawRad = viewYawDeg * DEG2RAD;
      const viewPitchRad = viewPitchDeg * DEG2RAD;

      // Camera forward (view direction) expressed as yaw/pitch around world up — no offsets.
      // When viewYaw/viewPitch match the orbit angles, this points exactly at the anchor target.
      let lookDistance = this.camera.position.distanceTo(this.targetWorldSmoothed);
      if (lookDistance < 1e-4) {
         lookDistance = 1;
      }

      this.cameraDir.set(
         -Math.cos(viewPitchRad) * Math.sin(viewYawRad),
         -Math.sin(viewPitchRad),
         -Math.cos(viewPitchRad) * Math.cos(viewYawRad)
      );
      if (this.cameraDir.lengthSq() < 1e-8) {
         this.cameraDir.set(0, 0, -1);
      } else {
         this.cameraDir.normalize();
      }

      // Orthonormal basis for downstream choreography math.
      this.cameraRight.crossVectors(this.cameraDir, THREE.Object3D.DEFAULT_UP);
      if (this.cameraRight.lengthSq() < 1e-8) {
         this.cameraRight.set(1, 0, 0);
      } else {
         this.cameraRight.normalize();
      }
      this.cameraUp.crossVectors(this.cameraRight, this.cameraDir).normalize();

      this.desiredLookAt.copy(this.camera.position).addScaledVector(this.cameraDir, lookDistance);

      // Fast, deterministic neck turn (no time-based waits in tests; this converges via RAF frames).
      const lookSmooth = this.cameraPhase === 'INTRO' ? lerp(0.08, 0.22, speed) + chaseIntent * 0.06 : 0.06;
      if (this.cameraInitialized) {
         smoothDampVector3(
            this.lookAtTarget,
            this.desiredLookAt,
            this.cameraLookVelocity,
            lookSmooth,
            80,
            dt,
            this.lookAtTarget
         );
      } else {
         this.lookAtTarget.copy(this.desiredLookAt);
      }
      if (shouldSnap) {
         this.lookAtTarget.copy(this.desiredLookAt);
         this.cameraLookVelocity.set(0, 0, 0);
      }
      this.camera.lookAt(this.lookAtTarget);
      this.cameraInitialized = true;

      this.camera.updateMatrixWorld(true);
      this.spinnerPivot.updateWorldMatrix(true, true);
      let spinnerOrbitPivot = 0;
      let spinnerOrbitMesh = 0;
      if (entry) {
         spinnerOrbitMesh = entry.orbitOffset;
         spinnerOrbitPivot = Math.hypot(
            this.spinnerPivot.position.x - this.spinnerBase.x,
            this.spinnerPivot.position.z - this.spinnerBase.z
         );
         spinnerOrbitRadius = Math.max(spinnerOrbitMesh, spinnerOrbitPivot);
         this.spinnerOrbitMax = Math.max(this.spinnerOrbitMax, spinnerOrbitRadius);
      }
      let isSpinnerVisible = true;
      // Visibility will be finalized after we compute NDC bounds below (more reliable than sphere-frustum
      // intersection when we care about "fully offscreen" gating).

      // Visibility must be physical (viewport/NDC-based), not time-based.
      // The spinner becomes "gone" only once it actually leaves the viewport.
      this.sparks.group.visible = true;

      const captureCenter = entry ? this.centerWorld : this.spinnerPivot.position;
      const captureRadius = entry ? sphereRadius : 0;
      this.captureNdc.copy(captureCenter).project(this.camera);
      this.camera.getWorldDirection(this.captureForward);
      this.captureDelta.copy(captureCenter).sub(this.camera.position);
      const forwardDist = this.captureForward.dot(this.captureDelta);
      const distance = this.captureDelta.length();
      const fovRad = this.camera.fov * DEG2RAD;
      const ndcRadiusY =
         forwardDist > 1e-3 && captureRadius > 0
            ? captureRadius / forwardDist / Math.tan(Math.max(1e-4, fovRad / 2))
            : 0;

      const ndcZOk = this.captureNdc.z >= -1 && this.captureNdc.z <= 1;
      const offscreenLeft = this.captureNdc.x + ndcRadiusY < -1.02;
      const offscreenRight = this.captureNdc.x - ndcRadiusY > 1.02;
      const fullyOffscreen =
         !ndcZOk ||
         offscreenLeft ||
         offscreenRight ||
         this.captureNdc.y + ndcRadiusY < -1.02 ||
         this.captureNdc.y - ndcRadiusY > 1.02;
      isSpinnerVisible = !fullyOffscreen;

      // Choreography: spinner drives camera (never the other way around).
      if (!this.leftCycleCompleted) {
         if (
            this.spinnerChoreo === 'TIMELINE' &&
            this.cameraPhase === 'FRONT' &&
            offscreenLeft
         ) {
            // Spinner has fully left the viewport (front-facing). Freeze it offscreen left.
            this.spinnerChoreo = 'HOLD_LEFT';
            this.spinnerGonePos.copy(this.spinnerBase);
            this.leftTurnPulses = 0;
            this.returnPulses = 0;
         }

         if (this.spinnerChoreo === 'HOLD_LEFT' && this.cameraPhase === 'FRONT' && isScrollPulse) {
            // Require additional scroll pulses after it leaves before turning left.
            this.leftTurnPulses += 1;
            if (this.leftTurnPulses >= 2) {
               this.cameraPhase = 'LEFT';
               this.spinnerChoreo = 'LEFT_VIEW';
            }
         }

         if (this.spinnerChoreo === 'LEFT_VIEW' && this.cameraPhase === 'LEFT' && isScrollPulse) {
            // Once we're looking left, a new scroll pulse sends the spinner back home.
            this.spinnerChoreo = 'RETURNING';
            this.spinnerReturnT = 0;
            this.spinnerReturnStart.copy(this.spinnerGonePos);
            const returnDepth = Math.max(0.1, forwardDist);
            const halfHeight = Math.tan(fovRad / 2) * returnDepth;
            const halfWidth = halfHeight * this.camera.aspect;
            const edgeOffset = halfWidth * 1.12;
            this.spinnerReturnEnd
               .copy(this.camera.position)
               .addScaledVector(this.cameraDir, returnDepth)
               .addScaledVector(this.cameraRight, edgeOffset);
         }

         if (
            this.spinnerChoreo === 'HOLD_RIGHT' &&
            this.cameraPhase === 'LEFT' &&
            offscreenRight &&
            isScrollPulse
         ) {
            // After the spinner is gone to the right, require extra scroll input to return front.
            this.returnPulses += 1;
            if (this.returnPulses >= 2) {
               this.cameraPhase = 'FRONT';
               this.leftCycleCompleted = true;
               this.spinnerChoreo = 'TIMELINE';
            }
         }
      }

      if (entry) {
         entry.group.visible = true;
      }

      globalThis.window.__TYCN_LANDING_CAPTURE = {
         scrollProgress: this.scrollProgress,
         scrollVelocity: this.scrollVelocity,
         timelineTime,
         spinner: {
            ndcX: this.captureNdc.x,
            ndcY: this.captureNdc.y,
            ndcRadiusY,
            distance,
            forwardDistance: forwardDist,
            orbitRadius: spinnerOrbitRadius,
            orbitMaxRadius: this.spinnerOrbitMax,
            orbitPivot: spinnerOrbitPivot,
            orbitMesh: spinnerOrbitMesh,
            visible: isSpinnerVisible,
            offscreenLeft,
            offscreenRight,
         },
         camera: {
            fov: this.camera.fov,
            aspect: this.camera.aspect,
            focusX: 0,
            focusY: 0,
            yaw: viewYawDeg,
            pitch: viewPitchDeg,
            position: {
               x: this.camera.position.x,
               y: this.camera.position.y,
               z: this.camera.position.z,
            },
            phase: this.cameraPhase,
         },
         choreo: this.spinnerChoreo,
      };

      if (entry) {
         const originY = entry.bottomY + entry.size.y * 0.02;
         this.sparkOrigin.set(0, originY, 0);
         this.spinnerSpin.localToWorld(this.sparkOrigin);
         this.sparks.setOrigin(this.sparkOrigin);
      }
      this.sparks.update(dt);

      return {
         scrollProgress: this.scrollProgress,
         scrollVelocity: this.scrollVelocity,
         time: this.time,
         timelineTime,
         spinnerPosition: { ...baseSpinner },
         spinnerWobble: { toeX, toeZ, bob },
         spinnerLean: lean,
         spinnerIntensity: spinIntensity,
         cameraOrbit: cameraPose,
         cameraPosition: this.camera.position.clone(),
         cameraLookAt: this.lookAtTarget.clone(),
         cameraYaw: viewYawDeg,
         chaseGate: 1,
         spinnerVisible: isSpinnerVisible,
      };

}

dispose() {
this.sparks.dispose();
for (const entry of this.entries.values()) {
entry.engine.dispose();
}
this.entries.clear();
}

private getActiveEntry() {
if (this.activeVariantId === null) return null;
return this.entries.get(this.activeVariantId) ?? null;
}

private getWigglePoint(radius: number) {
const theta = TAU _ this.wiggleRng();
const phi = Math.acos(2 _ this.wiggleRng() - 1);
this.wiggleScratch.set(
radius _ Math.sin(phi) _ Math.cos(theta),
radius _ Math.sin(phi) _ Math.sin(theta),
radius \* Math.cos(phi)
);
return this.wiggleScratch;
}

private sampleTimeline(time: number): {
spinner: SpinnerDestination;
camera: CameraDestination;
} {
const first = SCROLL_FRAMES[0];
if (!first) {
return {
spinner: { x: 0, y: 0, z: 0 },
camera: { radius: 6.5, yaw: 0, pitch: 45, fov: 42, mode: 'orbit' },
};
}

      let prevSpinner = first.spinner;
      let prevCamera = first.camera;
      let cursor = 0;

      for (const frame of SCROLL_FRAMES.slice(1)) {
         const start = cursor;
         const end = cursor + frame.dur;
         const targetCamera = this.mergeCamera(prevCamera, frame.camera);

         if (time <= end) {
            const localT = frame.dur > 0 ? (time - start) / frame.dur : 1;
            const spinnerEase = resolveEase(frame.ease?.spinner);
            const cameraEase = resolveEase(frame.ease?.camera);
            const spinnerT = spinnerEase(clamp(localT, 0, 1));
            const cameraT = cameraEase(clamp(localT, 0, 1));
            return {
               spinner: {
                  x: lerp(prevSpinner.x, frame.spinner.x, spinnerT),
                  y: lerp(prevSpinner.y, frame.spinner.y, spinnerT),
                  z: lerp(prevSpinner.z, frame.spinner.z, spinnerT),
               },
               camera: this.lerpCamera(prevCamera, targetCamera, cameraT),
            };
         }

         prevSpinner = frame.spinner;
         prevCamera = targetCamera;
         cursor = end;
      }

      return { spinner: prevSpinner, camera: prevCamera };

}

private mergeCamera(prev: CameraDestination, next: CameraDestination): CameraDestination {
const merged: CameraDestination = {
radius: next.radius,
yaw: next.yaw,
pitch: next.pitch,
fov: next.fov,
mode: next.mode,
};
const track = typeof next.track === 'number' ? next.track : prev.track;
const anchorX = typeof next.anchorX === 'number' ? next.anchorX : prev.anchorX;
const anchorY = typeof next.anchorY === 'number' ? next.anchorY : prev.anchorY;
const anchorZ = typeof next.anchorZ === 'number' ? next.anchorZ : prev.anchorZ;
const focusX = typeof next.focusX === 'number' ? next.focusX : prev.focusX;
const focusY = typeof next.focusY === 'number' ? next.focusY : prev.focusY;
const focusZ = typeof next.focusZ === 'number' ? next.focusZ : prev.focusZ;

      if (typeof track === 'number') merged.track = track;
      if (typeof anchorX === 'number') merged.anchorX = anchorX;
      if (typeof anchorY === 'number') merged.anchorY = anchorY;
      if (typeof anchorZ === 'number') merged.anchorZ = anchorZ;
      if (typeof focusX === 'number') merged.focusX = focusX;
      if (typeof focusY === 'number') merged.focusY = focusY;
      if (typeof focusZ === 'number') merged.focusZ = focusZ;

      return merged;

}

private lerpOptional(from?: number, to?: number, t = 0) {
if (typeof from === 'number' && typeof to === 'number') return lerp(from, to, t);
if (typeof to === 'number') return to;
return from;
}

private lerpCamera(
from: CameraDestination,
to: CameraDestination,
t: number
): CameraDestination {
const blended: CameraDestination = {
radius: lerp(from.radius, to.radius, t),
yaw: lerp(from.yaw, to.yaw, t),
pitch: lerp(from.pitch, to.pitch, t),
fov: lerp(from.fov, to.fov, t),
mode: to.mode,
};
const track = this.lerpOptional(from.track, to.track, t);
const anchorX = this.lerpOptional(from.anchorX, to.anchorX, t);
const anchorY = this.lerpOptional(from.anchorY, to.anchorY, t);
const anchorZ = this.lerpOptional(from.anchorZ, to.anchorZ, t);
const focusX = this.lerpOptional(from.focusX, to.focusX, t);
const focusY = this.lerpOptional(from.focusY, to.focusY, t);
const focusZ = this.lerpOptional(from.focusZ, to.focusZ, t);

      if (typeof track === 'number') blended.track = track;
      if (typeof anchorX === 'number') blended.anchorX = anchorX;
      if (typeof anchorY === 'number') blended.anchorY = anchorY;
      if (typeof anchorZ === 'number') blended.anchorZ = anchorZ;
      if (typeof focusX === 'number') blended.focusX = focusX;
      if (typeof focusY === 'number') blended.focusY = focusY;
      if (typeof focusZ === 'number') blended.focusZ = focusZ;

      return blended;

}
}

export default MotionMaster;
