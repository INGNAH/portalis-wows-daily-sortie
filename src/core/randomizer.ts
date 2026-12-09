import type { CooldownEntry, DrawResult, FilterCriteria, PortShip } from '@shared/types';
import { CLASS_CODE_MAP, NATION_LABEL_MAP, ROMAN_TIERS } from '@shared/constants';

export function fnv1a(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  return h >>> 0;
}
export function mulberry32(seed: number): () => number {
  return () => {
    let t = seed += 0x6d2b79f5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export function getTodayDateKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
export function isShipOnCooldown(shipId: number, cooldownMap: Record<number, CooldownEntry>, cooldownDays: number, nowMs = Date.now()): boolean {
  const entry = cooldownMap[shipId];
  return !!entry && cooldownDays > 0 && nowMs < entry.sortiedAt + cooldownDays * 86400000;
}
type FilterOptions = { blacklistedIds: Set<number>; cooldownMap: Record<number, CooldownEntry>; nowMs?: number };
export function filterPortShips(ships: PortShip[], criteria: FilterCriteria, options: FilterOptions): PortShip[] {
  const c = criteria, query = c.searchQuery.trim().toLocaleLowerCase();
  return ships.filter(s => !options.blacklistedIds.has(s.shipId)
    && (!c.nations.length || c.nations.includes(s.nation))
    && (!c.classes.length || c.classes.includes(s.type))
    && (c.tierFilterMode === 'byCategory'
      ? c.categoryTierRules[s.category].enabled && (!c.categoryTierRules[s.category].tiers.length || c.categoryTierRules[s.category].tiers.includes(s.tier))
      : (!c.tiers.length || c.tiers.includes(s.tier)) && (!c.categories.length || c.categories.includes(s.category)))
    && (c.activity === 'all' || (c.activity === 'unplayed' ? s.battles === 0 : s.battles === 0 || (s.daysSinceLastBattle !== null && s.daysSinceLastBattle >= c.dustyDaysThreshold)))
    && (!query || `${s.name} ${s.originalName ?? ''} ${NATION_LABEL_MAP[s.nation] ?? s.nation}`.toLocaleLowerCase().includes(query))
    && (!c.excludeCooldown || !isShipOnCooldown(s.shipId, options.cooldownMap, c.cooldownDays, options.nowMs)));
}
function shuffle<T>(items: T[], random: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; }
  return result;
}
export function drawDailyShips(ships: PortShip[], criteria: FilterCriteria, options: FilterOptions & { accountKey: string; lockedIds?: number[]; previousShips?: PortShip[]; rerollNonce?: number }): DrawResult {
  const now = options.nowMs ?? Date.now();
  const categoryTierRules = criteria.categoryTierRules && Object.fromEntries(
    (['silver', 'premium', 'special'] as const).map(category => {
      const rule = criteria.categoryTierRules[category];
      return [category, { enabled: rule.enabled, tiers: [...rule.tiers].sort((a, b) => a - b) }];
    }),
  );
  const signature = JSON.stringify({ ...criteria, categoryTierRules, nations: [...criteria.nations].sort(), classes: [...criteria.classes].sort(), tiers: [...criteria.tiers].sort(), categories: [...criteria.categories].sort(), searchQuery: criteria.searchQuery.trim().toLowerCase() });
  const seedLabel = `${getTodayDateKey(new Date(now))}|${options.accountKey}|${signature}|${options.rerollNonce ?? 0}`;
  const random = criteria.strategy === 'daily' ? mulberry32(fnv1a(seedLabel)) : Math.random;
  const count = Math.max(0, Math.floor(criteria.count));
  const lookup = new Map([...ships, ...(options.previousShips ?? [])].map(s => [s.shipId, s]));
  const locked = [...new Set(options.lockedIds ?? [])].map(id => lookup.get(id)).filter((s): s is PortShip => !!s).slice(0, count);
  const lockedSet = new Set(locked.map(s => s.shipId));
  const pool = [...new Map(filterPortShips(ships, criteria, options).map(s => [s.shipId, s])).values()].filter(s => !lockedSet.has(s.shipId)).sort((a,b) => a.shipId - b.shipId);
  const target = Math.min(count, locked.length + pool.length), chosen = [...locked];
  if (criteria.strategy === 'dusty') {
    const candidates = [...pool];
    while (chosen.length < target) {
      const weights = candidates.map(s => s.battles === 0 ? 6 : Math.min(5, 0.4 + (s.daysSinceLastBattle ?? 0) / 45));
      let ticket = random() * weights.reduce((a,b) => a+b, 0), index = weights.length - 1;
      for (let i=0;i<weights.length;i++) { ticket -= weights[i]; if (ticket < 0) { index=i; break; } }
      chosen.push(candidates.splice(index, 1)[0]);
    }
  } else if (criteria.strategy === 'balanced') {
    const groups = new Map<string, PortShip[]>();
    for (const s of shuffle(pool, random)) groups.set(s.type, [...(groups.get(s.type) ?? []), s]);
    const keys = shuffle([...groups.keys()], random);
    while (chosen.length < target) for (const key of keys) { const s = groups.get(key)!.pop(); if (s && chosen.length < target) chosen.push(s); }
  } else chosen.push(...shuffle(pool, random).slice(0, target - chosen.length));
  return { ships: chosen, lockedIds: locked.map(s => s.shipId), seedLabel, poolSize: pool.length + locked.length, drawnAt: now, strategy: criteria.strategy };
}
export function formatSortieClipboardText(ships: PortShip[], meta: { dateKey: string; strategyLabel: string; accountLabel: string }): string {
  return [`出航清单 · ${meta.dateKey}`, `${meta.accountLabel} · ${meta.strategyLabel}`, ...ships.map((s,i) => `${i+1}. ${s.tier === 11 ? 'XI' : ROMAN_TIERS[s.tier]} ${CLASS_CODE_MAP[s.type]} · ${NATION_LABEL_MAP[s.nation] ?? s.nation} · ${s.name}${s.battles === 0 ? '（0场 · 待开荒）' : (s.daysSinceLastBattle ?? 0) >= 30 ? `（吃灰 ${s.daysSinceLastBattle} 天）` : ''}`)].join('\n');
}
