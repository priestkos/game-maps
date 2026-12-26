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

export function loadProgress(): ProgressState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyProgress();
    const parsed = JSON.parse(raw) as { version?: number; progress?: unknown };
    if (parsed?.version !== EXPORT_VERSION) return emptyProgress();
    return progressFromRoot(parsed.progress) ?? emptyProgress();
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(state: ProgressState): void {
  try {
    const payload: ExportPayload = exportPayload(state);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: EXPORT_VERSION, progress: payload.progress }));
  } catch {
    // Storage can be unavailable (private mode, quota). The atlas still works for the session.
  }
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
  const progress = progressFromRoot('progress' in root ? root.progress : root);
  if (!progress) {
    return { ok: false, error: 'Invalid checklist. Expected lists of pin, quest or hunt IDs as strings.' };
  }
  return { ok: true, progress, marks: totalMarks(progress) };
}