import { readFileSync } from 'node:fs';

// Official Asia Singapore Simplified Chinese (zh_sg) vehicle name map extracted from global.mo,
// keyed by WG internal vehicle code (e.g. PJSB018 -> 大和, PRSB720 -> 故土, PGSB908 -> 瓦恩辛).
const ZH_SG_SHIP_NAMES: Record<string, string> = JSON.parse(
  readFileSync(new URL('../data/zhSgShipNames.json', import.meta.url), 'utf8'),
) as Record<string, string>;

export function extractShipCodeFromImages(images?: {
  small?: string;
  medium?: string;
  large?: string;
  contour?: string;
}): string | null {
  const sample = images?.small || images?.medium || images?.large || images?.contour || '';
  const match = sample.match(/\/(P[A-Z]{2}[A-Z]\d{3})_/);
  return match ? match[1] : null;
}

// Authentic Simplified Chinese historical names for World of Warships Japanese (IJN)
// and Pan-Asia (C-line) vessels censored in WG's zh-cn localization (fallback for future ships).

const KEEP_CN_NAMES = new Set([
  "ba arona's whale",
  'ignis purgatio',
  'ragnarok',
  'eastern dragon',
  'southern dragon',
  'desert falcon',
  'i-56',
  "i-56 '44",
  'hsf harekaze ii',
  'hsf hiei',
]);

const IJN_BASE_NAME_MAP: Record<string, string> = {
  // Tier XI Superships
  kurama: '鞍马',
  satsuma: '萨摩',
  sekiryu: '赤龙',
  yamagiri: '山雾',

  // Tier X
  aki: '安艺',
  bungo: '丰后',
  fuyutsuki: '冬月',
  hakuryu: '白龙',
  harugumo: '春云',
  hayate: '疾风',
  kitakami: '北上',
  kushiro: '钏路',
  shikishima: '敷岛',
  shimakaze: '岛风',
  shinano: '信浓',
  togasa: '藤笠',
  yamato: '大和',
  yari: '枪',
  yodo: '淀',
  yoshino: '吉野',
  zao: '藏王',

  // Tier IX
  adatara: '安达太良',
  azuma: '吾妻',
  chikuma: '筑摩',
  daisen: '大山',
  hizen: '肥前',
  hotaka: '武尊',
  ibuki: '伊吹',
  iwami: '石见',
  izumo: '出云',
  kitakaze: '北风',
  minegumo: '峰云',
  musashi: '武藏',
  ota: '太田',
  suzuya: '铃谷',
  takahashi: '高桥',
  tsurugi: '剑',
  yugumo: '夕云',

  // Tier VIII
  akagi: '赤城',
  akizuki: '秋月',
  amagi: '天城',
  asashio: '朝潮',
  atago: '爱宕',
  harekaze: '晴风',
  kaga: '加贺',
  kagero: '阳炎',
  kii: '纪伊',
  maya: '摩耶',
  mogami: '最上',
  shigure: '时雨',
  shimanto: '四万十',
  shokaku: '翔鹤',
  takao: '高雄',
  tone: '利根',
  yukikaze: '雪风',
  yumihari: '弓张',

  // Tier VII
  akatsuki: '晓',
  ashigara: '足柄',
  ashitaka: '爱鹰',
  haguro: '羽黑',
  hyuga: '日向',
  myoko: '妙高',
  nachi: '那智',
  nagato: '长门',
  omono: '雄物',
  shiratsuyu: '白露',
  tokachi: '十胜',
  yudachi: '夕立',

  // Tier VI
  aoba: '青叶',
  fubuki: '吹雪',
  fuso: '扶桑',
  gokase: '五濑',
  hatsuharu: '初春',
  ise: '伊势',
  mutsu: '陆奥',
  ryujo: '龙骧',
  shinonome: '东云',

  // Tier V
  agano: '阿贺野',
  fujin: '风神',
  furutaka: '古鹰',
  haruna: '榛名',
  hiei: '比睿',
  kamikaze: '神风',
  kirishima: '雾岛',
  kongo: '金刚',
  minekaze: '峰风',
  mutsuki: '睦月',
  yahagi: '矢矧',

  // Tier IV
  hosho: '凤翔',
  ishizuchi: '石锤',
  isokaze: '矶风',
  iwaki: '岩木',
  kuma: '球磨',
  myogi: '妙义',
  yubari: '夕张',

  // Tier III - I
  katori: '香取',
  kawachi: '河内',
  tenryu: '天龙',
  wakatake: '若竹',
  mikasa: '三笠',
  tachibana: '橘',
  umikaze: '海风',
  hashidate: '桥立',
};

