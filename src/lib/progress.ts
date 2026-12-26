import huntPins from '../data/huntPins.json' with { type: 'json' };
import type { GameId } from '../types';

export const STORAGE_KEY = 'game-maps:progress:v1';
export const EXPORT_APP = 'game-maps';
export const EXPORT_VERSION = 1;

export interface GameBuckets {
  pins: Set<string>;
  quests: Set<string>;
  hunts: Set<string>;
}

export type ProgressState = Record<GameId, GameBuckets>;

export interface SerializedGameBuckets {
  pins: string[];
  quests: string[];
  hunts: string[];
}

export interface ExportPayload {
  app: string;
  version: number;
  exportedAt: string;
  progress: Record<GameId, SerializedGameBuckets>;
}

const emptyBuckets = (): GameBuckets => ({ pins: new Set(), quests: new Set(), hunts: new Set() });

export const emptyProgress = (): ProgressState => ({
  fefw: emptyBuckets(),
  ffr: emptyBuckets(),
  ff16: emptyBuckets(),
});

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function progressFromRoot(root: unknown): ProgressState | null {
  if (!isRecord(root) || !Object.keys(root).length) return null;
  const state = emptyProgress();
  for (const [game, data] of Object.entries(root)) {
    if (game !== 'ff16' && game !== 'ffr' && game !== 'fefw') return null;
    if (!isRecord(data) || !Object.keys(data).length) return null;
    for (const [bucket, ids] of Object.entries(data)) {
      if (bucket !== 'pins' && bucket !== 'quests' && bucket !== 'hunts') return null;
      if (!Array.isArray(ids) || !ids.every(id => typeof id === 'string' && id.trim())) return null;
      state[game][bucket] = new Set(ids);
    }
  }
  // Older saves may have recorded only one half of a Notorious Mark.
  const { hunts, pins } = state.ff16;
  for (const [hunt, pin] of Object.entries(huntPins)) {
    if (hunts.has(hunt) || pins.has(pin)) {
      hunts.add(hunt);
      pins.add(pin);
    }
  }
  return state;
}

interface Snapshot {
  state: ProgressState;
  raw: string | null;
  generation: string;
  warning: string;
}

const unsaved = 'Changes in this tab may not be saved. Use Progress → Export progress before leaving.';
const conflict = 'Progress changed in another tab. Your last change was not applied. Review the list and try again.';

function readSnapshot(): Snapshot | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === null) return { state: emptyProgress(), raw, generation: '', warning: '' };
    const parsed = JSON.parse(raw);
    const state = parsed?.version === EXPORT_VERSION && progressFromRoot(parsed.progress);
    if (!state || (parsed.generation !== undefined && typeof parsed.generation !== 'string')) return null;
    return { state, raw, generation: parsed.generation ?? '', warning: '' };
  } catch {
    return null;
  }
}

export function loadProgress(): ProgressState {
  return readSnapshot()?.state ?? emptyProgress();
}

export function saveProgress(state: ProgressState, generation: string): string | false {
  try {
    const raw = JSON.stringify({ version: EXPORT_VERSION, generation, progress: exportPayload(state).progress });
    window.localStorage.setItem(STORAGE_KEY, raw);
    return raw;
  } catch {
    return false;
  }
}

export type SaveStatus = 'saved' | 'conflict' | 'unsaved';

