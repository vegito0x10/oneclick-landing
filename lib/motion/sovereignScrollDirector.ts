export type SovereignPhase =
   | 'INTRO_CAMERA'
   | 'PAGE_SCROLL'
   | 'PAGE3_SPINNER_EXIT'
   | 'PAGE3_CAMERA_LEFT'
   | 'PAGE3_PAUSE'
   | 'PAGE3_SPINNER_RETURN'
   | 'PAGE3_CAMERA_RIGHT';

export type SovereignCameraPhase = 'INTRO' | 'FRONT' | 'LEFT';

export interface SovereignFrameState {
   phase: SovereignPhase;
   scrollLocked: boolean;
   activeSectionId: string;
   scrollProgress: number;
   scrollVelocity: number;
   sparks: {
      intensity: number;
      burst: number;
   };
   camera: {
      phase: SovereignCameraPhase;
      yawDeg: number;
      pitchDeg: number;
      fov: number;
      position: { x: number; y: number; z: number };
      lookAt: { x: number; y: number; z: number };
   };
   spinner: {
      position: { x: number; y: number; z: number };
      spinAngleRad: number;
   };
}

export interface SovereignScrollDirectorOptions {
   /**
    * Wheel delta (in px) required to complete the intro camera drop.
    * Larger values make the intro take more scroll "energy".
    */
   introScrollUnits?: number;
}

const TAU = Math.PI * 2;
const DEG2RAD = Math.PI / 180;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 2);
const smootherstep = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
const easeOutBack = (t: number, overshoot = 1.25) => {
   const c1 = overshoot;
   const c3 = c1 + 1;
   const x = t - 1;
   return 1 + c3 * x * x * x + c1 * x * x;
};
const quadBezier = (a: number, b: number, c: number, t: number) => {
   const u = 1 - t;
   return u * u * a + 2 * u * t * b + t * t * c;
};
const rpmToOmega = (rpm: number) => (rpm * TAU) / 60;

const CAMERA_ANCHOR = { x: 0, y: 0.02, z: 0 } as const;
const CAMERA_FRONT = { yaw: 6, pitch: 12, radius: 10.3, fov: 58 } as const;
const CAMERA_BIRDEYE = { yaw: CAMERA_FRONT.yaw, pitch: 80, radius: 11, fov: 60 } as const;

const SPINNER_ORIGIN = { x: 0, y: 0.05, z: 0 } as const;

// PAGE 3 is intentionally cinematic: slower with stronger acceleration/deceleration.
const PAGE3_EXIT_SCROLL_UNITS = 2400;
const PAGE3_TURN_SCROLL_UNITS = 3200;
const PAGE3_PAUSE_SCROLL_UNITS = 900;
const PAGE3_RETURN_SCROLL_UNITS = 2600;

const PAGE4_TO_PAGE5_PROGRESS_SPAN = 0.13;
const PAGE5_CLOSE_POS = { x: 0.12, y: -0.22, z: 3.85 } as const;

const SPINNER_BASE_RPM = 340;
const SPINNER_PAGE3_RPM = 520;
const SPINNER_PAGE3_LOCK_RPM = 680;
const SPINNER_EXIT_DISTANCE = 12;
const SPINNER_LANDING_HEIGHT = 1.35;
const SPINNER_LANDING_GRAVITY = 6.8;
const SPINNER_LANDING_RESTITUTION = 0.28;
const SPINNER_LANDING_MAX_BOUNCES = 2;

const SPARKS_BURST_COUNT = 365;
// Keep LEFT view as a clean 90° neck turn so the origin sits clearly offscreen-right (no “behind camera” ambiguity).
const PAGE3_YAW_DELTA_DEG = 90;

const SECTION_ORDER: Record<string, number> = {
   'hero': 0,
   'products': 1,
   'real-estate': 2,
   'terminal': 3,
   'portfolio': 4,
   'security': 5,
   'faq': 6,
   'cta': 7,
};

const getSectionIndex = (sectionId: string) =>
   typeof sectionId === 'string' && sectionId in SECTION_ORDER
      ? (SECTION_ORDER[sectionId] ?? 0)
      : 0;

