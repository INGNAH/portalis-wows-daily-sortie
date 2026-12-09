import { describe,it,expect,vi } from 'vitest';
import { createDemoPortShips } from '../src/data/demoPort';
import { drawDailyShips,filterPortShips,formatSortieClipboardText,isShipOnCooldown,mulberry32,getTodayDateKey } from '../src/core/randomizer';
import { DEFAULT_FILTER_CRITERIA as defaults, DEFAULT_CATEGORY_TIER_RULES, formatTierSummary } from '../shared/constants';
import type { FilterCriteria, ShipCategory } from '../shared/types';
import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { useSortieStore, type SortieStore } from '../src/hooks/useSortieStore';
const ships=createDemoPortShips();
const options={accountKey:'test',blacklistedIds:new Set<number>(),cooldownMap:{},nowMs:new Date(2026,11,9,12).getTime()};
describe('demo and randomizer',()=>{
 it('has stable unique 700 ship identities and complete coverage',()=>{expect(ships).toHaveLength(700);expect(new Set(ships.map(s=>s.shipId)).size).toBe(700);expect(new Set(ships.map(s=>s.name)).size).toBe(700);expect(new Set(ships.map(s=>s.nation)).size).toBe(13);expect(new Set(ships.map(s=>s.type)).size).toBe(5);expect(new Set(ships.map(s=>s.tier)).size).toBe(11);expect(ships.filter(s=>s.battles===0)).toHaveLength(120);expect(ships.filter(s=>(s.daysSinceLastBattle??0)>=30)).toHaveLength(220);expect(createDemoPortShips()).toEqual(ships);});
 it('filters all dimensions and Chinese nation names',()=>{const s=ships[0];const result=filterPortShips(ships,{...defaults,nations:[s.nation],classes:[s.type],tiers:[s.tier],categories:[s.category],activity:'unplayed',searchQuery:'日本'},options);expect(result).toContain(s);expect(result.every(x=>x.nation===s.nation&&x.type===s.type&&x.tier===s.tier&&x.category===s.category&&x.battles===0)).toBe(true);expect(filterPortShips(ships,{...defaults,searchQuery:'不存在'},options)).toEqual([]);expect(filterPortShips(ships,{...defaults,activity:'dusty'},options)).toHaveLength(340);});
 it('daily draw is deterministic even after input reorder',()=>{expect(drawDailyShips(ships,defaults,options)).toEqual(drawDailyShips([...ships].reverse(),defaults,options));expect(getTodayDateKey(new Date(2026,0,2))).toBe('2026-01-02');expect(drawDailyShips(ships,defaults,{...options,rerollNonce:1}).ships).not.toEqual(drawDailyShips(ships,defaults,options).ships);});
 it('retains a locked ship and only fills remaining slots',()=>{const first=drawDailyShips(ships,defaults,options);const result=drawDailyShips(ships,defaults,{...options,previousShips:first.ships,lockedIds:[first.ships[0].shipId],rerollNonce:2});expect(result.ships[0]).toEqual(first.ships[0]);expect(result.ships).toHaveLength(3);expect(new Set(result.ships.map(s=>s.shipId)).size).toBe(3);expect(drawDailyShips([],defaults,options).ships).toEqual([]);});
 it('weighted sampling strongly favors unplayed over recently played',()=>{const random=vi.spyOn(Math,'random').mockImplementation(mulberry32(123));try{const pool=[{...ships[0],battles:0},{...ships[1],battles:100,daysSinceLastBattle:0}];let hits=0;for(let i=0;i<500;i++)if(drawDailyShips(pool,{...defaults,count:1,strategy:'dusty'},options).ships[0].shipId===pool[0].shipId)hits++;expect(hits).toBeGreaterThan(420);}finally{random.mockRestore();}});
 it('balanced strategy covers five classes',()=>{const result=drawDailyShips(ships,{...defaults,count:5,strategy:'balanced'},options);expect(new Set(result.ships.map(s=>s.type)).size).toBe(5);});
 it('excludes blacklist and active cooldown with exact boundary',()=>{const id=ships[0].shipId,cooldownMap={[id]:{shipId:id,shipName:'大和',sortiedAt:options.nowMs}};expect(isShipOnCooldown(id,cooldownMap,7,options.nowMs+7*86400000)).toBe(false);const result=filterPortShips(ships,defaults,{...options,cooldownMap,blacklistedIds:new Set([ships[1].shipId])});expect(result).toHaveLength(698);expect(filterPortShips(ships,{...defaults,excludeCooldown:false},{...options,cooldownMap})).toHaveLength(700);});
 it('formats sortie text',()=>{const text=formatSortieClipboardText([ships[0]],{dateKey:'2026-12-09',strategyLabel:'每日固定',accountLabel:'演示'});expect(text).toContain('2026-12-09');expect(text).toContain('X BB · 日本 · 大和');expect(text).toContain('0场');});
});

