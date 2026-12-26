#!/usr/bin/env node
/**
 * Normalises the raw Game8 map dumps (raw-data/) and the cross-checked
 * quest/hunt research (research/) into compact JSON payloads under
 * public/data/, plus the small landing-page manifest in src/data/.
 *
 * Coordinate system (verified against Game8's live map bundle):
 *   - Game8 stores each pin as "lat,lng" in a 256-unit square.
 *   - Its Leaflet viewer uses CRS.Simple with image bounds
 *     [[0, 0], [187.5, 187.5]] and displays [lat, lng] unchanged, so the
 *     first number is the vertical distance from the BOTTOM of the plate and
 *     the second is the horizontal distance from the LEFT.
 *   - We keep x = horizontal, y = vertical-from-bottom (both 0..256), and
 *     also precompute lat/lng in Leaflet world units (0..187.5).
 *
 * Run: npm run data   (node scripts/prepare-data.mjs)
 */
import fs from 'node:fs';
import { addDagdaReferences } from './dagda.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAP_UNITS = 187.5;
const COORD_SPACE = 256;

const readJSON = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
const writeJSON = (rel, value) => {
  const target = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, JSON.stringify(value));
  const kb = (Buffer.byteLength(JSON.stringify(value)) / 1024).toFixed(1);
  console.log(`  wrote ${rel} (${kb} KB)`);
};
const round = (n, places = 5) => Number(n.toFixed(places));
const assert = (condition, message) => {
  if (!condition) throw new Error(`Data assertion failed: ${message}`);
};

const ENTITIES = {
  '&amp;': '&',
  '&quot;': '"',
  '&#39;': "'",
  '&#x27;': "'",
  '&nbsp;': ' ',
  '&lt;': '<',
  '&gt;': '>',
  '&mdash;': '—',
  '&ndash;': '–',
  '&hellip;': '…',
};

function cleanText(value) {
  if (value == null) return '';
  return String(value)
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, (m) => ENTITIES[m.toLowerCase()] ?? m)
    .replace(/\s+/g, ' ')
    .trim();
}

function hostLabel(url) {
  if (!url) return 'Source';
  const host = new URL(url).hostname.replace(/^www\./, '');
  const labels = {
    'game8.co': 'Game8',
    'finalfantasy.fandom.com': 'Final Fantasy Wiki (Fandom)',
    'powerpyx.com': 'PowerPyx',
    'rpgsite.net': 'RPG Site',
    'pushsquare.com': 'Push Square',
    'truetrophies.com': 'TrueTrophies',
    'serenesforest.net': 'Serenes Forest',
    'fireemblemwiki.org': 'Fire Emblem Wiki',
    'polygon.com': 'Polygon',
    'srpgguides.com': 'SRPG Guides',
    'annasnotebook.net': 'Anna\u2019s Notebook',
    'ign.com': 'IGN',
    'fextralife.com': 'Fextralife',
    'ffresonance.wiki': 'FF Resonance Wiki',
    'guidevault.online': 'GuideVault',
    'ffresonance.mgn.gg': 'mgn.gg',
  };
  return labels[host] ?? host;
}

function normalisePin(raw, { area, groupLookup, mapFile }) {
  const parts = String(raw.coordinate).split(',').map(Number);
  if (parts.length !== 2 || parts.some((n) => !Number.isFinite(n))) {
    throw new Error(`Bad coordinate "${raw.coordinate}" on pin ${raw.id} in ${mapFile}`);
  }
  const [rawLat, rawLng] = parts;
  assert(rawLat >= 0 && rawLat <= COORD_SPACE && rawLng >= 0 && rawLng <= COORD_SPACE, `Pin ${raw.id} outside 0..256 bounds`);
  const view = (String(raw.htmlContent ?? '').match(/<th[^>]*>\s*Region\s*<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/i) || [])[1];
  const pin = {
    id: String(raw.id),
    title: cleanText(raw.title) || 'Untitled pin',
    description: cleanText(raw.description),
    classification: cleanText(raw.classification) || 'Pin',
    area,
    region: cleanText(raw.region) || cleanText(view) || null,
    // x = horizontal from left, y = vertical from bottom, both in Game8's 0..256 space.
    x: round(rawLng, 2),
    y: round(rawLat, 2),
    lat: round((rawLat * MAP_UNITS) / COORD_SPACE),
    lng: round((rawLng * MAP_UNITS) / COORD_SPACE),
  };
  if (groupLookup?.has(pin.classification)) pin.group = groupLookup.get(pin.classification);
  if (raw.url) pin.url = raw.url;
  return pin;
}