const computeOrbitPosition = (
   yawDeg: number,
   pitchDeg: number,
   radius: number,
   anchor = CAMERA_ANCHOR
) => {
   const yawRad = yawDeg * DEG2RAD;
   const pitchRad = pitchDeg * DEG2RAD;
   return {
      x: anchor.x + radius * Math.cos(pitchRad) * Math.sin(yawRad),
      y: anchor.y + radius * Math.sin(pitchRad),
      z: anchor.z + radius * Math.cos(pitchRad) * Math.cos(yawRad),
   };
};

const computeForward = (yawDeg: number, pitchDeg: number) => {
   const yawRad = yawDeg * DEG2RAD;
   const pitchRad = pitchDeg * DEG2RAD;
   const cosPitch = Math.cos(pitchRad);
   return {
      x: -cosPitch * Math.sin(yawRad),
      y: -Math.sin(pitchRad),
      z: -cosPitch * Math.cos(yawRad),
   };
};

const computeLookAt = (
   position: { x: number; y: number; z: number },
   yawDeg: number,
   pitchDeg: number,
   distance: number
) => {
   const fwd = computeForward(yawDeg, pitchDeg);
   return {
      x: position.x + fwd.x * distance,
      y: position.y + fwd.y * distance,
      z: position.z + fwd.z * distance,
   };
};

export class SovereignScrollDirector {
   private phase: SovereignPhase = 'INTRO_CAMERA';
   private cameraPhase: SovereignCameraPhase = 'INTRO';

   private introAccumulated = 0;
   private page3ExitAccumulated = 0;
   private page3TurnLeftAccumulated = 0;
   private page3PauseAccumulated = 0;
   private page3ReturnAccumulated = 0;
   private page3TurnRightAccumulated = 0;

   private lastWheelTimeMs: number | null = null;
   private lastWheelVelocity = 0;

   private pageProgress = 0;
   private pageVelocity = 0;
   private activeSectionId = 'hero';

   private page3Completed = false;
   private page3ExitDest: { x: number; y: number; z: number } | null = null;

   private page4StartProgress: number | null = null;
   private page5StartProgress: number | null = null;

   private introScrollUnits: number;
   private spinAngle = 0;
   private lastState: SovereignFrameState | null = null;

   private landingActive = true;
   private landingY = SPINNER_ORIGIN.y + SPINNER_LANDING_HEIGHT;
   private landingVelocity = 0;
   private landingBounces = 0;
   private landingBurstFired = false;
   private pendingSparksBurst = 0;

   constructor(opts: SovereignScrollDirectorOptions = {}) {
      this.introScrollUnits = Math.max(200, opts.introScrollUnits ?? 1200);
      this.lastState = this.computeState();
   }

   setPageScroll(progress: number, velocity: number) {
      this.pageProgress = clamp(progress, 0, 1);
      this.pageVelocity = velocity;
   }

   setActiveSection(sectionId: string) {
      if (typeof sectionId !== 'string' || sectionId.trim() === '') return;
      this.activeSectionId = sectionId;

      const idx = getSectionIndex(sectionId);
      if (idx < getSectionIndex('terminal')) {
         this.page4StartProgress = null;
         this.page5StartProgress = null;
      } else if (idx < getSectionIndex('portfolio')) {
         this.page5StartProgress = null;
      }

      if (sectionId === 'terminal') {
         this.page4StartProgress ??= this.pageProgress;
      }
      if (sectionId === 'portfolio') {
         this.page5StartProgress ??= this.pageProgress;
      }

      if (this.phase === 'PAGE_SCROLL' && sectionId === 'real-estate' && !this.page3Completed) {
         this.startPage3();
      }
   }

