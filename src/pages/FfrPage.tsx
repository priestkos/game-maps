import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import manifestJson from '../data/manifest.json';
import type { FfrData, FfrQuest, GameSummary, Manifest, Pin } from '../types';
import { useJson } from '../hooks/useJson';
import { useProgress } from '../context/ProgressContext';
import { categoryColor } from '../lib/palette';
import { formatNumber } from '../lib/map';
import { GamePageHeader, GameTabs } from '../components/GameHeader';
import { MapCanvas, type MapFocus } from '../components/MapCanvas';
import {
  ChipButton,
  DataError,
  DataLoading,
  EmptyState,
  Meter,
  SearchField,
  Segmented,
  SelectField,
} from '../components/ui';
import { ContradictionPolicy, ContradictionsList } from '../components/Contradictions';
import { ArrowUpRightIcon, ChevronDownIcon, PinIcon } from '../components/icons';

const manifest = manifestJson as Manifest;
const summary = manifest.games.find((g) => g.id === 'ffr') as GameSummary;
const TABS = ['map', 'quests', 'contradictions'];

const typeColor = (type: string) => (type === 'Character Side Quest' ? '#D4AF6A' : '#7AA7E8');

function QuestDetails({
  quest,
  onLocate,
}: {
  quest: FfrQuest;
  onLocate: (quest: FfrQuest) => void;
}) {
  const chapterLabel = `Chapter ${quest.chapter} · ${quest.chapterTitle}`;
  const hasNotable = quest.statBonus || quest.visionReward || quest.notableReward;
  return (
    <div className="border-t border-line/70 pb-5 pt-4">
      <div className="grid gap-x-10 gap-y-5 lg:grid-cols-2">
        <div>
          <dl className="grid grid-cols-[100px_1fr] gap-x-4 gap-y-2.5 text-[12.5px]">
            <dt className="text-faint">Unlock</dt>
            <dd className="text-ivory/95">
              {quest.unlockCondition ?? '—'}
              {quest.unlockConditionSource && (
                <span className="mt-1 block font-mono text-[10.5px] uppercase tracking-[0.1em] text-faint">
                  Wording via {quest.unlockConditionSource}
                </span>
              )}
            </dd>
            <dt className="text-faint">Giver</dt>
            <dd className="text-ivory/95">
              {quest.giver ?? '—'}
              {quest.giverDisputed && (
                <span className="mt-1 block text-[12px] text-[#C9A36A]">Sources disagree on this giver; see the contradictions tab.</span>
              )}
            </dd>
            <dt className="text-faint">Rewards</dt>
            <dd>
              {quest.rewards.length ? (
                <span className="flex flex-wrap gap-1.5">
                  {quest.rewards.map((reward) => (
                    <span key={reward} className="border border-line px-1.5 py-0.5 text-[11.5px] text-ivory/95">
                      {reward}
                    </span>
                  ))}
                </span>
              ) : (
                <span className="text-faint">No rewards listed</span>
              )}
            </dd>
            {hasNotable && (
              <>
                <dt className="text-faint">Notable</dt>
                <dd className="text-ivory/95">
                  {quest.notableRewardDetail ?? quest.notableReward ?? quest.statBonus ?? quest.visionReward}
                  {quest.statBonus && quest.notableReward && (
                    <span className="mt-1 block font-mono text-[11.5px] text-brass/90">{quest.statBonus}</span>
                  )}
                </dd>
              </>
            )}
            {quest.character && (
              <>
                <dt className="text-faint">Character</dt>
                <dd className="text-ivory/95">{quest.character}</dd>
              </>
            )}
          </dl>
          {quest.contradictionIds.length > 0 && (
            <p className="mt-4 border-l border-[#6B4A2E] pl-3 text-[12px] leading-relaxed text-mist">
              <span className="text-faint">Recorded conflicts: </span>
              <span className="font-mono text-[11.5px] text-brass/90">{quest.contradictionIds.join(' · ')}</span> — see
              the Contradictions tab.
            </p>
          )}
        </div>

        <div>
          <dl className="grid grid-cols-[100px_1fr] gap-x-4 gap-y-2.5 text-[12.5px]">
            <dt className="text-faint">Map pin</dt>
            <dd className="text-ivory/95">
              {quest.mapPinTitle}
              <span className="mt-1 block font-mono text-[11px] text-faint tabular">{quest.mapPinCoordinate}</span>
            </dd>
            <dt className="text-faint">Chapter</dt>
            <dd className="text-ivory/95">{chapterLabel}</dd>
            <dt className="text-faint">Region</dt>
            <dd className="text-ivory/95">
              {quest.region ?? quest.regionSecondary ?? '—'}
              {quest.location && <span className="mt-0.5 block text-[12px] text-mist">{quest.location}</span>}
            </dd>
          </dl>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => onLocate(quest)}>
              <PinIcon className="h-4 w-4" />
              Locate on map
            </button>
            {quest.mapPinUrl && (
              <a href={quest.mapPinUrl} target="_blank" rel="noreferrer" className="link-brass inline-flex items-center gap-1.5 text-[12px]">
                Game8 map pin
                <ArrowUpRightIcon className="h-3.5 w-3.5" />
              </a>
            )}
            {quest.rpgsiteAnchor && (
              <a href={quest.rpgsiteAnchor} target="_blank" rel="noreferrer" className="link-brass inline-flex items-center gap-1.5 text-[12px]">
                RPG Site step
                <ArrowUpRightIcon className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function MapPanel({
  data,
  focus,
  setFocus,
  onOpenQuest,
}: {
  data: FfrData;
  focus: MapFocus | null;
  setFocus: (focus: MapFocus) => void;
  onOpenQuest: (questId: string) => void;
}) {
  const { state, isPinDone, togglePin } = useProgress();
  const [pinSearch, setPinSearch] = useState('');
  const [enabledCats, setEnabledCats] = useState<Set<string> | null>(null);
  const [hideFound, setHideFound] = useState(false);

  const area = data.areas[0];
  const areaPins = data.pins;
  const areaCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const pin of areaPins) counts.set(pin.classification, (counts.get(pin.classification) ?? 0) + 1);
    return counts;
  }, [areaPins]);
  const areaCats = useMemo(
    () =>
      Array.from(areaCounts.keys()).sort((a, b) => (areaCounts.get(b) ?? 0) - (areaCounts.get(a) ?? 0) || a.localeCompare(b)),
    [areaCounts],
  );

  const questLookup = useMemo(() => {
    const lookup: Record<string, string> = {};
    for (const quest of data.quests) lookup[quest.id] = quest.name;
    return lookup;
  }, [data.quests]);

  const filteredPins = useMemo(() => {
    const q = pinSearch.trim().toLowerCase();
    return areaPins.filter((pin) => {
      if (enabledCats !== null && !enabledCats.has(pin.classification)) return false;
      if (q) {
        const questNames = (pin.questIds ?? []).map((id) => questLookup[id] ?? '').join(' ');
        const haystack = `${pin.title} ${pin.description} ${pin.classification} ${pin.region ?? ''} ${questNames}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (hideFound && state.ffr.pins.has(pin.id)) return false;
      return true;
    });
  }, [areaPins, enabledCats, pinSearch, hideFound, state.ffr.pins, questLookup]);

  const doneInArea = useMemo(() => areaPins.filter((pin) => state.ffr.pins.has(pin.id)).length, [areaPins, state.ffr.pins]);

  const toggleCat = (cat: string) => {
    setEnabledCats((prev) => {
      const next = new Set(prev ?? areaCats);
      if (next.has(cat)) next.delete(cat);
      else next.add(cat);
      return next.size === areaCats.length ? null : next;
    });
  };

  const resetPinFilters = () => {
    setPinSearch('');
    setEnabledCats(null);
    setHideFound(false);
  };

  const markers = useRef(0);
  const focusPin = (pinId: string) => {
    markers.current += 1;
    setFocus({ pinId, nonce: markers.current });
  };

  const filtersActive = pinSearch.trim() !== '' || enabledCats !== null || hideFound;

  return (
    <div id="panel-map" role="tabpanel" aria-labelledby="tab-map" className="grid lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_430px]">
      <div className="relative h-[54vh] min-h-[360px] border-b border-line lg:sticky lg:top-16 lg:h-[calc(100vh-64px)] lg:border-b-0">
        <MapCanvas
          game="ffr"
          image={area.image}
          areaTitle={area.title}
          pins={filteredPins}
          doneIds={state.ffr.pins}
          onTogglePin={(pin: Pin) => togglePin('ffr', pin.id)}
          focus={focus}
          questLookup={questLookup}
          onOpenQuest={onOpenQuest}
        />
      </div>

      <aside className="flex flex-col border-line bg-panel lg:sticky lg:top-16 lg:h-[calc(100vh-64px)] lg:border-l">
        <div className="shrink-0 border-b border-line p-4 lg:p-5">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-[19px] leading-tight text-ivory">Lapis pins</h2>
            <span className="font-mono text-[11px] text-faint tabular">
              <span className="text-brasslight">{formatNumber(doneInArea)}</span> / {formatNumber(areaPins.length)} found
            </span>
          </div>
          <Meter value={doneInArea} total={areaPins.length} label="Lapis pins found" className="mt-2.5" />

          <SearchField
            value={pinSearch}
            onChange={setPinSearch}
            placeholder="Search pins, regions, quests…"
            label="Search Lapis pins"
            className="mt-4"
          />

          <div className="mt-4 flex items-center justify-between gap-3">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-faint">Pin types</p>
            {enabledCats !== null && (
              <button type="button" onClick={() => setEnabledCats(null)} className="text-[11px] text-brass transition-colors hover:text-brasslight">
                Show all
              </button>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {areaCats.map((cat) => (
              <ChipButton
                key={cat}
                active={enabledCats === null || enabledCats.has(cat)}
                onClick={() => toggleCat(cat)}
                count={areaCounts.get(cat)}
              >
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: categoryColor('ffr', cat) }} aria-hidden="true" />
                {cat}
              </ChipButton>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-[12px] text-mist">
              <input type="checkbox" checked={hideFound} onChange={(event) => setHideFound(event.target.checked)} />
              Hide pins already found
            </label>
            <span className="font-mono text-[11px] text-faint tabular">
              {formatNumber(filteredPins.length)} / {formatNumber(areaPins.length)} shown
            </span>
          </div>
        </div>

        <div className="scroll-slim lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          {filteredPins.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-[13px] text-ivory">No pins match these filters.</p>
              <p className="mx-auto mt-1.5 max-w-[34ch] text-[12px] leading-relaxed text-mist">
                Lapis holds 170 pins across 8 types.
              </p>
              {filtersActive && (
                <button type="button" onClick={resetPinFilters} className="btn btn-outline btn-sm mt-4">
                  Reset pin filters
                </button>
              )}
            </div>
          ) : (
            <ul>
              {filteredPins.map((pin) => {
                const done = isPinDone('ffr', pin.id);
                const questCount = pin.questIds?.length ?? 0;
                return (
                  <li key={pin.id} className="flex items-start gap-2.5 border-b border-line/70 px-4 py-2.5 lg:px-5">
                    <input
                      type="checkbox"
                      className="mt-[3px]"
                      checked={done}
                      onChange={() => togglePin('ffr', pin.id)}
                      aria-label={`Mark ${pin.title} as ${done ? 'not found' : 'found'}`}
                    />
                    <button
                      type="button"
                      onClick={() => focusPin(pin.id)}
                      className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                      aria-label={`Show ${pin.title} on the map`}
                    >
                      <span
                        className="mt-[7px] h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: categoryColor('ffr', pin.classification) }}
                        aria-hidden="true"
                      />
                      <span className="min-w-0 flex-1">
                        <span className={`block truncate text-[13px] ${done ? 'text-faint line-through decoration-faint/50' : 'text-ivory/95'}`}>
                          {pin.title}
                        </span>
                        <span className="mt-0.5 block truncate text-[11.5px] text-faint">
                          {pin.classification}
                          {pin.region ? ` · ${pin.region}` : ''}
                          {questCount > 0 ? ` · ${questCount} quest${questCount > 1 ? 's' : ''}` : ''}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}

function QuestsPanel({
  data,
  pendingQuestId,
  onConsumePending,
  onLocate,
}: {
  data: FfrData;
  pendingQuestId: string | null;
  onConsumePending: () => void;
  onLocate: (quest: FfrQuest) => void;
}) {
  const { state, isQuestDone, toggleQuest } = useProgress();
  const [query, setQuery] = useState('');
  const [type, setType] = useState('All');
  const [visionOnly, setVisionOnly] = useState(false);
  const [chapter, setChapter] = useState('all');
  const [region, setRegion] = useState('all');
  const [status, setStatus] = useState<'all' | 'open' | 'done'>('all');
  const [openId, setOpenId] = useState<string | null>(null);
  const consumeRef = useRef(onConsumePending);
  consumeRef.current = onConsumePending;

  // Opened from a map pin popup: clear filters so the quest is visible, expand it, scroll to it.
  useEffect(() => {
    if (!pendingQuestId) return;
    setQuery('');
    setType('All');
    setVisionOnly(false);
    setChapter('all');
    setRegion('all');
    setStatus('all');
    setOpenId(pendingQuestId);
    window.setTimeout(() => {
      document.getElementById(`ffr-quest-${pendingQuestId}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }, 120);
    consumeRef.current();
  }, [pendingQuestId]);

  const chapters = useMemo(() => {
    const map = new Map<number, string>();
    for (const quest of data.quests) if (!map.has(quest.chapter)) map.set(quest.chapter, quest.chapterTitle);
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [data.quests]);

  const regions = useMemo(
    () => Array.from(new Set(data.quests.map((quest) => quest.region ?? quest.regionSecondary).filter(Boolean))) as string[],
    [data.quests],
  );

  const baseFiltered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.quests.filter((quest) => {
      if (type !== 'All' && quest.questType !== type) return false;
      if (visionOnly && quest.subtype !== 'Vision Sub Quest') return false;
      if (chapter !== 'all' && quest.chapter !== Number(chapter)) return false;
      if (region !== 'all' && (quest.region ?? quest.regionSecondary) !== region) return false;
      if (q) {
        const haystack = `${quest.name} ${quest.questType} ${quest.region ?? ''} ${quest.location ?? ''} ${quest.giver ?? ''} ${
          quest.character ?? ''
        } ${quest.chapterTitle} ${quest.rewards.join(' ')}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [data.quests, query, type, visionOnly, chapter, region]);

  const doneInBase = baseFiltered.filter((quest) => state.ffr.quests.has(quest.id)).length;
  const filtered = baseFiltered.filter((quest) => status === 'all' || (status === 'done') === state.ffr.quests.has(quest.id));
  const doneAll = state.ffr.quests.size;
  const visionCount = data.quests.filter((quest) => quest.subtype === 'Vision Sub Quest').length;
  const filtersActive =
    query.trim() !== '' || type !== 'All' || visionOnly || chapter !== 'all' || region !== 'all' || status !== 'all';

  const resetFilters = () => {
    setQuery('');
    setType('All');
    setVisionOnly(false);
    setChapter('all');
    setRegion('all');
    setStatus('all');
  };

  return (
    <div id="panel-quests" role="tabpanel" aria-labelledby="tab-quests" className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-10 lg:py-14">
      <div className="flex flex-col gap-6 border-b border-line pb-7 md:flex-row md:items-end md:justify-between">
        <div>
          <p className="kicker">The quest ledger</p>
          <h2 className="mt-2.5 font-display text-[clamp(1.8rem,3vw,2.35rem)] leading-tight text-ivory">
            Sub quests and character stories
          </h2>
          <p className="mt-3 max-w-[68ch] text-[13.5px] leading-relaxed text-mist">
            25 sub quests (seven of them awarding a Vision) and 8 character side quests, each matched to the exact Lapis
            map pin. Every record was checked against RPG Site, Fextralife and ffresonance.wiki.
          </p>
        </div>
        <div className="w-full max-w-[280px] shrink-0">
          <div className="flex items-baseline justify-between gap-3 font-mono text-[11px]">
            <span className="uppercase tracking-[0.12em] text-faint">Recorded</span>
            <span className="tabular">
              <span className="text-brasslight">{formatNumber(doneAll)}</span> / {formatNumber(data.quests.length)}
            </span>
          </div>
          <Meter value={doneAll} total={data.quests.length} label="Resonance quests recorded" className="mt-2" />
          <p className="mt-2 text-[11.5px] text-faint">
            {formatNumber(data.quests.length - doneAll)} still open on this browser
          </p>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <SearchField
            value={query}
            onChange={setQuery}
            placeholder="Search quest, giver, reward…"
            label="Search quests"
            className="w-full sm:w-[300px]"
          />
          <Segmented
            label="Filter by quest type"
            value={type}
            onChange={setType}
            options={[
              { value: 'All', label: 'All', count: data.quests.length },
              { value: 'Sub Quest', label: 'Sub Quests', count: data.quests.filter((q) => q.questType === 'Sub Quest').length },
              {
                value: 'Character Side Quest',
                label: 'Character',
                count: data.quests.filter((q) => q.questType === 'Character Side Quest').length,
              },
            ]}
          />
          <SelectField
            label="Filter by chapter"
            value={chapter}
            onChange={setChapter}
            options={[
              { value: 'all', label: 'All chapters' },
              ...chapters.map(([num, title]) => ({ value: String(num), label: `Ch. ${num} · ${title}` })),
            ]}
            className="w-[calc(50%-5px)] sm:w-[210px]"
          />
          <SelectField
            label="Filter by region"
            value={region}
            onChange={setRegion}
            options={[{ value: 'all', label: 'All regions' }, ...regions.map((r) => ({ value: r, label: r }))]}
            className="w-[calc(50%-5px)] min-w-0 sm:w-[240px]"
          />
          <div className="ml-auto">
            <Segmented
              label="Filter by completion"
              value={status}
              onChange={setStatus}
              options={[
                { value: 'all', label: 'All', count: baseFiltered.length },
                { value: 'open', label: 'Open', count: baseFiltered.length - doneInBase },
                { value: 'done', label: 'Done', count: doneInBase },
              ]}
            />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <label className="flex cursor-pointer items-center gap-2 text-[12px] text-mist">
            <input type="checkbox" checked={visionOnly} onChange={(event) => setVisionOnly(event.target.checked)} />
            Vision rewards only <span className="font-mono text-[10.5px] text-faint">({visionCount})</span>
          </label>
          <p className="font-mono text-[11px] text-faint tabular">
            {formatNumber(filtered.length)} of {formatNumber(data.quests.length)} quests shown
          </p>
          {filtersActive && (
            <button type="button" onClick={resetFilters} className="text-[12px] text-brass transition-colors hover:text-brasslight">
              Clear filters
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="mt-6">
          <EmptyState
            title="No quests match those filters"
            action={
              <button type="button" className="btn btn-outline btn-sm" onClick={resetFilters}>
                Clear filters
              </button>
            }
          >
            Try a shorter search, or set the type, chapter and region back to all. The ledger holds 33 quests.
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-6 border-t border-line">
          {filtered.map((quest) => {
            const done = isQuestDone('ffr', quest.id);
            const open = openId === quest.id;
            const panelId = `ffr-detail-${quest.id}`;
            return (
              <li key={quest.id} id={`ffr-quest-${quest.id}`} className="scroll-mt-24 border-b border-line">
                <div className="flex items-start gap-3 py-3.5">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={done}
                    onChange={() => toggleQuest('ffr', quest.id)}
                    aria-label={`Mark ${quest.name} as ${done ? 'not complete' : 'complete'}`}
                  />
                  <button
                    type="button"
                    onClick={() => setOpenId(open ? null : quest.id)}
                    aria-expanded={open}
                    aria-controls={panelId}
                    className="flex min-w-0 flex-1 items-start gap-3 text-left"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className={`text-[14px] leading-snug ${done ? 'text-faint line-through decoration-faint/50' : 'text-ivory'}`}>
                          {quest.name}
                        </span>
                        <span className="inline-flex items-center gap-1.5 font-mono text-[10.5px] uppercase tracking-[0.08em] text-faint">
                          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: typeColor(quest.questType) }} aria-hidden="true" />
                          {quest.questType === 'Character Side Quest' ? 'Character' : 'Sub Quest'}
                          {quest.subtype === 'Vision Sub Quest' ? ' · Vision' : ''}
                        </span>
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-mist">
                        <span>
                          Ch. {quest.chapter} · {quest.chapterTitle}
                        </span>
                        <span className="text-faint">·</span>
                        <span>{quest.region ?? quest.regionSecondary ?? 'Elsewhere'}</span>
                        {quest.location && (
                          <>
                            <span className="text-faint">·</span>
                            <span>{quest.location}</span>
                          </>
                        )}
                        {quest.giver && (
                          <>
                            <span className="text-faint">·</span>
                            <span>{quest.giver}</span>
                          </>
                        )}
                      </span>
                    </span>
                    <ChevronDownIcon
                      className={`mt-1 h-4 w-4 shrink-0 text-faint transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() => onLocate(quest)}
                    className="btn btn-outline btn-sm mt-[-2px] shrink-0 px-2.5 sm:px-3"
                    aria-label={`Locate ${quest.name} on the Lapis map`}
                  >
                    <PinIcon className="h-4 w-4" />
                    <span className="hidden sm:inline">Locate</span>
                  </button>
                </div>
                {open && (
                  <div id={panelId} className="pl-0 sm:pl-7">
                    <QuestDetails quest={quest} onLocate={onLocate} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function ContradictionsPanel({ data }: { data: FfrData }) {
  return (
    <div
      id="panel-contradictions"
      role="tabpanel"
      aria-labelledby="tab-contradictions"
      className="mx-auto max-w-[1360px] px-4 py-10 sm:px-6 lg:px-10 lg:py-14"
    >
      <div className="max-w-[78ch]">
        <p className="kicker">The margin notes</p>
        <h2 className="mt-2.5 font-display text-[clamp(1.8rem,3vw,2.35rem)] leading-tight text-ivory">
          {data.contradictions.length} recorded disagreements
        </h2>
        <p className="mt-3 text-[13.5px] leading-relaxed text-mist">
          The places where RPG Site, Fextralife, ffresonance.wiki, IGN or another source read differently — including
          one third-party claim about Game8 that its own pages refute.
        </p>
      </div>

      <div className="mt-7">
        <ContradictionPolicy />
      </div>

      <div className="mt-8">
        <ContradictionsList items={data.contradictions} idPrefix="ffr" accent={summary.accent} />
      </div>

      <p className="mt-8 text-[12.5px] text-faint">
        Every count and source for all three worlds is collected on the{' '}
        <Link to="/sources" className="link-brass">
          Sources &amp; contradictions
        </Link>{' '}
        page.
      </p>
    </div>
  );
}

export function FfrPage() {
  const { data, loading, error, reload } = useJson<FfrData>('data/ffr.json');
  const [searchParams, setSearchParams] = useSearchParams();
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const [pendingQuestId, setPendingQuestId] = useState<string | null>(null);
  const nonce = useRef(0);

  const rawTab = searchParams.get('tab');
  const tab = rawTab && TABS.includes(rawTab) ? rawTab : 'map';

  const writeTab = (next: string) => {
    const params = new URLSearchParams(searchParams);
    if (next === 'map') params.delete('tab');
    else params.set('tab', next);
    setSearchParams(params, { replace: true });
  };

  const changeTab = (next: string) => {
    if (next !== 'map') setFocus(null);
    if (next !== 'quests') setPendingQuestId(null);
    writeTab(next);
  };

  const focusFromList = (next: MapFocus) => {
    nonce.current = Math.max(nonce.current, next.nonce);
    setFocus(next);
  };

  const locateQuest = (quest: FfrQuest) => {
    nonce.current += 1;
    setPendingQuestId(null);
    setFocus({ pinId: quest.pinId, nonce: nonce.current });
    writeTab('map');
  };

  const openQuestFromPin = (questId: string) => {
    setFocus(null);
    setPendingQuestId(questId);
    writeTab('quests');
  };

  if (!data) {
    return error ? <DataError message={error} onRetry={reload} /> : <DataLoading label="Final Fantasy Resonance · Lapis" />;
  }

  return (
    <>
      <GamePageHeader
        summary={summary}
        lede="The Lapis world map with all 170 pins and all 33 sub quests and character side quests. Every quest is matched to a real map pin, and every source disagreement is kept in the open."
        stats={[
          { label: 'Map pins', value: formatNumber(data.pins.length) },
          { label: 'Quests', value: formatNumber(data.quests.length) },
          { label: 'Disagreements', value: formatNumber(data.contradictions.length) },
          { label: 'Sources checked', value: formatNumber(data.sources.length) },
        ]}
      />
      <GameTabs
        label="Resonance sections"
        accent={summary.accent}
        active={tab}
        onChange={changeTab}
        tabs={[
          { id: 'map', label: 'Map & pins', count: data.pins.length },
          { id: 'quests', label: 'Quests', count: data.quests.length },
          { id: 'contradictions', label: 'Contradictions', count: data.contradictions.length },
        ]}
      />
      {tab === 'map' && (
        <MapPanel data={data} focus={focus} setFocus={focusFromList} onOpenQuest={openQuestFromPin} />
      )}
      {tab === 'quests' && (
        <QuestsPanel
          data={data}
          pendingQuestId={pendingQuestId}
          onConsumePending={() => setPendingQuestId(null)}
          onLocate={locateQuest}
        />
      )}
      {tab === 'contradictions' && <ContradictionsPanel data={data} />}
      {loading && (
        <p className="sr-only" role="status">
          Refreshing dataset
        </p>
      )}
    </>
  );
}
