import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import type { Region, ShipClass, ShipImages } from '../../shared/types.js';
import { isCloudRuntime } from '../config.js';
import { extractShipCodeFromImages, resolveUncensoredShipName } from './ijnNames.js';
import { wgRequest } from './wgClient.js';

export interface EncyclopediaShip {
  ship_id: number;
  name: string;
  originalName?: string;
  tier: number;
  type: ShipClass;
  nation: string;
  is_premium?: boolean;
  is_special?: boolean;
  images?: ShipImages;
}
export type EncyclopediaMap = Record<string, EncyclopediaShip>;
type Cache = { fetchedAt: number; ships: EncyclopediaMap };
const memory = new Map<Region, Cache>();
const pending = new Map<Region, Promise<EncyclopediaMap>>();
const ttl = 86400000;

function getCacheDir() {
  return isCloudRuntime() ? join(tmpdir(), 'portalis-cache') : resolve('server/cache');
}

async function fetchPaginated<T extends Record<string, unknown>>(
  region: Region,
  appId: string,
  params: Record<string, string>,
): Promise<T> {
  const page = (n: number) =>
    wgRequest<T>(region, appId, '/wows/encyclopedia/ships/', {
      ...params,
      limit: '100',
      page_no: String(n),
    });

  const first = await page(1);
  const merged = { ...first.data } as T;
  const total = first.meta?.page_total ?? 1;
  for (let start = 2; start <= total; start += 4) {
    const results = await Promise.all(
      Array.from({ length: Math.min(4, total - start + 1) }, (_, i) => page(start + i)),
    );
    for (const result of results) Object.assign(merged, result.data);
  }
  return merged;
}

async function load(region: Region, appId: string): Promise<EncyclopediaMap> {
  const cacheDir = getCacheDir();
  const file = join(cacheDir, `encyclopedia-${region}-zh-sg-v3.json`);
  let cached = memory.get(region);
  if (!cached) {
    try {
      cached = JSON.parse(await readFile(file, 'utf8')) as Cache;
    } catch {
      /* cold cache */
    }
  }
  if (cached && Date.now() - cached.fetchedAt < ttl) {
    memory.set(region, cached);
    return cached.ships;
  }

  // Fetch Simplified Chinese encyclopedia + lightweight English original names for uncensoring & tooltips
  const [ships, enNames] = await Promise.all([
    fetchPaginated<EncyclopediaMap>(region, appId, {
      language: 'zh-cn',
      fields: 'ship_id,name,tier,type,nation,is_premium,is_special,images',
    }),
    fetchPaginated<Record<string, { name?: string }>>(region, appId, {
      language: 'en',
      fields: 'ship_id,name',
    }).catch(() => ({}) as Record<string, { name?: string }>),
  ]);

  for (const [id, ship] of Object.entries(ships)) {
    const original = enNames[id]?.name?.replace(/\u00a0/g, ' ').trim();
    const shipCode = extractShipCodeFromImages(ship.images);
    if (original) ship.originalName = original;
    ship.name = resolveUncensoredShipName(ship.nation, ship.name, original, shipCode);
  }

  const fresh = { fetchedAt: Date.now(), ships };
  memory.set(region, fresh);
  try {
    await mkdir(cacheDir, { recursive: true });
    await writeFile(`${file}.tmp`, JSON.stringify(fresh));
    await rename(`${file}.tmp`, file);
  } catch {
    /* memory cache still usable on read-only deployments */
  }
  return ships;
}

export function getEncyclopediaMap(region: Region, applicationId: string): Promise<EncyclopediaMap> {
  let job = pending.get(region);
  if (!job) {
    job = load(region, applicationId).finally(() => pending.delete(region));
    pending.set(region, job);
  }
  return job;
}
