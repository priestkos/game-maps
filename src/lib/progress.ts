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

const toSet = (value: unknown): Set<string> => {
  if (!Array.isArray(value)) return new Set();
  return new Set(value.filter((v): v is string => typeof v === 'string'));
};

function bucketsFrom(value: unknown): GameBuckets {
  const obj = (value ?? {}) as Record<string, unknown>;
  return { pins: toSet(obj.pins), quests: toSet(obj.quests), hunts: toSet(obj.hunts) };
}

export function progressFromRoot(root: unknown): ProgressState | null {
  if (!root || typeof root !== 'object') return null;
  const obj = root as Record<string, unknown>;
  if (!('fefw' in obj) && !('ffr' in obj) && !('ff16' in obj)) return null;
  return {
    fefw: bucketsFrom(obj.fefw),
    ffr: bucketsFrom(obj.ffr),
    ff16: bucketsFrom(obj.ff16),
  };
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
  if ('app' in root) {
    if (root.app !== EXPORT_APP) {
      return { ok: false, error: 'That file was not exported from Game Maps.' };
    }
    if (root.version !== EXPORT_VERSION) {
      return { ok: false, error: `Unsupported progress file version (${String(root.version)}). This atlas reads version ${EXPORT_VERSION}.` };
    }
  }
  const progress = progressFromRoot(root.progress ?? root);
  if (!progress) {
    return { ok: false, error: 'No checklist data (fefw, ffr or ff16) was found in that file.' };
  }
  return { ok: true, progress, marks: totalMarks(progress) };
}
