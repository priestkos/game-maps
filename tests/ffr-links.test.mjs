import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkLinks } from '../scripts/ffr-links.mjs';

const fixture = () => JSON.parse(readFileSync(new URL('../public/data/ffr.json', import.meta.url)));
function failures(data) {
  const errors = [];
  checkLinks(data, (ok, label) => { if (!ok) errors.push(label); });
  return errors;
}

test('Resonance allows shared notes and a general note without a quest', () => {
  assert.deepEqual(failures(fixture()), []);
});

for (const [name, change] of Object.entries({
  'missing quest': data => { data.contradictions[0].quest = 'missing'; },
  'missing reverse link': data => {
    const note = data.contradictions[0];
    const quest = data.quests.find(q => q.name === note.quest);
    quest.contradictionIds = quest.contradictionIds.filter(id => id !== note.id);
  },
  'duplicate quest ID': data => { data.quests[1].id = data.quests[0].id; },
  'duplicate contradiction ID': data => { data.contradictions.at(-1).id = data.contradictions[0].id; },
  'dangling pin reference': data => { data.pins.find(pin => pin.questIds?.length).questIds.push('missing'); },
  'unknown contradiction': data => { data.quests[0].contradictionIds.push('missing'); },
})) {
  test(`reject ${name}`, () => {
    const data = fixture();
    change(data);
    assert.ok(failures(data).length > 0);
  });
}
