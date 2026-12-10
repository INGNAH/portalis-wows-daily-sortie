import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const moPath = process.argv[2];
if (!moPath) {
  console.error('Usage: npm run sync:zh-sg -- "<path-to-global.mo>"');
  process.exit(1);
}

const buf = readFileSync(resolve(moPath));
const magicLE = buf.readUInt32LE(0);
const magicBE = buf.readUInt32BE(0);
let readU32;
if (magicLE === 0x950412de) {
  readU32 = (offset) => buf.readUInt32LE(offset);
} else if (magicBE === 0x950412de) {
  readU32 = (offset) => buf.readUInt32BE(offset);
} else {
  throw new Error(`Invalid GNU gettext .mo file (magic: 0x${magicLE.toString(16)})`);
}

const count = readU32(8);
const origOffset = readU32(12);
const transOffset = readU32(16);
const shipCodeRe = /^IDS_(P[A-Z]{3}\d{3})$/;

const entries = [];
for (let i = 0; i < count; i += 1) {
  const oLen = readU32(origOffset + i * 8);
  const oPos = readU32(origOffset + i * 8 + 4);
  const key = buf.subarray(oPos, oPos + oLen).toString('utf8');
  const match = key.match(shipCodeRe);
  if (!match) continue;

  const tLen = readU32(transOffset + i * 8);
  const tPos = readU32(transOffset + i * 8 + 4);
  const value = buf.subarray(tPos, tPos + tLen).toString('utf8').trim();
  if (!value) continue;

  entries.push([match[1], value]);
}

entries.sort((a, b) => a[0].localeCompare(b[0]));
const shipMap = Object.fromEntries(entries);
const outputPath = resolve('server/data/zhSgShipNames.ts');
const content =
  '// Official Asia Singapore Simplified Chinese (zh_sg) ship names keyed by WG internal vehicle code.\n' +
  'export const ZH_SG_SHIP_NAMES: Record<string, string> = ' +
  `${JSON.stringify(shipMap, null, 2)};\n`;

writeFileSync(outputPath, content, 'utf8');
console.log(`Synced ${entries.length} official zh_sg ship names -> ${outputPath}`);
