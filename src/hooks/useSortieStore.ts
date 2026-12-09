import { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_FILTER_CRITERIA, DEFAULT_CATEGORY_TIER_RULES } from '@shared/constants';
import type { CategoryTierRule, CategoryTierRules, CooldownEntry, DrawResult, FilterCriteria, PortShip, ShipCategory, ShipClass, TierFilterMode } from '@shared/types';
import { drawDailyShips, filterPortShips, getTodayDateKey } from '@/core/randomizer';

interface State { criteria: FilterCriteria; lockedIds: number[]; blacklistedIds: number[]; cooldownMap: Record<number, CooldownEntry>; todaySortiedIds: number[]; dateKey: string; currentDraw: DrawResult | null }
function defaultCriteria(): FilterCriteria {
  return structuredClone(DEFAULT_FILTER_CRITERIA);
}
function migrateCategoryRules(value: unknown): CategoryTierRules {
  const rules = structuredClone(DEFAULT_CATEGORY_TIER_RULES);
  if (!value || typeof value !== 'object') return rules;
  for (const category of ['silver', 'premium', 'special'] as const) {
    const rule = (value as Partial<Record<ShipCategory, Partial<CategoryTierRule>>>)[category];
    if (!rule || typeof rule !== 'object') continue;
    if (typeof rule.enabled === 'boolean') rules[category].enabled = rule.enabled;
    if (Array.isArray(rule.tiers) && rule.tiers.every(t => Number.isInteger(t) && t >= 1 && t <= 11)) rules[category].tiers = [...new Set(rule.tiers)];
  }
  return rules;
}
function initial(account: string): State {
  const empty: State = { criteria: defaultCriteria(), lockedIds: [], blacklistedIds: [], cooldownMap: {}, todaySortiedIds: [], dateKey: getTodayDateKey(), currentDraw: null };
  try {
    const saved = JSON.parse(localStorage.getItem(`portalis:${account}`) || 'null');
    if (!saved || !Array.isArray(saved.lockedIds) || !Array.isArray(saved.blacklistedIds) || !Array.isArray(saved.todaySortiedIds)) return empty;
    const state = { ...empty, ...saved, criteria: { ...empty.criteria, ...saved.criteria } } as State;
    state.criteria.tierFilterMode = saved.criteria?.tierFilterMode === 'byCategory' ? 'byCategory' : 'unified';
    state.criteria.categoryTierRules = migrateCategoryRules(saved.criteria?.categoryTierRules);
    for (const key of ['classes', 'tiers', 'nations', 'categories'] as const) if (!Array.isArray(state.criteria[key])) return empty;
    if (typeof state.criteria.searchQuery !== 'string' || !Number.isFinite(state.criteria.count) || !Number.isFinite(state.criteria.cooldownDays) || !state.cooldownMap || typeof state.cooldownMap !== 'object') return empty;
    if (state.currentDraw && (!Array.isArray(state.currentDraw.ships) || state.currentDraw.ships.some(ship => !ship || typeof ship.shipId !== 'number' || typeof ship.name !== 'string' || typeof ship.battles !== 'number'))) state.currentDraw = null;
    state.criteria.count = Math.max(1, Math.min(10, Math.round(state.criteria.count)));
    state.cooldownMap = Object.fromEntries(Object.entries(state.cooldownMap).filter(([, entry]) => entry && Number.isFinite(entry.sortiedAt) && typeof entry.shipName === 'string'));
    if (state.dateKey !== empty.dateKey) { state.todaySortiedIds = []; state.dateKey = empty.dateKey; }
    return state;
  } catch { return empty; }
}
export function useSortieStore(accountKey: string, ships: PortShip[]) {
  const [state, setState] = useState(() => initial(accountKey));
  const account = useRef(accountKey); const current = useRef(state);
  if (account.current !== accountKey) { account.current = accountKey; current.current = initial(accountKey); setState(current.current); }
  else current.current = state;
  const commit = (fn: (s: State) => State) => { const next = fn(current.current); current.current = next; setState(next); try { localStorage.setItem(`portalis:${account.current}`, JSON.stringify(next)); } catch { /* Storage denied: the current session remains usable. */ } };
  useEffect(() => { const reset = () => { if (current.current.dateKey !== getTodayDateKey()) commit(s => ({ ...s, dateKey: getTodayDateKey(), todaySortiedIds: [] })); }; const id = window.setInterval(reset, 30000); window.addEventListener('focus', reset); return () => { clearInterval(id); window.removeEventListener('focus', reset); }; }, []);
  const blacklistedIds = useMemo(() => new Set(state.blacklistedIds), [state.blacklistedIds]);
  const pool = useMemo(() => filterPortShips(ships, state.criteria, { blacklistedIds, cooldownMap: state.cooldownMap }), [ships, state.criteria, blacklistedIds, state.cooldownMap, state.dateKey]);
  const updateCriteria = (patch: Partial<FilterCriteria>) => commit(s => ({ ...s, criteria: { ...s.criteria, ...patch } }));
  const toggle = <T,>(values: T[], value: T) => values.includes(value) ? values.filter(v => v !== value) : [...values, value];
  const updateCategoryRule = (category: ShipCategory, change: (rule: CategoryTierRule) => CategoryTierRule) => commit(s => ({
    ...s, criteria: { ...s.criteria, categoryTierRules: { ...s.criteria.categoryTierRules, [category]: change(s.criteria.categoryTierRules[category]) } },
  }));
  const executeDraw = (options?: { forceReroll?: boolean }) => {
    const s = current.current;
    const result = drawDailyShips(ships, s.criteria, { accountKey, lockedIds: s.lockedIds, previousShips: s.currentDraw?.ships, blacklistedIds: new Set(s.blacklistedIds), cooldownMap: s.cooldownMap, rerollNonce: options?.forceReroll ? Date.now() + Math.random() : undefined });
    // Keep a locked vessel in its original visual slot, even when the engine
    // returns locked ships first. Shrinking the fleet naturally drops excess slots.
    const lockedSet = new Set(s.lockedIds);
    const remaining = result.ships.filter(ship => !lockedSet.has(ship.shipId));
    const retained = result.ships.filter(ship => lockedSet.has(ship.shipId));
    const slots: Array<PortShip | undefined> = Array.from({ length: result.ships.length });
    s.currentDraw?.ships.forEach((ship, index) => {
      if (index < slots.length && retained.some(v => v.shipId === ship.shipId)) slots[index] = ship;
    });
    const used = new Set(slots.filter((ship): ship is PortShip => !!ship).map(ship => ship.shipId));
    const available = [...retained.filter(ship => !used.has(ship.shipId)), ...remaining];
    result.ships = slots.map(ship => ship ?? available.shift()!);
    commit(prev => ({ ...prev, currentDraw: result, lockedIds: prev.lockedIds.filter(id => result.ships.some(ship => ship.shipId === id)) })); return result;
  };
  return { ...state, blacklistedIds, pool, updateCriteria, resetCriteria: () => updateCriteria(defaultCriteria()), toggleClass: (v: ShipClass) => updateCriteria({ classes: toggle(current.current.criteria.classes, v) }), toggleNation: (v: string) => updateCriteria({ nations: toggle(current.current.criteria.nations, v) }), toggleTier: (v: number) => updateCriteria({ tiers: toggle(current.current.criteria.tiers, v) }), toggleCategory: (v: ShipCategory) => updateCriteria({ categories: toggle(current.current.criteria.categories, v) }), executeDraw,
    setTierFilterMode: (mode: TierFilterMode) => updateCriteria({ tierFilterMode: mode }),
    toggleCategoryRuleEnabled: (category: ShipCategory) => updateCategoryRule(category, rule => ({ ...rule, enabled: !rule.enabled })),
    toggleCategoryRuleTier: (category: ShipCategory, tier: number) => updateCategoryRule(category, rule => ({ ...rule, tiers: toggle(rule.tiers, tier) })),
    clearCategoryRuleTiers: (category: ShipCategory) => updateCategoryRule(category, rule => ({ ...rule, tiers: [] })),
    applyCaptainPreset: () => updateCriteria({ tierFilterMode: 'byCategory', categoryTierRules: structuredClone(DEFAULT_CATEGORY_TIER_RULES) }),
    toggleLock: (id: number) => commit(s => ({ ...s, lockedIds: toggle(s.lockedIds, id) })),
    markSortied: (ship: PortShip) => commit(s => ({ ...s, dateKey: getTodayDateKey(), todaySortiedIds: [...new Set([...(s.dateKey === getTodayDateKey() ? s.todaySortiedIds : []), ship.shipId])], cooldownMap: { ...s.cooldownMap, [ship.shipId]: { shipId: ship.shipId, shipName: ship.name, sortiedAt: Date.now() } } })),
    removeFromCooldown: (id: number) => commit(s => ({ ...s, cooldownMap: Object.fromEntries(Object.entries(s.cooldownMap).filter(([key]) => Number(key) !== id)) })), clearCooldown: () => commit(s => ({ ...s, cooldownMap: {} })),
    blacklistShip: (id: number) => commit(s => ({ ...s, blacklistedIds: [...new Set([...s.blacklistedIds, id])], lockedIds: s.lockedIds.filter(v => v !== id), currentDraw: s.currentDraw ? { ...s.currentDraw, ships: s.currentDraw.ships.filter(ship => ship.shipId !== id) } : null })), unblacklistShip: (id: number) => commit(s => ({ ...s, blacklistedIds: s.blacklistedIds.filter(v => v !== id) })), clearBlacklist: () => commit(s => ({ ...s, blacklistedIds: [] })) };
}
export type SortieStore = ReturnType<typeof useSortieStore>;

