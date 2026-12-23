#!/usr/bin/env node
/**
 * Post-build check for the Game Maps atlas.
 *
 * Verifies that:
 *   - every JSON payload under dist/data parses and matches the research counts;
 *   - all seven map plates exist in dist/maps (and are square, as the Leaflet
 *     overlay bounds assume);
 *   - every pin's stored lat/lng is inside Game8's CRS.Simple bounds and equals
 *     the 256-unit coordinate scaled to [[0, 0], [187.5, 187.5]];
 *   - hunt, quest and pin cross-references all resolve.
 *
 * Run: npm run verify   (after npm run build)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const MAP_UNITS = 187.5;
const COORD_SPACE = 256;
const EXPECTED_IMAGES = [
  'fefw-dagda.jpg',
  'ffr-lapis.jpg',
  'ff16-sanbreque.jpg',
  'ff16-rosaria.jpg',
  'ff16-dhalmekian-republic.jpg',
  'ff16-waloed.jpg',
  'ff16-mysidia.webp',
];

let failures = 0;
let checks = 0;

function check(condition, message) {
  checks += 1;
  if (!condition) {
    failures += 1;
    console.error(`  FAIL  ${message}`);
  } else {
    console.log(`  ok    ${message}`);
  }
}

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function jpegSize(buf) {
  let offset = 2;
  while (offset < buf.length) {
    if (buf[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    const marker = buf[offset + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
    }
    const length = buf.readUInt16BE(offset + 2);
    offset += 2 + length;
  }
  throw new Error('JPEG size not found');
}

function webpSize(buf) {
  const fourcc = buf.toString('ascii', 12, 16);
  if (fourcc === 'VP8X') {
    return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
  }
  if (fourcc === 'VP8L') {
    const bits = buf.readUInt32LE(21);
    return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
  }
  if (fourcc === 'VP8 ') {
    return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  }
  throw new Error(`Unsupported WebP chunk ${fourcc}`);
}

function imageSize(file) {
  const buf = fs.readFileSync(file);
  if (buf[0] === 0xff && buf[1] === 0xd8) return { ...jpegSize(buf), format: 'jpeg' };
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') {
    return { ...webpSize(buf), format: 'webp' };
  }
  throw new Error(`Unknown image format: ${file}`);
}

function validatePins(game, data) {
  const areaTitles = new Set(data.areas.map((area) => area.title));
  let outOfBounds = 0;
  let badScaling = 0;
  let badArea = 0;
  let badIds = 0;
  const ids = new Set();
  for (const pin of data.pins) {
    if (ids.has(pin.id)) badIds += 1;
    ids.add(pin.id);
    if (!(pin.lat >= 0 && pin.lat <= MAP_UNITS && pin.lng >= 0 && pin.lng <= MAP_UNITS)) outOfBounds += 1;
    if (!(pin.x >= 0 && pin.x <= COORD_SPACE && pin.y >= 0 && pin.y <= COORD_SPACE)) outOfBounds += 1;
    const expectedLat = (pin.y * MAP_UNITS) / COORD_SPACE;
    const expectedLng = (pin.x * MAP_UNITS) / COORD_SPACE;
    if (Math.abs(pin.lat - expectedLat) > 0.0001 || Math.abs(pin.lng - expectedLng) > 0.0001) badScaling += 1;
    if (!areaTitles.has(pin.area)) badArea += 1;
  }
  check(outOfBounds === 0, `${game}: all ${data.pins.length} pins sit inside the 187.5-unit plate and 256-unit coordinate space`);
  check(badScaling === 0, `${game}: every lat/lng equals its x/y scaled by 187.5 / 256`);
  check(badArea === 0, `${game}: every pin belongs to a declared area`);
  check(badIds === 0 && ids.size === data.pins.length, `${game}: pin ids are unique (${ids.size})`);
}

function main() {
  console.log('Verifying the Game Maps build…\n');

  check(fs.existsSync(path.join(DIST, 'index.html')), 'dist/index.html exists');
  const html = fs.readFileSync(path.join(DIST, 'index.html'), 'utf8');
  check(html.includes('/game-maps/assets/'), 'dist/index.html points at /game-maps/assets/ (GitHub Pages base)');
  check(html.includes('/game-maps/favicon.svg'), 'favicon URL uses the /game-maps/ base');

  console.log('\nMap plates');
  check(fs.existsSync(path.join(DIST, 'maps')), 'dist/maps/ exists');
  for (const image of EXPECTED_IMAGES) {
    const file = path.join(DIST, 'maps', image);
    const present = fs.existsSync(file);
    check(present, `dist/maps/${image} is present`);
    if (!present) continue;
    const size = imageSize(file);
    check(
      Math.abs(size.width - size.height) <= 1,
      `dist/maps/${image} is square within 1px (${size.width}×${size.height}, ${size.format})`,
    );
  }

  console.log('\nData payloads');
  const dataDir = path.join(DIST, 'data');
  const dataFiles = fs.existsSync(dataDir) ? fs.readdirSync(dataDir).filter((name) => name.endsWith('.json')).sort() : [];
  check(dataFiles.length === 4, `dist/data/ holds 4 JSON payloads (${dataFiles.join(', ')})`);
  const parsed = {};
  for (const name of dataFiles) {
    try {
      parsed[name] = readJson(path.join(dataDir, name));
      check(true, `dist/data/${name} parses (${(fs.statSync(path.join(dataDir, name)).size / 1024).toFixed(1)} KB)`);
    } catch (error) {
      check(false, `dist/data/${name} parses — ${error.message}`);
    }
  }

  const fefw = parsed['fefw.json'];
  const ffr = parsed['ffr.json'];
  const ff16 = parsed['ff16.json'];
  const audit = parsed['sources.json'];
  if (!fefw || !ffr || !ff16 || !audit) {
    console.error('\nCannot continue cross-reference checks without all four payloads.');
    process.exit(1);
  }

  console.log('\nFire Emblem: Fortune\'s Weave');
  check(fefw.pins.length === 1309, `pins = 1,309 (got ${fefw.pins.length})`);
  check(fefw.quests.length === 178, `requests = 178 (got ${fefw.quests.length})`);
  check(fefw.contradictions.length === 16, `contradictions = 16 (got ${fefw.contradictions.length})`);
  check(fefw.game8DataDefects.length === 6, `Game8 defects = 6 (got ${fefw.game8DataDefects.length})`);
  check(fefw.areas.length === 5 && new Set(fefw.pins.map((pin) => pin.area)).size === 5, '5 route areas, all represented by pins');
  check(new Set(fefw.quests.map((quest) => quest.id)).size === 178, 'request ids are unique');
  check(fefw.quests.filter((quest) => quest.questType === 'Paralogue').length === 9, '9 paralogue records are present');
  validatePins('fefw', fefw);

  console.log('\nFinal Fantasy Resonance');
  check(ffr.pins.length === 170, `pins = 170 (got ${ffr.pins.length})`);
  check(ffr.quests.length === 33, `quests = 33 (got ${ffr.quests.length})`);
  check(ffr.contradictions.length === 14, `contradictions = 14 (got ${ffr.contradictions.length})`);
  const pinIds = new Set(ffr.pins.map((pin) => pin.id));
  const badQuestPin = ffr.quests.filter((quest) => !pinIds.has(quest.pinId) || !ffr.pins.find((pin) => pin.id === quest.pinId)?.questIds?.includes(quest.id));
  check(badQuestPin.length === 0, 'all 33 quests resolve to a pin that references them back');
  const questIds = new Set(ffr.quests.map((quest) => quest.id));
  const badContra = ffr.quests.flatMap((quest) => quest.contradictionIds.filter((id) => !ffr.contradictions.some((c) => c.id === id)));
  check(badContra.length === 0, 'every quest contradiction reference resolves');
  check(ffr.quests.every((quest) => !quest.contradictionIds.length || questIds.has(quest.id)), 'contradiction ids are attached to existing quests');
  validatePins('ffr', ffr);

  console.log('\nFinal Fantasy XVI');
  check(ff16.pins.length === 180, `pins = 180 (got ${ff16.pins.length})`);
  check(ff16.hunts.length === 32, `hunts = 32 (got ${ff16.hunts.length})`);
  check(ff16.sideQuests.length === 87, `side quests = 87 (got ${ff16.sideQuests.length})`);
  check(ff16.sideQuests.filter((quest) => quest.isDlc).length === 11, '11 Rising Tide side quests');
  check(ff16.contradictions.length === 19, `contradictions = 19 (got ${ff16.contradictions.length})`);
  const areaTitles = new Set(ff16.areas.map((area) => area.title));
  const pinsById = new Map(ff16.pins.map((pin) => [pin.id, pin]));
  const badHunts = ff16.hunts.filter((hunt) => {
    const pin = pinsById.get(hunt.game8MapPinId);
    return !pin || pin.huntId !== hunt.id || pin.classification !== 'Notorious Mark' || !areaTitles.has(hunt.mapArea) || pin.area !== hunt.mapArea;
  });
  check(badHunts.length === 0, 'all 32 hunts resolve 1:1 to a Notorious Mark pin in the right region');
  check(ff16.pins.filter((pin) => pin.classification === 'Notorious Mark').length === 32, 'exactly 32 Notorious Mark pins exist on the map');
  check(ff16.pins.filter((pin) => pin.huntId != null).length === 32, 'no non-hunt pin carries a hunt id');
  validatePins('ff16', ff16);

  console.log('\nAudit payload');
  const contradictions = audit.games.reduce((sum, game) => sum + game.contradictions.length, 0);
  const defects = audit.games.reduce((sum, game) => sum + game.defects.length, 0);
  check(contradictions === 49, `audit lists 49 contradictions (got ${contradictions})`);
  check(defects === 6, `audit lists 6 defects (got ${defects})`);
  check(audit.totals.contradictions === contradictions && audit.totals.defects === defects, 'audit totals match the per-game records');
  check(audit.games.every((game) => game.sources.length > 0), 'every game has at least one source listed');
  check(audit.games.every((game) => game.contradictions.every((c) => Boolean(c.otherSourceUrl))), 'every contradiction links to its other source');
  const linked = new Set(audit.games.flatMap((game) => game.sources.map((s) => s.url)).filter(Boolean));
  check(audit.totals.sources === linked.size, `source count matches unique linked URLs (${linked.size})`);

  const manifest = readJson(path.join(ROOT, 'src', 'data', 'manifest.json'));
  check(manifest.totals.tracked === manifest.games.reduce((sum, game) => sum + game.counts.pins + game.counts.quests + game.counts.hunts, 0), 'landing totals equal the sum of game counts');
  check(manifest.heroPins.length >= 5 && manifest.heroPins.every((pin) => pin.left >= 0 && pin.left <= 100 && pin.top >= 0 && pin.top <= 100), `hero pins are inside the plate (${manifest.heroPins.length} pins)`);

  console.log(`\n${failures === 0 ? 'PASS' : 'FAIL'} — ${checks - failures}/${checks} checks passed.`);
  if (failures > 0) process.exit(1);
}

main();