   /**
    * Returns true if the scroll should be prevented from progressing the page.
    */
   onWheel(deltaY: number, nowMs: number): boolean {
      if (!Number.isFinite(deltaY) || !Number.isFinite(nowMs)) {
         return this.phase !== 'PAGE_SCROLL';
      }

      if (this.lastWheelTimeMs !== null) {
         const dtMs = Math.max(1, nowMs - this.lastWheelTimeMs);
         this.lastWheelVelocity = (deltaY / dtMs) * 1000;
      }
      this.lastWheelTimeMs = nowMs;

      switch (this.phase) {
         case 'PAGE_SCROLL': {
            const atTop = this.activeSectionId === 'hero' && this.pageProgress <= 0.0001;
            if (atTop && deltaY < 0) {
               this.phase = 'INTRO_CAMERA';
               this.cameraPhase = 'INTRO';
               this.introAccumulated = this.introScrollUnits;
               return true;
            }

            if (this.activeSectionId === 'real-estate') {
               if (deltaY > 0 && !this.page3Completed) {
                  this.startPage3();
                  return true;
               }
               if (deltaY < 0 && this.page3Completed) {
                  this.startPage3Reverse();
                  return true;
               }
            }

            return false;
         }

         case 'INTRO_CAMERA': {
            if (deltaY !== 0) {
               this.introAccumulated = clamp(
                  this.introAccumulated + deltaY,
                  0,
                  this.introScrollUnits
               );
            }
            if (this.introAccumulated >= this.introScrollUnits) {
               this.cameraPhase = 'FRONT';
               this.phase = 'PAGE_SCROLL';
            }
            return true;
         }

         case 'PAGE3_SPINNER_EXIT': {
            if (deltaY !== 0) {
               this.page3ExitAccumulated = clamp(
                  this.page3ExitAccumulated + deltaY,
                  0,
                  PAGE3_EXIT_SCROLL_UNITS
               );
            }
            if (deltaY > 0 && this.page3ExitAccumulated >= PAGE3_EXIT_SCROLL_UNITS) {
               this.phase = 'PAGE3_CAMERA_LEFT';
               this.page3TurnLeftAccumulated = 0;
            }
            if (deltaY < 0 && this.page3ExitAccumulated <= 0) {
               // Fully reversed back to origin: unlock and allow the page to scroll upward.
               this.phase = 'PAGE_SCROLL';
               this.page3Completed = false;
            }
            return true;
         }

         case 'PAGE3_CAMERA_LEFT': {
            if (deltaY !== 0) {
               this.page3TurnLeftAccumulated = clamp(
                  this.page3TurnLeftAccumulated + deltaY,
                  0,
                  PAGE3_TURN_SCROLL_UNITS
               );
            }
            if (deltaY > 0 && this.page3TurnLeftAccumulated >= PAGE3_TURN_SCROLL_UNITS) {
               this.cameraPhase = 'LEFT';
               this.phase = 'PAGE3_PAUSE';
               this.page3PauseAccumulated = 0;
            }
            if (deltaY < 0 && this.page3TurnLeftAccumulated <= 0) {
               this.cameraPhase = 'FRONT';
               this.phase = 'PAGE3_SPINNER_EXIT';
               this.page3ExitAccumulated = PAGE3_EXIT_SCROLL_UNITS;
            }
            return true;
         }

         case 'PAGE3_PAUSE': {
            if (deltaY !== 0) {
               this.page3PauseAccumulated = clamp(
                  this.page3PauseAccumulated + deltaY,
                  0,
                  PAGE3_PAUSE_SCROLL_UNITS
               );
            }
            if (deltaY > 0 && this.page3PauseAccumulated >= PAGE3_PAUSE_SCROLL_UNITS) {
               this.phase = 'PAGE3_SPINNER_RETURN';
               this.page3ReturnAccumulated = 0;
            }
            if (deltaY < 0 && this.page3PauseAccumulated <= 0) {
               this.phase = 'PAGE3_CAMERA_LEFT';
               this.page3TurnLeftAccumulated = PAGE3_TURN_SCROLL_UNITS;
            }
            return true;
         }

         case 'PAGE3_SPINNER_RETURN': {
            if (deltaY !== 0) {
               this.page3ReturnAccumulated = clamp(
                  this.page3ReturnAccumulated + deltaY,
                  0,
                  PAGE3_RETURN_SCROLL_UNITS
               );
            }
            if (deltaY > 0 && this.page3ReturnAccumulated >= PAGE3_RETURN_SCROLL_UNITS) {
               this.phase = 'PAGE3_CAMERA_RIGHT';
               this.page3TurnRightAccumulated = 0;
            }
            if (deltaY < 0 && this.page3ReturnAccumulated <= 0) {
               this.phase = 'PAGE3_PAUSE';
               this.page3PauseAccumulated = PAGE3_PAUSE_SCROLL_UNITS;
            }
            return true;
         }

         case 'PAGE3_CAMERA_RIGHT': {
            if (deltaY !== 0) {
               this.page3TurnRightAccumulated = clamp(
                  this.page3TurnRightAccumulated + deltaY,
                  0,
                  PAGE3_TURN_SCROLL_UNITS
               );
            }
            if (deltaY > 0 && this.page3TurnRightAccumulated >= PAGE3_TURN_SCROLL_UNITS) {
               this.cameraPhase = 'FRONT';
               this.phase = 'PAGE_SCROLL';
               this.page3Completed = true;
            }
            if (deltaY < 0 && this.page3TurnRightAccumulated <= 0) {
               this.cameraPhase = 'LEFT';
               this.phase = 'PAGE3_SPINNER_RETURN';
               this.page3ReturnAccumulated = PAGE3_RETURN_SCROLL_UNITS;
            }
            return true;
         }

         default: {
            return false;
         }
      }
   }

