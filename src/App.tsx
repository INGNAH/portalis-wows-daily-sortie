import { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig } from 'framer-motion';
import type { FilterCriteria, PortShip, ShipClass } from '@shared/types';
import { CLASS_CODE_MAP, CLASS_LABEL_MAP, DEFAULT_FILTER_CRITERIA, ROMAN_TIERS } from '@shared/constants';
import type { CameraFocusMode, OceanTelemetry } from '@/scene/types';
import { usePortData } from '@/hooks/usePortData';
import { useSortieStore } from '@/hooks/useSortieStore';
import { CanvasStage } from '@/components/CanvasStage';
import { TopBar } from '@/components/TopBar';
import { CommandDock } from '@/components/CommandDock';
import { FilterDrawer } from '@/components/FilterDrawer';
import { FleetDeck } from '@/components/FleetDeck';
import { AuthAndDataModal } from '@/components/AuthAndDataModal';
import { Button } from '@/components/UI';
import { isShipOnCooldown } from '@/core/randomizer';

export default function App() {
  const port = usePortData();
  const store = useSortieStore(port.accountKey, port.ships);
  const [zen, setZen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [deckVisible, setDeckVisible] = useState(true);
  const [activeClass, setActiveClass] = useState<ShipClass>('Battleship');
  const [preview, setPreview] = useState<PortShip | null>(null);
  const [pulse, setPulse] = useState(0);
  const [telemetry, setTelemetry] = useState<OceanTelemetry | null>(null);
  const [toast, setToast] = useState('');

  const draw = () => {
    const result = store.executeDraw({ forceReroll: !!store.currentDraw });
    setDeckVisible(true);
    if (result.ships[0]) {
      setPreview(result.ships[0]);
      setActiveClass(result.ships[0].type);
      setPulse((v) => v + 1);
    } else {
      setToast('当前没有符合条件的舰船，请放宽筛选');
    }
  };

  const preset = (p: Partial<FilterCriteria>) => {
    store.updateCriteria({ ...structuredClone(DEFAULT_FILTER_CRITERIA), ...p });
    draw();
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(''), 3500);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (port.error) setToast(port.error);
  }, [port.error]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (authOpen) setAuthOpen(false);
        else if (zen) setZen(false);
        else setFilterOpen(false);
      }
      if (
        e.code === 'Space' &&
        !e.repeat &&
        !authOpen &&
        !zen &&
        !(
          e.target instanceof HTMLElement &&
          (e.target.closest('input,textarea,select,button,a') || e.target.isContentEditable)
        )
      ) {
        e.preventDefault();
        draw();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const cooldownCount = Object.values(store.cooldownMap).filter((v) =>
    isShipOnCooldown(v.shipId, store.cooldownMap, store.criteria.cooldownDays),
  ).length;

  const hasDeck = !!(store.currentDraw && deckVisible);
  const focusMode: CameraFocusMode = zen
    ? 'zen'
    : filterOpen && hasDeck
      ? 'hero'
      : filterOpen
        ? 'drawer'
        : hasDeck
          ? 'deck'
          : 'hero';

  return (
    <MotionConfig reducedMotion="user">
      <main className="relative h-screen w-screen overflow-hidden porcelain-grain">
        <CanvasStage
          activeClass={activeClass}
          focusMode={focusMode}
          pulseSignal={pulse}
          onTelemetry={setTelemetry}
        />

        <div className="pointer-events-none absolute inset-0 z-10">
          {!zen && (
            <>
              <TopBar
                accountLabel={port.accountLabel}
                total={port.ships.length}
                pool={store.pool.length}
                today={store.todaySortiedIds.length}
                authenticated={!!port.user?.authenticated}
                onZen={() => setZen(true)}
                onAccount={() => setAuthOpen(true)}
              />

              {!filterOpen && (
                <div className="absolute right-8 top-24 text-right max-md:hidden">
                  <p className="font-mono-tech text-[9px] tracking-[.26em] text-slate-400">
                    VESSEL / {preview ? ROMAN_TIERS[preview.tier] : CLASS_CODE_MAP[activeClass]}
                  </p>
                  <p className="font-editorial mt-1.5 text-2xl tracking-wide text-slate-700">
                    {preview?.name || CLASS_LABEL_MAP[activeClass]}
                  </p>
                  <p className="font-mono-tech mt-1 text-[9px] tracking-[.18em] text-sky-700/70">
                    {CLASS_CODE_MAP[activeClass]} · {CLASS_LABEL_MAP[activeClass]}
                  </p>
                </div>
              )}

              <FleetDeck
                store={store}
                visible={deckVisible}
                accountLabel={port.accountLabel}
                onHide={() => setDeckVisible(false)}
                onPreview={(ship) => {
                  setPreview(ship);
                  setActiveClass(ship.type);
                }}
                onPreset={preset}
                onToast={setToast}
              />

              <AnimatePresence>
                {filterOpen && (
                  <FilterDrawer
                    store={store}
                    total={port.ships.length}
                    cooldownCount={cooldownCount}
                    onClose={() => setFilterOpen(false)}
                  />
                )}
              </AnimatePresence>

              <CommandDock
                store={store}
                filterOpen={filterOpen}
                onDraw={draw}
                onFilter={() => setFilterOpen((v) => !v)}
                onPreview={(type) => {
                  setActiveClass(type);
                  setPreview(null);
                }}
              />

              <p className="font-mono-tech absolute bottom-5 left-6 text-[9px] tracking-wider text-slate-400/90 max-lg:hidden">
                {telemetry
                  ? `${telemetry.particleCount.toLocaleString()} PARTICLES · ${Math.round(telemetry.fps)} FPS`
                  : 'INITIALIZING OCEAN'}
                <br />
                <span className="text-[8px] opacity-65">PORTALIS / INTERACTIVE HARBOR</span>
              </p>
            </>
          )}

          {zen && (
            <Button
              onClick={() => setZen(false)}
              className="glass-panel absolute bottom-5 right-5 text-slate-500 opacity-75 hover:opacity-100"
            >
              退出赏海 · ESC
            </Button>
          )}

          {toast && !zen && (
            <div
              role="status"
              className="glass-panel-strong absolute bottom-28 left-1/2 max-w-[80vw] -translate-x-1/2 rounded-full px-5 py-2 text-xs text-slate-700 max-md:bottom-44"
            >
              {toast}
            </div>
          )}
        </div>

        <AnimatePresence>
          {authOpen && (
            <AuthAndDataModal
              port={port}
              store={store}
              onClose={() => setAuthOpen(false)}
              onToast={setToast}
            />
          )}
        </AnimatePresence>
      </main>
    </MotionConfig>
  );
}