export function createProgressStore() {
  let current: Snapshot = readSnapshot() ?? { state: emptyProgress(), raw: null, generation: '', warning: unsaved };
  const listeners = new Set<() => void>();

  function publish(next: Snapshot) {
    current = next;
    listeners.forEach(notify => notify());
  }

  function refresh(event?: StorageEvent) {
    if (event?.key != null && event.key !== STORAGE_KEY) return;
    // Never discard an unsaved session in response to a storage event.
    if (current.warning === unsaved) return;
    const latest = readSnapshot();
    if (!latest) publish({ ...current, warning: unsaved });
    else if (latest.raw !== current.raw) publish(latest);
  }

  function subscribe(notify: () => void) {
    listeners.add(notify);
    window.addEventListener('storage', refresh);
    refresh();
    return () => {
      listeners.delete(notify);
      if (!listeners.size) window.removeEventListener('storage', refresh);
    };
  }

  async function commit(base: Snapshot, edit: (state: ProgressState) => ProgressState, replace: boolean): Promise<SaveStatus> {
    function sessionOnly(): SaveStatus {
      // A failed reset or import must not discard the last usable copy.
      publish({ ...current, state: replace ? current.state : edit(current.state), warning: unsaved });
      return 'unsaved';
    }
    try {
      if (!window.navigator.locks || current.warning === unsaved) return sessionOnly();
      return await window.navigator.locks.request(STORAGE_KEY, (): SaveStatus => {
        if (current.warning === unsaved) return sessionOnly();
        const latest = readSnapshot();
        if (!latest) return sessionOnly();
        // A replacement invalidates older edits, even if it cleared an already empty list.
        if (latest.generation !== base.generation || (replace && latest.raw !== base.raw) ||
            (latest.raw === null && base.raw !== null)) {
          publish({ ...latest, warning: conflict });
          return 'conflict';
        }
        const state = edit(latest.state);
        const generation = replace ? crypto.randomUUID() : latest.generation;
        const raw = saveProgress(state, generation);
        if (raw === false) return sessionOnly();
        publish({ state, generation, raw, warning: '' });
        return 'saved';
      });
    } catch {
      return sessionOnly();
    }
  }

  function mark(base: Snapshot, game: GameId, bucket: keyof GameBuckets, id: string, done: boolean) {
    return commit(base, state => {
      const data = { ...state[game] };
      function set(key: keyof GameBuckets, value: string) {
        const ids = new Set(data[key]);
        if (done) ids.add(value);
        else ids.delete(value);
        data[key] = ids;
      }
      set(bucket, id);
      if (game === 'ff16') {
        for (const [hunt, pin] of Object.entries(huntPins)) {
          if (bucket === 'hunts' && hunt === id) set('pins', pin);
          if (bucket === 'pins' && pin === id) set('hunts', hunt);
        }
      }
      return { ...state, [game]: data };
    }, false);
  }

  return {
    getSnapshot: () => current,
    subscribe,
    mark,
    replace: (base: Snapshot, state: ProgressState) => commit(base, () => state, true),
  };
}

export function exportPayload(state: ProgressState): ExportPayload {
  const entries = (Object.keys(state) as GameId[]).map((game) => [
    game,
    {
      pins: [...state[game].pins],
      quests: [...state[game].quests],
      hunts: [...state[game].hunts],
    },
  ]);
  return {
    app: EXPORT_APP,
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    progress: Object.fromEntries(entries) as Record<GameId, SerializedGameBuckets>,
  };
}

export function totalMarks(state: ProgressState): number {
  return (Object.keys(state) as GameId[]).reduce(
    (sum, game) => sum + state[game].pins.size + state[game].quests.size + state[game].hunts.size,
    0,
  );
}

export type ImportResult =
  | { ok: true; progress: ProgressState; marks: number }
  | { ok: false; error: string };

export function parseImport(text: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: 'That file is not valid JSON.' };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'That file does not contain a Game Maps progress export.' };
  }
  const root = parsed as Record<string, unknown>;
  if ('app' in root && root.app !== EXPORT_APP) {
    return { ok: false, error: 'That file was not exported from Game Maps.' };
  }
  if (('app' in root || 'version' in root) && root.version !== EXPORT_VERSION) {
    return { ok: false, error: `This atlas reads version ${EXPORT_VERSION} progress files.` };
  }
  // Older files put the game lists beside the export metadata.
  const { app, version, exportedAt, ...lists } = root;
  const progress = progressFromRoot('progress' in root ? root.progress : lists);
  if (!progress) {
    return { ok: false, error: 'Invalid checklist. Expected lists of pin, quest or hunt IDs as strings.' };
  }
  return { ok: true, progress, marks: totalMarks(progress) };
}