   tick(dt: number): SovereignFrameState {
      if (this.landingActive) {
         const gravity = SPINNER_LANDING_GRAVITY;
         this.landingVelocity -= gravity * Math.max(0, dt);
         this.landingY += this.landingVelocity * Math.max(0, dt);

         if (this.landingY <= SPINNER_ORIGIN.y) {
            if (!this.landingBurstFired && this.pendingSparksBurst <= 0) {
               this.pendingSparksBurst = SPARKS_BURST_COUNT;
               this.landingBurstFired = true;
            }
            this.landingY = SPINNER_ORIGIN.y;
            if (this.landingBounces < SPINNER_LANDING_MAX_BOUNCES) {
               this.landingVelocity = -this.landingVelocity * SPINNER_LANDING_RESTITUTION;
               this.landingBounces += 1;
            } else {
               this.landingActive = false;
               this.landingVelocity = 0;
               this.landingY = SPINNER_ORIGIN.y;
            }
         }
      }

      const scrollVelocity =
         this.phase === 'PAGE_SCROLL' ? this.pageVelocity : this.lastWheelVelocity;
      let rpm = SPINNER_BASE_RPM;
      if (this.phase === 'PAGE3_CAMERA_LEFT' || this.phase === 'PAGE3_PAUSE') {
         rpm = SPINNER_PAGE3_LOCK_RPM;
      } else if (this.phase.startsWith('PAGE3_')) {
         rpm = SPINNER_PAGE3_RPM;
      }
      rpm += clamp(Math.abs(scrollVelocity) / 1800, 0, 1) * 140;
      const omega = rpmToOmega(rpm);
      this.spinAngle = (this.spinAngle + omega * Math.max(0, dt)) % TAU;
      this.lastState = this.computeState();
      this.pendingSparksBurst = 0;
      return this.lastState;
   }

   getLastState(): SovereignFrameState {
      return this.lastState ?? this.computeState();
   }

   private startPage3() {
      this.phase = 'PAGE3_SPINNER_EXIT';
      this.cameraPhase = 'FRONT';
      this.page3ExitAccumulated = 0;
      this.page3TurnLeftAccumulated = 0;
      this.page3PauseAccumulated = 0;
      this.page3ReturnAccumulated = 0;
      this.page3TurnRightAccumulated = 0;

      // Compute a destination that guarantees:
      // - In FRONT view the spinner fully leaves to the left (7 o'clock).
      // - In LEFT view the spinner is centered (camera "finds" it via a pure neck turn).
      const cameraPos = computeOrbitPosition(
         CAMERA_FRONT.yaw,
         CAMERA_FRONT.pitch,
         CAMERA_FRONT.radius,
         CAMERA_ANCHOR
      );
      const leftYaw = CAMERA_FRONT.yaw + PAGE3_YAW_DELTA_DEG;
      const leftForward = computeForward(leftYaw, CAMERA_FRONT.pitch);
      this.page3ExitDest = {
         x: cameraPos.x + leftForward.x * SPINNER_EXIT_DISTANCE,
         y: cameraPos.y + leftForward.y * SPINNER_EXIT_DISTANCE,
         z: cameraPos.z + leftForward.z * SPINNER_EXIT_DISTANCE,
      };
   }

   private startPage3Reverse() {
      if (this.page3ExitDest === null) {
         this.startPage3();
      }
      this.phase = 'PAGE3_CAMERA_RIGHT';
      this.cameraPhase = 'FRONT';
      this.page3ExitAccumulated = PAGE3_EXIT_SCROLL_UNITS;
      this.page3TurnLeftAccumulated = PAGE3_TURN_SCROLL_UNITS;
      this.page3PauseAccumulated = PAGE3_PAUSE_SCROLL_UNITS;
      this.page3ReturnAccumulated = PAGE3_RETURN_SCROLL_UNITS;
      this.page3TurnRightAccumulated = PAGE3_TURN_SCROLL_UNITS;
   }

