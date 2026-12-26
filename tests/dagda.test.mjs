import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { addDagdaReferences } from '../scripts/dagda.mjs';

const read = path => JSON.parse(fs.readFileSync(new URL(path, import.meta.url), 'utf8'));
const atlas = read('../src/data/dagda.json');
const game = read('../public/data/fefw.json');
const audit = read('../public/data/sources.json');

test('Atlas positions and realm references are valid', () => {
  assert.equal(new Set(atlas.places.map(p => p.id)).size, 69);
  for (const p of atlas.places) {
    assert.ok(atlas.realms.some(r => r.id === p.realm));
    for (const n of [p.xPct, p.yPct]) assert.ok(n >= 0 && n <= 100);
  }
});

test('Every plate, thumbnail and route icon is bundled and credited', () => {
  const exists = name => assert.ok(fs.existsSync(new URL(`../public/maps/${name}`, import.meta.url)), name);
  assert.equal(atlas.plates.length, 8);
  for (const p of atlas.plates) {
    exists(p.src === 'game8-world.webp' ? 'fefw-dagda.jpg' : `dagda/${p.src}`);
    exists(`dagda/thumb-${p.src}`);
    assert.ok(game.sources.some(s => s.url === p.sourceUrl));
  }
  for (const tag of new Set(game.pins.map(p => p.classification))) exists(`dagda/${atlas.classes[tag].icon}`);
  assert.deepEqual(game.sources, audit.games.find(g => g.id === 'fefw').sources);
});

test('Route supplements match the published data without duplicating pins or sources', () => {
  const copy = structuredClone(game);
  addDagdaReferences(copy.pins, copy.sources);
  assert.deepEqual(copy, game);
  assert.equal(game.pins.filter(p => p.facts?.length).length, 866);
  assert.equal(new Set(game.pins.map(p => p.id)).size, 1309);
});
