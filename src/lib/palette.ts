import type { GameId } from '../types';

/**
 * Muted mineral pigments for pin classes. Keep this palette small and earthy:
 * colours carry category identity only; they are never used for chrome.
 */
const PALETTE: Record<GameId, Record<string, string>> = {
  fefw: {
    Base: '#E3D6B8',
    Settlement: '#D4AF6A',
    Temple: '#A99BD0',
    Dungeon: '#A06767',
    Posthouse: '#C1905B',
    Ornius: '#B58BA8',
    Horse: '#BFA27A',
    Pegasus: '#C9C4E0',
    Bau: '#9B8A7A',
    Vegetable: '#8FA56D',
    Fish: '#6FA3B8',
    Ore: '#C98A5C',
    Loot: '#D0B060',
    Checkpoint: '#93A3B8',
    Fortress: '#B0594F',
    Feast: '#D08B5C',
    'Empty Plot': '#7C8798',
  },
  ffr: {
    Dungeon: '#A06767',
    Town: '#D4AF6A',
    Sanctum: '#A99BD0',
    'Cave Master': '#B0594F',
    Boss: '#D06A5E',
    Esper: '#6FA89A',
    'Sparkly Spot': '#8FB8D8',
    'Hidden Treasure': '#D0B060',
  },
  ff16: {
    Chronolith: '#A99BD0',
    Obelisk: '#8FB8D8',
    Chest: '#C1905B',
    'Notorious Mark': '#D06A5E',
  },
};

const FALLBACK = '#A7B0BF';

export const categoryColor = (game: GameId, classification: string): string =>
  PALETTE[game][classification] ?? FALLBACK;

/** Groups for games whose pins come with a Game8 classificationGroups list. */
export const pinGroups: Partial<Record<GameId, { title: string; classifications: string[] }[]>> = {
  fefw: [
    { title: 'Locations', classifications: ['Base', 'Settlement', 'Temple', 'Dungeon', 'Posthouse'] },
    { title: 'Animals', classifications: ['Ornius', 'Horse', 'Pegasus', 'Bau'] },
    { title: 'Searches', classifications: ['Vegetable', 'Fish', 'Ore', 'Loot'] },
    { title: 'Misc.', classifications: ['Checkpoint', 'Fortress', 'Feast', 'Empty Plot'] },
  ],
};

export const RANK_COLORS: Record<string, string> = {
  S: '#D4AF6A',
  A: '#D06A5E',
  B: '#8FB8D8',
  C: '#9AA3B0',
};