   private computeSpinnerPosition(): { x: number; y: number; z: number } {
      const exitDest = this.page3ExitDest ?? { x: -8, y: -1.8, z: 10.8 };

      if (this.phase === 'PAGE3_SPINNER_EXIT') {
         const t = this.page3ExitAccumulated / PAGE3_EXIT_SCROLL_UNITS;
         const eased = smootherstep(clamp(t, 0, 1));
         const ctrl = {
            x: lerp(SPINNER_ORIGIN.x, exitDest.x, 0.35) + 0.35,
            y: lerp(SPINNER_ORIGIN.y, exitDest.y, 0.35) + 0.18,
            z: lerp(SPINNER_ORIGIN.z, exitDest.z, 0.35) + 0.7,
         };
         return {
            x: quadBezier(SPINNER_ORIGIN.x, ctrl.x, exitDest.x, eased),
            y: quadBezier(SPINNER_ORIGIN.y, ctrl.y, exitDest.y, eased),
            z: quadBezier(SPINNER_ORIGIN.z, ctrl.z, exitDest.z, eased),
         };
      }

      if (this.phase === 'PAGE3_CAMERA_LEFT' || this.phase === 'PAGE3_PAUSE') {
         // During the lock-on + pause, the spinner holds position (scroll controls translocation).
         // “Life” here comes from RPM + sparks intensity (and post FX), not position drift.
         return exitDest;
      }

      if (this.phase === 'PAGE3_SPINNER_RETURN') {
         const t = this.page3ReturnAccumulated / PAGE3_RETURN_SCROLL_UNITS;
         const eased = smootherstep(clamp(t, 0, 1));
         const ctrl = {
            x: lerp(exitDest.x, SPINNER_ORIGIN.x, 0.55) - 0.25,
            y: lerp(exitDest.y, SPINNER_ORIGIN.y, 0.55) - 0.08,
            z: lerp(exitDest.z, SPINNER_ORIGIN.z, 0.55) + 0.45,
         };
         return {
            x: quadBezier(exitDest.x, ctrl.x, SPINNER_ORIGIN.x, eased),
            y: quadBezier(exitDest.y, ctrl.y, SPINNER_ORIGIN.y, eased),
            z: quadBezier(exitDest.z, ctrl.z, SPINNER_ORIGIN.z, eased),
         };
      }

      if (this.phase === 'PAGE3_CAMERA_RIGHT') {
         return SPINNER_ORIGIN;
      }

      // After PAGE 3 sequence, keep the spinner stable through PAGE 3 → PAGE 4 travel.
      if (this.page3Completed && this.page4StartProgress === null) {
         return SPINNER_ORIGIN;
      }

      const sectionIdx = getSectionIndex(this.activeSectionId);

      // PAGE 4 → PAGE 5: scroll advances content and also moves the spinner closer (6 o'clock).
      const page4Idx = getSectionIndex('terminal');
      const page5Idx = getSectionIndex('portfolio');
      if (sectionIdx >= page4Idx && sectionIdx < page5Idx && this.page4StartProgress !== null) {
         const t = clamp(
            (this.pageProgress - this.page4StartProgress) / PAGE4_TO_PAGE5_PROGRESS_SPAN,
            0,
            1
         );
         const eased = easeOut(t);
         return {
            x: lerp(SPINNER_ORIGIN.x, PAGE5_CLOSE_POS.x, eased),
            y: lerp(SPINNER_ORIGIN.y, PAGE5_CLOSE_POS.y, eased),
            z: lerp(SPINNER_ORIGIN.z, PAGE5_CLOSE_POS.z, eased),
         };
      }

      // PAGE 5+: figure-skater motion, fully scroll-driven (no time-based drift).
      if (sectionIdx >= page5Idx && this.page5StartProgress !== null) {
         const denom = Math.max(1e-4, 1 - this.page5StartProgress);
         const t = clamp((this.pageProgress - this.page5StartProgress) / denom, 0, 1);
         const phi = t * TAU;
         const x =
            PAGE5_CLOSE_POS.x + Math.sin(phi * 1.25) * 0.32 + Math.sin(phi * 0.35 + 1.1) * 0.12;
         const y =
            PAGE5_CLOSE_POS.y + Math.sin(phi * 0.95 + 0.6) * 0.24 + Math.sin(phi * 2.1) * 0.07;
         const z = PAGE5_CLOSE_POS.z + Math.sin(phi * 0.7 + 0.25) * 0.32;
         return { x, y, z };
      }

      const base = SPINNER_ORIGIN;
      if (
         this.landingActive &&
         this.activeSectionId === 'hero' &&
         this.pageProgress <= 0.0001 &&
         this.phase === 'INTRO_CAMERA'
      ) {
         return { x: base.x, y: this.landingY, z: base.z };
      }

      return base;
   }

