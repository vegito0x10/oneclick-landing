import * as THREE from 'three';

const TAU = Math.PI * 2;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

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

interface BurstTuning {
   speedMultiplier?: number;
   liftMultiplier?: number;
   spreadMultiplier?: number;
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
   private flowDirection = new THREE.Vector3(0, 0, 0);
   private flowStrength = 0;
   private flowScratch = new THREE.Vector3();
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
         typeof opts.shotIntervalMin === 'number' ? opts.shotIntervalMin : baseInterval * 0.65;
      this.shotIntervalMax =
         typeof opts.shotIntervalMax === 'number' ? opts.shotIntervalMax : baseInterval * 1.45;
      this.shotTimer = lerp(this.shotIntervalMin, this.shotIntervalMax, Math.random());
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
      this.material.opacity = clamp(0.7 + next * 0.45, 0.35, 1);
      const gain = 2.1 + next * 0.45;
      this.material.color.copy(this.baseColor).multiplyScalar(gain);
      this.glowMaterial.opacity = clamp(0.28 + next * 0.35, 0.18, 0.75);
      this.glowMaterial.color.copy(this.baseColor).multiplyScalar(gain * 1.2);
   }

   setOrigin(origin: THREE.Vector3) {
      this.origin.copy(origin);
   }

   /**
    * Bias newly-emitted sparks to travel in a preferred direction (e.g., behind a fast-moving object).
    * Strength is clamped to [0, 1]. This only affects new emissions; existing sparks keep their velocity.
    */
   setFlow(direction: THREE.Vector3, strength: number) {
      if (!(direction instanceof THREE.Vector3)) return;
      this.flowDirection.copy(direction);
      this.flowStrength = clamp(strength, 0, 1);
   }

   burst(count: number, tuning: BurstTuning = {}) {
      const amount = Math.max(0, Math.floor(count));
      if (amount <= 0) return;
      const speedMultiplier = tuning.speedMultiplier ?? 1;
      const liftMultiplier = tuning.liftMultiplier ?? 1;
      const spreadMultiplier = tuning.spreadMultiplier ?? 1;
      for (let i = 0; i < amount; i += 1) {
         this.resetSpark(this.cursor, false, speedMultiplier, liftMultiplier, spreadMultiplier);
         this.cursor = (this.cursor + 1) % this.count;
      }
      this.mesh.instanceMatrix.needsUpdate = true;
      this.glowMesh.instanceMatrix.needsUpdate = true;
   }

   update(dt: number) {
      if (dt <= 0) return;
      const rateBoost = 0.6 + this.intensity * 0.35;
      this.shotTimer -= dt * rateBoost;
      let shots = 0;
      while (this.shotTimer <= 0 && shots < 2) {
         this.resetSpark(this.cursor, false);
         this.cursor = (this.cursor + 1) % this.count;
         this.shotTimer += lerp(this.shotIntervalMin, this.shotIntervalMax, Math.random());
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

   private resetSpark(
      index: number,
      seedOnly: boolean,
      speedMultiplier = 1,
      liftMultiplier = 1,
      spreadMultiplier = 1
   ) {
      const idx = index * 3;
      const angle = Math.random() * TAU;
      const flowStrength = seedOnly ? 0 : this.flowStrength;
      let dirX = Math.cos(angle);
      let dirZ = Math.sin(angle);
      if (flowStrength > 0.001 && this.flowDirection.lengthSq() > 1e-6) {
         this.flowScratch.copy(this.flowDirection);
         this.flowScratch.y = 0;
         if (this.flowScratch.lengthSq() > 1e-6) {
            this.flowScratch.normalize();
            dirX = lerp(dirX, this.flowScratch.x, flowStrength);
            dirZ = lerp(dirZ, this.flowScratch.z, flowStrength);
            const mag = Math.hypot(dirX, dirZ);
            if (mag > 1e-6) {
               dirX /= mag;
               dirZ /= mag;
            }
         }
      }
      const speed = lerp(this.speedMin, this.speedMax, Math.random()) * speedMultiplier;
      const up =
         lerp(this.liftMin, this.liftMax, Math.random()) *
         liftMultiplier *
         (1 - flowStrength * 0.25);
      const spread = lerp(0.015, 0.05, Math.random()) * spreadMultiplier;
      this.positions[idx] = this.origin.x + dirX * spread;
      this.positions[idx + 1] = this.origin.y;
      this.positions[idx + 2] = this.origin.z + dirZ * spread;
      this.velocities[idx] = dirX * speed;
      this.velocities[idx + 1] = up;
      this.velocities[idx + 2] = dirZ * speed;
      this.lifetimes[index] = seedOnly ? Math.random() * 0.3 : 0;
      this.maxLifetimes[index] = lerp(this.lifeMin, this.lifeMax, Math.random());
      this.alive[index] = 1;
   }

   private scaleOut(index: number, matrix: THREE.Matrix4) {
      const idx = index * 3;
      matrix.compose(
         new THREE.Vector3(this.positions[idx], this.positions[idx + 1], this.positions[idx + 2]),
         new THREE.Quaternion(),
         new THREE.Vector3(0, 0, 0)
      );
   }
}