const PAN_ASIA_EXACT_MAP: Record<string, string> = {
  'al harbin': 'AL 哈尔滨',
  'lushun b': '旅顺 (黑)',
  'incheon b': '仁川 (黑)',
  'loyang b': '洛阳 (黑)',
  '洛陽 b': '洛阳 (黑)',
  'xin zhong guo 14': '新中国 14',
  'sun yat-sen': '孙中山',
  'pinatian': '皮纳塔伊里安',
  'baotou': '包头',
  'datong': '大同',
  'nanning': '南宁',
  'tianjin': '天津',
  'yimeng': '沂蒙',
  'lanzhou': '兰州',
  'incheon': '仁川',
  'jiuhua': '九华',
  'taihang': '太行',
  'louchuan': '楼船',
  'mengchong': '艨艟',
  'lushun': '旅顺',
  'dalian': '大连',
  'anshan': '鞍山',
  'huanghe': '黄河',
  'kunming': '昆明',
  'harbin': '哈尔滨',
  'fushun': '抚顺',
  'chengan': '成安',
  'cheng an': '成安',
  // Traditional Chinese stems that appear in WG's en/zh-tw feed for Pan-Asia
  '朱雀': '朱雀',
  '玄武': '玄武',
  '洛陽': '洛阳',
  '汾陽': '汾阳',
  '岳陽': '岳阳',
  '濟南': '济南',
  '咸陽': '咸阳',
  '重慶': '重庆',
  '瀋陽': '沈阳',
  '成安': '成安',
  'fenyang': '汾阳',
  'yueyang': '岳阳',
  'jinan': '济南',
  'hsienyang': '咸阳',
  'chungking': '重庆',
  'shenyang': '沈阳',
  'loyang': '洛阳',
  'zhuque': '朱雀',
  'xuanwu': '玄武',
};

function normalizeKey(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function resolveJapaneseShipName(cnName: string, enName?: string): string {
  if (!enName) return cnName;
  const normalizedFull = normalizeKey(enName);
  if (KEEP_CN_NAMES.has(normalizedFull)) return cnName;

  let core = enName.replace(/\u00a0/g, ' ').trim();
  const bracketed = core.startsWith('[') && core.endsWith(']');
  if (bracketed) core = core.slice(1, -1).trim();

  const prefixes: Array<[RegExp, string]> = [
    [/^ARP\s+/i, 'ARP '],
    [/^AL\s+/i, 'AL '],
    [/^BA\s+/i, 'BA '],
    [/^HSF\s+/i, 'HSF '],
    [/^STAR\s+/i, '星际 '],
  ];
  let prefix = '';
  for (const [pattern, label] of prefixes) {
    if (pattern.test(core)) {
      prefix = label;
      core = core.replace(pattern, '').trim();
      break;
    }
  }

  const suffixes: Array<[RegExp, string]> = [
    [/\s+Golden$/i, ' (金)'],
    [/\s+B$/i, ' (黑)'],
    [/\s+CLR$/i, ' 炫彩'],
    [/\s+VL$/i, ' VL'],
    [/\s+Kai$/i, '改'],
    [/\s+Sh[oō]-G[oō]$/i, ' 捷号'],
    [/\s+R$/i, ' R'],
    [/\s+Lima$/i, ' (L)'],
    [/\s+Alpha$/i, ' α'],
    [/\s+II$/i, ' II'],
  ];
  const appliedSuffixes: string[] = [];
  let matchedSuffix = true;
  while (matchedSuffix) {
    matchedSuffix = false;
    for (const [pattern, label] of suffixes) {
      if (pattern.test(core)) {
        appliedSuffixes.unshift(label);
        core = core.replace(pattern, '').trim();
        matchedSuffix = true;
        break;
      }
    }
  }

  const mapped = IJN_BASE_NAME_MAP[normalizeKey(core)];
  if (!mapped) {
    return enName.replace(/\u00a0/g, ' ').trim();
  }

  const assembled = `${prefix}${mapped}${appliedSuffixes.join('')}`;
  return bracketed ? `[${assembled}]` : assembled;
}

export function resolvePanAsiaShipName(cnName: string, enName?: string): string {
  if (!enName) return cnName;
  const key = normalizeKey(enName);
  return PAN_ASIA_EXACT_MAP[key] ?? cnName;
}

export function resolveUncensoredShipName(
  nation: string,
  cnName: string,
  enName?: string,
  shipCode?: string | null,
): string {
  if (shipCode && ZH_SG_SHIP_NAMES[shipCode]) {
    return ZH_SG_SHIP_NAMES[shipCode];
  }
  if (nation === 'japan') return resolveJapaneseShipName(cnName, enName);
  if (nation === 'pan_asia') return resolvePanAsiaShipName(cnName, enName);
  return cnName;
}