   private computeCameraViewYaw(): number {
      const leftYaw = CAMERA_FRONT.yaw + PAGE3_YAW_DELTA_DEG;

      if (this.cameraPhase === 'INTRO') return CAMERA_BIRDEYE.yaw;
      if (this.phase === 'PAGE3_CAMERA_LEFT') {
         const t = this.page3TurnLeftAccumulated / PAGE3_TURN_SCROLL_UNITS;
         const eased = smootherstep(clamp(t, 0, 1));
         const cinematic = easeOutBack(eased, 1.15);
         return lerp(CAMERA_FRONT.yaw, leftYaw, cinematic);
      }
      if (this.phase === 'PAGE3_CAMERA_RIGHT') {
         const t = this.page3TurnRightAccumulated / PAGE3_TURN_SCROLL_UNITS;
         const eased = smootherstep(clamp(t, 0, 1));
         const cinematic = easeOutBack(eased, 1.15);
         return lerp(leftYaw, CAMERA_FRONT.yaw, cinematic);
      }

      return this.cameraPhase === 'LEFT' ? leftYaw : CAMERA_FRONT.yaw;
   }

   private computeState(): SovereignFrameState {
      const introT = this.introScrollUnits > 0 ? this.introAccumulated / this.introScrollUnits : 1;
      const introDone = this.cameraPhase !== 'INTRO';

      const scrollProgress = introDone ? 1 + this.pageProgress : clamp(introT, 0, 1);
      const scrollLocked = this.phase !== 'PAGE_SCROLL';
      const scrollVelocity = scrollLocked ? this.lastWheelVelocity : this.pageVelocity;
      let sparksIntensity = 1 + clamp(Math.abs(scrollVelocity) / 1400, 0, 1) * 0.9;
      if (this.phase === 'PAGE3_CAMERA_LEFT' || this.phase === 'PAGE3_PAUSE') {
         sparksIntensity += 0.45;
      } else if (this.phase.startsWith('PAGE3_')) {
         sparksIntensity += 0.22;
      }
      sparksIntensity = clamp(sparksIntensity, 0.8, 2);

      const orbitYaw = CAMERA_FRONT.yaw;
      const orbitPitch = introDone
         ? CAMERA_FRONT.pitch
         : lerp(CAMERA_BIRDEYE.pitch, CAMERA_FRONT.pitch, easeOut(clamp(introT, 0, 1)));
      const orbitRadius = introDone
         ? CAMERA_FRONT.radius
         : lerp(CAMERA_BIRDEYE.radius, CAMERA_FRONT.radius, easeOut(clamp(introT, 0, 1)));
      const fov = introDone
         ? CAMERA_FRONT.fov
         : lerp(CAMERA_BIRDEYE.fov, CAMERA_FRONT.fov, easeOut(clamp(introT, 0, 1)));

      const viewYaw = this.computeCameraViewYaw();
      const viewPitch = orbitPitch;

      const camPos = computeOrbitPosition(orbitYaw, orbitPitch, orbitRadius, CAMERA_ANCHOR);
      const camLookAt = computeLookAt(camPos, viewYaw, viewPitch, orbitRadius);

      return {
         phase: this.phase,
         scrollLocked: this.phase !== 'PAGE_SCROLL',
         activeSectionId: this.activeSectionId,
         scrollProgress,
         scrollVelocity,
         sparks: {
            intensity: sparksIntensity,
            burst: this.pendingSparksBurst,
         },
         camera: {
            phase: this.cameraPhase,
            yawDeg: viewYaw,
            pitchDeg: viewPitch,
            fov,
            position: camPos,
            lookAt: camLookAt,
         },
         spinner: {
            position: this.computeSpinnerPosition(),
            spinAngleRad: this.spinAngle,
         },
      };
   }
}
