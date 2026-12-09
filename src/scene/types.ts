import type { ShipClass } from '@shared/types';

export type CameraFocusMode = 'hero' | 'deck' | 'drawer' | 'zen';

export interface OceanTelemetry {
  fps: number;
  particleCount: number;
  simulationMode: 'gpgpu-fbo' | 'analytical-fallback';
  activeClass: ShipClass;
  turbulenceEnergy: number; // 0..1 real-time cursor disturbance intensity
}

export interface OceanExperienceOptions {
  container: HTMLElement;
  initialClass?: ShipClass;
  onTelemetry?: (telemetry: OceanTelemetry) => void;
}

export interface OceanExperienceAPI {
  /** Morph the floating 3D particle warship smoothly to a target WoWS ship class */
  setShipClass(shipClass: ShipClass, options?: { burst?: boolean }): void;
  /** Trigger a dramatic radial wave + hull disintegration & reformation ceremony on draw */
  triggerSortiePulse(targetClass: ShipClass): void;
  /** Smoothly re-frame camera composition so the ship never collides with active HUD cards */
  setFocusMode(mode: CameraFocusMode): void;
  /** Clean up WebGL context, render targets, listeners and animation frames */
  dispose(): void;
}
