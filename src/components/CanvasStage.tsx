import { useEffect, useRef, useState } from 'react';
import { OceanExperience } from '@/scene/OceanExperience';
import type { CameraFocusMode, OceanExperienceAPI, OceanTelemetry } from '@/scene/types';
import type { ShipClass } from '@shared/types';
export function CanvasStage({ activeClass, focusMode, pulseSignal, onTelemetry }: { activeClass: ShipClass; focusMode: CameraFocusMode; pulseSignal: number; onTelemetry: (t: OceanTelemetry) => void }) {
  const container = useRef<HTMLDivElement>(null); const experience = useRef<OceanExperienceAPI | null>(null); const callback = useRef(onTelemetry); callback.current = onTelemetry;
  const [failed, setFailed] = useState(false);
  useEffect(() => { if (!container.current) return; try { experience.current = new OceanExperience({ container: container.current, onTelemetry: t => callback.current(t) }); } catch { setFailed(true); } return () => { experience.current?.dispose(); experience.current = null; }; }, []);
  useEffect(() => { experience.current?.setShipClass(activeClass); }, [activeClass]);
  useEffect(() => { experience.current?.setFocusMode(focusMode); }, [focusMode]);
  useEffect(() => { if (pulseSignal) experience.current?.triggerSortiePulse(activeClass); }, [pulseSignal]);
  return <div ref={container} className="fixed inset-0 z-0">{failed && <p className="absolute bottom-28 right-6 text-xs text-slate-400">3D 海面暂不可用 · 抽船功能正常</p>}</div>;
}
