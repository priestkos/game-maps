import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as p from '../src/lib/progress.ts';

const parse = value => p.parseImport(JSON.stringify(value));

test('reject the whole file rather than dropping malformed marks', () => {
  for (const ff16 of [null, [], {}, { pin: [] }, { pins: 1 }, { hunts: ['1', null] }, { quests: [' '] }]) {
    assert.equal(parse({ ff16 }).ok, false, JSON.stringify({ ff16 }));
    assert.equal(parse({ ffr: { pins: ['ok'] }, ff16 }).ok, false);
  }
  for (const version of [2, { toString: null }]) {
    assert.equal(parse({ version, progress: { ffr: { pins: [] } } }).ok, false);
  }
  assert.equal(parse({}).ok, false);
  assert.equal(p.parseImport('{').ok, false);
});

test('empty exports are valid, as are partial legacy lists and storage envelopes', () => {
  assert.equal(parse(p.exportPayload(p.emptyProgress())).marks, 0);
  const progress = { ffr: { quests: ['one'] } };
  for (const data of [progress, { progress }, { version: 1, progress }, { version: 1, ...progress },
    { app: 'game-maps', version: 1, ...progress }]) {
    assert.equal(parse(data).marks, 1);
  }
});

test('round trip a marked export', () => {
  const state = p.emptyProgress();
  state.fefw.pins.add('one');
  assert.deepEqual(parse(p.exportPayload(state)).progress, state);
});

test('restore control checks confirmation before replacement', () => {
  const source = readFileSync(new URL('../src/components/ProgressDialog.tsx', import.meta.url), 'utf8');
  assert.match(source, /if \(!window\.confirm\([\s\S]*?return;[\s\S]*?importProgress\(result.progress\)/);
});

const ff16 = JSON.parse(readFileSync(new URL('../public/data/ff16.json', import.meta.url)));

test('every hunt and pin pair is restored in either direction on import and load', () => {
  for (const { id, game8MapPinId } of ff16.hunts) {
    for (const bucket of [{ hunts: [String(id)] }, { pins: [game8MapPinId] }]) {
      const file = { version: 1, progress: { ff16: bucket } };
      globalThis.window = { localStorage: { getItem: () => JSON.stringify(file) } };
      for (const state of [parse(file).progress, p.loadProgress()]) {
        assert.deepEqual([...state.ff16.pins], [game8MapPinId]);
        assert.deepEqual([...state.ff16.hunts], [String(id)]);
        assert.equal(parse(p.exportPayload(state)).marks, 2);
      }
    }
  }
});

test('denied writes and quota errors are reported, not treated as saved', () => {
  for (const name of ['SecurityError', 'QuotaExceededError']) {
    let attempted = false;
    globalThis.window = { localStorage: { setItem() { attempted = true; throw new DOMException('', name); } } };
    const saved = p.saveProgress(p.emptyProgress(), '');
    assert.ok(attempted);
    assert.equal(saved, false);
  }
});

function storage(raw = null) {
  globalThis.window = {
    localStorage: {
      getItem: () => raw,
      setItem: (_, value) => { raw = value; },
    },
    navigator: { locks: { request: async (key, write) => {
      assert.equal(key, p.STORAGE_KEY);
      return write();
    } } },
  };
}

test('rebase stale marks without reviving deletions; reject stale replacements and pre-reset edits', async () => {
  storage();
  const a = p.createProgressStore();
  const b = p.createProgressStore();
  const stale = b.getSnapshot();
  await a.mark(a.getSnapshot(), 'ffr', 'pins', 'one', true);
  await a.mark(a.getSnapshot(), 'ffr', 'pins', 'two', true);
  await b.mark(stale, 'ffr', 'pins', 'three', true);
  assert.deepEqual([...p.loadProgress().ffr.pins], ['one', 'two', 'three']);
  await a.mark(a.getSnapshot(), 'ffr', 'pins', 'one', false);
  await b.mark(b.getSnapshot(), 'ffr', 'pins', 'four', true);
  assert.deepEqual([...p.loadProgress().ffr.pins], ['two', 'three', 'four']);
  assert.equal(await a.replace(a.getSnapshot(), p.emptyProgress()), 'conflict');
  assert.equal(p.totalMarks(p.loadProgress()), 3);
  assert.equal(await a.replace(a.getSnapshot(), p.emptyProgress()), 'saved');
  assert.equal(await b.mark(b.getSnapshot(), 'ffr', 'pins', 'five', true), 'conflict');
  assert.equal(p.totalMarks(p.loadProgress()), 0);
});

test('two tabs checking the same hunt via different controls agree; unchecking clears both', async () => {
  storage();
  const a = p.createProgressStore();
  const b = p.createProgressStore();
  await a.mark(a.getSnapshot(), 'ff16', 'pins', '884914', true);
  await b.mark(b.getSnapshot(), 'ff16', 'hunts', '1', true);
  assert.equal(p.totalMarks(p.loadProgress()), 2);
  await a.mark(a.getSnapshot(), 'ff16', 'pins', '884914', false);
  assert.equal(p.totalMarks(p.loadProgress()), 0);
});

test('unreadable saves remain untouched and session marks remain exportable', async () => {
  storage('{');
  const a = p.createProgressStore();
  assert.equal(await a.mark(a.getSnapshot(), 'ffr', 'quests', 'one', true), 'unsaved');
  assert.equal(await a.replace(a.getSnapshot(), p.emptyProgress()), 'unsaved');
  assert.equal(window.localStorage.getItem(p.STORAGE_KEY), '{');
  assert.match(a.getSnapshot().warning, /Export/);
  assert.equal(parse(p.exportPayload(a.getSnapshot().state)).marks, 1);
});