describe('category tier rules', () => {
 const categories: ShipCategory[] = ['silver', 'premium', 'special'];
 const matrix = categories.flatMap((category, index) => Array.from({ length: 11 }, (_, i) => ({ ...ships[0], shipId: index * 11 + i + 1, category, tier: i + 1 })));
 const criteria: FilterCriteria = { ...defaults, tierFilterMode: 'byCategory', categoryTierRules: structuredClone(DEFAULT_CATEGORY_TIER_RULES) };
 it('keeps the initial unified pool unrestricted', () => {
  expect(filterPortShips(ships, defaults, options)).toHaveLength(700);
  const legacy = { ...defaults } as Partial<FilterCriteria>;
  delete legacy.tierFilterMode;
  delete legacy.categoryTierRules;
  expect(filterPortShips(ships, legacy as FilterCriteria, options)).toHaveLength(700);
 });
 it('matches every intended tier and excludes every boundary outside the captain pool', () => {
  const result = filterPortShips(matrix, { ...criteria, tiers: [1], categories: ['silver'] }, options);
  expect(result).toHaveLength(10);
  for (const category of categories) {
   expect(result.filter(s => s.category === category).map(s => s.tier)).toEqual(category === 'silver' ? [10, 11] : [7, 8, 9, 10]);
  }
 });
 it.each(categories)('completely excludes disabled %s even with empty tiers', category => {
  const rules = structuredClone(DEFAULT_CATEGORY_TIER_RULES);
  rules[category] = { enabled: false, tiers: [] };
  const result = filterPortShips(matrix, { ...criteria, categoryTierRules: rules }, options);
  expect(result.some(s => s.category === category)).toBe(false);
  expect(result).toHaveLength(category === 'silver' ? 8 : 6);
 });
 it('treats empty category tiers as all tiers and still applies other filters', () => {
  const rules = structuredClone(DEFAULT_CATEGORY_TIER_RULES);
  rules.silver.tiers = [];
  expect(filterPortShips(matrix, { ...criteria, categoryTierRules: rules }, options).filter(s => s.category === 'silver')).toHaveLength(11);
  expect(filterPortShips(matrix, { ...criteria, searchQuery: '不存在' }, options)).toEqual([]);
  const base = filterPortShips(matrix, criteria, options);
  expect(filterPortShips(matrix, criteria, { ...options, blacklistedIds: new Set([base[0].shipId]) })).toHaveLength(9);
 });
 it('produces identical daily results and seed for different tier selection orders', () => {
  const rules = structuredClone(DEFAULT_CATEGORY_TIER_RULES);
  for (const category of categories) rules[category].tiers.reverse();
  expect(drawDailyShips(ships, criteria, options)).toEqual(drawDailyShips([...ships].reverse(), { ...criteria, categoryTierRules: rules }, options));
 });
 it.each([
  [[], '全等级'], [[7, 8, 9, 10], 'VII–X'], [[10, 11], 'X · ★'], [[8, 9, 11], 'VIII · IX · ★'],
  [[11], '★'], [[10, 8, 7, 9, 8], 'VII–X'], [[1, 2, 3, 5, 7, 8, 9], 'I–III · V · VII–IX'],
 ] as [number[], string][])('summarizes %j as %s', (tiers, expected) => {
  const original = [...tiers];
  expect(formatTierSummary(tiers)).toBe(expected);
  expect(tiers).toEqual(original);
 });
});

describe('stored filter migration', () => {
 function readStore(criteria: unknown): SortieStore {
  const saved = { criteria, lockedIds: [], blacklistedIds: [42], cooldownMap: { 43: { shipId: 43, shipName: '保留舰', sortiedAt: options.nowMs } }, todaySortiedIds: [], dateKey: getTodayDateKey(), currentDraw: null };
  vi.stubGlobal('localStorage', { getItem: () => JSON.stringify(saved) });
  let store!: SortieStore;
  function Probe() { store = useSortieStore('migration-test', ships); return null; }
  try { renderToString(createElement(Probe)); return store; } finally { vi.unstubAllGlobals(); }
 }
 it('fills missing rules without losing cooldown or blacklist', () => {
  const { tierFilterMode: _mode, categoryTierRules: _rules, ...legacy } = defaults;
  const store = readStore(legacy);
  expect(store.criteria.tierFilterMode).toBe('unified');
  expect(store.criteria.categoryTierRules).toEqual(DEFAULT_CATEGORY_TIER_RULES);
  expect(store.criteria.categoryTierRules.silver.tiers).not.toBe(DEFAULT_CATEGORY_TIER_RULES.silver.tiers);
  expect(store.blacklistedIds.has(42)).toBe(true);
  expect(store.cooldownMap[43].shipName).toBe('保留舰');
 });
 it('repairs partial rules while preserving valid customized values', () => {
  const store = readStore({ ...defaults, categoryTierRules: { silver: { enabled: false }, premium: { tiers: [8] } } });
  expect(store.criteria.categoryTierRules).toEqual({ silver: { enabled: false, tiers: [10, 11] }, premium: { enabled: true, tiers: [8] }, special: DEFAULT_CATEGORY_TIER_RULES.special });
  expect(store.blacklistedIds.has(42)).toBe(true);
  expect(store.cooldownMap[43]).toBeDefined();
 });
});
