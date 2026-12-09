import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Clock3, Copy, LockKeyhole, Sparkles, X } from 'lucide-react';
import { DEFAULT_CATEGORY_TIER_RULES, DRAW_STRATEGIES, NATION_CODE_MAP, ROMAN_TIERS } from '@shared/constants';
import type { FilterCriteria, PortShip } from '@shared/types';
import { formatSortieClipboardText, getTodayDateKey } from '@/core/randomizer';
import type { SortieStore } from '@/hooks/useSortieStore';
import { ShipClassIcon } from './ShipClassIcon';
import { Button, selected } from './UI';

export function FleetDeck({
  store: s,
  visible,
  accountLabel,
  onHide,
  onPreview,
  onPreset,
  onToast,
}: {
  store: SortieStore;
  visible: boolean;
  accountLabel: string;
  onHide: () => void;
  onPreview: (ship: PortShip) => void;
  onPreset: (p: Partial<FilterCriteria>) => void;
  onToast: (message: string) => void;
}) {
  const [copied, setCopied] = useState(false);
  const strategy = DRAW_STRATEGIES.find((v) => v.id === s.currentDraw?.strategy)?.shortLabel || '';

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(
        formatSortieClipboardText(s.currentDraw?.ships || [], {
          dateKey: getTodayDateKey(),
          strategyLabel: strategy,
          accountLabel,
        }),
      );
      setCopied(true);
      onToast('出航清单已复制到剪贴板');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast('复制失败，请允许浏览器访问剪贴板');
    }
  };

  if (!s.currentDraw || !visible) {
    return (
      <div className="pointer-events-none absolute bottom-32 left-6 z-10 max-w-[360px] max-md:bottom-44">
        <p className="font-mono-tech mb-3.5 text-[10px] tracking-[.26em] text-slate-400">
          A NEW DAY. A NEW HORIZON.
        </p>
        <h2 className="font-editorial mb-3 text-4xl leading-tight text-slate-800">今日，驶向何方？</h2>
        <p className="mb-5 max-w-[270px] text-xs leading-6 text-slate-500">
          七百巨舰静候指令。滑动海面拨动银尘粒子，点击启航抽取今日座驾。
        </p>
        <div className="flex flex-wrap gap-2">
          {[
            { label: '无重训主力 · 银X–★ / 金特VII–X', p: { tierFilterMode: 'byCategory' as const, categoryTierRules: structuredClone(DEFAULT_CATEGORY_TIER_RULES) } },
            { label: 'T10 旗舰排位', p: { tierFilterMode: 'unified' as const, tiers: [10] } },
            { label: '抢救 0 场吃灰船', p: { tierFilterMode: 'unified' as const, activity: 'unplayed' as const, strategy: 'dusty' as const } },
          ].map((v) => (
            <Button
              className="glass-panel !px-3.5 !py-1.5 !text-[11px] text-slate-700 hover:!bg-white/90"
              key={v.label}
              onClick={() => onPreset(v.p)}
            >
              {v.label} ↗
            </Button>
          ))}
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label="今日出航舰队"
      className="pointer-events-none absolute bottom-24 left-5 top-20 z-10 flex w-[356px] max-w-[calc(100vw-40px)] flex-col max-md:bottom-40"
    >
      <header className="pointer-events-auto mb-3 flex items-center justify-between px-1">
        <div>
          <p className="font-mono-tech mb-1 text-[9px] tracking-[.2em] text-slate-400">
            {getTodayDateKey()} / {strategy}
          </p>
          <h2 className="font-editorial text-xl text-slate-900">
            今日出航舰队{' '}
            <span className="font-mono-tech ml-1 text-[10px] text-slate-400">
              {s.lockedIds.length} 已锁定
            </span>
          </h2>
        </div>
        <div className="flex gap-1.5">
          <Button
            aria-label="复制出航单"
            title={copied ? '已复制' : '复制出航单'}
            onClick={copy}
            className="glass-panel inline-flex items-center gap-1.5 !px-2.5 !py-1.5 text-[11px] text-slate-600"
          >
            {copied ? <Check size={13} className="text-sky-600" /> : <Copy size={13} />}
            <span>{copied ? '已复制' : '复制'}</span>
          </Button>
          <Button
            aria-label="收起结果"
            title="收起舰队列表"
            onClick={onHide}
            className="glass-panel !px-2.5 !py-1.5 text-slate-500"
          >
            −
          </Button>
        </div>
      </header>

      <div className="thin-scroll pointer-events-auto space-y-2.5 overflow-y-auto pb-3 pr-1">
        {s.currentDraw.ships.map((ship, i) => {
          const isLocked = s.lockedIds.includes(ship.shipId);
          const isSortied = s.todaySortiedIds.includes(ship.shipId);
          const isDusty = (ship.daysSinceLastBattle || 0) >= 30;
          return (
            <motion.article
              key={ship.shipId}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.055, type: 'spring', stiffness: 280, damping: 26 }}
              onMouseEnter={() => onPreview(ship)}
              onFocus={() => onPreview(ship)}
              className="glass-panel card-sheen group rounded-2xl p-4 transition-all duration-300 hover:border-sky-600/20 hover:bg-white/90 hover:shadow-lg hover:shadow-sky-900/10"
            >
              <div className="flex gap-3.5">
                <div className="flex w-9 shrink-0 flex-col items-center justify-center gap-1 rounded-xl bg-slate-900/[0.03] py-2 text-slate-600">
                  <span className="font-editorial text-lg leading-none text-slate-800">
                    {ROMAN_TIERS[ship.tier]}
                  </span>
                  <ShipClassIcon type={ship.type} size={20} />
                  <span className="font-mono-tech text-[9px] text-slate-400">
                    {NATION_CODE_MAP[ship.nation] || ship.nation}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h3 className="font-editorial truncate text-xl font-semibold text-slate-900" title={ship.name}>
                      {ship.name}
                    </h3>
                    <span
                      className="shrink-0 rounded-full border border-current/20 px-2 py-0.5 text-[9px] font-medium"
                      style={{
                        color:
                          ship.category === 'premium'
                            ? '#B48A3E'
                            : ship.category === 'special'
                              ? '#4F46E5'
                              : '#64748b',
                      }}
                    >
                      {ship.category === 'premium' ? '金币' : ship.category === 'special' ? '特种' : '银币'}
                    </span>
                  </div>

                  <p className="font-mono-tech mt-1.5 flex items-center gap-1.5 text-[10px] text-slate-400">
                    {ship.battles === 0 ? (
                      <span className="inline-flex items-center gap-1 font-medium text-sky-600">
                        <Sparkles size={11} strokeWidth={1.8} />
                        首次出航
                      </span>
                    ) : (
                      <span>{ship.battles.toLocaleString()} 场</span>
                    )}
                    <span>·</span>
                    <span>胜率 {ship.pvpWinRate === null ? '—' : `${ship.pvpWinRate.toFixed(1)}%`}</span>
                  </p>

                  <p
                    className={`mt-1 flex items-center gap-1 text-[10px] ${
                      isDusty ? 'font-medium text-sky-700' : 'text-slate-400'
                    }`}
                  >
                    {ship.daysSinceLastBattle === null ? (
                      '尚未留下航迹'
                    ) : (
                      <>
                        {isDusty && <Clock3 size={11} strokeWidth={1.8} />}
                        <span>
                          {isDusty
                            ? `吃灰 ${ship.daysSinceLastBattle} 天`
                            : `距上次出航 ${ship.daysSinceLastBattle} 天`}
                        </span>
                      </>
                    )}
                  </p>

                  <div className="mt-3 flex items-center gap-1.5">
                    <Button
                      aria-label="锁定保留"
                      title={isLocked ? '取消锁定' : '锁定保留（重抽时不替换）'}
                      aria-pressed={isLocked}
                      onClick={() => s.toggleLock(ship.shipId)}
                      className={`!p-1.5 ${selected(isLocked)}`}
                    >
                      <LockKeyhole size={13} />
                    </Button>
                    <Button
                      title="打卡已出航并加入冷却池"
                      disabled={isSortied}
                      onClick={() => {
                        s.markSortied(ship);
                        onToast(`${ship.name} 已出航 · 已加入冷却池`);
                      }}
                      className="inline-flex items-center gap-1 !px-2.5 !py-1.5 !text-[10px]"
                    >
                      <Check size={12} />
                      {isSortied ? '已出航' : '出航打卡'}
                    </Button>
                    <Button
                      aria-label="移入黑名单"
                      title="永久移出随机池"
                      onClick={() => s.blacklistShip(ship.shipId)}
                      className="ml-auto !p-1.5 text-slate-400 hover:text-slate-800"
                    >
                      <X size={13} />
                    </Button>
                  </div>
                </div>
              </div>
            </motion.article>
          );
        })}
      </div>
    </section>
  );
}
