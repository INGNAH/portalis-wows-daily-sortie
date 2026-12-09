import type {
  CategoryTierRules,
  DrawStrategy,
  FilterCriteria,
  Region,
  ShipCategory,
  ShipClass,
  ShipNation,
} from './types.js';

export const REGIONS: Array<{ id: Region; label: string; shortLabel: string; domain: string }> = [
  { id: 'asia', label: '亚服 ASIA', shortLabel: 'ASIA', domain: 'api.worldofwarships.asia' },
  { id: 'eu', label: '欧服 EU', shortLabel: 'EU', domain: 'api.worldofwarships.eu' },
  { id: 'na', label: '美服 NA', shortLabel: 'NA', domain: 'api.worldofwarships.com' },
];

export const SHIP_CLASSES: Array<{
  id: ShipClass;
  label: string;
  shortLabel: string;
  code: string;
}> = [
  { id: 'Battleship', label: '战列舰', shortLabel: '战列', code: 'BB' },
  { id: 'Cruiser', label: '巡洋舰', shortLabel: '巡洋', code: 'CA' },
  { id: 'Destroyer', label: '驱逐舰', shortLabel: '驱逐', code: 'DD' },
  { id: 'AirCarrier', label: '航空母舰', shortLabel: '航母', code: 'CV' },
  { id: 'Submarine', label: '潜艇', shortLabel: '潜艇', code: 'SS' },
];

export const SHIP_CATEGORIES: Array<{
  id: ShipCategory;
  label: string;
  description: string;
}> = [
  { id: 'silver', label: '银币船', description: '科技树研发舰船' },
  { id: 'premium', label: '金币船', description: '收益加成金币舰船' },
  { id: 'special', label: '特种船', description: '煤炭 / 钢铁 / 研发局 / 超级舰船' },
];

export const SHIP_NATIONS: Array<{
  id: ShipNation;
  label: string;
  shortCode: string;
}> = [
  { id: 'japan', label: '日本', shortCode: 'IJN' },
  { id: 'usa', label: '美国', shortCode: 'USN' },
  { id: 'germany', label: '德国', shortCode: 'KMS' },
  { id: 'ussr', label: '苏联', shortCode: 'VMF' },
  { id: 'uk', label: '英国', shortCode: 'RN' },
  { id: 'france', label: '法国', shortCode: 'MN' },
  { id: 'italy', label: '意大利', shortCode: 'RM' },
  { id: 'pan_asia', label: '泛亚', shortCode: 'PA' },
  { id: 'europe', label: '欧洲', shortCode: 'EU' },
  { id: 'netherlands', label: '荷兰', shortCode: 'HL' },
  { id: 'commonwealth', label: '英联邦', shortCode: 'CW' },
  { id: 'pan_america', label: '泛美', shortCode: 'PAM' },
  { id: 'spain', label: '西班牙', shortCode: 'ES' },
];

export const NATION_LABEL_MAP: Record<string, string> = Object.fromEntries(
  SHIP_NATIONS.map((n) => [n.id, n.label]),
);

export const NATION_CODE_MAP: Record<string, string> = Object.fromEntries(
  SHIP_NATIONS.map((n) => [n.id, n.shortCode]),
);

export const CLASS_LABEL_MAP: Record<ShipClass, string> = Object.fromEntries(
  SHIP_CLASSES.map((c) => [c.id, c.label]),
) as Record<ShipClass, string>;

export const CLASS_CODE_MAP: Record<ShipClass, string> = Object.fromEntries(
  SHIP_CLASSES.map((c) => [c.id, c.code]),
) as Record<ShipClass, string>;

export const ROMAN_TIERS: Record<number, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
  6: 'VI',
  7: 'VII',
  8: 'VIII',
  9: 'IX',
  10: 'X',
  11: '★',
};

export const DEFAULT_CATEGORY_TIER_RULES: CategoryTierRules = {
  silver: { enabled: true, tiers: [10, 11] },
  premium: { enabled: true, tiers: [7, 8, 9, 10] },
  special: { enabled: true, tiers: [7, 8, 9, 10] },
};

export function formatTierSummary(tiers: number[]): string {
  if (!tiers.length) return '全等级';
  const sorted = [...new Set(tiers)].sort((a, b) => a - b);
  const parts: string[] = [];
  for (let start = 0; start < sorted.length;) {
    let end = start;
    while (end + 1 < sorted.length && sorted[end + 1] === sorted[end] + 1) end++;
    if (end - start >= 2) parts.push(`${ROMAN_TIERS[sorted[start]]}–${ROMAN_TIERS[sorted[end]]}`);
    else parts.push(...sorted.slice(start, end + 1).map(tier => ROMAN_TIERS[tier]));
    start = end + 1;
  }
  return parts.join(' · ');
}

export const DRAW_STRATEGIES: Array<{
  id: DrawStrategy;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'daily',
    label: '每日固定值班',
    shortLabel: '每日固定',
    description: '基于当日日期锁定推荐结果，避免反复重抽',
  },
  {
    id: 'dusty',
    label: '吃灰抢救加权',
    shortLabel: '吃灰加权',
    description: '场次越少、越久没开的船中签权重越高',
  },
  {
    id: 'balanced',
    label: '均衡编队',
    shortLabel: '均衡编队',
    description: '多艘抽取时优先均匀覆盖不同舰种',
  },
  {
    id: 'chaos',
    label: '纯粹随机',
    shortLabel: '纯粹随机',
    description: '完全等概率随机抽取，听天由命',
  },
];

export const DEFAULT_FILTER_CRITERIA: FilterCriteria = {
  tierFilterMode: 'unified',
  categoryTierRules: DEFAULT_CATEGORY_TIER_RULES,
  nations: [],
  classes: [],
  tiers: [],
  categories: [],
  activity: 'all',
  dustyDaysThreshold: 30,
  count: 3,
  strategy: 'daily',
  excludeCooldown: true,
  cooldownDays: 7,
  searchQuery: '',
};
