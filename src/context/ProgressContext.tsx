import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { GameId } from '../types';
import {
  emptyProgress,
  loadProgress,
  parseImport,
  saveProgress,
  totalMarks,
  type ProgressState,
} from '../lib/progress';

export interface GameCounts {
  pins: number;
  quests: number;
  hunts: number;
}

interface ProgressContextValue {
  state: ProgressState;
  isPinDone: (game: GameId, pinId: string) => boolean;
  isQuestDone: (game: GameId, questId: string) => boolean;
  isHuntDone: (huntId: number) => boolean;
  togglePin: (game: GameId, pinId: string, huntId?: number) => void;
  toggleQuest: (game: GameId, questId: string) => void;
  toggleHunt: (huntId: number, pinId: string) => void;
  resetAll: () => void;
  importProgress: (text: string) => { ok: true; marks: number } | { ok: false; error: string };
  counts: (game: GameId) => GameCounts;
  totalDone: number;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

function withSetValue(set: Set<string>, id: string, next: boolean): Set<string> {
  const copy = new Set(set);
  if (next) copy.add(id);
  else copy.delete(id);
  return copy;
}

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<ProgressState>(() => loadProgress());
  const firstRun = useRef(true);

  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    saveProgress(state);
  }, [state]);

  const isPinDone = useCallback((game: GameId, pinId: string) => state[game].pins.has(pinId), [state]);
  const isQuestDone = useCallback((game: GameId, questId: string) => state[game].quests.has(questId), [state]);
  const isHuntDone = useCallback((huntId: number) => state.ff16.hunts.has(String(huntId)), [state]);

  const togglePin = useCallback((game: GameId, pinId: string, huntId?: number) => {
    setState((prev) => {
      const bucket = prev[game];
      const next = !bucket.pins.has(pinId);
      const pins = withSetValue(bucket.pins, pinId, next);
      if (game === 'ff16' && huntId != null) {
        const hunts = withSetValue(bucket.hunts, String(huntId), next);
        return { ...prev, ff16: { ...bucket, pins, hunts } };
      }
      return { ...prev, [game]: { ...bucket, pins } };
    });
  }, []);

  const toggleQuest = useCallback((game: GameId, questId: string) => {
    setState((prev) => {
      const bucket = prev[game];
      const next = !bucket.quests.has(questId);
      return { ...prev, [game]: { ...bucket, quests: withSetValue(bucket.quests, questId, next) } };
    });
  }, []);

  // A Notorious Mark is one creature recorded in two places: the map pin and the hunt board.
  const toggleHunt = useCallback((huntId: number, pinId: string) => {
    setState((prev) => {
      const bucket = prev.ff16;
      const next = !bucket.hunts.has(String(huntId));
      return {
        ...prev,
        ff16: {
          pins: withSetValue(bucket.pins, pinId, next),
          hunts: withSetValue(bucket.hunts, String(huntId), next),
          quests: bucket.quests,
        },
      };
    });
  }, []);

  const resetAll = useCallback(() => setState(emptyProgress()), []);

  const importProgress = useCallback((text: string) => {
    const result = parseImport(text);
    if (!result.ok) return result;
    setState(result.progress);
    return { ok: true as const, marks: result.marks };
  }, []);

  const counts = useCallback(
    (game: GameId): GameCounts => ({
      pins: state[game].pins.size,
      quests: state[game].quests.size,
      hunts: state[game].hunts.size,
    }),
    [state],
  );

  const value = useMemo<ProgressContextValue>(
    () => ({
      state,
      isPinDone,
      isQuestDone,
      isHuntDone,
      togglePin,
      toggleQuest,
      toggleHunt,
      resetAll,
      importProgress,
      counts,
      totalDone: totalMarks(state),
    }),
    [state, isPinDone, isQuestDone, isHuntDone, togglePin, toggleQuest, toggleHunt, resetAll, importProgress, counts],
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressContextValue {
  const context = useContext(ProgressContext);
  if (!context) throw new Error('useProgress must be used inside ProgressProvider');
  return context;
}
