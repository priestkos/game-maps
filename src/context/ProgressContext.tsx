import {
  createContext,
  useCallback,
  useContext,
  useSyncExternalStore,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { GameId } from '../types';
import {
  emptyProgress,
  createProgressStore,
  type SaveStatus,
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
  warning: string;
  resetAll: () => Promise<SaveStatus>;
  importProgress: (progress: ProgressState) => Promise<SaveStatus>;
  counts: (game: GameId) => GameCounts;
  totalDone: number;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createProgressStore);
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const { state, warning } = snapshot;

  const isPinDone = useCallback((game: GameId, pinId: string) => state[game].pins.has(pinId), [state]);
  const isQuestDone = useCallback((game: GameId, questId: string) => state[game].quests.has(questId), [state]);
  const isHuntDone = useCallback((huntId: number) => state.ff16.hunts.has(String(huntId)), [state]);

  const togglePin = useCallback((game: GameId, pinId: string) => {
    void store.mark(snapshot, game, 'pins', pinId, !snapshot.state[game].pins.has(pinId));
  }, [store, snapshot]);

  const toggleQuest = useCallback((game: GameId, questId: string) => {
    void store.mark(snapshot, game, 'quests', questId, !snapshot.state[game].quests.has(questId));
  }, [store, snapshot]);

  const toggleHunt = useCallback((huntId: number) => {
    const id = String(huntId);
    void store.mark(snapshot, 'ff16', 'hunts', id, !snapshot.state.ff16.hunts.has(id));
  }, [store, snapshot]);

  const resetAll = useCallback(() => store.replace(snapshot, emptyProgress()), [store, snapshot]);
  const importProgress = useCallback((progress: ProgressState) => store.replace(snapshot, progress), [store, snapshot]);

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
      warning,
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
    [state, warning, isPinDone, isQuestDone, isHuntDone, togglePin, toggleQuest, toggleHunt, resetAll, importProgress, counts],
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressContextValue {
  const context = useContext(ProgressContext);
  if (!context) throw new Error('useProgress must be used inside ProgressProvider');
  return context;
}