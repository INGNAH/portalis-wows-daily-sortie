import { useState } from 'react';
import { motion } from 'framer-motion';
import { ChevronDown, Clock3, Sparkles } from 'lucide-react';
import { SHIP_CATEGORIES, SHIP_NATIONS, ROMAN_TIERS, formatTierSummary } from '@shared/constants';
import type { ShipCategory } from '@shared/types';
import type { SortieStore } from '@/hooks/useSortieStore';
import { Button, selected } from './UI';

export function FilterDrawer({
  store: s,
  total,
  cooldownCount,
  onClose,
}: {
  store: SortieStore;
  total: number;
  cooldownCount: number;
  onClose: () => void;
}) {
  const c = s.criteria;
  const [expandedCategory, setExpandedCategory] = useState<ShipCategory | null>('silver');
  const color = (category: ShipCategory) => category === 'premium' ? '#B48A3E' : category === 'special' ? '#4F46E5' : '#94a3b8';
  const tierGrid = (tiers: number[], onToggle: (tier: number) => void, label: string) => (
    <div className="grid grid-cols-6 gap-1" role="group" aria-label={label}>
      {Object.entries(ROMAN_TIERS).map(([tier, text]) => (
        <Button key={tier} aria-label={`${label} ${text}`} aria-pressed={tiers.includes(Number(tier))}
          onClick={() => onToggle(Number(tier))}
          className={`font-mono-tech !rounded-lg !px-1 !py-1.5 ${selected(tiers.includes(Number(tier)))}`}>
          {text}
        </Button>
      ))}
    </div>
  );
  return (
    <motion.aside
      aria-label="高级筛选"
      initial={{ x: 40, opacity: 0 }}
      animate={{ x: 0, opacity: 1 }}
      exit={{ x: 40, opacity: 0 }}
      transition={{ type: 'spring', damping: 28, stiffness: 260 }}
      className="pointer-events-auto glass-panel-strong absolute bottom-24 right-5 top-20 z-20 w-[348px] max-w-[calc(100vw-40px)] rounded-3xl p-5 max-md:bottom-40"
    >
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="font-editorial text-xl text-slate-900">定义你的海域</h2>
          <p className="font-mono-tech mt-1 text-[10px] text-slate-400">
            <strong className="font-medium text-sky-700">{s.pool.length}</strong> / {total} 艘符合条件
          </p>
        </div>
        <Button onClick={onClose} aria-label="关闭筛选" className="!px-2.5 !py-1.5 text-slate-500">
          ×
        </Button>
      </div>

      <div className="thin-scroll h-[calc(100%-68px)] space-y-5 overflow-y-auto pr-1">
        <div className="flex items-center gap-2">
          <input
            aria-label="搜索船名"
            placeholder="搜索舰船名称…"
            value={c.searchQuery}
            onChange={(e) => s.updateCriteria({ searchQuery: e.target.value })}
            className="min-w-0 flex-1 rounded-xl border border-slate-900/10 bg-white/60 px-3 py-2.5 text-xs text-slate-800 outline-none transition focus:border-sky-600/50"
          />
          <Button onClick={s.resetCriteria} className="shrink-0">
            重置
          </Button>
        </div>

        <section>
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="shrink-0 text-[11px] font-medium tracking-wider text-slate-500">01 / 属性与等级</h3>
            <div role="group" aria-label="等级筛选模式" className="flex rounded-full border border-white bg-slate-100/80 p-0.5 shadow-inner">
              {(['unified', 'byCategory'] as const).map(mode => (
                <Button key={mode} aria-pressed={c.tierFilterMode === mode} onClick={() => s.setTierFilterMode(mode)}
                  className={`!border-0 !px-2 !py-1.5 !text-[10px] whitespace-nowrap ${c.tierFilterMode === mode ? '!bg-white text-slate-900 shadow-sm' : 'text-slate-400'}`}>
                  {mode === 'unified' ? '统一等级' : '分属性定级'}
                </Button>
              ))}
            </div>
          </div>
          {c.tierFilterMode === 'unified' ? (
            <>
              <div className="mb-2 flex gap-1.5">
                {SHIP_CATEGORIES.map(v => (
                  <Button key={v.id} aria-pressed={c.categories.includes(v.id)} onClick={() => s.toggleCategory(v.id)}
                    className={`inline-flex items-center gap-1.5 ${selected(c.categories.includes(v.id))}`}>
                    <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color(v.id) }} />{v.label}
                  </Button>
                ))}
              </div>
              {tierGrid(c.tiers, s.toggleTier, '统一等级')}
            </>
          ) : (
            <>
              <div className="space-y-2">
                {SHIP_CATEGORIES.map(v => {
                  const rule = c.categoryTierRules[v.id];
                  const expanded = expandedCategory === v.id;
                  return <div key={v.id} className="overflow-hidden rounded-2xl border border-white bg-gradient-to-br from-white to-slate-50/70 shadow-sm">
                    <div className="flex items-center gap-1 px-2 py-1.5">
                      <Button aria-expanded={expanded} aria-controls={`category-tiers-${v.id}`}
                        onClick={() => setExpandedCategory(expanded ? null : v.id)}
                        className="flex min-w-0 flex-1 items-center gap-2 !rounded-xl !border-0 !px-1 !py-2">
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: color(v.id) }} />
                        <span className="shrink-0 text-slate-700">{v.label}</span>
                        <span className="font-mono-tech truncate rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500" title={rule.enabled ? formatTierSummary(rule.tiers) : '已停用'}>{rule.enabled ? formatTierSummary(rule.tiers) : '已停用'}</span>
                        <ChevronDown size={12} className={`ml-auto shrink-0 text-slate-400 transition-transform ${expanded ? 'rotate-180' : ''}`} />
                      </Button>
                      <Button role="switch" aria-checked={rule.enabled} aria-label={`启用${v.label}`}
                        onClick={() => s.toggleCategoryRuleEnabled(v.id)}
                        className={`relative !h-5 !w-8 shrink-0 !border-0 !p-0 ${rule.enabled ? '!bg-slate-800' : '!bg-slate-200'}`}>
                        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-all ${rule.enabled ? 'left-3.5' : 'left-0.5'}`} />
                      </Button>
                    </div>
                    {expanded && <div id={`category-tiers-${v.id}`} className="border-t border-slate-100 px-3 pb-3 pt-2">
                      <div className="mb-2 flex items-center justify-between text-[10px] text-slate-400">
                        <span>{rule.enabled ? '空选即全等级' : '已停用 · 仍可预设等级'}</span>
                        <Button onClick={() => s.clearCategoryRuleTiers(v.id)} className="!border-0 !px-1 !py-0.5 !text-[10px] text-sky-700">全等级</Button>
                      </div>
                      {tierGrid(rule.tiers, tier => s.toggleCategoryRuleTier(v.id, tier), `${v.label}等级`)}
                    </div>}
                  </div>;
                })}
              </div>
              <div className="mt-3 text-[10px] leading-5 text-slate-400">
                <Button onClick={s.applyCaptainPreset} className="!border-0 !px-0 !py-1 !text-[10px] text-sky-800">一键填入：免重训主力（银 X–★ + 金特 VII–X）</Button>
                <p>银币精选高级配长船，金币 / 特种免重训主力。</p>
              </div>
            </>
          )}
        </section>

        <section>
          <h3 className="mb-2 text-[11px] font-medium tracking-wider text-slate-500">02 / 海军国籍</h3>
          <div className="grid grid-cols-3 gap-1">
            {SHIP_NATIONS.map((v) => (
              <Button
                key={v.id}
                onClick={() => s.toggleNation(v.id)}
                className={`!rounded-lg !px-1.5 !py-1.5 ${selected(c.nations.includes(v.id))}`}
              >
                {v.label}
                <span className="font-mono-tech ml-1 text-[9px] opacity-55">{v.shortCode}</span>
              </Button>
            ))}
          </div>
        </section>

        <section>
          <h3 className="mb-2 text-[11px] font-medium tracking-wider text-slate-500">03 / 活跃度与防重</h3>
          <div className="flex flex-wrap gap-1.5">
            <Button
              onClick={() => s.updateCriteria({ activity: 'all' })}
              className={selected(c.activity === 'all')}
            >
              全部舰船
            </Button>
            <Button
              onClick={() => s.updateCriteria({ activity: 'unplayed' })}
              className={`inline-flex items-center gap-1 ${selected(c.activity === 'unplayed')}`}
            >
              <Sparkles size={12} strokeWidth={1.7} />0 场开荒
            </Button>
            <Button
              onClick={() => s.updateCriteria({ activity: 'dusty' })}
              className={`inline-flex items-center gap-1 ${selected(c.activity === 'dusty')}`}
            >
              <Clock3 size={12} strokeWidth={1.7} />
              吃灰抢救
            </Button>
          </div>
          {c.activity === 'dusty' && (
            <div className="mt-2 flex gap-1">
              {[14, 30, 60, 90].map((v) => (
                <Button
                  key={v}
                  onClick={() => s.updateCriteria({ dustyDaysThreshold: v })}
                  className={`font-mono-tech !px-2.5 !py-1 text-[10px] ${selected(c.dustyDaysThreshold === v)}`}
                >
                  {v} 天+
                </Button>
              ))}
            </div>
          )}
          <label className="mt-4 flex cursor-pointer items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={c.excludeCooldown}
              onChange={(e) => s.updateCriteria({ excludeCooldown: e.target.checked })}
              className="accent-slate-900"
            />
            自动避开近期出航舰船
          </label>
          <label className="mt-3 block text-xs text-slate-500">
            冷却 <span className="font-mono-tech text-slate-800">{c.cooldownDays}</span> 天 ·{' '}
            <span className="font-mono-tech text-slate-800">{cooldownCount}</span> 艘冷却中
            <input
              aria-label="冷却天数"
              type="range"
              min="1"
              max="30"
              value={c.cooldownDays}
              onChange={(e) => s.updateCriteria({ cooldownDays: Number(e.target.value) })}
              className="mt-2 w-full accent-slate-900"
            />
          </label>
        </section>
      </div>
    </motion.aside>
  );
}
