export type GameId = 'fefw' | 'ffr' | 'ff16';

export interface Area {
  id: string;
  title: string;
  image: string;
}

export interface Pin {
  facts?: { label: string; value: string }[];
  id: string;
  title: string;
  description: string;
  classification: string;
  group?: string;
  area: string;
  region: string | null;
  /** Horizontal position from the left of the plate, in Game8's 0..256 space. */
  x: number;
  /** Vertical position from the bottom of the plate, in Game8's 0..256 space. */
  y: number;
  /** Leaflet CRS.Simple latitude (0..187.5), measured up from the bottom of the plate. */
  lat: number;
  lng: number;
  url?: string;
  huntId?: number;
  rank?: string;
  questIds?: string[];
}

export interface SourceEntry {
  id: string;
  group?: string;
  name: string;
  url: string | null;
  type: string;
  role?: string | null;
  access?: string | null;
  retrieved?: string;
}

export interface Contradiction {
  id: string;
  topic: string;
  game8Says: string;
  otherSourceSays: string;
  otherSourceUrl: string;
  otherSourceName: string;
  notes: string;
  severity?: string;
  confidence?: string;
  assessment?: string;
  corroboratingSources?: string[];
  quest?: string | null;
}

export interface Game8Defect {
  defect: string;
  affected: string[];
  fix: string;
}

// ---------------------------------------------------------------------------
// Fire Emblem: Fortune's Weave
// ---------------------------------------------------------------------------

export interface FefwRewards {
  items: string[];
  gold: string | null;
  renown: string | null;
  all: string[];
}

export interface FefwQuest {
  id: string;
  name: string;
  questType: string;
  /** Empty array means the quest is available on every route. */
  routes: string[];
  routeLabel: string;
  part: string;
  timing: string | null;
  chapters: Partial<Record<string, string>>;
  deadlines: Partial<Record<string, string>>;
  location: string | null;
  requester: string | null;
  objective: string | null;
  rewards: FefwRewards;
  recruitableCharacter: string | null;
  recruitmentPathRequirements: string | null;
  flavorText: string | null;
  game8Url: string | null;
  dataQuality: string[];
  paralogue?: {
    owner: string | null;
    acceptWindows: Partial<Record<string, string>>;
    chapterAndWindow: Partial<Record<string, { chapter: string; window: string }>>;
  };
}

export interface FefwData {
  game: 'fefw';
  title: string;
  world: string;
  releaseDate: string;
  compiledAt: string;
  method: string;
  areas: Area[];
  pins: Pin[];
  quests: FefwQuest[];
  contradictions: Contradiction[];
  game8DataDefects: Game8Defect[];
  sources: SourceEntry[];
  unknowns: string[];
}

// ---------------------------------------------------------------------------
// Final Fantasy Resonance
// ---------------------------------------------------------------------------

export interface FfrQuest {
  id: string;
  name: string;
  questType: string;
  subtype: string | null;
  chapter: number;
  chapterTitle: string;
  region: string | null;
  regionSecondary: string | null;
  location: string | null;
  character: string | null;
  giver: string | null;
  giverDisputed: boolean;
  unlockCondition: string | null;
  unlockConditionSource: string | null;
  rewards: string[];
  statBonus: string | null;
  visionReward: string | null;
  notableReward: string | null;
  notableRewardType: string | null;
  notableRewardDetail: string | null;
  mapPinTitle: string;
  mapPinCoordinate: string;
  mapPinUrl: string | null;
  pinId: string;
  game8SubQuestOrder: number;
  rpgsiteAnchor: string | null;
  contradictionIds: string[];
}

export interface FfrData {
  game: 'ffr';
  title: string;
  world: string;
  releaseDate: string;
  compiledAt: string;
  method: string;
  areas: Area[];
  pins: Pin[];
  quests: FfrQuest[];
  contradictions: Contradiction[];
  sources: SourceEntry[];
  unknowns: string[];
  verification: {
    independentSourcesFetched: string[];
    sourcesFetchedOnlyAsSnippets: string[];
    whatCouldNotBeVerified: string[];
  };
}

// ---------------------------------------------------------------------------
// Final Fantasy XVI
// ---------------------------------------------------------------------------

export interface HuntDrop {
  item: string;
  qty: number | null;
}

export interface HuntRewards {
  gil: number | null;
  renown: number | null;
  exp: number | null;
  ap: number | null;
  drops: HuntDrop[];
}

export interface Hunt {
  id: number;
  name: string;
  epithet: string | null;
  rank: 'S' | 'A' | 'B' | 'C' | string;
  level: number | null;
  region: string;
  mapArea: string;
  location: string | null;
  nearestObelisk: string | null;
  unlockCondition: string | null;
  rewards: HuntRewards;
  game8MapPinId: string;
  game8MapPinCoords: string;
  game8Url: string | null;
  sources: string[];
}

export interface QuestItemReward {
  name: string;
  qty: number | null;
}

export interface SideQuestRewards {
  exp: number | null;
  ap: number | null;
  gil: number | null;
  renown: number | null;
  items: QuestItemReward[];
}

export interface Ff16SideQuest {
  id: number;
  name: string;
  region: string;
  location: string | null;
  giver: string | null;
  chapterOrMainQuest: string | null;
  rewards: SideQuestRewards;
  isDlc: boolean;
  dlc: string | null;
  game8Url: string | null;
  notableUnlock: string | null;
  notableUnlockBasis: string | null;
  sourceUrl: string | null;
  alsoConfirmedBy: string | null;
}

export interface Ff16Data {
  game: 'ff16';
  title: string;
  world: string;
  releaseDate: string;
  compiledAt: string;
  method: string;
  areas: Area[];
  pins: Pin[];
  hunts: Hunt[];
  sideQuests: Ff16SideQuest[];
  contradictions: Contradiction[];
  sources: SourceEntry[];
  unknowns: string[];
}

export interface AnyGameData {
  game: GameId;
  title: string;
  world: string;
  areas: Area[];
  pins: Pin[];
  contradictions: Contradiction[];
  sources: SourceEntry[];
  unknowns: string[];
}

// ---------------------------------------------------------------------------
// Manifest + audit payload
// ---------------------------------------------------------------------------

export interface GameSummary {
  id: GameId;
  route: string;
  title: string;
  shortTitle: string;
  series: string;
  world: string;
  plate: string;
  accent: string;
  accentName: string;
  thumb: string;
  counts: {
    pins: number;
    quests: number;
    hunts: number;
    contradictions: number;
    defects: number;
  };
  blurb: string;
  facts: string[];
}

export interface HeroPin {
  title: string;
  left: number;
  top: number;
  raw: string;
  highlight: boolean;
}

export interface Manifest {
  generatedAt: string;
  heroArea: { title: string; pins: number };
  totals: {
    pins: number;
    quests: number;
    hunts: number;
    tracked: number;
    contradictions: number;
    defects: number;
    notes: number;
    sources: number;
  };
  games: GameSummary[];
  heroPins: HeroPin[];
}

export interface AuditGame {
  id: GameId;
  title: string;
  world: string;
  accent: string;
  compiledAt: string;
  method: string;
  counts: { contradictions: number; defects: number };
  contradictions: Contradiction[];
  defects: Game8Defect[];
  sources: SourceEntry[];
  unknowns: string[];
}

export interface AuditData {
  generatedAt: string;
  totals: {
    contradictions: number;
    defects: number;
    games: number;
    sources: number;
    notes: number;
  };
  games: AuditGame[];
}