function areaSlug(title) {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

// ---------------------------------------------------------------------------
// Fire Emblem: Fortune's Weave
// ---------------------------------------------------------------------------
function prepareFefw(imageMap) {
  const raw = readJSON('raw-data/fefw_map.json');
  const research = readJSON('research/fefw_data.json');
  const imageFile = imageMap[raw.areas[0].url];
  assert(imageFile === 'fefw-dagda.jpg', 'FEFW map image mapping changed');

  const groupLookup = new Map();
  for (const group of raw.classificationGroups ?? []) {
    for (const c of group.classifications) groupLookup.set(c, group.groupName);
  }

  const areas = raw.areas.map((a) => ({ id: areaSlug(a.title), title: a.title, image: imageFile }));
  const rawPins = raw.coordinateArraySchema.coordinates;
  const pins = rawPins.map((p) => normalisePin(p, { area: p.area, groupLookup, mapFile: 'fefw_map.json' }));
  assert(new Set(pins.map((p) => p.id)).size === pins.length, 'FEFW pin ids not unique');
  assert(pins.length === 1309, `FEFW pins expected 1309, got ${pins.length}`);

  const paralogueById = new Map(research.paralogues.map((p) => [p.id, p]));
  const ALL_ROUTES = ['Cai', 'Dietrich', 'Theodora', 'Leda'];
  const quests = research.quests.map((q) => {
    const routes = q.routes?.length ? q.routes : [];
    const chapters = {};
    for (const route of ALL_ROUTES) {
      const v = q.chapterOrTimingPerRoute?.[route];
      if (v != null && String(v).trim() !== '') chapters[route] = String(v);
    }
    const deadlines = {};
    for (const [route, v] of Object.entries(q.deadlineDatesPerRoute ?? {})) {
      if (v && v !== '-') deadlines[route] = v;
    }
    const out = {
      id: q.id,
      name: cleanText(q.name),
      questType: q.questType,
      routes,
      routeLabel: routes.length ? routes.join(' / ') : 'All routes',
      part: q.part,
      timing: cleanText(q.chapterOrTiming) || null,
      chapters,
      deadlines,
      location: cleanText(q.location) || null,
      requester: cleanText(q.requester) || null,
      objective: cleanText(q.objective) || null,
      rewards: {
        items: q.rewards?.items ?? [],
        gold: q.rewards?.gold ?? null,
        renown: q.rewards?.renown ?? null,
        all: q.rewards?.all ?? [],
      },
      recruitableCharacter: q.recruitableCharacter || null,
      recruitmentPathRequirements: q.recruitmentPathRequirements || null,
      flavorText: cleanText(q.flavorText) || null,
      game8Url: q.sources?.game8Url || null,
      dataQuality: q.dataQuality ?? [],
    };
    if (q.questType === 'Paralogue') {
      const p = paralogueById.get(q.id);
      const accept = {};
      const window = {};
      for (const route of ALL_ROUTES) {
        const a = (p?.acceptWindowsPerRoute ?? q.acceptWindowsPerRoute)?.[route];
        if (a && a !== '-') accept[route] = a;
        const w = p?.chapterAndWindowPerRoute?.[route] ?? q.chapterAndWindowPerRoute?.[route];
        if (w) window[route] = { chapter: String(w.chapter), window: w.window };
      }
      out.paralogue = {
        owner: p?.character ?? q.paralogueOwner ?? null,
        acceptWindows: accept,
        chapterAndWindow: window,
      };
    }
    return out;
  });
  assert(quests.length === 178, `FEFW quests expected 178, got ${quests.length}`);
  assert(new Set(quests.map((q) => q.id)).size === quests.length, 'FEFW quest ids not unique');

  const timingOrder = (q) => {
    const m = /(\d)(?:st|nd|rd|th)\s+Section/i.exec(q.timing ?? '');
    return m ? Number(m[1]) : 9;
  };
  const chapterMin = (q) => {
    const nums = Object.values(q.chapters).map(Number).filter((n) => Number.isFinite(n));
    return nums.length ? Math.min(...nums) : 99;
  };
  const partOrder = { 'Part 1': 0, 'Part 3': 1 };
  quests.sort(
    (a, b) =>
      (partOrder[a.part] ?? 2) - (partOrder[b.part] ?? 2) ||
      chapterMin(a) - chapterMin(b) ||
      timingOrder(a) - timingOrder(b) ||
      a.name.localeCompare(b.name),
  );

  const contradictions = research.contradictions.map((c) => ({
    id: c.id,
    topic: cleanText(c.topic),
    game8Says: cleanText(c.game8Says),
    otherSourceSays: cleanText(c.otherSourceSays),
    otherSourceUrl: c.otherSourceUrl,
    otherSourceName: hostLabel(c.otherSourceUrl),
    corroboratingSources: c.corroboratingSources ?? [],
    assessment: cleanText(c.assessment),
    severity: c.severity,
    confidence: c.confidence,
    notes: cleanText(c.notes),
  }));

  const defects = research.game8DataDefects.map((d) => ({
    defect: cleanText(d.defect),
    affected: d.affected ?? [],
    fix: cleanText(d.fix),
  }));

  const sources = [
    {
      id: 'game8-quest-list',
      group: 'primary',
      name: 'Game8 - Fortune\u2019s Weave quest list (collection browser)',
      url: 'https://game8.co/games/Fire-Emblem-Fortunes-Weave/archives/618792',
      type: 'primary list',
      role: 'All 178 quests: type, route, chapter for each route, requester and objective',
      retrieved: '2026-12-23',
    },
    {
      id: 'game8-paralogues',
      group: 'primary',
      name: 'Game8 - List of All Paralogues',
      url: 'https://game8.co/games/Fire-Emblem-Fortunes-Weave/archives/624240',
      type: 'primary list',
      role: 'Paralogue windows, characters and rewards',
      retrieved: '2026-12-23',
    },
    {
      id: 'game8-perform',
      group: 'primary',
      name: 'Game8 - List of All Perform Quests',
      url: 'https://game8.co/games/Fire-Emblem-Fortunes-Weave/archives/624720',
      type: 'primary list',
      role: 'Perform quest rewards (not on the individual pages)',
      retrieved: '2026-12-23',
    },
    {
      id: 'game8-quest-pages',
      group: 'primary',
      name: 'Game8 - 158 individual quest pages',
      url: null,
      type: 'primary pages',
      role: 'Rewards, locations and deadlines for each route. Each record links to its page.',
      retrieved: '2026-12-23',
    },
    {
      id: 'game8-map',
      group: 'primary',
      name: 'Game8 - Dagda interactive map (5 routes, 1,309 pins)',
      url: null,
      type: 'primary map data',
      role: 'Map images, pin positions, categories, titles and descriptions',
      retrieved: '2026-12-23',
    },
    ...research.meta.secondarySources.map((s) => ({
      id: s.id,
      group: 'secondary',
      name: s.title,
      url: s.url,
      type: 'secondary',
      role: s.reputation,
      retrieved: s.retrieved ?? '2026-12-23',
    })),
  ];

  addDagdaReferences(pins, sources);
  return {
    game: 'fefw',
    title: "Fire Emblem: Fortune's Weave",
    world: 'Dagda',
    releaseDate: research.meta.gameReleaseDate,
    compiledAt: research.meta.asOf,
    method:
      "Game8 list pages and individual quest pages are the base. All 178 records were checked by name against the Fire Emblem Wiki quest table, and every mismatch was checked against Serenes Forest, RPG Site, Polygon, SRPG Guides and Anna's Notebook where they cover the quest.",
    areas,
    pins,
    quests,
    contradictions,
    game8DataDefects: defects,
    sources,
    unknowns: research.unknowns ?? [],
  };
}

// ---------------------------------------------------------------------------
// Final Fantasy Resonance
// ---------------------------------------------------------------------------
function prepareFfr(imageMap) {
  const raw = readJSON('raw-data/ffr_map.json');
  const research = readJSON('research/ffr_data.json');
  const imageFile = imageMap[raw.areas[0].url];
  assert(imageFile === 'ffr-lapis.jpg', 'FFR map image mapping changed');

  const areas = raw.areas.map((a) => ({ id: areaSlug(a.title), title: a.title, image: imageFile }));
  const pins = raw.coordinateArraySchema.coordinates.map((p) =>
    normalisePin(p, { area: p.area, mapFile: 'ffr_map.json' }),
  );
  assert(new Set(pins.map((p) => p.id)).size === pins.length, 'FFR pin ids not unique');
  assert(pins.length === 170, `FFR pins expected 170, got ${pins.length}`);

  const pinByCoordinate = new Map(pins.map((p) => [`${p.x},${p.y}`, p]));
  let matched = 0;
  const quests = research.quests.map((q) => {
    const [rawLat, rawLng] = String(q.mapPin.coordinate).split(',').map(Number);
    const x = round(rawLng, 2);
    const y = round(rawLat, 2);
    const pin = pinByCoordinate.get(`${x},${y}`);
    assert(pin, `FFR quest ${q.id} (${q.name}) has no matching pin at ${q.mapPin.coordinate}`);
    if (!pin.questIds) pin.questIds = [];
    if (!pin.questIds.includes(q.id)) pin.questIds.push(q.id);
    matched += 1;
    return {
      id: q.id,
      name: cleanText(q.name),
      questType: q.questType,
      subtype: q.subtype || null,
      chapter: q.chapter,
      chapterTitle: q.chapterTitle,
      region: q.region || q.regionSecondary || null,
      regionSecondary: q.regionSecondary || null,
      location: cleanText(q.location) || null,
      character: q.character || null,
      giver: cleanText(q.giver) || null,
      giverDisputed: Boolean(q.giverDisputed),
      unlockCondition: cleanText(q.unlockCondition) || null,
      unlockConditionSource: q.unlockConditionSource || null,
      rewards: q.rewards ?? [],
      statBonus: q.statBonus || null,
      visionReward: q.visionReward || null,
      notableReward: q.notableReward || null,
      notableRewardType: q.notableRewardType || null,
      notableRewardDetail: cleanText(q.notableRewardDetail) || null,
      mapPinTitle: cleanText(q.mapPin.title),
      mapPinCoordinate: q.mapPin.coordinate,
      mapPinUrl: q.mapPin.url || null,
      pinId: pin.id,
      game8SubQuestOrder: q.game8SubQuestOrder,
      rpgsiteAnchor: q.rpgsiteAnchor || null,
      contradictionIds: q.contradictionIds ?? [],
    };
  });
  assert(quests.length === 33 && matched === 33, `FFR quests expected 33/33 matches, got ${quests.length}/${matched}`);
  quests.sort((a, b) => a.chapter - b.chapter || a.game8SubQuestOrder - b.game8SubQuestOrder);

  const contradictions = research.contradictions.map((c) => ({
    id: c.id,
    quest: c.quest || null,
    topic: cleanText(c.topic),
    game8Says: cleanText(c.game8Says),
    otherSourceSays: cleanText(c.otherSourceSays),
    otherSourceUrl: c.otherSourceUrl,
    otherSourceName: c.otherSourceName || hostLabel(c.otherSourceUrl),
    notes: cleanText(c.notes),
    severity: c.severity,
  }));

  const sources = research.sources.map((s) => ({
    id: s.id,
    group: s.type?.startsWith('primary') ? 'primary' : 'secondary',
    name: s.name,
    url: s.url?.startsWith('file:') ? null : s.url,
    type: s.type,
    role: s.role || null,
    access: s.access || null,
    retrieved: s.retrieved || '2026-12-23',
  }));

  return {
    game: 'ffr',
    title: 'Final Fantasy Resonance',
    world: 'Lapis',
    releaseDate: research.releaseDate,
    compiledAt: research.generatedAt?.slice(0, 10) ?? '2026-12-23',
    method:
      'Game8 lists and the Game8 Lapis map are the base. All 33 quests were checked against RPG Site, Fextralife, ffresonance.wiki and IGN where readable. PowerPyx was used for the eight character substories.',
    areas,
    pins,
    quests,
    contradictions,
    sources,
    unknowns: research.unknowns ?? [],
    verification: {
      independentSourcesFetched: research.verification?.independentSourcesFetched ?? [],
      sourcesFetchedOnlyAsSnippets: research.verification?.sourcesFetchedOnlyAsSnippets ?? [],
      whatCouldNotBeVerified: research.verification?.whatCouldNotBeVerified ?? [],
    },
  };
}

// ---------------------------------------------------------------------------
// Final Fantasy XVI
// ---------------------------------------------------------------------------
function prepareFf16(imageMap) {
  const raw = readJSON('raw-data/ff16_map.json');
  const research = readJSON('research/ff16_data.json');

  const areas = raw.areas.map((a) => {
    const image = imageMap[a.url];
    assert(image, `FF16 map image not mapped for ${a.url}`);
    return { id: areaSlug(a.title), title: a.title, image };
  });
  assert(areas.length === 5, `FF16 areas expected 5, got ${areas.length}`);

  const pins = raw.coordinateArraySchema.coordinates.map((p) =>
    normalisePin(p, { area: p.area, mapFile: 'ff16_map.json' }),
  );
  assert(new Set(pins.map((p) => p.id)).size === pins.length, 'FF16 pin ids not unique');
  assert(pins.length === 180, `FF16 pins expected 180, got ${pins.length}`);

  const pinById = new Map(pins.map((p) => [p.id, p]));
  let huntPins = 0;
  for (const hunt of research.hunts) {
    const pin = pinById.get(hunt.game8MapPinId);
    assert(pin, `FF16 hunt ${hunt.name} pin ${hunt.game8MapPinId} missing`);
    assert(pin.classification === 'Notorious Mark', `FF16 pin ${pin.id} is not a Notorious Mark`);
    pin.huntId = hunt.id;
    pin.rank = hunt.rank;
    huntPins += 1;
  }
  assert(huntPins === 32, `FF16 hunt pins expected 32, got ${huntPins}`);

  const hunts = research.hunts.map((h) => ({
    id: h.id,
    name: cleanText(h.name),
    epithet: cleanText(h.epithet) || null,
    rank: h.rank,
    level: h.level,
    region: h.region,
    mapArea: h.mapArea,
    location: h.location || null,
    nearestObelisk: h.nearestObelisk || null,
    unlockCondition: cleanText(h.unlockCondition) || null,
    rewards: h.rewards ?? {},
    game8MapPinId: h.game8MapPinId,
    game8MapPinCoords: h.game8MapPinCoords,
    game8Url: h.game8Url || null,
    sources: h.sources ?? [],
  }));

  const sideQuests = research.sideQuests.map((q) => ({
    id: q.id,
    name: cleanText(q.name),
    region: q.region,
    location: cleanText(q.location) || null,
    giver: cleanText(q.giver) || null,
    chapterOrMainQuest: cleanText(q.chapterOrMainQuest) || null,
    rewards: q.rewards ?? {},
    isDlc: Boolean(q.isDlc),
    dlc: q.dlc || null,
    game8Url: q.game8Url || null,
    notableUnlock: q.notableUnlock || null,
    notableUnlockBasis: q.notableUnlockBasis || null,
    sourceUrl: q.sourceUrl || null,
    alsoConfirmedBy: q.alsoConfirmedBy || null,
  }));
  assert(hunts.length === 32 && sideQuests.length === 87, 'FF16 counts changed');

  const contradictions = research.contradictions.map((c, i) => ({
    id: `c${String(i + 1).padStart(2, '0')}`,
    topic: cleanText(c.topic),
    game8Says: cleanText(c.game8Says),
    otherSourceSays: cleanText(c.otherSourceSays),
    otherSourceUrl: c.otherSourceUrl,
    otherSourceName: hostLabel(c.otherSourceUrl),
    notes: cleanText(c.notes),
  }));

  const sources = [
    {
      id: 'game8-hunts',
      group: 'primary',
      name: 'Game8 - Final Fantasy XVI: All Notorious Marks (Hunt Board)',
      url: 'https://game8.co/games/Final-Fantasy-XVI/archives/409960',
      type: 'primary list',
      role: 'Hunt ranks, locations, unlock conditions and rewards',
      retrieved: '2026-12-23',
    },
    {
      id: 'game8-side-quests',
      group: 'primary',
      name: 'Game8 - Final Fantasy XVI: All Side Quests',
      url: 'https://game8.co/games/Final-Fantasy-XVI/archives/415009',
      type: 'primary list',
      role: 'Side quest names, regions, givers, prerequisites and rewards',
      retrieved: '2026-12-23',
    },
    {
      id: 'game8-pages',
      group: 'primary',
      name: 'Game8 - individual mark and side-quest pages',
      url: null,
      type: 'primary pages',
      role: 'One page for each mark and quest, linked from the trackers',
      retrieved: '2026-12-23',
    },
    {
      id: 'game8-map',
      group: 'primary',
      name: 'Game8 - Valisthea interactive map (5 regions, 180 pins)',
      url: null,
      type: 'primary map data',
      role: 'Region maps, 32 Notorious Mark pins, 29 obelisks, 7 chronoliths and 112 chests',
      retrieved: '2026-12-23',
    },
    {
      id: 'rpgsite-quests',
      group: 'secondary',
      name: 'RPG Site \u2014 Final Fantasy XVI side quest guide (including The Rising Tide)',
      url: 'https://www.rpgsite.net/feature/14424-final-fantasy-xvi-quest-guide-all-side-quests-how-to-complete-them-including-the-rising-tide',
      type: 'secondary guide',
      role: 'Rising Tide quest list, unlock steps and rewards',
      retrieved: '2026-12-23',
    },
    {
      id: 'pushsquare-quests',
      group: 'secondary',
      name: 'Push Square \u2014 Final Fantasy 16: All Quests',
      url: 'https://www.pushsquare.com/guides/final-fantasy-16-all-quests',
      type: 'secondary guide',
      role: 'Quest list confirmation (base game and DLC titles)',
      retrieved: '2026-12-23',
    },
    {
      id: 'powerpyx-hunts',
      group: 'secondary',
      name: 'PowerPyx \u2014 All Hunt Board quests and Notorious Mark locations',
      url: 'https://www.powerpyx.com/final-fantasy-16-xvi-all-hunt-board-quest-locations-notorious-marks/',
      type: 'secondary guide',
      role: 'Hunt unlock conditions, locations and rewards',
      retrieved: '2026-12-23',
    },
    {
      id: 'fandom-marks',
      group: 'secondary',
      name: 'Final Fantasy Wiki (Fandom) \u2014 Notorious marks',
      url: 'https://finalfantasy.fandom.com/wiki/Notorious_mark',
      type: 'secondary wiki',
      role: 'Unlock conditions and rewards; source of the 1.35\u00d7 gil discrepancy',
      retrieved: '2026-12-23',
    },
    {
      id: 'truetrophies-rising-tide',
      group: 'secondary',
      name: 'TrueTrophies \u2014 Final Fantasy XVI: The Rising Tide review',
      url: 'https://www.truetrophies.com/news/final-fantasy-xvi-the-rising-tide-review',
      type: 'secondary article',
      role: 'Rising Tide side-quest count (10 vs 11 with Echoes of the Fallen)',
      retrieved: '2026-12-23',
    },
  ];

  return {
    game: 'ff16',
    title: 'Final Fantasy XVI',
    world: 'Valisthea',
    releaseDate: '2023-06-22',
    compiledAt: research.meta.compiledAt ?? '2026-12-23',
    method:
      'Game8 list pages, mark and quest pages, and the Game8 Valisthea map are the base. Hunt unlocks, rewards and the Rising Tide quest list were checked against PowerPyx, RPG Site, Push Square and the Final Fantasy Wiki.',
    areas,
    pins,
    hunts,
    sideQuests,
    contradictions,
    sources,
    unknowns: [],
  };
}

// ---------------------------------------------------------------------------
// Landing manifest + combined audit payload
// ---------------------------------------------------------------------------
function prepareMeta(fefw, ffr, ff16) {
  const sourceIndex = (game) => game.sources.map((s) => s.url).filter(Boolean);
  const webSources = new Set([
    ...sourceIndex(fefw),
    ...sourceIndex(ffr),
    ...sourceIndex(ff16),
  ]);

  // A handful of real Dagda pins for the hero plate (one per location, from the Cai map).
  const heroPinTitles = [
    ['Temple of the Diadem', true],
    ['Yaaman', false],
    ['East Amalthea Posthouse', false],
    ['Callianeira Port', false],
    ['Feronia Posthouse', false],
    ['Carmenta Posthouse', false],
    ['Hugo Stronghold', false],
    ['Niraga Mine', false],
  ];
  const heroPins = [];
  for (const [title, highlight] of heroPinTitles) {
    const pin = fefw.pins.find((p) => p.title === title && p.area === 'Cai');
    if (pin) {
      heroPins.push({
        title: `${pin.title} \u00b7 Cai`,
        left: round((pin.x / COORD_SPACE) * 100, 2),
        top: round((1 - pin.y / COORD_SPACE) * 100, 2),
        raw: `${pin.y.toFixed(2)} \u00b7 ${pin.x.toFixed(2)}`,
        highlight: Boolean(highlight),
      });
    }
  }
  assert(heroPins.length >= 5, 'Hero pins missing');

  const contradictions = fefw.contradictions.length + ffr.contradictions.length + ff16.contradictions.length;
  const defects = fefw.game8DataDefects.length;

  const games = [
    {
      id: 'fefw',
      route: '/fefw',
      title: "Fire Emblem: Fortune's Weave",
      shortTitle: "Fortune's Weave",
      series: 'Fire Emblem',
      world: 'Dagda',
      plate: 'I',
      accent: '#C2544A',
      accentName: 'crimson',
      thumb: 'maps/thumbs/fefw-dagda.webp',
      counts: {
        pins: fefw.pins.length,
        quests: fefw.quests.length,
        hunts: 0,
        contradictions: fefw.contradictions.length,
        defects: defects,
      },
      blurb: 'Five route maps with 1,309 pins and 178 requests and paralogues.',
      facts: ['5 routes', '17 pin types', '7 request types'],
    },
    {
      id: 'ffr',
      route: '/ffr',
      title: 'Final Fantasy Resonance',
      shortTitle: 'Resonance',
      series: 'Final Fantasy',
      world: 'Lapis',
      plate: 'II',
      accent: '#7AA7E8',
      accentName: 'sapphire',
      thumb: 'maps/thumbs/ffr-lapis.webp',
      counts: {
        pins: ffr.pins.length,
        quests: ffr.quests.length,
        hunts: 0,
        contradictions: ffr.contradictions.length,
        defects: 0,
      },
      blurb: 'The Lapis world map with 170 pins and 33 quests, each linked to its map pin.',
      facts: ['33 pinned quests', '8 pin types', '7 regions'],
    },
    {
      id: 'ff16',
      route: '/ff16',
      title: 'Final Fantasy XVI',
      shortTitle: 'Final Fantasy XVI',
      series: 'Final Fantasy',
      world: 'Valisthea',
      plate: 'III',
      accent: '#C97B4A',
      accentName: 'ember',
      thumb: 'maps/thumbs/ff16-rosaria.webp',
      counts: {
        pins: ff16.pins.length,
        quests: ff16.sideQuests.length,
        hunts: ff16.hunts.length,
        contradictions: ff16.contradictions.length,
        defects: 0,
      },
      blurb:
        'Five region maps, a hunt board linked pin for pin to the map, and 87 side quests from the base game and The Rising Tide.',
      facts: ['5 regions', '32 marks', '76 + 11 quests'],
    },
  ];

  const totalPins = games.reduce((n, g) => n + g.counts.pins, 0);
  const totalQuests = games.reduce((n, g) => n + g.counts.quests, 0);
  const totalHunts = games.reduce((n, g) => n + g.counts.hunts, 0);
  const totalTracked = totalPins + totalQuests + totalHunts;

  const manifest = {
    generatedAt: new Date().toISOString().slice(0, 10),
    heroArea: { title: 'Cai', pins: fefw.pins.filter((pin) => pin.area === 'Cai').length },
    totals: {
      pins: totalPins,
      quests: totalQuests,
      hunts: totalHunts,
      tracked: totalTracked,
      contradictions,
      defects,
      notes: contradictions + defects,
      sources: webSources.size,
    },
    games,
    heroPins,
  };

  const audit = {
    generatedAt: manifest.generatedAt,
    totals: {
      contradictions,
      defects,
      games: 3,
      sources: webSources.size,
      notes: contradictions + defects,
    },
    games: [
      {
        id: 'fefw',
        title: fefw.title,
        world: fefw.world,
        accent: '#C2544A',
        compiledAt: fefw.compiledAt,
        method: fefw.method,
        counts: { contradictions: fefw.contradictions.length, defects: fefw.game8DataDefects.length },
        contradictions: fefw.contradictions,
        defects: fefw.game8DataDefects,
        sources: fefw.sources,
        unknowns: fefw.unknowns,
      },
      {
        id: 'ffr',
        title: ffr.title,
        world: ffr.world,
        accent: '#7AA7E8',
        compiledAt: ffr.compiledAt,
        method: ffr.method,
        counts: { contradictions: ffr.contradictions.length, defects: 0 },
        contradictions: ffr.contradictions,
        defects: [],
        sources: ffr.sources,
        unknowns: [...ffr.unknowns, ...(ffr.verification?.whatCouldNotBeVerified ?? [])],
      },
      {
        id: 'ff16',
        title: ff16.title,
        world: ff16.world,
        accent: '#C97B4A',
        compiledAt: ff16.compiledAt,
        method: ff16.method,
        counts: { contradictions: ff16.contradictions.length, defects: 0 },
        contradictions: ff16.contradictions,
        defects: [],
        sources: ff16.sources,
        unknowns: ff16.unknowns,
      },
    ],
  };

  return { manifest, audit };
}

// ---------------------------------------------------------------------------
function main() {
  console.log('Preparing Game Maps data…');
  const imageMap = readJSON('raw-data/image_map.json');
  assert(Object.keys(imageMap).length === 7, 'image_map.json should map 7 map images');

  const fefw = prepareFefw(imageMap);
  const ffr = prepareFfr(imageMap);
  const ff16 = prepareFf16(imageMap);

  for (const game of [fefw, ffr, ff16]) {
    for (const pin of game.pins) {
      assert(pin.lat >= 0 && pin.lat <= MAP_UNITS, `${game.game} pin ${pin.id} lat out of bounds`);
      assert(pin.lng >= 0 && pin.lng <= MAP_UNITS, `${game.game} pin ${pin.id} lng out of bounds`);
      assert(pin.x >= 0 && pin.x <= COORD_SPACE && pin.y >= 0 && pin.y <= COORD_SPACE, `${game.game} pin ${pin.id} xy out of bounds`);
    }
  }

  const { manifest, audit } = prepareMeta(fefw, ffr, ff16);

  writeJSON('public/data/fefw.json', fefw);
  writeJSON('public/data/ffr.json', ffr);
  writeJSON('public/data/ff16.json', ff16);
  writeJSON('public/data/sources.json', audit);
  writeJSON('src/data/huntPins.json', Object.fromEntries(ff16.hunts.map(hunt => [hunt.id, hunt.game8MapPinId])));
  writeJSON('src/data/manifest.json', manifest);

  console.log('\nCounts');
  console.log(`  FEFW  pins ${fefw.pins.length} · requests ${fefw.quests.length} · disputes ${fefw.contradictions.length} + ${fefw.game8DataDefects.length} defects · sources ${fefw.sources.length}`);
  console.log(`  FFR   pins ${ffr.pins.length} · quests ${ffr.quests.length} · disputes ${ffr.contradictions.length} · sources ${ffr.sources.length}`);
  console.log(`  FF16  pins ${ff16.pins.length} · hunts ${ff16.hunts.length} · side quests ${ff16.sideQuests.length} · disputes ${ff16.contradictions.length} · sources ${ff16.sources.length}`);
  console.log(`  Totals: ${manifest.totals.tracked} tracked items · ${manifest.totals.notes} audit notes · ${manifest.totals.sources} linked sources`);
  console.log('\nCoordinate check (Game8 CRS.Simple, bounds [[0,0],[187.5,187.5]])');
  for (const game of [fefw, ffr, ff16]) {
    const lats = game.pins.map((p) => p.lat);
    const lngs = game.pins.map((p) => p.lng);
    console.log(
      `  ${game.game.toUpperCase().padEnd(4)} lat ${Math.min(...lats).toFixed(2)}..${Math.max(...lats).toFixed(2)}  lng ${Math.min(...lngs).toFixed(2)}..${Math.max(...lngs).toFixed(2)}`,
    );
  }
}

main();