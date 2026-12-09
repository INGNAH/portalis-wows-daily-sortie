export type Region = 'asia' | 'eu' | 'na';

export type ShipClass =
  | 'Battleship'
  | 'Cruiser'
  | 'Destroyer'
  | 'AirCarrier'
  | 'Submarine';

export type ShipCategory = 'silver' | 'premium' | 'special';

export type TierFilterMode = 'unified' | 'byCategory';
export interface CategoryTierRule {
  enabled: boolean;
  tiers: number[]; // empty means all tiers for this category
}
export type CategoryTierRules = Record<ShipCategory, CategoryTierRule>;

export type ShipNation =
  | 'usa'
  | 'japan'
  | 'ussr'
  | 'germany'
  | 'uk'
  | 'france'
  | 'italy'
  | 'pan_asia'
  | 'europe'
  | 'netherlands'
  | 'commonwealth'
  | 'pan_america'
  | 'spain';

export type ActivityFilter = 'all' | 'unplayed' | 'dusty';

export type DrawStrategy = 'daily' | 'dusty' | 'balanced' | 'chaos';

export interface ShipImages {
  small?: string;
  medium?: string;
  large?: string;
  contour?: string;
}

export interface PortShip {
  shipId: number;
  name: string;
  originalName?: string;
  tier: number; // 1..11 (11 = 超级战舰)
  type: ShipClass;
  nation: ShipNation | string;
  category: ShipCategory;
  isPremium: boolean;
  isSpecial: boolean;
  battles: number;
  pvpBattles: number;
  pvpWins: number;
  pvpWinRate: number | null; // 0..100, null if 0 pvp battles
  avgDamage: number | null;
  lastBattleTime: number | null; // unix seconds
  daysSinceLastBattle: number | null; // null if never played (0 battles)
  images?: ShipImages;
}

export interface FilterCriteria {
  tierFilterMode: TierFilterMode;
  categoryTierRules: CategoryTierRules;
  nations: string[]; // empty means all
  classes: ShipClass[]; // empty means all
  tiers: number[]; // empty means all (1..11)
  categories: ShipCategory[]; // empty means all
  activity: ActivityFilter;
  dustyDaysThreshold: number; // default 30
  count: number; // 1..10
  strategy: DrawStrategy;
  excludeCooldown: boolean;
  cooldownDays: number; // default 7
  searchQuery: string;
}

export interface CooldownEntry {
  shipId: number;
  sortiedAt: number; // unix ms
  shipName: string;
}

export interface DrawResult {
  ships: PortShip[];
  lockedIds: number[];
  seedLabel: string;
  poolSize: number;
  drawnAt: number;
  strategy: DrawStrategy;
}

export interface AuthSessionUser {
  authenticated: boolean;
  region: Region;
  accountId: string;
  nickname: string;
  expiresAt: number; // unix seconds
}

export interface ApiConfigResponse {
  hasAppId: boolean;
  appIdSource: 'env' | 'local' | 'none';
  maskedAppId: string | null;
  defaultRegion: Region;
  publicOrigin: string;
  supportedRegions: Region[];
}

export interface ApiPortResponse {
  source: 'wargaming';
  region: Region;
  accountId: string;
  nickname: string;
  fetchedAt: number;
  totalInPort: number;
  unmatchedShipIdsCount: number;
  ships: PortShip[];
}

export interface ApiErrorResponse {
  error: string;
  code?: string;
  details?: string;
}
